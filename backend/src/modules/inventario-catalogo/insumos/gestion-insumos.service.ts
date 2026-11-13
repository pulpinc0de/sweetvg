import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import {
  LIMITE_POR_DEFECTO,
  type Pagina,
} from '../../../common/utils/paginacion';
import type { Proveedor } from '../proveedores/entities/proveedor.entity';
import { ProveedoresService } from '../proveedores/proveedores.service';
import { EstadoInsumo, type BuscarInsumosDto } from './dto/buscar-insumos.dto';
import type { ConfigurarUmbralesDto } from './dto/configurar-umbrales.dto';
import type { ModificarInsumoDto } from './dto/modificar-insumo.dto';
import type { RegistrarInsumoDto } from './dto/registrar-insumo.dto';
import type {
  InsumoFicha,
  InsumoReactivado,
  InsumoResumen,
  UnidadMedidaOpcion,
} from './dto/respuesta-insumo.dto';
import type { Insumo } from './entities/insumo.entity';
import type { UnidadMedida } from './entities/unidad-medida.entity';
import { InsumosService } from './insumos.service';

const MENSAJE_YA_DADO_DE_BAJA = 'El insumo ya está dado de baja.';
const MENSAJE_INACTIVO = 'El insumo está dado de baja: no se puede cambiar.';
const MENSAJE_YA_ACTIVO = 'El insumo ya está activo.';

const insumoNoEncontrado = () =>
  new ErrorDeNegocio('No encontramos el insumo.', 404, 'NO_ENCONTRADO');

