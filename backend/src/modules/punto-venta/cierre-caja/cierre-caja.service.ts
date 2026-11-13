import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, LessThan, Repository } from 'typeorm';
import { ErrorDeNegocio } from '../../../common/errores/excepciones';
import { sumarMontos } from '../../../common/utils/dinero';
import {
  fechaLocalISO,
  formatearFecha,
  horaLocal,
} from '../../../common/utils/fechas';
import { PdfService } from '../../../integraciones/pdf/pdf.service';
import type { Usuario } from '../../seguridad-acceso/empleados/entities/usuario.entity';
import { MEDIOS_PRESENCIALES } from '../pagos/cobros.calculos';
import type { Pago } from '../pagos/entities/pago.entity';
import { PagosService } from '../pagos/pagos.service';
import { EstadoVenta } from '../ventas/entities/venta.entity';
import { descuentoDeLaVenta } from '../ventas/ventas.calculos';
import { VentasService } from '../ventas/ventas.service';
import { consolidar } from './cierre-caja.calculos';
import type {
  CierreRegistrado,
  EstadoDeLaCaja,
  ResumenDeCaja,
} from './dto/respuesta-cierre.dto';
import { CierreCaja } from './entities/cierre-caja.entity';

const YA_CERRADA = 'El cierre de caja de hoy ya fue registrado.';

/** El instante en que se confirmó un cierre (fecha y hora de Argentina). */
function instanteDelCierre(cierre: Pick<CierreCaja, 'fecha' | 'hora'>): Date {
  return new Date(`${cierre.fecha}T${cierre.hora.slice(0, 8)}-03:00`);
}

/**
 * Generar Cierre de Caja Diario. El cierre consolida los cobros del mostrador (efectivo,
 * transferencia y QR) que todavía no entraron en ningún cierre: los de hoy y, si quedaron días
 * sin cerrar, también esos. Lo cobrado después de cerrar queda para el cierre siguiente.
 */
