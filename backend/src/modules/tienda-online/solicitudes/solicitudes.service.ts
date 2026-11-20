import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import {
  fechaLocalISO,
  formatearFecha,
  instanteLocal,
  sumarDias,
} from '../../../common/utils/fechas';
import { AlmacenamientoService } from '../../../integraciones/almacenamiento/almacenamiento.service';
import { ProductosService } from '../../inventario-catalogo/productos/productos.service';
import { Cliente, EstadoCliente } from '../../clientes/entities/cliente.entity';
import { ClientesService } from '../../clientes/clientes.service';
import type { Producto } from '../../inventario-catalogo/productos/entities/producto.entity';
import {
  TipoPedido,
  type Cubierta,
} from '../../pedidos-produccion/solicitudes-negocio/entities/solicitud-pedido-online.entity';
import { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import type { ConfiguracionSistema } from '../../reportes-automatizaciones/configuracion/entities/configuracion-sistema.entity';
import { UsuariosService } from '../../seguridad-acceso/empleados/usuarios.service';
import {
  calcularDiasDeRetiro,
  type DiaDeRetiro,
} from '../compras/retiro.calculos';
import type { CrearSolicitudDto } from './dto/crear-solicitud.dto';
import type {
  RevisarArmadoDto,
  RevisionDeArmado,
} from '../../pedidos-produccion/solicitudes-negocio/dto/revisar-armado.dto';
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
} from './dto/respuesta-solicitud.dto';
import {
  aOpciones,
  armarTextos,
  ETIQUETAS_CUBIERTA,
  ETIQUETAS_FORMA,
  ETIQUETAS_TIPO_PEDIDO,
  PASO_DE_PESO_KG,
  PESO_MAXIMO_POR_PISO_KG,
  PESO_MINIMO_POR_PISO_KG,
  pesosPorPiso,
  PRESENTACION_POR_KILO,
  PRODUCTO_DE_CUBIERTA,
} from '../../pedidos-produccion/solicitudes-negocio/solicitudes.opciones';
import {
  calcularLineaDeMesaDulce,
  calcularSena,
  calcularTorta,
  incluyeMesaDulce,
  incluyeTorta,
  MULTIPLO_MESA_DULCE,
  PORCIONES_POR_KILO,
  precioPorUnidad,
  erroresDeArmado,
  sumarSubtotales,
  calcularPrecioTorta,
  tarifaDeCubierta,
  type TarifaDeCubierta,
  validarAnticipacionMaxima,
  calcularPresupuesto,
  desgloseDeTorta,
  type DesgloseDeTorta,
  type Presupuesto,
} from '../../pedidos-produccion/solicitudes-negocio/solicitudes.calculos';

import {
  detectarImagen,
  type ArchivoSubido,
} from '../../../common/utils/imagenes';
import { TipoOpcionTorta } from '../../reportes-automatizaciones/configuracion/entities/opcion-torta.entity';
import { OpcionesTortaService } from '../../reportes-automatizaciones/configuracion/opciones-torta.service';

/** Las opciones para el formulario: el nombre es el valor y la etiqueta. */
const aOpcionesDeNombres = (nombres: string[]) =>
  nombres.map((nombre) => ({ valor: nombre, etiqueta: nombre }));

const MAXIMO_PISOS = 5;

const enDias = (dias: number) => `${dias} ${dias === 1 ? 'día' : 'días'}`;

/**
 * Por qué hay días tachados en el calendario: la anticipación mínima del tipo de pedido y la
 * máxima, con las fechas que quedan para elegir.
 */
export function aclaracionDeFechas(
  tipo: TipoPedido,
  minimaDias: number,
  maximaDias: number,
  desde: string | null,
  hasta: string | null,
): string {
  const pedido = `Un pedido de ${ETIQUETAS_TIPO_PEDIDO[tipo].toLocaleLowerCase('es')}`;
  const plazos = `se encarga con al menos ${enDias(minimaDias)} y hasta ${enDias(maximaDias)} de anticipación`;
  if (!desde || !hasta) {
    return `Los días tachados no se pueden elegir. ${pedido} ${plazos}, y en ese período no hay días en que atendamos.`;
  }
  return `Los días tachados no se pueden elegir. ${pedido} ${plazos}: podés elegir desde el ${formatearFecha(desde)} hasta el ${formatearFecha(hasta)}, en los días en que atendemos.`;
}
const MAXIMO_IMAGENES = 5;
const TAMANO_MAXIMO_IMAGEN_BYTES = 5 * 1024 * 1024;

const precioNoDisponible = () =>
  new ErrorDeNegocio(
    'Por el momento no podemos calcular el precio de la torta. Intentá de nuevo más tarde.',
    503,
    'SERVICIO_NO_DISPONIBLE',
  );

/** Un producto de mesa dulce ya resuelto contra el catálogo. */
export interface LineaResuelta extends ItemEstimado {
  modalidadId: string;
}

