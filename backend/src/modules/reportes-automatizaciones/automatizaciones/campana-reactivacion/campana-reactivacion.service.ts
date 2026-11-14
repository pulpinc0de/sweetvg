import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, type EntityManager, In, Repository } from 'typeorm';
import {
  ErrorDeCampos,
  ErrorDeNegocio,
} from '../../../../common/errores/excepciones';
import {
  fechaLocalISO,
  formatearFechaHora,
} from '../../../../common/utils/fechas';
import type { Configuracion } from '../../../../config/configuracion';
import { CorreoService } from '../../../../integraciones/correo/correo.service';
import { aplicarMarco } from '../../../../integraciones/correo/marco';
import { AvisosDeCompraCliente } from '../../../clientes/avisos-compra-cliente';
import { ClientesService } from '../../../clientes/clientes.service';
import type { Cliente } from '../../../clientes/entities/cliente.entity';
import { PedidosService } from '../../../pedidos-produccion/pedidos/pedidos.service';
import { VentasService } from '../../../punto-venta/ventas/ventas.service';
import {
  armarCorreo,
  categoriasFavoritas,
  elegirDestinatarios,
  leTocaCorrer,
  MS_POR_DIA,
  proximaEjecucion,
  VARIABLES_INACTIVOS,
  VARIABLES_SIN_COMPRAS,
  variablesDesconocidas,
} from './campana.calculos';
import type {
  GuardarCampanaDto,
  VistaPreviaCampanaDto,
} from './dto/guardar-campana.dto';
import type {
  ConfiguracionCampana,
  ConfiguracionGuardada,
  Destinatarios,
  ResultadoEjecucion,
  ResumenDeEjecucion,
  VistaPreviaCorreo,
} from './dto/respuesta-campana.dto';
import { CampanaReactivacion } from './entities/campana-reactivacion.entity';
import {
  ClienteCampana,
  EstadoClienteCampana,
  TipoMensajeCampana,
} from './entities/cliente-campana.entity';
import { EjecucionCampana } from './entities/ejecucion-campana.entity';

/** Cuántas ejecuciones se listan en la pantalla de configuración. */
const ULTIMAS_EJECUCIONES = 10;

const nombreDe = (cliente: Cliente) =>
  `${cliente.persona.nombre} ${cliente.persona.apellido}`;

/**
 * MI-03, campaña de reactivación: la configuración, la ejecución (programada o a mano) que les
 * escribe a los clientes inactivos o que nunca compraron, y el seguimiento de quién volvió a comprar.
 * Las acciones automáticas no tienen usuario.
 */
@Injectable()
export class CampanaReactivacionService implements OnModuleInit {
  private readonly logger = new Logger(CampanaReactivacionService.name);
  private readonly urlTienda: string;
  private ejecutando = false;

  constructor(
    @InjectRepository(CampanaReactivacion)
    private readonly campanas: Repository<CampanaReactivacion>,
    @InjectRepository(EjecucionCampana)
    private readonly ejecuciones: Repository<EjecucionCampana>,
    @InjectRepository(ClienteCampana)
    private readonly contactos: Repository<ClienteCampana>,
    private readonly clientes: ClientesService,
    private readonly ventas: VentasService,
    private readonly pedidos: PedidosService,
    private readonly correo: CorreoService,
    private readonly avisosDeCompra: AvisosDeCompraCliente,
    config: ConfigService<{ app: Configuracion }, true>,
  ) {
    this.urlTienda = config.get('app', { infer: true }).urlFrontend;
  }

  onModuleInit(): void {
    this.avisosDeCompra.suscribir((clienteId, manager) =>
      this.registrarCompra(clienteId, manager),
    );
  }

  async obtener(): Promise<ConfiguracionCampana> {
    const campana = await this.campana();
    const [ultima, recientes] = await Promise.all([
      this.ultimaEjecucion(),
      this.ejecuciones.find({
        order: { fechaEjecucion: 'DESC' },
        take: ULTIMAS_EJECUCIONES,
      }),
    ]);
    const ahora = new Date();
    return {
      umbralInactividadDias: campana.umbralInactividadDias,
      diasSeguimiento: campana.diasSeguimiento,
      diaEjecucion: campana.diaEjecucion,
      horaEjecucion: campana.horaEjecucion.slice(0, 5),
      plantillaCorreo: campana.plantillaCorreo,
      plantillaCorreoSinCompras: campana.plantillaCorreoSinCompras,
      activa: campana.activa,
      proximaEjecucion: campana.activa
        ? proximaEjecucion(
            ahora,
            fechaLocalISO(ahora),
            campana.diaEjecucion,
            campana.horaEjecucion,
            ultima,
          ).toISOString()
        : null,
      variables: {
        inactivos: VARIABLES_INACTIVOS,
        sinCompras: VARIABLES_SIN_COMPRAS,
      },
      ultimasEjecuciones: await this.resumir(recientes),
    };
  }

