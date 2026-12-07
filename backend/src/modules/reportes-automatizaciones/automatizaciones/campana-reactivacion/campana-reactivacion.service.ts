import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Between,
  DataSource,
  type EntityManager,
  In,
  IsNull,
  Repository,
} from 'typeorm';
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
  productosPreferidos,
  type CategoriaElegida,
  categoriasFavoritas,
  elegirDestinatarios,
  elegirPorcentaje,
  ETIQUETAS_SEGMENTO,
  generarCodigoCupon,
  leTocaCorrer,
  MS_POR_DIA,
  ORDEN_SEGMENTOS,
  proximaEjecucion,
  TipoMensajeCampana,
  tipoMensajeDe,
  VARIABLES_INACTIVOS,
  VARIABLES_SIN_COMPRAS,
  variablesDesconocidas,
  vencimientoDelCupon,
} from './campana.calculos';
import { armarRecordatorio } from './cupon.calculos';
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
} from './entities/cliente-campana.entity';
import { EjecucionCampana } from './entities/ejecucion-campana.entity';
import { ReglaCupon, SegmentoCampana } from './entities/regla-cupon.entity';

/** Cuántas ejecuciones se listan en la pantalla de configuración. */
const ULTIMAS_EJECUCIONES = 10;

/** Cuántas veces se intenta un código nuevo si el sorteado ya existe (casi imposible). */
const INTENTOS_CODIGO = 5;

const nombreDe = (cliente: Cliente) =>
  `${cliente.persona.nombre} ${cliente.persona.apellido}`;