@Injectable()
export class CierreCajaService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(CierreCaja)
    private readonly cierres: Repository<CierreCaja>,
    private readonly pagos: PagosService,
    private readonly ventas: VentasService,
    private readonly pdf: PdfService,
  ) {}

  /** La caja de hoy: el cierre ya registrado, o lo que se cerraría ahora. */
  async hoy(): Promise<EstadoDeLaCaja> {
    const ahora = new Date();
    const existente = await this.buscarDelDia(fechaLocalISO(ahora));
    if (existente) {
      return { cerrado: true, cierre: await this.armarRegistrado(existente) };
    }
    // Se leen dentro de una transacción porque la consulta bloquea los cobros un instante.
    const resumen = await this.dataSource.transaction(async (manager) => {
      const cobros = await this.cobrosACerrar(manager);
      return this.armarResumen(fechaLocalISO(ahora), cobros, ahora, manager);
    });
    return { cerrado: false, resumen };
  }

  /** Confirma el cierre de hoy. Queda registrado y no se puede cambiar. */
  async confirmar(usuarioId: string): Promise<CierreRegistrado> {
    const ahora = new Date();
    const fecha = fechaLocalISO(ahora);
    const registrado = await this.dataSource.transaction(async (manager) => {
      if (await this.buscarDelDia(fecha, manager)) {
        throw new ErrorDeNegocio(YA_CERRADA, 409);
      }
      const cobros = await this.cobrosACerrar(manager);
      const resumen = await this.armarResumen(fecha, cobros, ahora, manager);
      const repositorio = manager.getRepository(CierreCaja);
      const cierre = await repositorio.save(
        repositorio.create({
          fecha,
          hora: horaLocal(ahora),
          totalEfectivo: resumen.totalEfectivo,
          totalTransferencia: resumen.totalTransferencia,
          totalQR: resumen.totalQR,
          totalDescuentos: resumen.totalDescuentos,
          totalGeneral: resumen.totalGeneral,
          usuario: { id: usuarioId } as Usuario,
        }),
      );
      await this.pagos.asignarCierre(
        manager,
        cobros.map((c) => c.id),
        cierre.id,
      );
      return cierre;
    });
    const cierre = await this.buscarDelDia(registrado.fecha);
    return this.armarRegistrado(cierre as CierreCaja);
  }

  /** El comprobante del cierre en PDF, con el nombre de archivo para descargarlo. */
  async pdfDelCierre(id: string): Promise<{ archivo: Buffer; nombre: string }> {
    const cierre = await this.cierres.findOne({
      where: { id },
      relations: { usuario: { persona: true } },
    });
    if (!cierre) {
      throw new ErrorDeNegocio(
        'No encontramos ese cierre de caja.',
        404,
        'NO_ENCONTRADO',
      );
    }
    const datos = await this.armarRegistrado(cierre);
    const archivo = await this.pdf.cierreDeCaja({
      fecha: formatearFecha(datos.fecha),
      hora: datos.hora,
      realizadoPor: datos.realizadoPor,
      desde: datos.desde ? formatearFecha(datos.desde) : null,
      totalEfectivo: datos.totalEfectivo,
      totalTransferencia: datos.totalTransferencia,
      totalQR: datos.totalQR,
      totalDescuentos: datos.totalDescuentos,
      totalGeneral: datos.totalGeneral,
      conceptos: datos.conceptos,
      totalOnline: datos.totalOnline,
    });
    return { archivo, nombre: `cierre-de-caja-${datos.fecha}.pdf` };
  }

  private buscarDelDia(
    fecha: string,
    manager: EntityManager = this.cierres.manager,
  ): Promise<CierreCaja | null> {
    return manager.getRepository(CierreCaja).findOne({
      where: { fecha },
      relations: { usuario: { persona: true } },
    });
  }

  /** Los cobros del mostrador sin cierre, sin los de ventas anuladas. */
  private async cobrosACerrar(manager: EntityManager): Promise<Pago[]> {
    const cobros = await this.pagos.tomarCobrosSinCierre(
      manager,
      MEDIOS_PRESENCIALES,
    );
    return cobros.filter((c) => c.venta?.estado !== EstadoVenta.Anulada);
  }

  private async armarResumen(
    fecha: string,
    cobros: Pago[],
    hasta: Date,
    manager?: EntityManager,
  ): Promise<ResumenDeCaja> {
    const consolidado = consolidar(
      cobros.map((c) => ({
        monto: c.monto,
        medio: c.medioPago.nombre,
        tipo: c.tipo,
        esVenta: c.venta !== null,
      })),
    );
    const ventas = await this.ventas.conDetalles(
      cobros.flatMap((c) => (c.venta ? [c.venta.id] : [])),
      manager,
    );
    const primero =
      cobros.length > 0 ? fechaLocalISO(cobros[0].fechaHora) : null;
    return {
      fecha,
      desde: primero && primero < fecha ? primero : null,
      ...consolidado,
      totalDescuentos: sumarMontos(ventas.map(descuentoDeLaVenta)),
      cantidadCobros: cobros.length,
      totalOnline: await this.totalOnline(fecha, hasta),
    };
  }

  private async armarRegistrado(cierre: CierreCaja): Promise<CierreRegistrado> {
    const cobros = await this.pagos.delCierre(cierre.id);
    const resumen = await this.armarResumen(
      cierre.fecha,
      cobros,
      instanteDelCierre(cierre),
    );
    return {
      ...resumen,
      // Los totales son los que quedaron registrados al cerrar.
      totalEfectivo: cierre.totalEfectivo,
      totalTransferencia: cierre.totalTransferencia,
      totalQR: cierre.totalQR,
      totalDescuentos: cierre.totalDescuentos,
      totalGeneral: cierre.totalGeneral,
      id: cierre.id,
      hora: cierre.hora.slice(0, 5),
      realizadoPor: `${cierre.usuario.persona.nombre} ${cierre.usuario.persona.apellido}`,
    };
  }

  /** Lo cobrado online desde el cierre anterior hasta `hasta`. */
  private async totalOnline(fecha: string, hasta: Date): Promise<number> {
    const anterior = await this.cierres.findOne({
      where: { fecha: LessThan(fecha) },
      order: { fecha: 'DESC' },
    });
    const pagos = await this.pagos.onlineEntre(
      anterior ? instanteDelCierre(anterior) : null,
      hasta,
    );
    return sumarMontos(pagos.map((p) => p.monto));
  }
}
