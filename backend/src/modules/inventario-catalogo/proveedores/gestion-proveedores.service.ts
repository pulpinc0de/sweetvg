import { promediarCalificaciones } from './calificaciones.calculos';
import { RondasCotizacionDatosService } from './rondas-cotizacion-datos.service';
import type { Insumo } from '../insumos/entities/insumo.entity';
import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import { normalizarEmail } from '../../../common/utils/email';
import {
  LIMITE_POR_DEFECTO,
  type Pagina,
} from '../../../common/utils/paginacion';
import { InsumosService } from '../insumos/insumos.service';
import {
  EstadoProveedor,
  type BuscarProveedoresDto,
} from './dto/buscar-proveedores.dto';
import type { RegistrarProveedorDto } from './dto/registrar-proveedor.dto';
import type {
  ProveedorFicha,
  ProveedorResumen,
} from './dto/respuesta-proveedor.dto';
import type { Proveedor } from './entities/proveedor.entity';
import { ProveedoresService } from './proveedores.service';

const MENSAJE_YA_DADO_DE_BAJA = 'El proveedor ya está dado de baja.';
const MENSAJE_YA_ACTIVO = 'El proveedor ya está activo.';
const MENSAJE_INACTIVO_NO_SE_MODIFICA =
  'El proveedor está dado de baja: sus datos quedan como estaban.';

const proveedorNoEncontrado = () =>
  new ErrorDeNegocio('No encontramos al proveedor.', 404, 'NO_ENCONTRADO');

/** Mensaje de por qué no se puede dar de baja: es el proveedor principal de insumos activos. */
export function mensajeUnicoProveedor(insumos: string[]): string {
  return (
    `Es el único proveedor activo de ${insumos.join(', ')}. ` +
    'Agregale otro proveedor a esos insumos desde su ficha antes de darlo de baja.'
  );
}

/** Los insumos activos que se quedarían sin ningún proveedor activo si este se da de baja. */
function insumosQueSeQuedanSinProveedor(
  insumos: Insumo[],
  proveedorId: string,
): string[] {
  return insumos
    .filter(
      (i) =>
        i.activo &&
        !i.proveedores.some((p) => p.id !== proveedorId && p.activo),
    )
    .map((i) => i.nombre);
}