/**
 * MI-03, campaña de reactivación: la configuración, la ejecución (programada o a mano) que les
 * escribe a los clientes inactivos o que nunca compraron con un cupón pensado para cada uno, el
 * recordatorio del cupón y el seguimiento de quién volvió a comprar. Las acciones automáticas no
 * tienen usuario.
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
    @InjectRepository(ReglaCupon)
    private readonly reglas: Repository<ReglaCupon>,
    private readonly dataSource: DataSource,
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
    const [ultima, recientes, reglas] = await Promise.all([
      this.ultimaEjecucion(),
      this.ejecuciones.find({
        order: { fechaEjecucion: 'DESC' },
        take: ULTIMAS_EJECUCIONES,
      }),
      this.reglasDe(campana.id),
    ]);
    const ahora = new Date();
    return {
      umbralInactividadDias: campana.umbralInactividadDias,
      diasSeguimiento: campana.diasSeguimiento,
      diaEjecucion: campana.diaEjecucion,
      horaEjecucion: campana.horaEjecucion.slice(0, 5),
      plantillaCorreo: campana.plantillaCorreo,
      plantillaCorreoSinCompras: campana.plantillaCorreoSinCompras,
      comprasClienteFrecuente: campana.comprasClienteFrecuente,
      diasRecordatorioCupon: campana.diasRecordatorioCupon,
      reglas: ORDEN_SEGMENTOS.flatMap((segmento) => {
        const regla = reglas.get(segmento);
        return regla
          ? [
              {
                segmento,
                etiqueta: ETIQUETAS_SEGMENTO[segmento],
                porcentajePrincipal: regla.porcentajePrincipal,
                porcentajePrueba: regla.porcentajePrueba,
              },
            ]
          : [];
      }),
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
            `Podés usar ${permitidas.map((v) => `{${v}}`).join(', ')}.`,
        ];
      }
    };
    revisar('plantillaCorreo', VARIABLES_INACTIVOS);
    revisar('plantillaCorreoSinCompras', VARIABLES_SIN_COMPRAS);
    if (datos.diasRecordatorioCupon >= datos.diasSeguimiento) {
      errores.diasRecordatorioCupon = [
        `El recordatorio tiene que salir antes de que venza el cupón: menos de ${datos.diasSeguimiento} días antes.`,
      ];
    }
    const segmentos = new Set(datos.reglas.map((r) => r.segmento));
    if (segmentos.size !== ORDEN_SEGMENTOS.length) {
      errores.reglas = [
        'Indicá el descuento de cada grupo de clientes una sola vez.',
      ];
    }
    if (Object.keys(errores).length > 0) throw new ErrorDeCampos(errores);

    const campana = await this.campana();
    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(CampanaReactivacion).update(campana.id, {
        umbralInactividadDias: datos.umbralInactividadDias,
        diasSeguimiento: datos.diasSeguimiento,
        diaEjecucion: datos.diaEjecucion,
        horaEjecucion: `${datos.horaEjecucion}:00`,
        plantillaCorreo: datos.plantillaCorreo.trim(),
        plantillaCorreoSinCompras: datos.plantillaCorreoSinCompras.trim(),
        comprasClienteFrecuente: datos.comprasClienteFrecuente,
        diasRecordatorioCupon: datos.diasRecordatorioCupon,
        activa: datos.activa,
      });
      await this.guardarReglas(manager, campana.id, datos.reglas);
    });
    const configuracion = await this.obtener();
    return {
      ...configuracion,
      mensaje: configuracion.proximaEjecucion
        ? `Configuración guardada. Próxima ejecución del módulo: ${formatearFechaHora(new Date(configuracion.proximaEjecucion))}.`
        : 'Configuración guardada. La campaña está desactivada: no se va a ejecutar hasta que la actives.',
    };
  }

  /**
   * Cambia los porcentajes de un grupo (el Administrador acepta la recomendación del reporte):
   * el recomendado pasa a ser el principal.
   */
  async usarPorcentajeRecomendado(
    segmento: SegmentoCampana,
    porcentaje: number,
  ): Promise<void> {
    const campana = await this.campana();
    const regla = (await this.reglasDe(campana.id)).get(segmento);
    if (!regla) {
      throw new ErrorDeNegocio('No se encontró la regla de ese grupo.', 404);
    }
    if (
      porcentaje !== regla.porcentajePrincipal &&
      porcentaje !== regla.porcentajePrueba
    ) {
      throw new ErrorDeNegocio(
        'Ese porcentaje ya no es uno de los que se están probando. Revisá la configuración de la campaña.',
        409,
      );
    }
    if (porcentaje === regla.porcentajePrincipal) return;
    await this.reglas.update(regla.id, {
      porcentajePrincipal: regla.porcentajePrueba,
      porcentajePrueba: regla.porcentajePrincipal,
    });
  }

  /** El correo tal como llegaría, con datos de ejemplo. */
  vistaPrevia(datos: VistaPreviaCampanaDto): VistaPreviaCorreo {
    const inactivo = datos.tipo === TipoMensajeCampana.Inactivo;
    const correo = armarCorreo({
      plantilla: datos.plantilla,
      tipo: datos.tipo,
      nombre: 'María',
      categoriaFavorita: inactivo ? 'Tortas' : null,
      productosFavoritos: inactivo ? ['Torta Oreo', 'Chocotorta'] : [],
      cupon: {
        codigo: 'K7Q2MX9P',
        porcentaje: inactivo ? 15 : 10,
        categoria: inactivo ? 'Tortas' : null,
        vence: new Date(Date.now() + 30 * MS_POR_DIA),
      },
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
    const elegidos = await this.elegir(campana, new Date());
    const cuantos = (segmento: SegmentoCampana) =>
      elegidos.filter((e) => e.segmento === segmento).length;
    const ocasionales = cuantos(SegmentoCampana.Ocasional);
    const frecuentes = cuantos(SegmentoCampana.Frecuente);
    return {
      sinCompras: cuantos(SegmentoCampana.SinCompras),
      ocasionales,
      frecuentes,
      inactivos: ocasionales + frecuentes,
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

  /**
   * Les recuerda el cupón, una sola vez, a los clientes que todavía no volvieron a comprar y lo
   * tienen sin usar cuando faltan `diasRecordatorioCupon` días o menos para que venza. Funciona
   * aunque la campaña esté desactivada: el cupón ya se entregó. Devuelve a cuántos les escribió.
   */
  async enviarRecordatorios(ahora = new Date()): Promise<number> {
    const { diasRecordatorioCupon } = await this.campana();
    const hasta = new Date(
      ahora.getTime() + diasRecordatorioCupon * MS_POR_DIA,
    );
    const pendientes = await this.contactos.find({
      where: {
        estado: EstadoClienteCampana.Contactado,
        fechaRecordatorio: IsNull(),
        ventaCupon: IsNull(),
        fechaVencimientoCodigo: Between(ahora, hasta),
      },
      relations: { cliente: { persona: true }, categoriaCupon: true },
    });
    let enviados = 0;
    for (const contacto of pendientes) {
      const email = contacto.cliente.persona.email;
      if (!email) continue;
      const correo = armarRecordatorio({
        nombre: contacto.cliente.persona.nombre,
        cupon: {
          codigo: contacto.codigoCupon!,
          porcentaje: contacto.porcentajeCupon!,
          categoria: contacto.categoriaCupon?.nombre ?? null,
          vence: contacto.fechaVencimientoCodigo!,
        },
        urlTienda: this.urlTienda,
      });
      try {
        await this.correo.enviar({ para: email, ...correo });
      } catch {
        // Se reintenta en la próxima corrida, mientras el cupón no venza.
        continue;
      }
      await this.contactos.update(contacto.id, { fechaRecordatorio: ahora });
      enviados++;
    }
    return enviados;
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

  /** Los contactos de las ejecuciones dadas, con su cliente, su ejecución y su cupón. */
  contactosDe(ejecucionIds: string[]): Promise<ClienteCampana[]> {
    if (ejecucionIds.length === 0) return Promise.resolve([]);
    return this.contactos.find({
      where: { ejecucion: { id: In(ejecucionIds) } },
      relations: {
        cliente: { persona: true },
        ejecucion: true,
        categoriaCupon: true,
        ventaCupon: true,
      },
      order: { fechaContacto: 'ASC' },
    });
  }

  async diasDeSeguimiento(): Promise<number> {
    return (await this.campana()).diasSeguimiento;
  }

  /** Los porcentajes vigentes de cada grupo, para la recomendación del reporte. */
  async reglasVigentes(): Promise<Map<SegmentoCampana, ReglaCupon>> {
    return this.reglasDe((await this.campana()).id);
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
      const elegidos = await this.elegir(campana, inicio);
      const ids = elegidos.map((e) => e.cliente.id);
      const favoritas = categoriasFavoritas([
        ...(await this.ventas.unidadesPorCategoriaDeClientes(ids)),
        ...(await this.pedidos.unidadesPorCategoriaDeClientes(ids)),
      ]);
      const preferidos = productosPreferidos(
        await this.ventas.unidadesPorProductoDeClientes(ids),
      );
      const reglas = await this.reglasDe(campana.id);
      const entregados = await this.porcentajesEntregados();
      const ejecucion = await this.ejecuciones.save(
        this.ejecuciones.create({
          fechaEjecucion: inicio,
          umbralAplicadoDias: campana.umbralInactividadDias,
          campana: { id: campana.id },
        }),
      );

      const fallidos: string[] = [];
      const contactados = new Map<SegmentoCampana, number>();
      for (const { cliente, segmento } of elegidos) {
        const regla = reglas.get(segmento);
        if (!regla) continue;
        const delGrupo = entregados.get(segmento) ?? new Map<number, number>();
        const porcentaje = elegirPorcentaje(regla, delGrupo);
        // A quien nunca compró, el cupón le vale para toda la vidriera.
        const categoria: CategoriaElegida | null =
          segmento === SegmentoCampana.SinCompras
            ? null
            : (favoritas.get(cliente.id) ?? null);
        const fechaContacto = new Date();
        const vence = vencimientoDelCupon(
          fechaContacto,
          campana.diasSeguimiento,
        );
        const codigo = await this.codigoNuevo();
        const tipo = tipoMensajeDe(segmento);
        const correo = armarCorreo({
          plantilla:
            tipo === TipoMensajeCampana.SinCompras
              ? campana.plantillaCorreoSinCompras
              : campana.plantillaCorreo,
          tipo,
          nombre: cliente.persona.nombre,
          categoriaFavorita: favoritas.get(cliente.id)?.nombre ?? null,
          productosFavoritos: preferidos.get(cliente.id) ?? [],
          cupon: {
            codigo,
            porcentaje,
            categoria: categoria?.nombre ?? null,
            vence,
          },
          urlTienda: this.urlTienda,
        });
        try {
          await this.correo.enviar({ para: cliente.persona.email!, ...correo });
        } catch {
          // Si el correo no salió, el cliente no queda como contactado ni tiene cupón.
          fallidos.push(nombreDe(cliente));
          continue;
        }
        await this.contactos.save(
          this.contactos.create({
            ejecucion: { id: ejecucion.id },
            cliente: { id: cliente.id },
            fechaContacto,
            fechaReactivacion: null,
            estado: EstadoClienteCampana.Contactado,
            segmento,
            codigoCupon: codigo,
            porcentajeCupon: porcentaje,
            fechaVencimientoCodigo: vence,
            fechaRecordatorio: null,
            categoriaCupon: categoria ? { id: categoria.id } : null,
            ventaCupon: null,
          }),
        );
        delGrupo.set(porcentaje, (delGrupo.get(porcentaje) ?? 0) + 1);
        entregados.set(segmento, delGrupo);
        contactados.set(segmento, (contactados.get(segmento) ?? 0) + 1);
      }

      const total = elegidos.length - fallidos.length;
      const sinCompras = contactados.get(SegmentoCampana.SinCompras) ?? 0;
      const ocasionales = contactados.get(SegmentoCampana.Ocasional) ?? 0;
      const frecuentes = contactados.get(SegmentoCampana.Frecuente) ?? 0;
      this.logger.log(
        `Campaña de reactivación: ${total} clientes contactados, ${fallidos.length} sin enviar.`,
      );
      return {
        ejecucionId: ejecucion.id,
        fechaEjecucion: inicio.toISOString(),
        contactados: total,
        sinCompras,
        ocasionales,
        frecuentes,
        inactivos: ocasionales + frecuentes,
        fallidos,
        mensaje:
          total === 0 && fallidos.length === 0
            ? 'La campaña se ejecutó: ningún cliente cumple hoy las condiciones para recibir el correo.'
            : `La campaña se ejecutó: se les escribió a ${total} ${total === 1 ? 'cliente' : 'clientes'}, cada uno con su cupón` +
              (fallidos.length > 0
                ? `. No se pudo enviar el correo a: ${fallidos.join(', ')}.`
                : '.'),
      };
    } finally {
      this.ejecutando = false;
    }
  }

  private async elegir(campana: CampanaReactivacion, ahora: Date) {
    const clientes = await this.clientes.activosConCorreo();
    const ultimos = await this.contactos
      .createQueryBuilder('contacto')
      .select('contacto.clienteId', 'clienteId')
      .addSelect('MAX(contacto.fechaContacto)', 'ultimo')
      .groupBy('contacto.clienteId')
      .getRawMany<{ clienteId: string; ultimo: Date }>();
    const ids = clientes.map((c) => c.id);
    const [enVentas, enPedidos] = await Promise.all([
      this.ventas.comprasPorCliente(ids),
      this.pedidos.comprasPorCliente(ids),
    ]);
    const compras = new Map(
      ids.map((id) => [id, (enVentas.get(id) ?? 0) + (enPedidos.get(id) ?? 0)]),
    );
    return elegirDestinatarios(
      clientes,
      fechaLocalISO(ahora),
      campana.umbralInactividadDias,
      new Map(ultimos.map((u) => [u.clienteId, new Date(u.ultimo)])),
      ahora,
      compras,
      campana.comprasClienteFrecuente,
    );
  }

  /** Cuántos cupones de cada porcentaje se entregaron en cada grupo, para alternarlos parejo. */
  private async porcentajesEntregados(): Promise<
    Map<SegmentoCampana, Map<number, number>>
  > {
    const filas = await this.contactos
      .createQueryBuilder('contacto')
      .select('contacto.segmento', 'segmento')
      .addSelect('contacto.porcentajeCupon', 'porcentaje')
      .addSelect('COUNT(*)', 'cantidad')
      .where('contacto.porcentajeCupon IS NOT NULL')
      .groupBy('contacto.segmento')
      .addGroupBy('contacto.porcentajeCupon')
      .getRawMany<{
        segmento: SegmentoCampana;
        porcentaje: string;
        cantidad: string;
      }>();
    const entregados = new Map<SegmentoCampana, Map<number, number>>();
    for (const fila of filas) {
      const delGrupo =
        entregados.get(fila.segmento) ?? new Map<number, number>();
      delGrupo.set(Number(fila.porcentaje), Number(fila.cantidad));
      entregados.set(fila.segmento, delGrupo);
    }
    return entregados;
  }

  /** Un código que no tenga ningún otro cupón. */
  private async codigoNuevo(): Promise<string> {
    for (let intento = 0; intento < INTENTOS_CODIGO; intento++) {
      const codigo = generarCodigoCupon();
      if (!(await this.contactos.exists({ where: { codigoCupon: codigo } }))) {
        return codigo;
      }
    }
    throw new ErrorDeNegocio(
      'No se pudo generar el código del cupón. Volvé a intentar.',
      500,
      'ERROR_INTERNO',
    );
  }

  private async reglasDe(
    campanaId: string,
  ): Promise<Map<SegmentoCampana, ReglaCupon>> {
    const reglas = await this.reglas.find({
      where: { campana: { id: campanaId } },
    });
    return new Map(reglas.map((r) => [r.segmento, r]));
  }

  private async guardarReglas(
    manager: EntityManager,
    campanaId: string,
    reglas: GuardarCampanaDto['reglas'],
  ): Promise<void> {
    const repositorio = manager.getRepository(ReglaCupon);
    for (const regla of reglas) {
      const existente = await repositorio.findOne({
        where: { campana: { id: campanaId }, segmento: regla.segmento },
      });
      const datos = {
        porcentajePrincipal: regla.porcentajePrincipal,
        porcentajePrueba: regla.porcentajePrueba,
      };
      if (existente) {
        // Solo se escribe si cambió, para que la auditoría no registre cambios vacíos.
        if (
          existente.porcentajePrincipal !== datos.porcentajePrincipal ||
          existente.porcentajePrueba !== datos.porcentajePrueba
        ) {
          await repositorio.update(existente.id, datos);
        }
      } else {
        await repositorio.insert({
          ...datos,
          segmento: regla.segmento,
          campana: { id: campanaId },
        });
      }
    }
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
