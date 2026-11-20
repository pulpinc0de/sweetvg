import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import { fechaLocalISO, sumarDias } from '../../../common/utils/fechas';
import {
  LIMITE_POR_DEFECTO,
  type Pagina,
} from '../../../common/utils/paginacion';
import { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import type { Proveedor } from '../proveedores/entities/proveedor.entity';
import { ProductosService } from '../productos/productos.service';
import { ProveedoresService } from '../proveedores/proveedores.service';
import { RecetasService } from '../recetas/recetas.service';
import { EstadoInsumo, type BuscarInsumosDto } from './dto/buscar-insumos.dto';
import type { ConfigurarUmbralesDto } from './dto/configurar-umbrales.dto';
import {
  Semaforo,
  type ConsultarExistenciasDto,
} from './dto/consultar-existencias.dto';
import type { ModificarInsumoDto } from './dto/modificar-insumo.dto';
import type { RegistrarInsumoDto } from './dto/registrar-insumo.dto';
import type {
  ExistenciaInsumo,
  InsumoFicha,
  InsumoReactivado,
  InsumoResumen,
  InventarioActualizado,
  LoteDeInsumo,
  RecetaQueLoUsa,
  ResumenStockBajo,
  UnidadMedidaOpcion,
} from './dto/respuesta-insumo.dto';
import type { Insumo } from './entities/insumo.entity';
import type { DetalleReceta } from '../recetas/entities/detalle-receta.entity';
import type { LoteInsumo } from './entities/lote-insumo.entity';
import type { UnidadMedida } from './entities/unidad-medida.entity';
import { AvisosDeStockBajo } from './avisos-stock-bajo';
import { InsumosService } from './insumos.service';
import {
  quedoBajoElNuevoMinimo,
  semaforoDelStock,
  situacionDelLote,
} from './inventario.calculos';
import { LotesService } from './lotes.service';

const MENSAJE_YA_DADO_DE_BAJA = 'El insumo ya está dado de baja.';
const MENSAJE_INACTIVO = 'El insumo está dado de baja: no se puede cambiar.';
const MENSAJE_YA_ACTIVO = 'El insumo ya está activo.';
const MENSAJE_UNIDAD_CON_LOTES =
  'El insumo ya tiene lotes registrados en esta unidad, así que no se puede cambiar.';
function mensajeEnRecetas(productos: string[], accion: string): string {
  return (
    `Está en la receta de ${productos.join(', ')}. ` +
    `Quitalo de esas recetas antes de ${accion}.`
  );
}

const MENSAJE_SIN_LOTES_PARA_SALIDA =
  'El insumo no tiene lotes con saldo. Registrá primero una entrada de lote.';

/** Cuántos insumos se leen como máximo para el tablero de existencias. */
const MAXIMO_EXISTENCIAS = 1000;

const insumoNoEncontrado = () =>
  new ErrorDeNegocio('No encontramos el insumo.', 404, 'NO_ENCONTRADO');

/** Al reactivar un insumo cuyos proveedores se dieron de baja mientras tanto. */
export const MENSAJE_SIN_PROVEEDOR_ACTIVO =
  'Ninguno de sus proveedores está activo, así que no se le va a pedir cotización. Agregale uno desde "Modificar insumo".';

/**
 * Registrar, buscar, consultar, modificar, dar de baja y reactivar insumos, y configurar sus
 * umbrales.
 */
@Injectable()
export class GestionInsumosService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly insumos: InsumosService,
    private readonly proveedores: ProveedoresService,
    private readonly lotes: LotesService,
    private readonly configuracion: ConfiguracionService,
    private readonly recetas: RecetasService,
    private readonly productos: ProductosService,
    private readonly avisosDeStockBajo: AvisosDeStockBajo,
  ) {}

  async unidades(): Promise<UnidadMedidaOpcion[]> {
    return (await this.insumos.listarUnidades()).map(aUnidad);
  }

  async registrar(datos: RegistrarInsumoDto): Promise<InsumoFicha> {
    validarUmbrales(datos.stockMinimo, datos.stockMaximo);
    await this.exigirNombreLibre(datos.nombre);
    const unidadMedida = await this.exigirUnidad(datos.unidadMedidaId);
    const proveedores = await this.exigirProveedores(datos.proveedorIds ?? []);

    const insumo = await this.insumos.crear({
      nombre: datos.nombre,
      descripcion: datos.descripcion || null,
      esPerecedero: datos.esPerecedero,
      stockMinimo: datos.stockMinimo ?? null,
      stockMaximo: datos.stockMaximo ?? null,
      unidadMedida,
      proveedores,
    });
    return this.ficha(insumo.id);
  }

  async buscar(filtros: BuscarInsumosDto): Promise<Pagina<InsumoResumen>> {
    const pagina = filtros.pagina ?? 1;
    const limite = filtros.limite ?? LIMITE_POR_DEFECTO;
    if (filtros.bajoStock) return this.buscarBajoStock(filtros, pagina, limite);
    const { filas, total } = await this.insumos.buscar({
      texto: filtros.busqueda,
      activo:
        filtros.estado === undefined
          ? undefined
          : filtros.estado === EstadoInsumo.Activo,
      pagina,
      limite,
    });
    const stock = await this.lotes.stockPorInsumo(
      filas.map((i) => i.id),
      fechaLocalISO(),
    );
    return {
      items: filas.map((i) => aResumen(i, stock.get(i.id) ?? 0)),
      total,
      pagina,
      limite,
    };
  }

  /**
   * El stock se calcula con los lotes, así que "bajo el mínimo" no se puede filtrar en la base:
   * se calcula para los insumos que coinciden con la búsqueda y se pagina después.
   */
  private async buscarBajoStock(
    filtros: BuscarInsumosDto,
    pagina: number,
    limite: number,
  ): Promise<Pagina<InsumoResumen>> {
    const bajos = await this.bajoMinimo(filtros.busqueda, filtros.estado);
    const desde = (pagina - 1) * limite;
    return {
      items: bajos.slice(desde, desde + limite),
      total: bajos.length,
      pagina,
      limite,
    };
  }

  /** Cuántos insumos activos están por debajo de su mínimo, para el aviso del panel. */
  async resumenStockBajo(): Promise<ResumenStockBajo> {
    const bajos = await this.bajoMinimo(undefined, EstadoInsumo.Activo);
    return {
      bajoMinimo: bajos.length,
      nombres: bajos.slice(0, 5).map((i) => i.nombre),
    };
  }

  private async bajoMinimo(
    texto: string | undefined,
    estado: BuscarInsumosDto['estado'],
  ): Promise<InsumoResumen[]> {
    const { filas } = await this.insumos.buscar({
      texto,
      activo: estado === undefined ? undefined : estado === EstadoInsumo.Activo,
      pagina: 1,
      limite: MAXIMO_EXISTENCIAS,
    });
    const stock = await this.lotes.stockPorInsumo(
      filas.map((i) => i.id),
      fechaLocalISO(),
    );
    return filas
      .map((i) => aResumen(i, stock.get(i.id) ?? 0))
      .filter((i) => i.stockMinimo !== null && i.stockActual < i.stockMinimo);
  }

  async ficha(id: string): Promise<InsumoFicha> {
    const insumo = await this.cargar(id);
    const hoy = fechaLocalISO();
    const [
      stock,
      precios,
      lotes,
      tieneLotes,
      { diasAlertaVencimiento },
      enRecetas,
      usos,
    ] = await Promise.all([
      this.lotes.stockPorInsumo([id], hoy),
      this.lotes.precioVigentePorInsumo([id]),
      this.lotes.lotesConSaldo(id),
      this.lotes.tieneLotes(id),
      this.configuracion.obtener(),
      this.productosActivosQueLoUsan(id),
      this.recetas.usosDelInsumo(id),
    ]);
    const bloqueo = insumo.activo ? null : MENSAJE_INACTIVO;
    return {
      ...aResumen(insumo, stock.get(id) ?? 0),
      descripcion: insumo.descripcion,
      precioVigente: precios.get(id) ?? null,
      lotes: lotes.map((l) => aLote(l, hoy, diasAlertaVencimiento)),
      recetas: agruparUsos(usos),
      restricciones: {
        modificar: bloqueo,
        cambiarUnidad: tieneLotes
          ? MENSAJE_UNIDAD_CON_LOTES
          : enRecetas.length > 0
            ? mensajeEnRecetas(enRecetas, 'cambiar su unidad')
            : null,
        configurarUmbrales: bloqueo,
        darDeBaja: !insumo.activo
          ? MENSAJE_YA_DADO_DE_BAJA
          : enRecetas.length > 0
            ? mensajeEnRecetas(enRecetas, 'darlo de baja')
            : null,
        reactivar: insumo.activo ? MENSAJE_YA_ACTIVO : null,
        registrarLote: bloqueo,
        registrarMovimiento:
          bloqueo ??
          (lotes.length === 0 ? MENSAJE_SIN_LOTES_PARA_SALIDA : null),
      },
    };
  }

  /**
   * Pestaña "Materias Primas" de Existencias: los insumos activos con su stock y su semáforo,
   * primero los que están por debajo del mínimo y después el resto, por nombre.
   */
  async existencias(
    filtros: ConsultarExistenciasDto,
  ): Promise<ExistenciaInsumo[]> {
    const { filas } = await this.insumos.buscar({
      texto: filtros.busqueda,
      activo: true,
      pagina: 1,
      limite: MAXIMO_EXISTENCIAS,
    });
    const ids = filas.map((i) => i.id);
    const hoy = fechaLocalISO();
    const { diasAlertaVencimiento } = await this.configuracion.obtener();
    const [stock, alertas] = await Promise.all([
      this.lotes.stockPorInsumo(ids, hoy),
      this.lotes.alertasDeVencimiento(
        ids,
        hoy,
        sumarDias(hoy, diasAlertaVencimiento),
      ),
    ]);
    const existencias = filas.map((insumo): ExistenciaInsumo => {
      const stockActual = stock.get(insumo.id) ?? 0;
      const alerta = alertas.get(insumo.id);
      return {
        id: insumo.id,
        nombre: insumo.nombre,
        unidad: insumo.unidadMedida.sigla,
        stockActual,
        stockMinimo: insumo.stockMinimo,
        semaforo: semaforoDelStock(stockActual, insumo.stockMinimo),
        tieneLotesPorVencer: alerta?.porVencer ?? false,
        tieneLotesVencidos: alerta?.vencidos ?? false,
      };
    });
    return existencias
      .filter((e) => !filtros.semaforo || e.semaforo === filtros.semaforo)
      .sort(
        (a, b) =>
          Number(b.semaforo === Semaforo.Rojo) -
            Number(a.semaforo === Semaforo.Rojo) ||
          a.nombre.localeCompare(b.nombre, 'es'),
      );
  }

  async modificar(id: string, datos: ModificarInsumoDto): Promise<InsumoFicha> {
    const insumo = await this.cargarActivo(id);
    await this.exigirNombreLibre(datos.nombre, id);
    const unidadMedida =
      datos.unidadMedidaId === insumo.unidadMedida.id
        ? insumo.unidadMedida
        : await this.exigirCambioDeUnidad(insumo, datos.unidadMedidaId);

    // Los que ya tenía pueden quedar aunque se hayan dado de baja; los nuevos tienen que estar activos.
    const proveedores =
      datos.proveedorIds === undefined
        ? null
        : await this.exigirProveedores(
            datos.proveedorIds,
            insumo.proveedores.map((p) => p.id),
          );

    await this.insumos.actualizar(id, {
      nombre: datos.nombre,
      descripcion: datos.descripcion || null,
      esPerecedero: datos.esPerecedero,
      unidadMedida,
    });
    if (proveedores) await this.insumos.cambiarProveedores(id, proveedores);
    return this.ficha(id);
  }

  /**
   * Si el nuevo mínimo queda por encima del stock actual (y antes no estaba por debajo), es un
   * cruce del mínimo: se avisa y se pide cotización (MI-02).
   */
  async configurarUmbrales(
    id: string,
    datos: ConfigurarUmbralesDto,
  ): Promise<InventarioActualizado> {
    const insumo = await this.cargarActivo(id);
    validarUmbrales(datos.stockMinimo, datos.stockMaximo);
    await this.insumos.actualizar(id, {
      stockMinimo: datos.stockMinimo,
      stockMaximo: datos.stockMaximo,
    });
    const stock =
      (await this.lotes.stockPorInsumo([id], fechaLocalISO())).get(id) ?? 0;
    const avisos: string[] = [];
    if (quedoBajoElNuevoMinimo(stock, insumo.stockMinimo, datos.stockMinimo)) {
      avisos.push(
        `${insumo.nombre} quedó por debajo de su nuevo stock mínimo ` +
          `(hay ${stock} ${insumo.unidadMedida.sigla}; el mínimo es ` +
          `${datos.stockMinimo} ${insumo.unidadMedida.sigla}).`,
        ...(await this.avisosDeStockBajo.notificar([id])),
      );
    }
    return { ...(await this.ficha(id)), avisos };
  }

  /** Baja lógica: no se usa en recetas nuevas ni se registran lotes. Su historial queda. */
  async darDeBaja(id: string): Promise<InsumoFicha> {
    await this.dataSource.transaction(async (manager) => {
      const insumo = await this.insumos.bloquear(manager, id);
      if (!insumo) throw insumoNoEncontrado();
      if (!insumo.activo) {
        throw new ErrorDeNegocio(MENSAJE_YA_DADO_DE_BAJA, 409);
      }
      const enRecetas = await this.productosActivosQueLoUsan(id);
      if (enRecetas.length > 0) {
        throw new ErrorDeNegocio(
          mensajeEnRecetas(enRecetas, 'darlo de baja'),
          409,
        );
      }
      await this.insumos.cambiarActivo(id, false, manager);
    });
    return this.ficha(id);
  }

  /**
   * Vuelve a poder usarse, con sus umbrales, sus proveedores y su historial. Si todos sus
   * proveedores se dieron de baja mientras tanto, se avisa: así no se le pide cotización a nadie.
   */
  async reactivar(id: string): Promise<InsumoReactivado> {
    const aviso = await this.dataSource.transaction(async (manager) => {
      const bloqueado = await this.insumos.bloquear(manager, id);
      if (!bloqueado) throw insumoNoEncontrado();
      if (bloqueado.activo) throw new ErrorDeNegocio(MENSAJE_YA_ACTIVO, 409);

      const insumo = await this.cargar(id);
      await this.insumos.cambiarActivo(id, true, manager);
      const sinActivos =
        insumo.proveedores.length > 0 &&
        insumo.proveedores.every((p) => !p.activo);
      return sinActivos ? MENSAJE_SIN_PROVEEDOR_ACTIVO : null;
    });
    return { ...(await this.ficha(id)), aviso };
  }

  private async cargar(id: string): Promise<Insumo> {
    const insumo = await this.insumos.buscarPorId(id);
    if (!insumo) throw insumoNoEncontrado();
    return insumo;
  }

  private async cargarActivo(id: string): Promise<Insumo> {
    const insumo = await this.cargar(id);
    if (!insumo.activo) throw new ErrorDeNegocio(MENSAJE_INACTIVO, 409);
    return insumo;
  }

  private async exigirNombreLibre(
    nombre: string,
    idPropio?: string,
  ): Promise<void> {
    const existente = await this.insumos.buscarPorNombre(nombre);
    if (existente && existente.id !== idPropio) {
      throw new ErrorDeCampo(
        'nombre',
        'Ya hay un insumo registrado con ese nombre.',
        409,
      );
    }
  }

  private async exigirUnidad(id: string): Promise<UnidadMedida> {
    const unidad = await this.insumos.buscarUnidad(id);
    if (!unidad) {
      throw new ErrorDeCampo(
        'unidadMedidaId',
        'Elegí una de las unidades disponibles.',
      );
    }
    return unidad;
  }

  /**
   * La unidad se puede cambiar mientras el insumo no tenga lotes ni esté en la receta de un
   * producto activo: si no, las cantidades ya registradas quedarían en otra unidad.
   */
  private async exigirCambioDeUnidad(
    insumo: Insumo,
    unidadId: string,
  ): Promise<UnidadMedida> {
    if (await this.lotes.tieneLotes(insumo.id)) {
      throw new ErrorDeCampo('unidadMedidaId', MENSAJE_UNIDAD_CON_LOTES, 409);
    }
    const enRecetas = await this.productosActivosQueLoUsan(insumo.id);
    if (enRecetas.length > 0) {
      throw new ErrorDeCampo(
        'unidadMedidaId',
        mensajeEnRecetas(enRecetas, 'cambiar su unidad'),
        409,
      );
    }
    return this.exigirUnidad(unidadId);
  }

  /** Los nombres de los productos activos que usan el insumo en su receta. */
  private async productosActivosQueLoUsan(insumoId: string): Promise<string[]> {
    const ids = await this.recetas.productosQueUsan(insumoId);
    return (await this.productos.listarPorIds(ids))
      .filter((p) => p.activo)
      .map((p) => p.nombre);
  }

  /**
   * Los proveedores elegidos, que tienen que existir y estar activos. Los que el insumo ya tenía
   * (`yaElegidos`) pueden quedar aunque se hayan dado de baja.
   */
  private async exigirProveedores(
    ids: string[],
    yaElegidos: string[] = [],
  ): Promise<Proveedor[]> {
    const proveedores: Proveedor[] = [];
    for (const id of ids) {
      const proveedor = await this.proveedores.buscarPorId(id);
      if (!proveedor || (!proveedor.activo && !yaElegidos.includes(id))) {
        throw new ErrorDeCampo('proveedorIds', 'Elegí proveedores activos.');
      }
      proveedores.push(proveedor);
    }
    return proveedores;
  }
}

