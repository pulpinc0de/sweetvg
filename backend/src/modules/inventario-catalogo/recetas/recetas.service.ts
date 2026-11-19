import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ErrorDeNegocio } from '../../../common/errores/excepciones';
import { type EntityManager, In, Repository } from 'typeorm';
import type { Insumo } from '../insumos/entities/insumo.entity';
import type { UnidadMedida } from '../insumos/entities/unidad-medida.entity';
import type { Producto } from '../productos/entities/producto.entity';
import { DetalleReceta } from './entities/detalle-receta.entity';
import { EscalaReceta } from './entities/escala-receta.entity';
import { Receta } from './entities/receta.entity';

/** Una escala tal como se guarda: ya validada por quien llama. */
export interface EscalaAGuardar {
  unidadesRinde: number;
  tiempoElaboracionHoras: number;
  esReferencia: boolean;
  insumos: { insumoId: string; cantidad: number; unidadMedidaId: string }[];
}

/** Acceso a las recetas, sus escalas y los insumos de cada escala. */
@Injectable()
export class RecetasService {
  constructor(
    @InjectRepository(Receta)
    private readonly recetas: Repository<Receta>,
    @InjectRepository(DetalleReceta)
    private readonly detalles: Repository<DetalleReceta>,
  ) {}

  /** La receta de cada producto dado que tenga una, con sus escalas (de menor a mayor) y sus insumos. */
  async deProductos(productoIds: string[]): Promise<Map<string, Receta>> {
    if (productoIds.length === 0) return new Map();
    const recetas = await this.recetas.find({
      where: { producto: { id: In(productoIds) } },
      relations: {
        producto: true,
        escalas: {
          detalles: { insumo: { unidadMedida: true }, unidadMedida: true },
        },
      },
      order: { escalas: { unidadesRinde: 'ASC' } },
    });
    return new Map(recetas.map((r) => [(r.producto as Producto).id, r]));
  }

  /** La receta por kilo de cada sabor o relleno dado que tenga una, con sus insumos. */
  async deOpcionesTorta(opcionIds: string[]): Promise<Map<string, Receta>> {
    if (opcionIds.length === 0) return new Map();
    const recetas = await this.recetas.find({
      where: { opcionTorta: { id: In(opcionIds) } },
      relations: {
        opcionTorta: true,
        escalas: {
          detalles: { insumo: { unidadMedida: true }, unidadMedida: true },
        },
      },
    });
    return new Map(
      recetas.map((r) => [(r.opcionTorta as { id: string }).id, r]),
    );
  }

  /**
   * Guarda la receta por kilo de un sabor o un relleno: una sola escala de 1 kg con sus insumos.
   * Sin insumos, la receta se borra.
   */
  async guardarDeOpcionTorta(
    manager: EntityManager,
    opcion: { id: string; nombre: string },
    insumos: EscalaAGuardar['insumos'],
  ): Promise<void> {
    const repoRecetas = manager.getRepository(Receta);
    const repoEscalas = manager.getRepository(EscalaReceta);
    const repoDetalles = manager.getRepository(DetalleReceta);
    const existente = await repoRecetas.findOne({
      where: { opcionTorta: { id: opcion.id } },
      relations: { escalas: true },
    });
    if (insumos.length === 0) {
      if (existente) await repoRecetas.delete(existente.id);
      return;
    }
    const nombre = `${opcion.nombre} (por kilo)`;
    const receta =
      existente ??
      (await repoRecetas.save(
        repoRecetas.create({
          nombre,
          descripcionElaboracion: null,
          opcionTorta: { id: opcion.id },
          producto: null,
          escalas: [],
        }),
      ));
    if (existente) await repoRecetas.update(receta.id, { nombre });
    let escala = receta.escalas[0];
    if (escala) {
      await repoDetalles.delete({ escala: { id: escala.id } });
    } else {
      escala = await repoEscalas.save(
        repoEscalas.create({
          receta: { id: receta.id },
          unidadesRinde: 1,
          tiempoElaboracionHoras: 0,
          esReferencia: true,
        }),
      );
    }
    await repoDetalles.save(
      insumos.map((i) =>
        repoDetalles.create({
          escala: { id: escala.id },
          insumo: { id: i.insumoId } as Insumo,
          unidadMedida: { id: i.unidadMedidaId } as UnidadMedida,
          cantidadRequerida: i.cantidad,
        }),
      ),
    );
  }