/**
 * El precio completo de lo que se arma (torta, mesa dulce o ambas), con lo que se guarda en el
 * pedido. Es el mismo cálculo para la compra en la tienda y para el pedido que se toma en el local.
 */
export interface PresupuestoCompleto {
  vista: EstimacionVista;
  lineas: LineaResuelta[];
  /** El desglose del precio de la torta que se guarda con el pedido; null sin torta. */
  desglose: DesgloseDeTorta | null;
  precios: Presupuesto;
}

export interface Estimacion {
  vista: EstimacionVista;
  /** Lo que se aplicó para el precio de la torta; null sin torta o sin precio de la cubierta. */
  tarifa: TarifaDeCubierta | null;
  lineas: LineaResuelta[];
}

/**
 * El armado de una torta, una mesa dulce o ambas: opciones, fechas de retiro, validaciones,
 * imágenes y precio. Lo usan la compra desde la tienda y el pedido que se toma en el local. Los
 * cálculos que ve el cliente salen siempre de acá.
 */
@Injectable()
export class SolicitudesService {
  constructor(
    private readonly usuarios: UsuariosService,
    private readonly clientes: ClientesService,
    private readonly productos: ProductosService,
    private readonly configuracion: ConfiguracionService,
    private readonly almacenamiento: AlmacenamientoService,
    private readonly opcionesTorta: OpcionesTortaService,
  ) {}