/** Los umbrales van los dos juntos y el mínimo tiene que ser menor que el máximo. */
function validarUmbrales(
  minimo: number | undefined,
  maximo: number | undefined,
): void {
  if (minimo === undefined && maximo === undefined) return;
  if (minimo === undefined) {
    throw new ErrorDeCampo(
      'stockMinimo',
      'Si cargás el stock máximo, cargá también el mínimo.',
    );
  }
  if (maximo === undefined) {
    throw new ErrorDeCampo(
      'stockMaximo',
      'Si cargás el stock mínimo, cargá también el máximo.',
    );
  }
  if (minimo >= maximo) {
    throw new ErrorDeCampo(
      'stockMinimo',
      'El stock mínimo tiene que ser menor que el máximo.',
    );
  }
}

function aUnidad(unidad: UnidadMedida): UnidadMedidaOpcion {
  return { id: unidad.id, nombre: unidad.nombre, sigla: unidad.sigla };
}

/** Agrupa los usos del insumo por producto, con sus escalas de menor a mayor. */
function agruparUsos(usos: DetalleReceta[]): RecetaQueLoUsa[] {
  const porProducto = new Map<string, RecetaQueLoUsa>();
  for (const uso of usos) {
    const producto = uso.escala.receta.producto;
    // Las recetas por kilo de sabores y rellenos no son de un producto.
    if (!producto) continue;
    const receta = porProducto.get(producto.id) ?? {
      producto: {
        id: producto.id,
        nombre: producto.nombre,
        activo: producto.activo,
        unidadBase: producto.unidadBase,
      },
      escalas: [],
    };
    receta.escalas.push({
      unidadesRinde: uso.escala.unidadesRinde,
      esReferencia: uso.escala.esReferencia,
      cantidad: uso.cantidadRequerida,
      unidad: uso.unidadMedida.sigla,
    });
    porProducto.set(producto.id, receta);
  }
  return [...porProducto.values()]
    .map((r) => ({
      ...r,
      escalas: r.escalas.sort((a, b) => a.unidadesRinde - b.unidadesRinde),
    }))
    .sort((a, b) => a.producto.nombre.localeCompare(b.producto.nombre, 'es'));
}

