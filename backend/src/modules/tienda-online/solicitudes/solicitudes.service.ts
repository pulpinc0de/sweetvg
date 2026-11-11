import { randomUUID } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import {
  fechaLocalISO,
  instanteLocal,
  sumarDias,
} from '../../../common/utils/fechas';
import { AlmacenamientoService } from '../../../integraciones/almacenamiento/almacenamiento.service';
import { ProductosService } from '../../inventario-catalogo/productos/productos.service';
import { Cliente, EstadoCliente } from '../../clientes/entities/cliente.entity';
import { ClientesService } from '../../clientes/clientes.service';
import type { Producto } from '../../inventario-catalogo/productos/entities/producto.entity';
import {
  FormaTorta,
  RellenoTorta,
  SaborTorta,
} from '../../pedidos-produccion/pedidos/entities/piso-torta.entity';
import type { PisoTorta } from '../../pedidos-produccion/pedidos/entities/piso-torta.entity';
import {
  TipoPedido,
  type Cubierta,
  type SolicitudPedidoOnline,
} from '../../pedidos-produccion/solicitudes-negocio/entities/solicitud-pedido-online.entity';
import {
  SolicitudesNegocioService,
  type DatosDeSolicitud,
} from '../../pedidos-produccion/solicitudes-negocio/solicitudes-negocio.service';
import { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import type { ConfiguracionSistema } from '../../reportes-automatizaciones/configuracion/entities/configuracion-sistema.entity';
import { UsuariosService } from '../../seguridad-acceso/empleados/usuarios.service';
import {
  calcularDiasDeRetiro,
  type DiaDeRetiro,
} from '../compras/retiro.calculos';
import type { CrearSolicitudDto } from './dto/crear-solicitud.dto';
import type {
  EstimarSolicitudDto,
  ItemMesaDulceDto,
} from './dto/estimar-solicitud.dto';
import type {
  EstimacionVista,
  HorariosDeSolicitud,
  ImagenVista,
  ItemEstimado,
  OpcionesDeSolicitud,
  SolicitudVista,
} from './dto/respuesta-solicitud.dto';
import {
  aOpciones,
  armarTextos,
  ETIQUETAS_CUBIERTA,
  ETIQUETAS_FORMA,
  ETIQUETAS_RELLENO,
  ETIQUETAS_SABOR,
  ETIQUETAS_TAMANO,
  ETIQUETAS_TIPO_PEDIDO,
  PASO_DE_PESO_KG,
  PESO_MAXIMO_POR_PISO_KG,
  PESO_MINIMO_POR_PISO_KG,
  pesosPorPiso,
  PRESENTACION_POR_KILO,
  PRODUCTO_DE_CUBIERTA,
} from './solicitudes.opciones';
import {
  calcularLineaDeMesaDulce,
  calcularSena,
  calcularTorta,
  fechaLimiteDeRespuesta,
  incluyeMesaDulce,
  incluyeTorta,
  MULTIPLO_MESA_DULCE,
  porcionesDePeso,
  PORCIONES_POR_KILO,
  precioPorUnidad,
  sumarSubtotales,
} from './solicitudes.calculos';

import { detectarImagen, type ArchivoSubido } from './solicitudes.imagenes';

const MAXIMO_PISOS = 5;
const MAXIMO_IMAGENES = 5;
const TAMANO_MAXIMO_IMAGEN_BYTES = 5 * 1024 * 1024;
/** Cuántos días se ofrecen en el calendario a partir del primero posible. */
const DIAS_A_OFRECER_EN_SOLICITUDES = 120;

const solicitudNoEncontrada = () =>
  new ErrorDeNegocio('No encontramos esa solicitud.', 404, 'NO_ENCONTRADO');

const precioNoDisponible = () =>
  new ErrorDeNegocio(
    'Por el momento no podemos calcular el precio de la torta. Intentá de nuevo más tarde.',
    503,
    'SERVICIO_NO_DISPONIBLE',
  );

/** Un producto de mesa dulce ya resuelto contra el catálogo. */
interface LineaResuelta extends ItemEstimado {
  modalidadId: string;
}

interface Estimacion {
  vista: EstimacionVista;
  precioPorKilo: number | null;
  lineas: LineaResuelta[];
}

/**
 * Solicitud de torta, mesa dulce o ambas desde la tienda online. Valida todo, calcula el precio
 * estimado y guarda la solicitud en estado "Pendiente": todavía no es un pedido, el negocio la
 * revisa. Los cálculos que ve el cliente salen siempre de acá.
 */
@Injectable()
export class SolicitudesService {
  private readonly logger = new Logger(SolicitudesService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly usuarios: UsuariosService,
    private readonly clientes: ClientesService,
    private readonly productos: ProductosService,
    private readonly configuracion: ConfiguracionService,
    private readonly negocio: SolicitudesNegocioService,
    private readonly almacenamiento: AlmacenamientoService,
  ) {}

  /** Las opciones del formulario (cubiertas con su precio, formas, sabores, mesa dulce) y sus reglas. */
  async opciones(): Promise<OpcionesDeSolicitud> {
    const [config, mesaDulce, crema, pasta] = await Promise.all([
      this.configuracion.obtener(),
      this.productos.listarDeMesaDulce(),
      this.precioPorKilo('Crema'),
      this.precioPorKilo('PastaDeAzucar'),
    ]);
    const precios: Record<Cubierta, number | null> = {
      Crema: crema,
      PastaDeAzucar: pasta,
    };
    return {
      tipos: aOpciones(ETIQUETAS_TIPO_PEDIDO).map((tipo) => ({
        ...tipo,
        incluyeTorta: incluyeTorta(tipo.valor),
        incluyeMesaDulce: incluyeMesaDulce(tipo.valor),
        anticipacionDias: this.anticipacionDias(tipo.valor, config),
      })),
      cubiertas: aOpciones(ETIQUETAS_CUBIERTA).map((cubierta) => ({
        ...cubierta,
        precioPorKilo: precios[cubierta.valor],
      })),
      formas: aOpciones(ETIQUETAS_FORMA),
      tamanos: aOpciones(ETIQUETAS_TAMANO),
      pesosPorPiso: pesosPorPiso(),
      sabores: aOpciones(ETIQUETAS_SABOR),
      rellenos: aOpciones(ETIQUETAS_RELLENO),
      mesaDulce: mesaDulce.map((producto) => {
        const docena = producto.modalidades[0];
        return {
          productoId: producto.id,
          nombre: producto.nombre,
          descripcion: producto.descripcion,
          imagen: producto.imagenes[0] ?? null,
          precioDocena: docena.precioVenta,
          precioUnidad: precioPorUnidad(
            docena.precioVenta,
            docena.unidadesBase,
          ),
        };
      }),
      reglas: {
        maximoPisos: MAXIMO_PISOS,
        pesoMinimoPorPisoKg: PESO_MINIMO_POR_PISO_KG,
        pesoMaximoPorPisoKg: PESO_MAXIMO_POR_PISO_KG,
        pasoDePesoKg: PASO_DE_PESO_KG,
        porcionesPorKilo: PORCIONES_POR_KILO,
        cantidadMinimaMesaDulce: MULTIPLO_MESA_DULCE,
        multiploMesaDulce: MULTIPLO_MESA_DULCE,
        maximoImagenes: MAXIMO_IMAGENES,
        tamanoMaximoImagenBytes: TAMANO_MAXIMO_IMAGEN_BYTES,
        plazoRespuestaDias: config.plazoRespuestaDias,
        porcentajeSena: config.porcentajeSenaDefecto,
      },
      textos: armarTextos(
        config.plazoRespuestaDias,
        config.porcentajeSenaDefecto,
      ),
    };
  }

  /** Los días y horas de retiro que se pueden elegir según el tipo de pedido (cada uno exige una anticipación). */
  async horariosDeRetiro(tipo: TipoPedido): Promise<HorariosDeSolicitud> {
    const config = await this.configuracion.obtener();
    const anticipacionDias = this.anticipacionDias(tipo, config);
    const dias = await this.diasDeRetiro(anticipacionDias);
    return {
      hoy: fechaLocalISO(),
      fechaMinima: dias.find((d) => d.horas.length > 0)?.fecha ?? null,
      anticipacionDias,
      dias,
    };
  }

  /** El precio estimado, sin guardar nada: es lo que va viendo el cliente mientras arma la solicitud. */
  async estimar(datos: EstimarSolicitudDto): Promise<EstimacionVista> {
    this.validarCoherencia(datos);
    const config = await this.configuracion.obtener();
    return (await this.calcular(datos, config.porcentajeSenaDefecto, true))
      .vista;
  }

  async crear(
    usuarioId: string,
    datos: CrearSolicitudDto,
  ): Promise<SolicitudVista> {
    const cliente = await this.clienteActivo(usuarioId);
    this.validarCoherencia(datos);
    if (datos.tipoPedido === TipoPedido.MesaDulce && !datos.aceptaTerminos) {
      throw new ErrorDeCampo(
        'aceptaTerminos',
        'Tenés que aceptar los términos y condiciones para enviar la solicitud.',
      );
    }
    const config = await this.configuracion.obtener();
    const imagenes = this.validarImagenes(datos.imagenes ?? [], cliente.id);
    const fechaRetiro = await this.validarRetiro(datos, config);
    const estimacion = await this.calcular(
      datos,
      config.porcentajeSenaDefecto,
      true,
    );

    const ahora = new Date();
    const aTexto = (texto?: string) => (texto ? texto : null);
    const registro: DatosDeSolicitud = {
      clienteId: cliente.id,
      tipoPedido: datos.tipoPedido,
      cubierta: incluyeTorta(datos.tipoPedido)
        ? (datos.cubierta ?? null)
        : null,
      tematica: aTexto(datos.tematica),
      dedicatoria: incluyeTorta(datos.tipoPedido)
        ? aTexto(datos.dedicatoria)
        : null,
      fechaSolicitud: ahora,
      fechaRetiroSolicitada: fechaRetiro,
      fechaLimiteRespuesta: fechaLimiteDeRespuesta(
        ahora,
        config.plazoRespuestaDias,
      ),
      imagenesReferencia: imagenes,
      pisos: (datos.pisos ?? []).map((piso, indice) => ({
        numeroPiso: indice + 1,
        forma: piso.forma,
        formaPersonalizada:
          piso.forma === FormaTorta.Otra
            ? aTexto(piso.formaPersonalizada)
            : null,
        tamano: piso.tamano,
        pesoKg: piso.pesoKg,
        sabor: piso.sabor,
        saborPersonalizado:
          piso.sabor === SaborTorta.Otro
            ? aTexto(piso.saborPersonalizado)
            : null,
        relleno: piso.relleno,
        rellenoPersonalizado:
          piso.relleno === RellenoTorta.Otro
            ? aTexto(piso.rellenoPersonalizado)
            : null,
      })),
      items: estimacion.lineas.map((linea) => ({
        productoId: linea.productoId,
        modalidadId: linea.modalidadId,
        cantidad: linea.cantidad,
        precioUnitarioVigente: linea.precioUnitario,
      })),
    };

    const guardada = await this.dataSource.transaction(async (manager) => {
      await this.negocio.bloquearAlCliente(manager, cliente.id);
      const activas = await this.negocio.contarActivasDelCliente(
        manager,
        cliente.id,
      );
      if (activas >= config.limitePedidosPorCliente) {
        throw new ErrorDeNegocio(
          'Ya tenés un pedido personalizado en curso. Esperá a que se resuelva alguno de tus pedidos o solicitudes vigentes para enviar otra.',
          409,
        );
      }
      return this.negocio.registrar(manager, registro);
    });
    return this.armarVista(
      guardada,
      estimacion.precioPorKilo,
      config.porcentajeSenaDefecto,
    );
  }

  /** Las solicitudes del cliente, de la más reciente a la más antigua. */
  async listarPropias(usuarioId: string): Promise<SolicitudVista[]> {
    const cliente = await this.clienteActivo(usuarioId);
    const [solicitudes, config] = await Promise.all([
      this.negocio.listarDelCliente(cliente.id),
      this.configuracion.obtener(),
    ]);
    const precios = await this.preciosVigentes();
    return solicitudes.map((s) =>
      this.armarVista(
        s,
        s.cubierta ? precios[s.cubierta] : null,
        config.porcentajeSenaDefecto,
      ),
    );
  }

  async verPropia(usuarioId: string, id: string): Promise<SolicitudVista> {
    const cliente = await this.clienteActivo(usuarioId);
    const solicitud = await this.negocio.buscarDelCliente(id, cliente.id);
    if (!solicitud) throw solicitudNoEncontrada();
    const config = await this.configuracion.obtener();
    const vista = this.armarVista(
      solicitud,
      solicitud.cubierta ? await this.precioPorKilo(solicitud.cubierta) : null,
      config.porcentajeSenaDefecto,
    );
    return {
      ...vista,
      imagenes: await this.firmarImagenes(solicitud.imagenesReferencia),
    };
  }

  /**
   * Guarda una imagen de referencia (de a una, para que si una falla no se frene el resto del
   * formulario) y devuelve su ruta, que después se adjunta a la solicitud, y una dirección para
   * verla. El formato se verifica por el contenido del archivo.
   */
  async subirImagen(
    usuarioId: string,
    archivo: ArchivoSubido | undefined,
  ): Promise<ImagenVista> {
    const cliente = await this.clienteActivo(usuarioId);
    if (!archivo || archivo.size === 0) {
      throw new ErrorDeCampo('imagen', 'Elegí una imagen para adjuntar.');
    }
    if (archivo.size > TAMANO_MAXIMO_IMAGEN_BYTES) {
      throw new ErrorDeCampo(
        'imagen',
        'La imagen supera los 5 MB. Elegí una más liviana.',
      );
    }
    const tipo = detectarImagen(archivo.buffer);
    if (!tipo) {
      throw new ErrorDeCampo(
        'imagen',
        'Solo se aceptan imágenes en formato JPG, PNG o WebP.',
      );
    }
    // El nombre lo pone el servidor: el que trae el archivo no se usa para nada.
    const ruta = `solicitudes/${cliente.id}/${randomUUID()}.${tipo.extension}`;
    await this.almacenamiento.guardar(ruta, archivo.buffer, tipo.tipoContenido);
    return { ruta, url: await this.almacenamiento.urlFirmada(ruta) };
  }

  /** Las direcciones para ver las imágenes. Si el almacenamiento falla, la solicitud se muestra igual, sin imágenes. */
  private async firmarImagenes(rutas: string[]): Promise<ImagenVista[]> {
    const firmadas = await Promise.allSettled(
      rutas.map(async (ruta) => ({
        ruta,
        url: await this.almacenamiento.urlFirmada(ruta),
      })),
    );
    const imagenes: ImagenVista[] = [];
    for (const firmada of firmadas) {
      if (firmada.status === 'fulfilled') imagenes.push(firmada.value);
      else this.logger.warn('No se pudo firmar una imagen de referencia.');
    }
    return imagenes;
  }

  private async clienteActivo(usuarioId: string): Promise<Cliente> {
    const usuario = await this.usuarios.buscarPorId(usuarioId);
    const cliente = usuario
      ? await this.clientes.buscarPorPersonaId(usuario.persona.id)
      : null;
    if (!usuario || !cliente) {
      throw new ErrorDeNegocio(
        'Solo los clientes pueden hacer solicitudes.',
        403,
        'SIN_PERMISO',
      );
    }
    if (cliente.estado !== EstadoCliente.Activo) {
      throw new ErrorDeNegocio('Tu cuenta no está activa.', 403, 'SIN_PERMISO');
    }
    return cliente;
  }

  private anticipacionDias(
    tipo: TipoPedido,
    config: ConfiguracionSistema,
  ): number {
    if (tipo === TipoPedido.Torta) return config.anticipacionMinimaTortaDias;
    if (tipo === TipoPedido.MesaDulce) {
      return config.anticipacionMinimaMesaDulceDias;
    }
    return config.anticipacionMinimaTortaMesaDulceDias;
  }

  private async diasDeRetiro(anticipacionDias: number): Promise<DiaDeRetiro[]> {
    const ahora = new Date();
    const [tramos, periodos] = await Promise.all([
      this.configuracion.horariosDeAtencion(),
      this.configuracion.periodosNoLaborablesDesde(fechaLocalISO(ahora)),
    ]);
    return calcularDiasDeRetiro(tramos, periodos, ahora, {
      anticipacionDias,
      cantidadDeDias: DIAS_A_OFRECER_EN_SOLICITUDES,
    });
  }

  /** El día y la hora elegidos tienen que ser de los que se ofrecen: se vuelve a calcular acá. */
  private async validarRetiro(
    datos: CrearSolicitudDto,
    config: ConfiguracionSistema,
  ): Promise<Date> {
    const anticipacionDias = this.anticipacionDias(datos.tipoPedido, config);
    if (datos.fecha < sumarDias(fechaLocalISO(), anticipacionDias)) {
      throw new ErrorDeCampo(
        'fecha',
        datos.tipoPedido === TipoPedido.MesaDulce
          ? 'La fecha seleccionada no cumple con el tiempo mínimo de anticipación requerido para una mesa dulce.'
          : 'La fecha seleccionada no cumple con el tiempo mínimo de anticipación requerido.',
      );
    }
    const dias = await this.diasDeRetiro(anticipacionDias);
    const dia = dias.find((d) => d.fecha === datos.fecha && d.horas.length > 0);
    if (!dia) {
      throw new ErrorDeCampo(
        'fecha',
        'Elegí un día en que atendemos, dentro de las fechas que se ofrecen.',
      );
    }
    if (!dia.horas.includes(datos.hora)) {
      throw new ErrorDeCampo(
        'hora',
        'Elegí una hora dentro de nuestro horario de atención.',
      );
    }
    return instanteLocal(datos.fecha, datos.hora);
  }

  /** Cada tipo de pedido lleva lo suyo: una torta sola no lleva mesa dulce y al revés. */
  private validarCoherencia(datos: EstimarSolicitudDto): void {
    if (!incluyeMesaDulce(datos.tipoPedido) && datos.items?.length) {
      throw new ErrorDeCampo(
        'items',
        'Una solicitud de solo torta no lleva mesa dulce.',
      );
    }
    if (
      !incluyeTorta(datos.tipoPedido) &&
      (datos.pisos?.length || datos.cubierta)
    ) {
      throw new ErrorDeCampo(
        'pisos',
        'Una solicitud de solo mesa dulce no lleva torta.',
      );
    }
  }

  /** Las imágenes tienen que ser de este cliente y estar bien formadas; no se aceptan rutas ajenas. */
  private validarImagenes(imagenes: string[], clienteId: string): string[] {
    const prefijo = `solicitudes/${clienteId}/`;
    const validas = imagenes.every(
      (ruta) =>
        ruta.startsWith(prefijo) &&
        !ruta.includes('..') &&
        ruta.length > prefijo.length,
    );
    if (!validas || new Set(imagenes).size !== imagenes.length) {
      throw new ErrorDeCampo(
        'imagenes',
        'Alguna de las imágenes adjuntas no es válida. Volvé a subirla.',
      );
    }
    return imagenes;
  }

  private async calcular(
    datos: EstimarSolicitudDto,
    porcentajeSena: number,
    exigirPrecio: boolean,
  ): Promise<Estimacion> {
    const conTorta = incluyeTorta(datos.tipoPedido);
    let precioPorKilo: number | null = null;
    if (conTorta && datos.cubierta) {
      precioPorKilo = await this.precioPorKilo(datos.cubierta);
      if (precioPorKilo === null && exigirPrecio) throw precioNoDisponible();
    }
    const lineas = incluyeMesaDulce(datos.tipoPedido)
      ? await this.resolverMesaDulce(datos.items ?? [])
      : [];
    return {
      vista: this.armarEstimacion(
        (datos.pisos ?? []).map((p) => p.pesoKg),
        precioPorKilo,
        lineas,
        conTorta,
        porcentajeSena,
      ),
      precioPorKilo,
      lineas,
    };
  }

  /** Cruza lo pedido con los productos de mesa dulce que hoy se ofrecen y calcula cada línea. */
  private async resolverMesaDulce(
    items: ItemMesaDulceDto[],
  ): Promise<LineaResuelta[]> {
    if (new Set(items.map((i) => i.productoId)).size !== items.length) {
      throw new ErrorDeCampo(
        'items',
        'Cada producto puede aparecer una sola vez.',
      );
    }
    const ofrecidos = new Map<string, Producto>(
      (await this.productos.listarDeMesaDulce()).map((p) => [p.id, p]),
    );
    const lineas = items.map((item) => {
      const producto = ofrecidos.get(item.productoId);
      if (!producto) {
        throw new ErrorDeCampo(
          'items',
          'Alguno de los productos elegidos ya no está disponible para mesa dulce.',
        );
      }
      const presentacion = producto.modalidades[0];
      const unidad = precioPorUnidad(
        presentacion.precioVenta,
        presentacion.unidadesBase,
      );
      return {
        productoId: producto.id,
        modalidadId: presentacion.id,
        nombre: producto.nombre,
        ...calcularLineaDeMesaDulce(item.cantidad, unidad),
      };
    });
    return lineas.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }

  private armarEstimacion(
    pesosPorPiso: number[],
    precioPorKilo: number | null,
    lineas: ItemEstimado[],
    conTorta: boolean,
    porcentajeSena: number,
  ): EstimacionVista {
    const torta = calcularTorta(pesosPorPiso, precioPorKilo ?? 0);
    const precioBase =
      conTorta && precioPorKilo !== null ? torta.precioBase : null;
    const subtotalMesaDulce =
      lineas.length > 0 ? sumarSubtotales(lineas) : null;
    const hayTotal = !conTorta || precioBase !== null;
    const total = hayTotal
      ? sumarSubtotales([
          { subtotal: precioBase ?? 0 },
          { subtotal: subtotalMesaDulce ?? 0 },
        ])
      : null;
    return {
      pisos: torta.pisos.map(({ numeroPiso, porciones }) => ({
        numeroPiso,
        porciones,
      })),
      pesoTotalKg: torta.pesoTotalKg,
      porcionesTotales: torta.porcionesTotales,
      precioBaseTorta: precioBase,
      items: lineas.map(
        ({ productoId, nombre, cantidad, precioUnitario, subtotal }) => ({
          productoId,
          nombre,
          cantidad,
          precioUnitario,
          subtotal,
        }),
      ),
      subtotalMesaDulce,
      totalEstimado: total,
      senaEstimada: total === null ? null : calcularSena(total, porcentajeSena),
    };
  }

  /** El precio vigente del kilo de una cubierta; null si el negocio todavía no lo cargó. */
  private async precioPorKilo(cubierta: Cubierta): Promise<number | null> {
    const presentacion = await this.productos.buscarPresentacionPorNombre(
      PRODUCTO_DE_CUBIERTA[cubierta],
      PRESENTACION_POR_KILO,
    );
    return presentacion?.precioVenta ?? null;
  }

  private async preciosVigentes(): Promise<Record<Cubierta, number | null>> {
    const [Crema, PastaDeAzucar] = await Promise.all([
      this.precioPorKilo('Crema'),
      this.precioPorKilo('PastaDeAzucar'),
    ]);
    return { Crema, PastaDeAzucar };
  }

  private armarVista(
    solicitud: SolicitudPedidoOnline,
    precioPorKilo: number | null,
    porcentajeSena: number,
  ): SolicitudVista {
    const pisos = [...solicitud.pisos].sort(
      (a, b) => a.numeroPiso - b.numeroPiso,
    );
    const estimacion = this.armarEstimacion(
      pisos.map((p) => p.pesoKg),
      precioPorKilo,
      solicitud.items.map((item) => ({
        productoId: item.producto.id,
        nombre: item.producto.nombre,
        ...calcularLineaDeMesaDulce(item.cantidad, item.precioUnitarioVigente),
      })),
      incluyeTorta(solicitud.tipoPedido),
      porcentajeSena,
    );
    return {
      id: solicitud.id,
      numeroSolicitud: solicitud.numeroSolicitud,
      tipoPedido: solicitud.tipoPedido,
      tipoPedidoEtiqueta: ETIQUETAS_TIPO_PEDIDO[solicitud.tipoPedido],
      estado: solicitud.estado,
      fechaSolicitud: solicitud.fechaSolicitud,
      fechaRetiroSolicitada: solicitud.fechaRetiroSolicitada,
      fechaLimiteRespuesta: solicitud.fechaLimiteRespuesta,
      cubierta: solicitud.cubierta
        ? ETIQUETAS_CUBIERTA[solicitud.cubierta]
        : null,
      tematica: solicitud.tematica,
      dedicatoria: solicitud.dedicatoria,
      cantidadImagenes: solicitud.imagenesReferencia.length,
      imagenes: [],
      pisos: pisos.map((piso) => this.armarPiso(piso)),
      estimacion,
      motivoRechazo: solicitud.motivoRechazo,
      mensajeRechazo: solicitud.mensajeRechazo,
    };
  }

  private armarPiso(piso: PisoTorta) {
    return {
      numeroPiso: piso.numeroPiso,
      forma:
        piso.forma === FormaTorta.Otra && piso.formaPersonalizada
          ? piso.formaPersonalizada
          : ETIQUETAS_FORMA[piso.forma],
      // Una solicitud anterior pudo guardar el tamaño como texto libre: se muestra tal cual.
      tamano: ETIQUETAS_TAMANO[piso.tamano] ?? piso.tamano,
      pesoKg: piso.pesoKg,
      porciones: porcionesDePeso(piso.pesoKg),
      sabor:
        piso.sabor === SaborTorta.Otro && piso.saborPersonalizado
          ? piso.saborPersonalizado
          : ETIQUETAS_SABOR[piso.sabor],
      relleno:
        piso.relleno === RellenoTorta.Otro && piso.rellenoPersonalizado
          ? piso.rellenoPersonalizado
          : ETIQUETAS_RELLENO[piso.relleno],
    };
  }
}
