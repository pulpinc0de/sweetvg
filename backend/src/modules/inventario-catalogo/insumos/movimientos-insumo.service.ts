import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import { fechaLocalISO } from '../../../common/utils/fechas';
import type { Usuario } from '../../seguridad-acceso/empleados/entities/usuario.entity';
import type { Proveedor } from '../proveedores/entities/proveedor.entity';
import { PreciosService } from '../precios/precios.service';
import { ProveedoresService } from '../proveedores/proveedores.service';
import { AvisosDePrecioInsumo } from './avisos-precio-insumo';
import { AvisosDeStockBajo } from './avisos-stock-bajo';
import {
  repartirLibreFEFO,
  restarCantidades,
  sumarCantidades,
} from './cantidades';
import type { RegistrarEntradaLoteDto } from './dto/registrar-entrada-lote.dto';
import type { RegistrarMovimientoDto } from './dto/registrar-movimiento.dto';
import type { InventarioActualizado } from './dto/respuesta-insumo.dto';
import type { Insumo } from './entities/insumo.entity';
import { OrigenPrecioInsumo } from '../precios/entities/historial-precio-insumo.entity';
import { EstadoLote } from './entities/lote-insumo.entity';
import { TipoMovimientoInsumo } from './entities/movimiento-insumo.entity';
import { GestionInsumosService } from './gestion-insumos.service';
import { InsumosService } from './insumos.service';
import { cruzoElMinimo } from './inventario.calculos';
import { LotesService } from './lotes.service';
import { AvisosDeLoteNuevo } from './avisos-lote-nuevo';
import { ReservasInsumoService } from './reservas-insumo.service';

const MENSAJE_INACTIVO =
  'El insumo está dado de baja: no se pueden registrar entradas ni salidas.';

const insumoNoEncontrado = () =>
  new ErrorDeNegocio('No encontramos el insumo.', 404, 'NO_ENCONTRADO');

/** Aviso cuando una salida deja al insumo por debajo de su mínimo. */
export function mensajeBajoMinimo(insumo: Insumo, stock: number): string {
  return (
    `${insumo.nombre} quedó por debajo de su stock mínimo ` +
    `(quedan ${stock} ${insumo.unidadMedida.sigla}; el mínimo es ` +
    `${insumo.stockMinimo} ${insumo.unidadMedida.sigla}).`
  );
}

/**
 * Registrar Entrada de Lote y Registrar Movimiento de Inventario: todo lo que cambia el stock de
 * un insumo. Cada cambio queda como un movimiento con su lote, su tipo y quién lo hizo.
 */
