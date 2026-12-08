import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  ErrorDeCampo,
  ErrorDeCampos,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import type {
  CrearOpcionTortaDto,
  ModificarOpcionTortaDto,
  OpcionTortaVista,
} from './dto/opcion-torta.dto';
import { RecetasService } from '../../inventario-catalogo/recetas/recetas.service';
import {
  OPCION_OTRA,
  OpcionTorta,
  TipoOpcionTorta,
} from './entities/opcion-torta.entity';

/** Para comparar nombres sin importar mayúsculas, tildes ni espacios: "Dulce de leche" = "DulceDeLeche". */
export function claveDeOpcion(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ]/g, '');
}

/** Lo que importa de un piso para validar su sabor y su relleno. */
export interface PisoConOpciones {
  sabor: string;
  relleno: string;
}

const aVista = (o: OpcionTorta): OpcionTortaVista => ({
  id: o.id,
  tipo: o.tipo,
  nombre: o.nombre,
  activo: o.activo,
});

/**
 * Los sabores y rellenos de la torta personalizada: el negocio los administra y los formularios de
 * pedido ofrecen los activos que tienen receta por kilo (sin receta no se sabe qué insumos llevan).
 * No hay "Otro" con texto libre: cada piso lleva un sabor y un relleno de la lista.
 */
@Injectable()
export class OpcionesTortaService {
  constructor(
    @InjectRepository(OpcionTorta)
    private readonly opciones: Repository<OpcionTorta>,
    private readonly recetas: RecetasService,
  ) {}

  /** Todas las opciones (también las desactivadas), por tipo y por nombre. */
  async listar(): Promise<OpcionTortaVista[]> {
    const todas = await this.opciones.find({
      order: { tipo: 'ASC', nombre: 'ASC' },
    });
    return todas.map(aVista);
  }

  /** Una opción por su identificador, o null si no existe. */
  async buscar(id: string): Promise<OpcionTortaVista | null> {
    const opcion = await this.opciones.findOneBy({ id });
    return opcion ? aVista(opcion) : null;
  }

  /** Los nombres que se ofrecen de un tipo: activos y con receta por kilo. */
  async activas(tipo: TipoOpcionTorta): Promise<string[]> {
    const filas = await this.opciones.find({
      where: { tipo, activo: true },
      order: { nombre: 'ASC' },
    });
    const conReceta = await this.recetas.deOpcionesTorta(
      filas.map((o) => o.id),
    );
    return filas.filter((o) => conReceta.has(o.id)).map((o) => o.nombre);
  }

  async crear(datos: CrearOpcionTortaDto): Promise<OpcionTortaVista> {
    await this.exigirNombreLibre(datos.tipo, datos.nombre);
    return aVista(
      await this.opciones.save(
        this.opciones.create({
          tipo: datos.tipo,
          nombre: datos.nombre,
          activo: true,
        }),
      ),
    );
  }

  async modificar(
    id: string,
    datos: ModificarOpcionTortaDto,
  ): Promise<OpcionTortaVista> {
    const opcion = await this.opciones.findOneBy({ id });
    if (!opcion) {
      throw new ErrorDeNegocio(
        'No encontramos esa opción.',
        404,
        'NO_ENCONTRADO',
      );
    }
    if (datos.nombre !== undefined && datos.nombre !== opcion.nombre) {
      await this.exigirNombreLibre(opcion.tipo, datos.nombre, opcion.id);
      opcion.nombre = datos.nombre;
    }
    if (datos.activo !== undefined) opcion.activo = datos.activo;
    return aVista(await this.opciones.save(opcion));
  }

  /**
   * Valida el sabor y el relleno de cada piso contra las opciones que se ofrecen (activas y con
   * receta) y los devuelve con el nombre tal como está en la lista.
   */
  async normalizarPisos<T extends PisoConOpciones>(pisos: T[]): Promise<T[]> {
    if (pisos.length === 0) return pisos;
    const [sabores, rellenos] = await Promise.all([
      this.activas(TipoOpcionTorta.Sabor),
      this.activas(TipoOpcionTorta.Relleno),
    ]);
    const buscar = (lista: string[], valor: string) =>
      lista.find((n) => claveDeOpcion(n) === claveDeOpcion(valor));
    const errores: Record<string, string[]> = {};
    const normalizados = pisos.map((piso, i) => {
      const sabor = buscar(sabores, piso.sabor);
      const relleno = buscar(rellenos, piso.relleno);
      if (!sabor) errores[`pisos.${i}.sabor`] = ['Elegí un sabor de la lista.'];
      if (!relleno) {
        errores[`pisos.${i}.relleno`] = ['Elegí un relleno de la lista.'];
      }
      return {
        ...piso,
        sabor: sabor ?? piso.sabor,
        relleno: relleno ?? piso.relleno,
      };
    });
    if (Object.keys(errores).length > 0) throw new ErrorDeCampos(errores);
    return normalizados;
  }

  private async exigirNombreLibre(
    tipo: TipoOpcionTorta,
    nombre: string,
    salvoId?: string,
  ): Promise<void> {
    if (claveDeOpcion(nombre) === claveDeOpcion(OPCION_OTRA)) {
      throw new ErrorDeCampo(
        'nombre',
        '"Otro" ya se ofrece siempre, con un texto libre.',
      );
    }
    const delTipo = await this.opciones.findBy({ tipo });
    const repetida = delTipo.find(
      (o) =>
        o.id !== salvoId && claveDeOpcion(o.nombre) === claveDeOpcion(nombre),
    );
    if (repetida) {
      throw new ErrorDeCampo(
        'nombre',
        `Ya existe "${repetida.nombre}"${repetida.activo ? '' : ' (desactivada: podés reactivarla)'}.`,
      );
    }
  }
}