function aLote(
  lote: LoteInsumo,
  hoy: string,
  diasAlerta: number,
): LoteDeInsumo {
  return {
    id: lote.id,
    fechaIngreso: lote.fechaIngreso,
    fechaVencimiento: lote.fechaVencimiento,
    cantidadInicial: lote.cantidadInicial,
    cantidadRestante: lote.cantidadRestante,
    precioUnitarioCompra: lote.precioUnitarioCompra,
    proveedor: lote.proveedor
      ? { id: lote.proveedor.id, nombre: lote.proveedor.nombre }
      : null,
    ...situacionDelLote(lote.fechaVencimiento, hoy, diasAlerta),
  };
}

function aResumen(insumo: Insumo, stockActual: number): InsumoResumen {
  return {
    id: insumo.id,
    nombre: insumo.nombre,
    unidad: aUnidad(insumo.unidadMedida),
    esPerecedero: insumo.esPerecedero,
    stockActual,
    stockMinimo: insumo.stockMinimo,
    stockMaximo: insumo.stockMaximo,
    semaforo: semaforoDelStock(stockActual, insumo.stockMinimo),
    proveedores: (insumo.proveedores ?? [])
      .map((p) => ({ id: p.id, nombre: p.nombre, activo: p.activo }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    activo: insumo.activo,
  };
}
