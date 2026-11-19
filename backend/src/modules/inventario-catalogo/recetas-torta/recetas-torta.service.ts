import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  ErrorDeCampos,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import { OpcionesTortaService } from '../../reportes-automatizaciones/configuracion/opciones-torta.service';
import { InsumosService } from '../insumos/insumos.service';
import {
  factorDeConversion,
  unidadesCompatibles,
} from '../recetas/conversiones';
import { RecetasService } from '../recetas/recetas.service';
import type { GuardarRecetaTortaDto } from './dto/guardar-receta-torta.dto';
import type {
  InsumoParaReceta,
  OpcionConReceta,
  RecetaTortaVista,
} from './dto/respuesta-receta-torta.dto';

/** Hasta cuántos insumos se ofrecen para elegir (todos los activos, en la práctica). */
const MAXIMO_INSUMOS = 500;

const opcionNoEncontrada = () =>
  new ErrorDeNegocio(
    'No encontramos ese sabor o relleno.',
    404,
    'NO_ENCONTRADO',
  );

/**
 * La receta por kilo de cada sabor y relleno de torta: qué insumos lleva un kilo. Con ella el
 * sistema sabe qué insumos necesita una torta personalizada.
 */
@Injectable()
export class RecetasTortaService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly opciones: OpcionesTortaService,
    private readonly recetas: RecetasService,
    private readonly insumos: InsumosService,
  ) {}

  /** Todos los sabores y rellenos (también los desactivados), con cuántos insumos lleva su receta. */
  async listar(): Promise<OpcionConReceta[]> {
    const opciones = await this.opciones.listar();
    const recetas = await this.recetas.deOpcionesTorta(
      opciones.map((o) => o.id),
    );
    return opciones.map((o) => ({
      ...o,
      cantidadDeInsumos: recetas.get(o.id)?.escalas[0]?.detalles.length ?? 0,
    }));
  }

  async ver(opcionId: string): Promise<RecetaTortaVista> {
    const opcion = await this.opciones.buscar(opcionId);
    if (!opcion) throw opcionNoEncontrada();
    const [receta, disponibles] = await Promise.all([
      this.recetas.deOpcionesTorta([opcionId]),
      this.insumosDisponibles(),
    ]);
    const detalles = receta.get(opcionId)?.escalas[0]?.detalles ?? [];
    return {
      opcion,
      insumos: detalles
        .map((d) => ({
          insumoId: d.insumo.id,
          nombre: d.insumo.nombre,
          cantidad: d.cantidadRequerida,
          unidadMedidaId: d.unidadMedida.id,
          sigla: d.unidadMedida.sigla,
        }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
      insumosDisponibles: disponibles,
    };
  }

  /** Reemplaza los insumos de la receta por kilo. Cada insumo, activo, una sola vez y en una unidad compatible. */
  async guardar(
    opcionId: string,
    datos: GuardarRecetaTortaDto,
  ): Promise<RecetaTortaVista> {
    const opcion = await this.opciones.buscar(opcionId);
    if (!opcion) throw opcionNoEncontrada();
    const [{ filas }, unidades] = await Promise.all([
      this.insumos.buscar({ activo: true, pagina: 1, limite: MAXIMO_INSUMOS }),
      this.insumos.listarUnidades(),
    ]);
    const activos = new Map(filas.map((i) => [i.id, i]));
    const siglas = new Map(unidades.map((u) => [u.id, u.sigla]));
    const errores: Record<string, string[]> = {};
    const vistos = new Set<string>();
    datos.insumos.forEach((linea, i) => {
      const insumo = activos.get(linea.insumoId);
      if (!insumo) {
        errores[`insumos.${i}.insumoId`] = ['Elegí un insumo activo.'];
        return;
      }
      if (vistos.has(insumo.id)) {
        errores[`insumos.${i}.insumoId`] = [`${insumo.nombre} está repetido.`];
      }
      vistos.add(insumo.id);
      const sigla = siglas.get(linea.unidadMedidaId);
      if (
        !sigla ||
        factorDeConversion(sigla, insumo.unidadMedida.sigla) === null
      ) {
        errores[`insumos.${i}.unidadMedidaId`] = [
          `${insumo.nombre} se mide en ${insumo.unidadMedida.sigla}: usá esa unidad o su equivalente.`,
        ];
      }
    });
    if (Object.keys(errores).length > 0) throw new ErrorDeCampos(errores);
    await this.dataSource.transaction((manager) =>
      this.recetas.guardarDeOpcionTorta(manager, opcion, datos.insumos),
    );
    return this.ver(opcionId);
  }

  private async insumosDisponibles(): Promise<InsumoParaReceta[]> {
    const [{ filas }, unidades] = await Promise.all([
      this.insumos.buscar({ activo: true, pagina: 1, limite: MAXIMO_INSUMOS }),
      this.insumos.listarUnidades(),
    ]);
    const porSigla = new Map(unidades.map((u) => [u.sigla, u]));
    return filas
      .map((i) => ({
        id: i.id,
        nombre: i.nombre,
        unidad: { id: i.unidadMedida.id, sigla: i.unidadMedida.sigla },
        unidadesPermitidas: unidadesCompatibles(i.unidadMedida.sigla)
          .map((s) => porSigla.get(s))
          .filter((u) => u !== undefined)
          .map((u) => ({ id: u.id, sigla: u.sigla })),
      }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }
}