  async guardar(datos: GuardarCampanaDto): Promise<ConfiguracionGuardada> {
    const errores: Record<string, string[]> = {};
    const revisar = (
      campo: 'plantillaCorreo' | 'plantillaCorreoSinCompras',
      permitidas: string[],
    ) => {
      const texto = datos[campo].trim();
      if (datos.activa && texto === '') {
        errores[campo] = [
          'Debe completar la plantilla de correo antes de activar el módulo.',
        ];
        return;
      }
      const desconocidas = variablesDesconocidas(texto, permitidas);
      if (desconocidas.length > 0) {
        errores[campo] = [
          `${desconocidas.map((v) => `{${v}}`).join(', ')} no se puede usar. ` +
            `Podés usar ${permitidas.map((v) => `{${v}}`).join(' y ')}.`,
        ];
      }
    };
    revisar('plantillaCorreo', VARIABLES_INACTIVOS);
    revisar('plantillaCorreoSinCompras', VARIABLES_SIN_COMPRAS);
    if (Object.keys(errores).length > 0) throw new ErrorDeCampos(errores);

    const campana = await this.campana();
    await this.campanas.update(campana.id, {
      umbralInactividadDias: datos.umbralInactividadDias,
      diasSeguimiento: datos.diasSeguimiento,
      diaEjecucion: datos.diaEjecucion,
      horaEjecucion: `${datos.horaEjecucion}:00`,
      plantillaCorreo: datos.plantillaCorreo.trim(),
      plantillaCorreoSinCompras: datos.plantillaCorreoSinCompras.trim(),
      activa: datos.activa,
    });
    const configuracion = await this.obtener();
    return {
      ...configuracion,
      mensaje: configuracion.proximaEjecucion
        ? `Configuración guardada. Próxima ejecución del módulo: ${formatearFechaHora(new Date(configuracion.proximaEjecucion))}.`
        : 'Configuración guardada. La campaña está desactivada: no se va a ejecutar hasta que la actives.',
    };
  }

  /** El correo tal como llegaría, con datos de ejemplo. */
  vistaPrevia(datos: VistaPreviaCampanaDto): VistaPreviaCorreo {
    const correo = armarCorreo({
      plantilla: datos.plantilla,
      tipo: datos.tipo,
      nombre: 'María',
      categoriaFavorita:
        datos.tipo === TipoMensajeCampana.Inactivo ? 'tortas' : null,
      urlTienda: this.urlTienda,
    });
    return {
      asunto: correo.asunto,
      html: aplicarMarco(correo.asunto, correo.html),
    };
  }

  /** A cuántos clientes se les escribiría si la campaña corriera ahora. */
  async destinatarios(): Promise<Destinatarios> {
    const campana = await this.campana();
    const elegidos = await this.elegir(
      campana.umbralInactividadDias,
      new Date(),
    );
    const sinCompras = elegidos.filter(
      (e) => e.tipo === TipoMensajeCampana.SinCompras,
    ).length;
    return {
      sinCompras,
      inactivos: elegidos.length - sinCompras,
      total: elegidos.length,
    };
  }

  /** "Ejecutar ahora": solo con la campaña activa (desactivada no envía ni registra nada). */
  async ejecutarAhora(): Promise<ResultadoEjecucion> {
    const campana = await this.campana();
    if (!campana.activa) {
      throw new ErrorDeNegocio(
        'La campaña está desactivada. Activala y guardá la configuración para poder ejecutarla.',
      );
    }
    return this.ejecutar(campana);
  }

  /** Para la tarea programada: corre si está activa y le toca. Devuelve el resultado o null. */
  async ejecutarSiCorresponde(
    ahora = new Date(),
  ): Promise<ResultadoEjecucion | null> {
    const campana = await this.campana();
    if (!campana.activa || this.ejecutando) return null;
    const leToca = leTocaCorrer(
      ahora,
      fechaLocalISO(ahora),
      campana.diaEjecucion,
      campana.horaEjecucion,
      await this.ultimaEjecucion(),
    );
    return leToca ? this.ejecutar(campana) : null;
  }