/** Registrar, buscar, consultar, modificar, dar de baja y reactivar proveedores. */
@Injectable()
export class GestionProveedoresService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly proveedores: ProveedoresService,
    private readonly insumos: InsumosService,
    private readonly rondas: RondasCotizacionDatosService,
  ) {}

  async registrar(datos: RegistrarProveedorDto): Promise<ProveedorFicha> {
    const limpios = limpiar(datos);
    await this.exigirDatosLibres(limpios.nombre, limpios.email);
    const proveedor = await this.proveedores.crear(limpios);
    return this.ficha(proveedor.id);
  }

  async buscar(
    filtros: BuscarProveedoresDto,
  ): Promise<Pagina<ProveedorResumen>> {
    const pagina = filtros.pagina ?? 1;
    const limite = filtros.limite ?? LIMITE_POR_DEFECTO;
    const { filas, total } = await this.proveedores.buscar({
      texto: filtros.busqueda,
      activo:
        filtros.estado === undefined
          ? undefined
          : filtros.estado === EstadoProveedor.Activo,
      pagina,
      limite,
    });
    return { items: filas.map(aResumen), total, pagina, limite };
  }

  async ficha(id: string): Promise<ProveedorFicha> {
    const proveedor = await this.cargar(id);
    const [insumos, calificaciones] = await Promise.all([
      this.insumos.listarDeProveedor(id),
      this.rondas.calificaciones([id]),
    ]);
    const sinOtro = insumosQueSeQuedanSinProveedor(insumos, id);
    return {
      ...aResumen(proveedor),
      observaciones: proveedor.observaciones,
      insumos: insumos.map((i) => ({
        id: i.id,
        nombre: i.nombre,
        activo: i.activo,
      })),
      calificacion: promediarCalificaciones(calificaciones),
      restricciones: {
        modificar: proveedor.activo ? null : MENSAJE_INACTIVO_NO_SE_MODIFICA,
        darDeBaja: !proveedor.activo
          ? MENSAJE_YA_DADO_DE_BAJA
          : sinOtro.length > 0
            ? mensajeUnicoProveedor(sinOtro)
            : null,
        reactivar: proveedor.activo ? MENSAJE_YA_ACTIVO : null,
      },
    };
  }

  async modificar(
    id: string,
    datos: RegistrarProveedorDto,
  ): Promise<ProveedorFicha> {
    const proveedor = await this.cargar(id);
    if (!proveedor.activo) {
      throw new ErrorDeNegocio(MENSAJE_INACTIVO_NO_SE_MODIFICA, 409);
    }
    const limpios = limpiar(datos);
    await this.exigirDatosLibres(limpios.nombre, limpios.email, id);
    await this.proveedores.actualizar(id, limpios);
    return this.ficha(id);
  }

  /** Baja lógica: el proveedor deja de poder elegirse y de recibir cotizaciones. Sus datos quedan. */
  async darDeBaja(id: string): Promise<ProveedorFicha> {
    await this.dataSource.transaction(async (manager) => {
      const proveedor = await this.proveedores.bloquear(manager, id);
      if (!proveedor) throw proveedorNoEncontrado();
      if (!proveedor.activo) {
        throw new ErrorDeNegocio(MENSAJE_YA_DADO_DE_BAJA, 409);
      }
      const sinOtro = insumosQueSeQuedanSinProveedor(
        await this.insumos.listarDeProveedor(id),
        id,
      );
      if (sinOtro.length > 0) {
        throw new ErrorDeNegocio(mensajeUnicoProveedor(sinOtro), 409);
      }
      await this.proveedores.cambiarActivo(id, false, manager);
    });
    return this.ficha(id);
  }

  /** Vuelve a poder elegirse y a recibir cotizaciones, con los mismos datos que tenía. */
  async reactivar(id: string): Promise<ProveedorFicha> {
    await this.dataSource.transaction(async (manager) => {
      const proveedor = await this.proveedores.bloquear(manager, id);
      if (!proveedor) throw proveedorNoEncontrado();
      if (proveedor.activo) throw new ErrorDeNegocio(MENSAJE_YA_ACTIVO, 409);
      await this.proveedores.cambiarActivo(id, true, manager);
    });
    return this.ficha(id);
  }

  private async cargar(id: string): Promise<Proveedor> {
    const proveedor = await this.proveedores.buscarPorId(id);
    if (!proveedor) throw proveedorNoEncontrado();
    return proveedor;
  }

  /** Ni el nombre ni el correo pueden pertenecer a otro proveedor. */
  private async exigirDatosLibres(
    nombre: string,
    email: string,
    idPropio?: string,
  ): Promise<void> {
    const [conNombre, conEmail] = await Promise.all([
      this.proveedores.buscarPorNombre(nombre),
      this.proveedores.buscarPorEmail(email),
    ]);
    if (conNombre && conNombre.id !== idPropio) {
      throw new ErrorDeCampo(
        'nombre',
        'Ya hay un proveedor registrado con ese nombre.',
        409,
      );
    }
    if (conEmail && conEmail.id !== idPropio) {
      throw new ErrorDeCampo(
        'email',
        'Ese correo ya pertenece a otro proveedor.',
        409,
      );
    }
  }
}

function limpiar(datos: RegistrarProveedorDto) {
  return {
    nombre: datos.nombre,
    contacto: datos.contacto || null,
    email: normalizarEmail(datos.email),
    telefono: datos.telefono,
    observaciones: datos.observaciones || null,
  };
}

function aResumen(proveedor: Proveedor): ProveedorResumen {
  return {
    id: proveedor.id,
    nombre: proveedor.nombre,
    contacto: proveedor.contacto,
    email: proveedor.email,
    telefono: proveedor.telefono,
    activo: proveedor.activo,
  };
}