  /**
   * Guarda la receta del producto. Las escalas se identifican por cuánto rinden: las que siguen
   * se actualizan (y se reemplazan sus insumos), las nuevas se crean y las que ya no están se borran.
   */
  async guardar(
    manager: EntityManager,
    producto: Producto,
    datos: { nombre: string; descripcionElaboracion: string | null },
    escalas: EscalaAGuardar[],
  ): Promise<void> {
    const repoRecetas = manager.getRepository(Receta);
    const repoEscalas = manager.getRepository(EscalaReceta);
    const repoDetalles = manager.getRepository(DetalleReceta);

    let receta = await repoRecetas.findOne({
      where: { producto: { id: producto.id } },
      relations: { escalas: true },
    });
    if (receta) {
      await repoRecetas.update(receta.id, datos);
    } else {
      receta = await repoRecetas.save(
        repoRecetas.create({ ...datos, producto, escalas: [] }),
      );
    }

    const existentes = new Map(receta.escalas.map((e) => [e.unidadesRinde, e]));
    const quedan = new Set(escalas.map((e) => e.unidadesRinde));
    const sobran = receta.escalas.filter((e) => !quedan.has(e.unidadesRinde));
    if (sobran.length > 0) {
      try {
        await repoEscalas.delete(sobran.map((e) => e.id));
      } catch (error) {
        // Una escala con producciones registradas no se borra: el historial la necesita.
        if (
          (error as { driverError?: { code?: string } }).driverError?.code ===
          '23503'
        ) {
          throw new ErrorDeNegocio(
            `No se puede quitar la escala de ${sobran.map((e) => e.unidadesRinde).join(', ')} unidades: ya se registraron producciones con ella.`,
            409,
          );
        }
        throw error;
      }
    }
    // Primero se sacan las referencias para no chocar con "una sola referencia por receta".
    await repoEscalas.update(
      { receta: { id: receta.id } },
      { esReferencia: false },
    );

    for (const escala of escalas) {
      let guardada = existentes.get(escala.unidadesRinde);
      if (guardada) {
        await repoEscalas.update(guardada.id, {
          tiempoElaboracionHoras: escala.tiempoElaboracionHoras,
        });
        await repoDetalles.delete({ escala: { id: guardada.id } });
      } else {
        guardada = await repoEscalas.save(
          repoEscalas.create({
            receta: { id: receta.id },
            unidadesRinde: escala.unidadesRinde,
            tiempoElaboracionHoras: escala.tiempoElaboracionHoras,
            esReferencia: false,
          }),
        );
      }
      await repoDetalles.save(
        escala.insumos.map((i) =>
          repoDetalles.create({
            escala: { id: guardada.id },
            insumo: { id: i.insumoId } as Insumo,
            unidadMedida: { id: i.unidadMedidaId } as UnidadMedida,
            cantidadRequerida: i.cantidad,
          }),
        ),
      );
    }
    const referencia = escalas.find((e) => e.esReferencia);
    if (referencia) {
      await repoEscalas.update(
        { receta: { id: receta.id }, unidadesRinde: referencia.unidadesRinde },
        { esReferencia: true },
      );
    }
  }

  /** Borra la receta del producto (por ejemplo, si pasó a ser una caja sin insumos adicionales). */
  async borrar(manager: EntityManager, productoId: string): Promise<void> {
    await manager
      .getRepository(Receta)
      .delete({ producto: { id: productoId } });
  }

  /** Los productos cuya escala de referencia usa el insumo: su costo depende de su precio. */
  async productosCuyoCostoUsa(insumoId: string): Promise<string[]> {
    const filas = await this.detalles.find({
      where: { insumo: { id: insumoId }, escala: { esReferencia: true } },
      relations: { escala: { receta: { producto: true } } },
    });
    return [
      ...new Set(
        filas.flatMap((f) =>
          f.escala.receta.producto ? [f.escala.receta.producto.id] : [],
        ),
      ),
    ];
  }

  /** Cada uso del insumo en las recetas de productos: producto, escala y cantidad. */
  async usosDelInsumo(
    insumoId: string,
  ): Promise<
    (DetalleReceta & { escala: { receta: { producto: Producto } } })[]
  > {
    const usos = await this.detalles.find({
      where: { insumo: { id: insumoId } },
      relations: { unidadMedida: true, escala: { receta: { producto: true } } },
    });
    // Las recetas por kilo de sabores y rellenos no son de un producto.
    return usos.filter(
      (
        u,
      ): u is DetalleReceta & { escala: { receta: { producto: Producto } } } =>
        u.escala.receta.producto !== null,
    );
  }

  /** Los productos que usan el insumo en alguna escala de su receta. */
  async productosQueUsan(insumoId: string): Promise<string[]> {
    const filas = await this.detalles.find({
      where: { insumo: { id: insumoId } },
      relations: { escala: { receta: { producto: true } } },
    });
    return [
      ...new Set(
        filas.flatMap((f) =>
          f.escala.receta.producto ? [f.escala.receta.producto.id] : [],
        ),
      ),
    ];
  }
}
