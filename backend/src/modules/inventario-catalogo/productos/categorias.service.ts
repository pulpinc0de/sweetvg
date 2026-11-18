import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import { claveDeComparacion } from '../../../common/utils/texto';
import { CategoriaProducto } from './entities/categoria-producto.entity';

/** Una categoría con cuántos productos tiene (activos o no). */
export interface CategoriaVista {
  id: string;
  nombre: string;
  descripcion: string | null;
  cantidadProductos: number;
}

export interface DatosCategoria {
  nombre?: string;
  descripcion?: string;
}

type ConCantidad = CategoriaProducto & { cantidadProductos?: number };

const aVista = (c: ConCantidad): CategoriaVista => ({
  id: c.id,
  nombre: c.nombre,
  descripcion: c.descripcion,
  cantidadProductos: c.cantidadProductos ?? 0,
});

/** Una descripción vacía se guarda como "sin descripción". */
const descripcionOVacia = (texto: string | undefined): string | null =>
  texto && texto.length > 0 ? texto : null;

/**
 * Las categorías del catálogo. Las crea y modifica el Administrador. No se dan de baja: el modelo
 * no tiene un estado para ellas y todo producto necesita una.
 */
@Injectable()
export class CategoriasService {
  constructor(
    @InjectRepository(CategoriaProducto)
    private readonly categorias: Repository<CategoriaProducto>,
  ) {}

  async listar(): Promise<CategoriaVista[]> {
    const filas = await this.categorias
      .createQueryBuilder('categoria')
      .leftJoin('categoria.productos', 'producto')
      .select('categoria.id', 'id')
      .addSelect('categoria.nombre', 'nombre')
      .addSelect('categoria.descripcion', 'descripcion')
      .addSelect('COUNT(producto.id)::int', 'cantidadProductos')
      .groupBy('categoria.id')
      .orderBy('categoria.nombre', 'ASC')
      .getRawMany<ConCantidad>();
    return filas.map(aVista);
  }

  async crear(
    datos: DatosCategoria & { nombre: string },
  ): Promise<CategoriaVista> {
    await this.exigirNombreLibre(datos.nombre);
    const creada = await this.categorias.save(
      this.categorias.create({
        nombre: datos.nombre,
        descripcion: descripcionOVacia(datos.descripcion),
      }),
    );
    return aVista(creada);
  }

  async modificar(id: string, datos: DatosCategoria): Promise<CategoriaVista> {
    const categoria = await this.categorias.findOneBy({ id });
    if (!categoria) {
      throw new ErrorDeNegocio(
        'No encontramos esa categoría.',
        404,
        'NO_ENCONTRADO',
      );
    }
    if (datos.nombre !== undefined && datos.nombre !== categoria.nombre) {
      await this.exigirNombreLibre(datos.nombre, categoria.id);
      categoria.nombre = datos.nombre;
    }
    if (datos.descripcion !== undefined) {
      categoria.descripcion = descripcionOVacia(datos.descripcion);
    }
    await this.categorias.save(categoria);
    const [vista] = (await this.listar()).filter((c) => c.id === id);
    return vista;
  }

  /** No puede haber dos categorías que se llamen igual, sin contar mayúsculas, tildes ni espacios. */
  private async exigirNombreLibre(
    nombre: string,
    salvoId?: string,
  ): Promise<void> {
    const todas = await this.categorias.find();
    const repetida = todas.find(
      (c) =>
        c.id !== salvoId &&
        claveDeComparacion(c.nombre) === claveDeComparacion(nombre),
    );
    if (repetida) {
      throw new ErrorDeCampo(
        'nombre',
        `Ya existe una categoría con ese nombre: "${repetida.nombre}".`,
      );
    }
  }
}
