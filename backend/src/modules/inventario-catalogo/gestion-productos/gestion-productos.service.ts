import { Injectable, OnModuleInit } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import {
  ErrorDeCampo,
  ErrorDeCampos,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import {
  LIMITE_POR_DEFECTO,
  type Pagina,
} from '../../../common/utils/paginacion';
import { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import { AvisosDePrecioInsumo } from '../insumos/avisos-precio-insumo';
import { InsumosService } from '../insumos/insumos.service';
import { LotesService } from '../insumos/lotes.service';
import { MotivoPrecioProducto } from '../precios/entities/historial-precio-producto.entity';
import { PreciosService } from '../precios/precios.service';
import type { ModalidadProducto } from '../productos/entities/modalidad-producto.entity';
import {
  type Producto,
  TipoProducto,
} from '../productos/entities/producto.entity';
import { ProductosService } from '../productos/productos.service';
import { unidadesCompatibles } from '../recetas/conversiones';
import type { DetalleReceta } from '../recetas/entities/detalle-receta.entity';
import { RecetasService } from '../recetas/recetas.service';
import {
  aCostear,
  CostosProductoService,
  type LineaACostear,
  type ProductoACostear,
} from './costos-producto.service';
import { EstadoProductosService } from './estado-productos.service';
import {
  ImagenesProductoService,
  MAXIMO_IMAGENES,
} from './imagenes-producto.service';
import type { BuscarProductosDto } from './dto/buscar-productos.dto';
import type {
  DefinicionProductoDto,
  InsumoDeEscalaDto,
} from './dto/definicion-producto.dto';
import type {
  CostosCalculados,
  InsumoDeEscalaFicha,
  OpcionesDeProducto,
  ProductoFicha,
  ProductoGuardado,
  ProductoResumen,
} from './dto/respuesta-producto.dto';
import {
  type ContextoDeValidacion,
  validarDefinicion,
} from './validar-definicion';

const productoNoEncontrado = () =>
  new ErrorDeNegocio('No encontramos el producto.', 404, 'NO_ENCONTRADO');

/** Cuántos insumos y productos se ofrecen como máximo en los desplegables del formulario. */
const MAXIMO_OPCIONES = 1000;

/**
 * Registrar, buscar, consultar y modificar productos del catálogo, con su receta o sus
 * componentes, sus presentaciones y su estructura de costos. Cada cambio de costo o de precio
 * queda en el historial de precios de cada presentación.
 */
@Injectable()
export class GestionProductosService implements OnModuleInit {
  constructor(
    private readonly dataSource: DataSource,
    private readonly productos: ProductosService,
    private readonly recetas: RecetasService,
    private readonly insumos: InsumosService,
    private readonly lotes: LotesService,
    private readonly precios: PreciosService,
    private readonly costos: CostosProductoService,
    private readonly configuracion: ConfiguracionService,
    private readonly avisosDePrecio: AvisosDePrecioInsumo,
    private readonly estado: EstadoProductosService,
    private readonly imagenes: ImagenesProductoService,
  ) {}

  /** Cuando cambia el precio de un insumo, se registra el nuevo costo de los productos que lo usan. */
  onModuleInit(): void {
    this.avisosDePrecio.suscribir((insumoId) =>
      this.registrarCambioDeCosto(insumoId),
    );
  }

  async opciones(): Promise<OpcionesDeProducto> {
    const [categorias, { filas: insumos }, unidades, componibles, config] =
      await Promise.all([
        this.productos.listarCategorias(),
        this.insumos.buscar({
          activo: true,
          pagina: 1,
          limite: MAXIMO_OPCIONES,
        }),
        this.insumos.listarUnidades(),
        this.productos.listarElaboradosActivos(),
        this.configuracion.obtener(),
      ]);
    const precios = await this.lotes.precioVigentePorInsumo(
      insumos.map((i) => i.id),
    );
    const porSigla = new Map(unidades.map((u) => [u.sigla, u]));
    return {
      categorias: categorias.map((c) => ({ id: c.id, nombre: c.nombre })),
      insumos: insumos.map((i) => ({
        id: i.id,
        nombre: i.nombre,
        unidad: { id: i.unidadMedida.id, sigla: i.unidadMedida.sigla },
        unidadesPermitidas: unidadesCompatibles(i.unidadMedida.sigla)
          .map((s) => porSigla.get(s))
          .filter((u) => u !== undefined)
          .map((u) => ({ id: u.id, sigla: u.sigla })),
        precioVigente: precios.get(i.id) ?? null,
      })),
      productosParaComponer: componibles.map((p) => ({
        id: p.id,
        nombre: p.nombre,
        unidadBase: p.unidadBase,
      })),
      costoManoObraHora: config.costoManoObraHora,
      escalaMaximaMesaDulcePorDefecto: 60,
    };
  }

  /** El cálculo de costos en vivo mientras se carga el formulario. No guarda nada. */
  async calcular(definicion: DefinicionProductoDto): Promise<CostosCalculados> {
    return this.costos.calcular(await this.aCostearDesdeFormulario(definicion));
  }

  async registrar(
    definicion: DefinicionProductoDto,
    usuarioId: string,
  ): Promise<ProductoGuardado> {
    await this.validar(definicion);
    const costos = await this.exigirCostos(definicion);
    const categoria = await this.productos.buscarCategoria(
      definicion.categoriaId,
    );

    const id = await this.dataSource.transaction(async (manager) => {
      const producto = await this.productos.guardarProducto(manager, {
        ...datosDelProducto(definicion),
        categoria: categoria!,
        activo: true,
      });
      await this.guardarEstructura(manager, producto, definicion);
      await this.guardarPresentaciones(
        manager,
        producto,
        definicion,
        costos,
        MotivoPrecioProducto.Alta,
        usuarioId,
      );
      return producto.id;
    });
    return { ...(await this.ficha(id)), advertencias: costos.advertencias };
  }

  async modificar(
    id: string,
    definicion: DefinicionProductoDto,
    usuarioId: string,
  ): Promise<ProductoGuardado> {
    const actual = await this.productos.cargarCompleto(id);
    if (!actual) throw productoNoEncontrado();
    await this.validar(definicion, actual);
    const costos = await this.exigirCostos(definicion);
    const categoria = await this.productos.buscarCategoria(
      definicion.categoriaId,
    );

    await this.dataSource.transaction(async (manager) => {
      const producto = await this.productos.bloquear(manager, id);
      if (!producto) throw productoNoEncontrado();
      await this.productos.guardarProducto(manager, {
        id,
        ...datosDelProducto(definicion),
        categoria: categoria!,
      });
      await this.guardarEstructura(manager, producto, definicion);
      // Las presentaciones que ya no están no se borran (hay ventas que las usan): se desactivan.
      const quedan = new Set(definicion.presentaciones.map((p) => p.id));
      for (const modalidad of actual.modalidades) {
        if (modalidad.activo && !quedan.has(modalidad.id)) {
          await this.productos.guardarPresentacion(manager, {
            id: modalidad.id,
            activo: false,
          });
        }
      }
      await this.guardarPresentaciones(
        manager,
        producto,
        definicion,
        costos,
        MotivoPrecioProducto.AjustePrecio,
        usuarioId,
      );
    });
    return { ...(await this.ficha(id)), advertencias: costos.advertencias };
  }

  async buscar(filtros: BuscarProductosDto): Promise<Pagina<ProductoResumen>> {
    const pagina = filtros.pagina ?? 1;
    const limite = filtros.limite ?? LIMITE_POR_DEFECTO;
    const { filas, total } = await this.productos.buscarParaGestion({
      texto: filtros.busqueda,
      categoriaId: filtros.categoriaId,
      activo:
        filtros.estado === undefined ? undefined : filtros.estado === 'Activo',
      pagina,
      limite,
    });
    return { items: filas.map(aResumen), total, pagina, limite };
  }

  async ficha(id: string): Promise<ProductoFicha> {
    const producto = await this.productos.cargarCompleto(id);
    if (!producto) throw productoNoEncontrado();
    const receta = (await this.recetas.deProductos([id])).get(id) ?? null;
    const costos = await this.costos.calcular(aCostear(producto, receta));
    const esElaborado = producto.tipoProducto === TipoProducto.Elaborado;
    const escalas = receta?.escalas ?? [];
    return {
      ...aResumen(producto),
      descripcion: producto.descripcion,
      imagenes: await this.imagenes.paraMostrar(producto.imagenes),
      unidadBase: producto.unidadBase,
      escalaMaximaMesaDulce: producto.escalaMaximaMesaDulce,
      porcentajeGastosIndirectos: producto.porcentajeGastosIndirectos,
      porcentajeMargen: producto.porcentajeMargen,
      descripcionElaboracion: receta?.descripcionElaboracion ?? null,
      escalas: esElaborado
        ? escalas.map((e) => ({
            unidadesRinde: e.unidadesRinde,
            tiempoElaboracionHoras: e.tiempoElaboracionHoras,
            esReferencia: e.esReferencia,
            insumos: e.detalles.map(aInsumoDeFicha),
          }))
        : [],
      componentes: producto.componentes.map((c) => ({
        producto: {
          id: c.componente.id,
          nombre: c.componente.nombre,
          activo: c.componente.activo,
          unidadBase: c.componente.unidadBase,
        },
        cantidad: c.cantidad,
      })),
      insumosAdicionales: esElaborado
        ? []
        : (escalas[0]?.detalles ?? []).map(aInsumoDeFicha),
      costos,
      restricciones: {
        modificar: null,
        desactivar: await this.estado.motivoParaNoDesactivar(producto),
        reactivar: producto.activo
          ? 'El producto ya está activo.'
          : await this.estado.motivoParaNoReactivar(producto, costos),
        agregarImagen:
          producto.imagenes.length >= MAXIMO_IMAGENES
            ? `Ya tiene ${MAXIMO_IMAGENES} imágenes: quitá una para agregar otra.`
            : null,
      },
    };
  }

  /**
   * Cambió el precio de un insumo: los productos activos cuya receta de referencia lo usa (y las
   * cajas y packs que los llevan) cambian de costo. Se registra el nuevo costo de cada
   * presentación con el mismo precio de venta; el precio no cambia solo.
   */
  async registrarCambioDeCosto(insumoId: string): Promise<void> {
    const afectados = new Set(
      await this.recetas.productosCuyoCostoUsa(insumoId),
    );
    let nivel = [...afectados];
    for (let i = 0; i < 5 && nivel.length > 0; i++) {
      nivel = (await this.productos.compuestosQueIncluyen(nivel)).filter(
        (id) => !afectados.has(id),
      );
      nivel.forEach((id) => afectados.add(id));
    }
    const momento = new Date();
    for (const id of afectados) {
      const producto = await this.productos.cargarCompleto(id);
      if (!producto?.activo) continue;
      const costos = await this.costos.deProductoGuardado(producto);
      if (!costos.costo) continue;
      const vigentes = await this.precios.vigentesDePresentaciones(
        producto.modalidades.map((m) => m.id),
      );
      await this.dataSource.transaction(async (manager) => {
        for (const presentacion of costos.presentaciones) {
          const modalidad = producto.modalidades.find(
            (m) => m.id === presentacion.id,
          );
          if (!modalidad || presentacion.costo === null) continue;
          if (vigentes.get(modalidad.id)?.costoTotal === presentacion.costo) {
            continue;
          }
          await this.precios.registrarPresentacion(
            manager,
            {
              modalidad,
              costoTotal: presentacion.costo,
              precioVenta: modalidad.precioVenta,
              motivo: MotivoPrecioProducto.CambioCostoInsumos,
              usuarioId: null,
            },
            momento,
          );
        }
      });
    }
  }

  /**
   * Datos iniciales: las presentaciones activas que todavía no tienen historial (las que cargó el
   * seed sin pasar por el alta) reciben un registro de "Alta" con su costo calculado hoy y su
   * precio, vigente desde `desde`. Las que ya tienen historial no se tocan. Devuelve cuántas cargó.
   */
  async registrarCostosIniciales(desde: Date): Promise<number> {
    const { filas } = await this.productos.buscarParaGestion({
      activo: true,
      pagina: 1,
      limite: 1000,
    });
    let cargadas = 0;
    for (const { id } of filas) {
      const producto = await this.productos.cargarCompleto(id);
      if (!producto) continue;
      const activas = producto.modalidades.filter((m) => m.activo);
      const vigentes = await this.precios.vigentesDePresentaciones(
        activas.map((m) => m.id),
      );
      const sinHistorial = activas.filter((m) => !vigentes.has(m.id));
      if (sinHistorial.length === 0) continue;
      const costos = await this.costos.deProductoGuardado(producto);
      await this.dataSource.transaction(async (manager) => {
        for (const modalidad of sinHistorial) {
          const costo =
            costos.presentaciones.find((p) => p.id === modalidad.id)?.costo ??
            null;
          await this.precios.registrarPresentacion(
            manager,
            {
              modalidad,
              costoTotal: costo,
              precioVenta: modalidad.precioVenta,
              motivo: MotivoPrecioProducto.Alta,
              usuarioId: null,
            },
            desde,
          );
          cargadas++;
        }
      });
    }
    return cargadas;
  }

  // ---------- Auxiliares ----------

  /** Reglas de la definición (por campo) y nombre único. */
  private async validar(
    definicion: DefinicionProductoDto,
    actual?: Producto,
  ): Promise<void> {
    const contexto = await this.contexto(definicion, actual?.id);
    const errores = validarDefinicion(definicion, contexto, true);
    const categoria = await this.productos.buscarCategoria(
      definicion.categoriaId,
    );
    if (!categoria) {
      (errores.categoriaId ??= []).push('Elegí una de las categorías.');
    }
    const ids = new Set(actual?.modalidades.map((m) => m.id) ?? []);
    definicion.presentaciones.forEach((p, i) => {
      if (p.id && !ids.has(p.id)) {
        (errores[`presentaciones.${i}.id`] ??= []).push(
          'Esa presentación no es de este producto.',
        );
      }
    });
    if (Object.keys(errores).length > 0) throw new ErrorDeCampos(errores);

    const mismoNombre = await this.productos.buscarPorNombre(definicion.nombre);
    if (mismoNombre && mismoNombre.id !== actual?.id) {
      throw new ErrorDeCampo(
        'nombre',
        'Ya hay un producto con ese nombre.',
        409,
      );
    }
  }

  /** Calcula los costos y bloquea el guardado si falta algún precio. */
  private async exigirCostos(
    definicion: DefinicionProductoDto,
  ): Promise<CostosCalculados> {
    const costos = await this.calcular(definicion);
    if (costos.faltantes.length > 0 || !costos.costo) {
      throw new ErrorDeNegocio(
        `No se puede calcular el costo. ${costos.faltantes.join(' ')}`,
        422,
      );
    }
    return costos;
  }

  private async contexto(
    definicion: DefinicionProductoDto,
    productoId?: string,
  ): Promise<ContextoDeValidacion> {
    const lineas = [
      ...(definicion.escalas ?? []).flatMap((e) => e.insumos),
      ...(definicion.insumosAdicionales ?? []),
    ];
    const [insumos, unidades, productos] = await Promise.all([
      this.insumos.listarPorIds([...new Set(lineas.map((l) => l.insumoId))]),
      this.insumos.listarUnidades(),
      this.productos.listarPorIds(
        (definicion.componentes ?? []).map((c) => c.productoId),
      ),
    ]);
    return {
      insumos: new Map(
        insumos.map((i) => [
          i.id,
          { activo: i.activo, sigla: i.unidadMedida.sigla, nombre: i.nombre },
        ]),
      ),
      unidades: new Map(unidades.map((u) => [u.id, u.sigla])),
      productos: new Map(
        productos.map((p) => [p.id, { activo: p.activo, nombre: p.nombre }]),
      ),
      productoId,
    };
  }

  private async aCostearDesdeFormulario(
    definicion: DefinicionProductoDto,
  ): Promise<ProductoACostear> {
    const unidades = new Map(
      (await this.insumos.listarUnidades()).map((u) => [u.id, u.sigla]),
    );
    const lineas = (insumos: InsumoDeEscalaDto[]): LineaACostear[] =>
      insumos
        .filter((i) => unidades.has(i.unidadMedidaId))
        .map((i) => ({
          insumoId: i.insumoId,
          cantidad: i.cantidad,
          sigla: unidades.get(i.unidadMedidaId)!,
        }));
    const esElaborado = definicion.tipoProducto === TipoProducto.Elaborado;
    const referencia = (definicion.escalas ?? []).find((e) => e.esReferencia);
    return {
      tipoProducto: definicion.tipoProducto,
      porcentajeGastosIndirectos: definicion.porcentajeGastosIndirectos,
      porcentajeMargen: definicion.porcentajeMargen,
      referencia:
        esElaborado && referencia
          ? {
              unidadesRinde: referencia.unidadesRinde,
              horas: referencia.tiempoElaboracionHoras,
              insumos: lineas(referencia.insumos),
            }
          : null,
      componentes: esElaborado ? [] : (definicion.componentes ?? []),
      insumosAdicionales: esElaborado
        ? []
        : lineas(definicion.insumosAdicionales ?? []),
      presentaciones: definicion.presentaciones.map((p) => ({
        id: p.id ?? null,
        nombre: p.nombre,
        unidadesBase: p.unidadesBase,
        precioVenta: p.precioVenta ?? null,
      })),
    };
  }

  /** Receta por escalas (elaborados) o componentes e insumos adicionales (cajas y packs). */
  private async guardarEstructura(
    manager: EntityManager,
    producto: Producto,
    definicion: DefinicionProductoDto,
  ): Promise<void> {
    const datosReceta = {
      nombre: definicion.nombre,
      descripcionElaboracion: definicion.descripcionElaboracion?.trim() || null,
    };
    if (definicion.tipoProducto === TipoProducto.Elaborado) {
      await this.productos.reemplazarComponentes(manager, producto.id, []);
      await this.recetas.guardar(
        manager,
        producto,
        datosReceta,
        definicion.escalas ?? [],
      );
      return;
    }
    await this.productos.reemplazarComponentes(
      manager,
      producto.id,
      definicion.componentes ?? [],
    );
    const adicionales = definicion.insumosAdicionales ?? [];
    if (adicionales.length === 0) {
      await this.recetas.borrar(manager, producto.id);
      return;
    }
    // Los insumos adicionales de una caja son una receta de una sola escala: rinde 1 y no lleva tiempo.
    await this.recetas.guardar(manager, producto, datosReceta, [
      {
        unidadesRinde: 1,
        tiempoElaboracionHoras: 0,
        esReferencia: true,
        insumos: adicionales,
      },
    ]);
  }

  /**
   * Crea o actualiza las presentaciones y registra en el historial las que cambiaron de costo o
   * de precio (o las nuevas).
   */
  private async guardarPresentaciones(
    manager: EntityManager,
    producto: Producto,
    definicion: DefinicionProductoDto,
    costos: CostosCalculados,
    motivo: MotivoPrecioProducto,
    usuarioId: string,
  ): Promise<void> {
    const ids = definicion.presentaciones
      .map((p) => p.id)
      .filter((id) => id !== undefined);
    const vigentes = await this.precios.vigentesDePresentaciones(ids);
    const momento = new Date();
    for (const [i, presentacion] of definicion.presentaciones.entries()) {
      const modalidad: ModalidadProducto =
        await this.productos.guardarPresentacion(manager, {
          ...(presentacion.id ? { id: presentacion.id } : {}),
          nombre: presentacion.nombre,
          unidadesBase: presentacion.unidadesBase,
          precioVenta: presentacion.precioVenta!,
          activo: true,
          producto: { id: producto.id } as Producto,
        });
      const costo = costos.presentaciones[i].costo!;
      const anterior = presentacion.id
        ? vigentes.get(presentacion.id)
        : undefined;
      if (
        anterior &&
        anterior.costoTotal === costo &&
        anterior.precioVenta === presentacion.precioVenta
      ) {
        continue;
      }
      await this.precios.registrarPresentacion(
        manager,
        {
          modalidad,
          costoTotal: costo,
          precioVenta: presentacion.precioVenta!,
          motivo: anterior ? motivo : MotivoPrecioProducto.Alta,
          usuarioId,
        },
        momento,
      );
    }
  }
}

function datosDelProducto(definicion: DefinicionProductoDto) {
  return {
    nombre: definicion.nombre,
    descripcion: definicion.descripcion?.trim() || null,
    tipoProducto: definicion.tipoProducto,
    vendeEnVidriera: definicion.vendeEnVidriera,
    vendeEnMesaDulce: definicion.vendeEnMesaDulce,
    unidadBase: definicion.unidadBase,
    escalaMaximaMesaDulce: definicion.escalaMaximaMesaDulce ?? 60,
    porcentajeGastosIndirectos: definicion.porcentajeGastosIndirectos,
    porcentajeMargen: definicion.porcentajeMargen,
  };
}

function aInsumoDeFicha(detalle: DetalleReceta): InsumoDeEscalaFicha {
  return {
    insumo: {
      id: detalle.insumo.id,
      nombre: detalle.insumo.nombre,
      activo: detalle.insumo.activo,
    },
    cantidad: detalle.cantidadRequerida,
    unidad: { id: detalle.unidadMedida.id, sigla: detalle.unidadMedida.sigla },
  };
}

function aResumen(producto: Producto): ProductoResumen {
  return {
    id: producto.id,
    nombre: producto.nombre,
    categoria: { id: producto.categoria.id, nombre: producto.categoria.nombre },
    tipoProducto: producto.tipoProducto,
    vendeEnVidriera: producto.vendeEnVidriera,
    vendeEnMesaDulce: producto.vendeEnMesaDulce,
    presentaciones: (producto.modalidades ?? [])
      .filter((m) => m.activo)
      .map((m) => ({ nombre: m.nombre, precioVenta: m.precioVenta })),
    activo: producto.activo,
  };
}