@Injectable()
export class MovimientosInsumoService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly insumos: InsumosService,
    private readonly lotes: LotesService,
    private readonly proveedores: ProveedoresService,
    private readonly gestion: GestionInsumosService,
    private readonly precios: PreciosService,
    private readonly avisosDePrecio: AvisosDePrecioInsumo,
    private readonly avisosDeStockBajo: AvisosDeStockBajo,
    private readonly reservas: ReservasInsumoService,
    private readonly avisosDeLoteNuevo: AvisosDeLoteNuevo,
  ) {}

  /**
   * Ingresa un lote vigente. Su precio de compra pasa a ser el precio vigente del insumo; si
   * cambió, queda en el historial de precios.
   */
  async registrarEntrada(
    insumoId: string,
    datos: RegistrarEntradaLoteDto,
    usuarioId: string,
  ): Promise<InventarioActualizado> {
    const hoy = fechaLocalISO();
    const proveedor = datos.proveedorId
      ? await this.exigirProveedorActivo(datos.proveedorId)
      : null;

    const cambioElPrecio = await this.dataSource.transaction(
      async (manager) => {
        // Bloquear el insumo ordena las entradas simultáneas: el historial de precios queda en orden.
        const insumo = await this.insumos.bloquear(manager, insumoId);
        if (!insumo) throw insumoNoEncontrado();
        if (!insumo.activo) throw new ErrorDeNegocio(MENSAJE_INACTIVO, 409);
        validarVencimiento(insumo, datos.fechaVencimiento, hoy);

        const precioAnterior = (
          await this.lotes.precioVigentePorInsumo([insumoId])
        ).get(insumoId);
        const ahora = new Date();
        const lote = await this.lotes.crearLote(manager, {
          insumo,
          proveedor,
          fechaIngreso: ahora,
          fechaVencimiento: datos.fechaVencimiento ?? null,
          cantidadInicial: datos.cantidad,
          cantidadRestante: datos.cantidad,
          precioUnitarioCompra: datos.precioUnitario,
          estado: EstadoLote.Vigente,
        });
        await this.lotes.registrarMovimiento(manager, {
          lote,
          tipoMovimiento: TipoMovimientoInsumo.Ingreso,
          cantidad: datos.cantidad,
          fechaHora: ahora,
          motivo: null,
          usuario: { id: usuarioId } as Usuario,
        });
        if (precioAnterior === datos.precioUnitario) return false;
        {
          await this.precios.cambiarPrecioInsumo(
            manager,
            {
              insumo,
              precioUnitario: datos.precioUnitario,
              origen: OrigenPrecioInsumo.CompraLote,
              usuario: { id: usuarioId } as Usuario,
            },
            ahora,
          );
        }
        return true;
      },
    );
    // El costo de los productos que lo usan cambia: se recalcula después de guardar el lote.
    if (cambioElPrecio)
      await this.avisosDePrecio.notificar(insumoId, usuarioId);
    // A los pedidos que les faltaba este insumo se les completa la reserva.
    await this.avisosDeLoteNuevo.notificar(insumoId);
    return { ...(await this.gestion.ficha(insumoId)), avisos: [] };
  }

  /**
   * Registra una salida. El consumo y el desperdicio descuentan de los lotes vigentes que vencen
   * primero (FEFO) sin tocar los vencidos; la baja por vencimiento da de baja el saldo de un lote
   * vencido. Si el stock cruza el mínimo hacia abajo, se avisa y se pide cotización (MI-02).
   */
  async registrarMovimiento(
    insumoId: string,
    datos: RegistrarMovimientoDto,
    usuarioId: string,
  ): Promise<InventarioActualizado> {
    const hoy = fechaLocalISO();
    const usuario = { id: usuarioId } as Usuario;
    const motivo = datos.motivo?.trim() || null;
    if (
      datos.tipoMovimiento !== TipoMovimientoInsumo.EgresoConsumo &&
      !motivo
    ) {
      throw new ErrorDeCampo(
        'motivo',
        'Contá el motivo: es obligatorio en un ajuste o una baja.',
      );
    }

    const avisos = await this.dataSource.transaction(async (manager) => {
      const insumo = await this.insumos.bloquear(manager, insumoId);
      if (!insumo) throw insumoNoEncontrado();
      if (!insumo.activo) throw new ErrorDeNegocio(MENSAJE_INACTIVO, 409);
      const completo = await this.insumos.buscarPorId(insumoId);
      const stockAntes =
        (await this.lotes.stockPorInsumo([insumoId], hoy)).get(insumoId) ?? 0;
      const ahora = new Date();

      if (datos.tipoMovimiento === TipoMovimientoInsumo.BajaVencimiento) {
        if (!datos.loteId) {
          throw new ErrorDeCampo(
            'loteId',
            'Elegí el lote vencido a dar de baja.',
          );
        }
        const lote = await this.lotes.bloquearLote(manager, datos.loteId);
        if (!lote || lote.insumo.id !== insumoId) {
          throw new ErrorDeCampo('loteId', 'Elegí un lote de este insumo.');
        }
        if (lote.fechaVencimiento === null || lote.fechaVencimiento >= hoy) {
          throw new ErrorDeCampo(
            'loteId',
            'El lote todavía está vigente: solo se dan de baja los lotes vencidos.',
          );
        }
        if (lote.cantidadRestante <= 0) {
          throw new ErrorDeCampo('loteId', 'Ese lote ya no tiene saldo.');
        }
        await this.lotes.registrarMovimiento(manager, {
          lote,
          tipoMovimiento: TipoMovimientoInsumo.BajaVencimiento,
          cantidad: lote.cantidadRestante,
          fechaHora: ahora,
          motivo,
          usuario,
        });
        await this.lotes.actualizarLote(manager, lote.id, {
          cantidadRestante: 0,
          estado: EstadoLote.Vencido,
        });
        // Si todavía tenía algo reservado para pedidos, pasa a otro lote del insumo.
        await this.reservas.reubicarDeLotes(manager, [lote.id]);
        // Un lote vencido ya no contaba en el stock: darlo de baja no lo cambia.
        return [];
      }

      if (datos.cantidad === undefined) {
        throw new ErrorDeCampo('cantidad', 'Ingresá la cantidad.');
      }
      // Lo reservado para pedidos no se puede usar para otra cosa.
      const libres = await this.reservas.libresParaConsumir(
        manager,
        insumoId,
        hoy,
      );
      const descuentos = repartirLibreFEFO(libres, datos.cantidad);
      if (!descuentos) {
        const disponible = sumarCantidades(libres.map((l) => l.libre));
        const reservado = restarCantidades(
          sumarCantidades(libres.map((l) => l.lote.cantidadRestante)),
          disponible,
        );
        const sigla = completo!.unidadMedida.sigla;
        throw new ErrorDeCampo(
          'cantidad',
          reservado > 0
            ? `No alcanza el stock: hay ${disponible} ${sigla} disponibles (${reservado} ${sigla} están reservados para pedidos).`
            : `No alcanza el stock: hay ${disponible} ${sigla} disponibles.`,
        );
      }
      for (const descuento of descuentos) {
        const lote = libres.find((l) => l.lote.id === descuento.loteId)!.lote;
        await this.lotes.registrarMovimiento(manager, {
          lote,
          tipoMovimiento: datos.tipoMovimiento,
          cantidad: descuento.cantidad,
          fechaHora: ahora,
          motivo,
          usuario,
        });
        await this.lotes.actualizarLote(manager, lote.id, {
          cantidadRestante: descuento.restante,
          estado:
            descuento.restante === 0 ? EstadoLote.Agotado : EstadoLote.Vigente,
        });
      }

      const stockDespues = restarCantidades(stockAntes, datos.cantidad);
      return cruzoElMinimo(stockAntes, stockDespues, insumo.stockMinimo)
        ? [mensajeBajoMinimo(completo!, stockDespues)]
        : [];
    });
    // La cotización se pide con el movimiento ya guardado: si falla, el movimiento queda.
    if (avisos.length > 0) {
      avisos.push(...(await this.avisosDeStockBajo.notificar([insumoId])));
    }
    return { ...(await this.gestion.ficha(insumoId)), avisos };
  }

  private async exigirProveedorActivo(id: string): Promise<Proveedor> {
    const proveedor = await this.proveedores.buscarPorId(id);
    if (!proveedor || !proveedor.activo) {
      throw new ErrorDeCampo('proveedorId', 'Elegí un proveedor activo.');
    }
    return proveedor;
  }
}

/** Perecedero: vencimiento obligatorio. En cualquier caso, no se ingresa un lote ya vencido. */
function validarVencimiento(
  insumo: Insumo,
  fechaVencimiento: string | undefined,
  hoy: string,
): void {
  if (!fechaVencimiento) {
    if (insumo.esPerecedero) {
      throw new ErrorDeCampo(
        'fechaVencimiento',
        'El insumo es perecedero: la fecha de vencimiento es obligatoria.',
      );
    }
    return;
  }
  if (fechaVencimiento <= hoy) {
    throw new ErrorDeCampo(
      'fechaVencimiento',
      'No se puede ingresar un lote ya vencido.',
    );
  }
}