  /**
   * Los contactos cuyo plazo de seguimiento pasó sin compra quedan como "No respondió".
   * Devuelve cuántos cambió.
   */
  async cerrarSeguimientosVencidos(ahora = new Date()): Promise<number> {
    const { diasSeguimiento } = await this.campana();
    const limite = new Date(ahora.getTime() - diasSeguimiento * MS_POR_DIA);
    const resultado = await this.contactos
      .createQueryBuilder()
      .update(ClienteCampana)
      .set({ estado: EstadoClienteCampana.NoRespondio })
      .where('estado = :contactado', {
        contactado: EstadoClienteCampana.Contactado,
      })
      .andWhere('"fechaContacto" < :limite', { limite })
      .execute();
    return resultado.affected ?? 0;
  }

  // ---------- Para el reporte de efectividad ----------

  /** Si la campaña corrió alguna vez. */
  async hayEjecuciones(): Promise<boolean> {
    return (await this.ejecuciones.count({ take: 1 })) > 0;
  }

  /** Las ejecuciones entre dos instantes, de la más nueva a la más vieja. */
  ejecucionesEntre(desde: Date, hasta: Date): Promise<EjecucionCampana[]> {
    return this.ejecuciones.find({
      where: { fechaEjecucion: Between(desde, hasta) },
      order: { fechaEjecucion: 'DESC' },
    });
  }

  /** Los contactos de las ejecuciones dadas, con su cliente y su ejecución. */
  contactosDe(ejecucionIds: string[]): Promise<ClienteCampana[]> {
    if (ejecucionIds.length === 0) return Promise.resolve([]);
    return this.contactos.find({
      where: { ejecucion: { id: In(ejecucionIds) } },
      relations: { cliente: { persona: true }, ejecucion: true },
      order: { fechaContacto: 'ASC' },
    });
  }

  async diasDeSeguimiento(): Promise<number> {
    return (await this.campana()).diasSeguimiento;
  }

  // ---------- Auxiliares ----------

  private async ejecutar(
    campana: CampanaReactivacion,
  ): Promise<ResultadoEjecucion> {
    if (this.ejecutando) {
      throw new ErrorDeNegocio(
        'La campaña ya se está ejecutando. Esperá unos minutos y revisá el resultado.',
      );
    }
    this.ejecutando = true;
    try {
      const inicio = new Date();
      const elegidos = await this.elegir(campana.umbralInactividadDias, inicio);
      const favoritas = categoriasFavoritas([
        ...(await this.ventas.unidadesPorCategoriaDeClientes(
          elegidos.map((e) => e.cliente.id),
        )),
        ...(await this.pedidos.unidadesPorCategoriaDeClientes(
          elegidos.map((e) => e.cliente.id),
        )),
      ]);
      const ejecucion = await this.ejecuciones.save(
        this.ejecuciones.create({
          fechaEjecucion: inicio,
          umbralAplicadoDias: campana.umbralInactividadDias,
          campana: { id: campana.id },
        }),
      );

      const fallidos: string[] = [];
      let sinCompras = 0;
      for (const { cliente, tipo } of elegidos) {
        const correo = armarCorreo({
          plantilla:
            tipo === TipoMensajeCampana.SinCompras
              ? campana.plantillaCorreoSinCompras
              : campana.plantillaCorreo,
          tipo,
          nombre: cliente.persona.nombre,
          categoriaFavorita: favoritas.get(cliente.id) ?? null,
          urlTienda: this.urlTienda,
        });
        try {
          await this.correo.enviar({ para: cliente.persona.email!, ...correo });
        } catch {
          // Si el correo no salió, el cliente no queda como contactado.
          fallidos.push(nombreDe(cliente));
          continue;
        }
        await this.contactos.save(
          this.contactos.create({
            ejecucion: { id: ejecucion.id },
            cliente: { id: cliente.id },
            fechaContacto: new Date(),
            fechaReactivacion: null,
            estado: EstadoClienteCampana.Contactado,
            tipoMensaje: tipo,
          }),
        );
        if (tipo === TipoMensajeCampana.SinCompras) sinCompras++;
      }

      const contactados = elegidos.length - fallidos.length;
      this.logger.log(
        `Campaña de reactivación: ${contactados} clientes contactados, ${fallidos.length} sin enviar.`,
      );
      return {
        ejecucionId: ejecucion.id,
        fechaEjecucion: inicio.toISOString(),
        contactados,
        sinCompras,
        inactivos: contactados - sinCompras,
        fallidos,
        mensaje:
          contactados === 0 && fallidos.length === 0
            ? 'La campaña se ejecutó: ningún cliente cumple hoy las condiciones para recibir el correo.'
            : `La campaña se ejecutó: se les escribió a ${contactados} ${contactados === 1 ? 'cliente' : 'clientes'}` +
              (fallidos.length > 0
                ? `. No se pudo enviar el correo a: ${fallidos.join(', ')}.`
                : '.'),
      };
    } finally {
      this.ejecutando = false;
    }
  }