export function mensajeProveedorQuitado(proveedor: string): string {
  return (
    `Su proveedor principal, ${proveedor}, está dado de baja, así que el insumo quedó sin ` +
    'proveedor principal. Asignale otro desde "Modificar insumo".'
  );
}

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
  ) {}

  async unidades(): Promise<UnidadMedidaOpcion[]> {
    return (await this.insumos.listarUnidades()).map(aUnidad);
  }

  async registrar(datos: RegistrarInsumoDto): Promise<InsumoFicha> {
    validarUmbrales(datos.stockMinimo, datos.stockMaximo);
    await this.exigirNombreLibre(datos.nombre);
    const unidadMedida = await this.exigirUnidad(datos.unidadMedidaId);
    const proveedorPrincipal = datos.proveedorPrincipalId
      ? await this.exigirProveedorActivo(datos.proveedorPrincipalId)
      : null;

    const insumo = await this.insumos.crear({
      nombre: datos.nombre,
      descripcion: datos.descripcion || null,
      esPerecedero: datos.esPerecedero,
      stockMinimo: datos.stockMinimo ?? null,
      stockMaximo: datos.stockMaximo ?? null,
      unidadMedida,
      proveedorPrincipal,
    });
    return this.ficha(insumo.id);
  }

  async buscar(filtros: BuscarInsumosDto): Promise<Pagina<InsumoResumen>> {
    const pagina = filtros.pagina ?? 1;
    const limite = filtros.limite ?? LIMITE_POR_DEFECTO;
    const { filas, total } = await this.insumos.buscar({
      texto: filtros.busqueda,
      activo:
        filtros.estado === undefined
          ? undefined
          : filtros.estado === EstadoInsumo.Activo,
      pagina,
      limite,
    });
    return { items: filas.map(aResumen), total, pagina, limite };
  }

  async ficha(id: string): Promise<InsumoFicha> {
    const insumo = await this.cargar(id);
    const bloqueo = insumo.activo ? null : MENSAJE_INACTIVO;
    return {
      ...aResumen(insumo),
      descripcion: insumo.descripcion,
      restricciones: {
        modificar: bloqueo,
        configurarUmbrales: bloqueo,
        darDeBaja: insumo.activo ? null : MENSAJE_YA_DADO_DE_BAJA,
        reactivar: insumo.activo ? MENSAJE_YA_ACTIVO : null,
      },
    };
  }

  async modificar(id: string, datos: ModificarInsumoDto): Promise<InsumoFicha> {
    const insumo = await this.cargarActivo(id);
    await this.exigirNombreLibre(datos.nombre, id);
    const unidadMedida =
      datos.unidadMedidaId === insumo.unidadMedida.id
        ? insumo.unidadMedida
        : await this.exigirCambioDeUnidad(insumo, datos.unidadMedidaId);

    let proveedorPrincipal = insumo.proveedorPrincipal;
    if (datos.proveedorPrincipalId === null) {
      proveedorPrincipal = null;
    } else if (
      datos.proveedorPrincipalId !== undefined &&
      datos.proveedorPrincipalId !== insumo.proveedorPrincipal?.id
    ) {
      proveedorPrincipal = await this.exigirProveedorActivo(
        datos.proveedorPrincipalId,
      );
    }

    await this.insumos.actualizar(id, {
      nombre: datos.nombre,
      descripcion: datos.descripcion || null,
      esPerecedero: datos.esPerecedero,
      unidadMedida,
      proveedorPrincipal,
    });
    return this.ficha(id);
  }

  async configurarUmbrales(
    id: string,
    datos: ConfigurarUmbralesDto,
  ): Promise<InsumoFicha> {
    await this.cargarActivo(id);
    validarUmbrales(datos.stockMinimo, datos.stockMaximo);
    await this.insumos.actualizar(id, {
      stockMinimo: datos.stockMinimo,
      stockMaximo: datos.stockMaximo,
    });
    return this.ficha(id);
  }

  /** Baja lógica: no se usa en recetas nuevas ni se registran lotes. Su historial queda. */
  async darDeBaja(id: string): Promise<InsumoFicha> {
    await this.dataSource.transaction(async (manager) => {
      const insumo = await this.insumos.bloquear(manager, id);
      if (!insumo) throw insumoNoEncontrado();
      if (!insumo.activo) {
        throw new ErrorDeNegocio(MENSAJE_YA_DADO_DE_BAJA, 409);
      }
      await this.insumos.cambiarActivo(id, false, manager);
    });
    return this.ficha(id);
  }

  /**
   * Vuelve a poder usarse, con sus umbrales y su historial. Si su proveedor principal se dio de
   * baja mientras tanto, se lo quita y avisa: un insumo activo no puede apuntar a un proveedor inactivo.
   */
  async reactivar(id: string): Promise<InsumoReactivado> {
    const aviso = await this.dataSource.transaction(async (manager) => {
      const bloqueado = await this.insumos.bloquear(manager, id);
      if (!bloqueado) throw insumoNoEncontrado();
      if (bloqueado.activo) throw new ErrorDeNegocio(MENSAJE_YA_ACTIVO, 409);

      const insumo = await this.cargar(id);
      await this.insumos.cambiarActivo(id, true, manager);
      const proveedor = insumo.proveedorPrincipal;
      if (proveedor && !proveedor.activo) {
        await this.insumos.quitarProveedorPrincipal(id, manager);
        return mensajeProveedorQuitado(proveedor.nombre);
      }
      return null;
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
   * La unidad se puede cambiar mientras el insumo no tenga lotes ni esté en recetas: si no, las
   * cantidades ya registradas quedarían en otra unidad. Los lotes y las recetas llegan en los
   * bloques siguientes del módulo; hasta entonces, el cambio siempre está permitido.
   */
  private exigirCambioDeUnidad(
    _insumo: Insumo,
    unidadId: string,
  ): Promise<UnidadMedida> {
    return this.exigirUnidad(unidadId);
  }

  private async exigirProveedorActivo(id: string): Promise<Proveedor> {
    const proveedor = await this.proveedores.buscarPorId(id);
    if (!proveedor || !proveedor.activo) {
      throw new ErrorDeCampo(
        'proveedorPrincipalId',
        'Elegí un proveedor activo.',
      );
    }
    return proveedor;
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

function aResumen(insumo: Insumo): InsumoResumen {
  return {
    id: insumo.id,
    nombre: insumo.nombre,
    unidad: aUnidad(insumo.unidadMedida),
    esPerecedero: insumo.esPerecedero,
    stockMinimo: insumo.stockMinimo,
    stockMaximo: insumo.stockMaximo,
    proveedorPrincipal: insumo.proveedorPrincipal
      ? {
          id: insumo.proveedorPrincipal.id,
          nombre: insumo.proveedorPrincipal.nombre,
        }
      : null,
    activo: insumo.activo,
  };
}