  /** Las opciones del formulario (cubiertas con su precio, formas, sabores, mesa dulce) y sus reglas. */
  async opciones(): Promise<OpcionesDeSolicitud> {
    const [config, mesaDulce, crema, pasta, sabores, rellenos] =
      await Promise.all([
        this.configuracion.obtener(),
        this.productos.listarDeMesaDulce(),
        this.precioPorKilo('Crema'),
        this.precioPorKilo('PastaDeAzucar'),
        this.opcionesTorta.activas(TipoOpcionTorta.Sabor),
        this.opcionesTorta.activas(TipoOpcionTorta.Relleno),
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
      pesosPorPiso: pesosPorPiso(),
      // Los administra el negocio en Parámetros: se ofrecen los activos con receta por kilo.
      sabores: aOpcionesDeNombres(sabores),
      rellenos: aOpcionesDeNombres(rellenos),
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
      textos: armarTextos(config.porcentajeSenaDefecto, config),
    };
  }

  /** Los días y horas de retiro que se pueden elegir según el tipo de pedido (cada uno exige una anticipación). */
  async horariosDeRetiro(tipo: TipoPedido): Promise<HorariosDeSolicitud> {
    const config = await this.configuracion.obtener();
    const anticipacionDias = this.anticipacionDias(tipo, config);
    const dias = await this.diasDeRetiro(anticipacionDias, config);
    const conHorario = dias.filter((d) => d.horas.length > 0);
    const fechaMinima = conHorario[0]?.fecha ?? null;
    const fechaMaxima = conHorario.at(-1)?.fecha ?? null;
    return {
      hoy: fechaLocalISO(),
      fechaMinima,
      fechaMaxima,
      anticipacionDias,
      anticipacionMaximaDias: config.anticipacionMaximaDias,
      aclaracion: aclaracionDeFechas(
        tipo,
        anticipacionDias,
        config.anticipacionMaximaDias,
        fechaMinima,
        fechaMaxima,
      ),
      dias,
    };
  }

  /** Lo que no se puede armar así, para avisarlo mientras el cliente elige los pisos. */
  revisarArmado(datos: RevisarArmadoDto): RevisionDeArmado {
    return { errores: erroresDeArmado(datos.pisos) };
  }

  /** El precio estimado, sin guardar nada: es lo que va viendo el cliente mientras arma la solicitud. */
  async estimar(datos: EstimarSolicitudDto): Promise<EstimacionVista> {
    this.validarCoherencia(datos);
    const config = await this.configuracion.obtener();
    return (await this.calcular(datos, config, true)).vista;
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

  private async clienteActivo(usuarioId: string): Promise<Cliente> {
    const usuario = await this.usuarios.buscarPorId(usuarioId);
    const cliente = usuario
      ? await this.clientes.buscarPorPersonaId(usuario.persona.id)
      : null;
    if (!usuario || !cliente) {
      throw new ErrorDeNegocio(
        'Solo los clientes pueden hacer pedidos.',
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

  /** Los días que se ofrecen: desde la anticipación mínima del tipo hasta la máxima. */
  private async diasDeRetiro(
    anticipacionDias: number,
    config: ConfiguracionSistema,
  ): Promise<DiaDeRetiro[]> {
    const ahora = new Date();
    const [tramos, periodos] = await Promise.all([
      this.configuracion.horariosDeAtencion(),
      this.configuracion.periodosNoLaborablesDesde(fechaLocalISO(ahora)),
    ]);
    return calcularDiasDeRetiro(tramos, periodos, ahora, {
      anticipacionDias,
      cantidadDeDias: Math.max(
        0,
        config.anticipacionMaximaDias - anticipacionDias + 1,
      ),
    });
  }

  /**
   * El día y la hora elegidos tienen que ser de los que se ofrecen: se vuelve a calcular acá.
   * También lo usa el pedido que se toma en el local, con las mismas reglas.
   */
  async validarRetiro(
    datos: Pick<CrearSolicitudDto, 'tipoPedido' | 'fecha' | 'hora'>,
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
    validarAnticipacionMaxima(
      datos.fecha,
      fechaLocalISO(),
      config.anticipacionMaximaDias,
    );
    const dias = await this.diasDeRetiro(anticipacionDias, config);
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
  validarCoherencia(datos: EstimarSolicitudDto): void {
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
  validarImagenes(imagenes: string[], clienteId: string): string[] {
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

  /**
   * El precio de la torta (peso, monto fijo y mano de obra según la cubierta) y el de la mesa
   * dulce, con cada línea resuelta contra el catálogo.
   */
  async calcular(
    datos: EstimarSolicitudDto,
    config: ConfiguracionSistema,
    exigirPrecio: boolean,
  ): Promise<Estimacion> {
    const conTorta = incluyeTorta(datos.tipoPedido);
    const porcentajeSena = config.porcentajeSenaDefecto;
    let tarifa: TarifaDeCubierta | null = null;
    if (conTorta && datos.cubierta) {
      tarifa = await this.tarifa(datos.cubierta, config);
      if (tarifa === null && exigirPrecio) throw precioNoDisponible();
    }
    const lineas = incluyeMesaDulce(datos.tipoPedido)
      ? await this.resolverMesaDulce(datos.items ?? [])
      : [];
    return {
      vista: this.armarEstimacion(
        (datos.pisos ?? []).map((p) => p.pesoKg),
        tarifa,
        lineas,
        conTorta,
        porcentajeSena,
      ),
      tarifa,
      lineas,
    };
  }

  /** El precio completo, con la seña y el saldo: exige que el precio de la cubierta esté cargado. */
  async presupuesto(
    datos: EstimarSolicitudDto,
    config: ConfiguracionSistema,
  ): Promise<PresupuestoCompleto> {
    this.validarCoherencia(datos);
    const { vista, lineas, tarifa } = await this.calcular(datos, config, true);
    // El precio de la torta lo calcula el sistema con la tarifa de la cubierta.
    const desglose =
      tarifa && vista.precioBaseTorta !== null
        ? desgloseDeTorta(vista.pesoTotalKg, tarifa)
        : null;
    const precios = calcularPresupuesto({
      precioBaseTorta: vista.precioBaseTorta,
      costos: desglose
        ? {
            montoFijo: desglose.montoFijoCubiertaAplicado,
            horasManoObra: desglose.horasManoObra,
          }
        : null,
      valorHora: config.costoManoObraHora,
      subtotalMesaDulce: vista.subtotalMesaDulce,
      porcentajeSena: config.porcentajeSenaDefecto,
    });
    return { vista, lineas, desglose, precios };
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
    tarifa: TarifaDeCubierta | null,
    lineas: ItemEstimado[],
    conTorta: boolean,
    porcentajeSena: number,
  ): EstimacionVista {
    const torta = calcularTorta(pesosPorPiso, tarifa?.precioPorKilo ?? 0);
    const precio =
      conTorta && tarifa
        ? calcularPrecioTorta(torta.pesoTotalKg, tarifa)
        : null;
    const subtotalMesaDulce =
      lineas.length > 0 ? sumarSubtotales(lineas) : null;
    const hayTotal = !conTorta || precio !== null;
    const total = hayTotal
      ? sumarSubtotales([
          { subtotal: precio?.total ?? 0 },
          { subtotal: subtotalMesaDulce ?? 0 },
        ])
      : null;
    const sena = total === null ? null : calcularSena(total, porcentajeSena);
    return {
      pisos: torta.pisos.map(({ numeroPiso, porciones }) => ({
        numeroPiso,
        porciones,
      })),
      pesoTotalKg: torta.pesoTotalKg,
      porcionesTotales: torta.porcionesTotales,
      precioBaseTorta: precio?.precioBase ?? null,
      agregadosTorta: precio
        ? {
            montoFijoCubierta: precio.montoFijoCubierta,
            horasManoObra: precio.horasManoObra,
            manoObra: precio.manoObra,
          }
        : null,
      totalTorta: precio?.total ?? null,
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
      senaEstimada: sena,
      saldoEstimado:
        total === null || sena === null
          ? null
          : sumarSubtotales([{ subtotal: total }, { subtotal: -sena }]),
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

  /** La tarifa vigente de una cubierta; null si el negocio todavía no cargó el precio del kilo. */
  async tarifa(
    cubierta: Cubierta,
    config: ConfiguracionSistema,
  ): Promise<TarifaDeCubierta | null> {
    const precio = await this.precioPorKilo(cubierta);
    return precio === null ? null : tarifaDeCubierta(cubierta, precio, config);
  }
}