  private async elegir(umbral: number, ahora: Date) {
    const clientes = await this.clientes.activosConCorreo();
    const ultimos = await this.contactos
      .createQueryBuilder('contacto')
      .select('contacto.clienteId', 'clienteId')
      .addSelect('MAX(contacto.fechaContacto)', 'ultimo')
      .groupBy('contacto.clienteId')
      .getRawMany<{ clienteId: string; ultimo: Date }>();
    return elegirDestinatarios(
      clientes,
      fechaLocalISO(ahora),
      umbral,
      new Map(ultimos.map((u) => [u.clienteId, new Date(u.ultimo)])),
      ahora,
    );
  }

  /**
   * Un cliente acaba de comprar (dentro de la transacción de la compra): si estaba en seguimiento
   * y todavía está dentro del plazo, queda reactivado.
   */
  private async registrarCompra(
    clienteId: string,
    manager: EntityManager,
  ): Promise<void> {
    const campana = await manager
      .getRepository(CampanaReactivacion)
      .findOne({ where: {} });
    if (!campana) return;
    const ahora = new Date();
    const desde = new Date(
      ahora.getTime() - campana.diasSeguimiento * MS_POR_DIA,
    );
    await manager
      .getRepository(ClienteCampana)
      .createQueryBuilder()
      .update(ClienteCampana)
      .set({
        estado: EstadoClienteCampana.Reactivado,
        fechaReactivacion: ahora,
      })
      .where('"clienteId" = :clienteId', { clienteId })
      .andWhere('estado = :contactado', {
        contactado: EstadoClienteCampana.Contactado,
      })
      .andWhere('"fechaContacto" >= :desde', { desde })
      .execute();
  }

  private async campana(): Promise<CampanaReactivacion> {
    const campana = await this.campanas.findOne({ where: {} });
    if (!campana) {
      throw new ErrorDeNegocio(
        'La campaña de reactivación no está creada. Corré los datos iniciales del sistema (npm run seed).',
        500,
        'ERROR_INTERNO',
      );
    }
    return campana;
  }

  private async ultimaEjecucion(): Promise<Date | null> {
    const ultima = await this.ejecuciones.findOne({
      where: {},
      order: { fechaEjecucion: 'DESC' },
    });
    return ultima?.fechaEjecucion ?? null;
  }

  private async resumir(
    ejecuciones: EjecucionCampana[],
  ): Promise<ResumenDeEjecucion[]> {
    if (ejecuciones.length === 0) return [];
    const filas = await this.contactos
      .createQueryBuilder('contacto')
      .select('contacto.ejecucionId', 'ejecucionId')
      .addSelect('COUNT(*)', 'contactados')
      .addSelect(
        `COUNT(*) FILTER (WHERE contacto.estado = '${EstadoClienteCampana.Reactivado}')`,
        'reactivados',
      )
      .where('contacto.ejecucionId IN (:...ids)', {
        ids: ejecuciones.map((e) => e.id),
      })
      .groupBy('contacto.ejecucionId')
      .getRawMany<{
        ejecucionId: string;
        contactados: string;
        reactivados: string;
      }>();
    const porEjecucion = new Map(filas.map((f) => [f.ejecucionId, f]));
    return ejecuciones.map((e) => ({
      id: e.id,
      fechaEjecucion: e.fechaEjecucion.toISOString(),
      umbralAplicadoDias: e.umbralAplicadoDias,
      contactados: Number(porEjecucion.get(e.id)?.contactados ?? 0),
      reactivados: Number(porEjecucion.get(e.id)?.reactivados ?? 0),
    }));
  }
}
