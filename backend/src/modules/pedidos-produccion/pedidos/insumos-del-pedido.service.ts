import { Injectable, type OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, type EntityManager, In, Repository } from 'typeorm';
import { fechaLocalISO } from '../../../common/utils/fechas';
import { AvisosDeLoteNuevo } from '../../inventario-catalogo/insumos/avisos-lote-nuevo';
import { InsumosService } from '../../inventario-catalogo/insumos/insumos.service';
import { sumarCantidades } from '../../inventario-catalogo/insumos/cantidades';
import {
  type Necesidad,
  ReservasInsumoService,
} from '../../inventario-catalogo/insumos/reservas-insumo.service';
import { ProductosService } from '../../inventario-catalogo/productos/productos.service';
import { factorDeConversion } from '../../inventario-catalogo/recetas/conversiones';
import type { Receta } from '../../inventario-catalogo/recetas/entities/receta.entity';
import { RecetasService } from '../../inventario-catalogo/recetas/recetas.service';
import { TipoOpcionTorta } from '../../reportes-automatizaciones/configuracion/entities/opcion-torta.entity';
import {
  claveDeOpcion,
  OpcionesTortaService,
} from '../../reportes-automatizaciones/configuracion/opciones-torta.service';
import { PRODUCTO_DE_CUBIERTA } from '../solicitudes-negocio/solicitudes.opciones';
import { NombreEstadoPedido } from './entities/estado-pedido.entity';
import { Pedido } from './entities/pedido.entity';

/** Lo que importa de un pedido para saber qué insumos lleva. */
interface PedidoParaInsumos {
  cubierta: string | null;
  pisos: { pesoKg: number; sabor: string; relleno: string }[];
  detalles: { producto: { id: string }; cantidad: number }[];
}

/** Un insumo del pedido: lo que necesita, lo que tiene reservado y si algo vence antes del retiro. */
export interface InsumoDelPedido {
  insumoId: string;
  insumo: string;
  unidad: string;
  necesario: number;
  reservado: number;
  consumido: number;
  faltante: number;
  /** Alguno de los lotes reservados vence antes del día de retiro. */
  venceAntesDelRetiro: boolean;
}

/** Cómo están los insumos de un pedido, con los avisos para el negocio. */
export interface EstadoDeInsumos {
  insumos: InsumoDelPedido[];
  avisos: string[];
}

/** Un pedido en curso con algún problema de insumos, para avisarle al negocio. */
export interface PedidoConAvisoDeInsumos {
  pedidoId: string;
  numero: number;
  fechaRetiro: Date;
  avisos: string[];
}

/** Los estados en que un pedido tiene (o debería tener) sus insumos apartados. */
const ESTADOS_CON_RESERVA = [
  NombreEstadoPedido.PendienteDeSena,
  NombreEstadoPedido.Senado,
];

/** Las escalas de una receta, de la que más rinde a la que menos. */
const escalasDeMayorAMenor = (receta: Receta) =>
  [...receta.escalas].sort((a, b) => b.unidadesRinde - a.unidadesRinde);

/**
 * Qué insumos lleva un pedido personalizado (decisión del 19/11/2026): cada piso, la receta por
 * kilo de su sabor y de su relleno por sus kilos; la cubierta, la receta de su producto por el peso
 * total; la mesa dulce, las escalas de la receta de cada producto. Los reserva al tomar el pedido
 * y completa los que faltan cuando entra un lote nuevo.
 */
@Injectable()
export class InsumosDelPedidoService implements OnModuleInit {
  constructor(
    @InjectRepository(Pedido) private readonly pedidos: Repository<Pedido>,
    private readonly dataSource: DataSource,
    private readonly recetas: RecetasService,
    private readonly productos: ProductosService,
    private readonly opciones: OpcionesTortaService,
    private readonly reservas: ReservasInsumoService,
    private readonly avisosDeLoteNuevo: AvisosDeLoteNuevo,
    private readonly insumos: InsumosService,
  ) {}

  onModuleInit(): void {
    this.avisosDeLoteNuevo.suscribir((insumoId) =>
      this.completarFaltantes(insumoId),
    );
  }

  /** Lo que necesita el pedido de cada insumo, en la unidad del insumo. */
  async necesidades(pedido: PedidoParaInsumos): Promise<Necesidad[]> {
    const total = new Map<string, number>();
    const sumar = (receta: Receta | undefined, veces: number) => {
      const escala = receta?.escalas[0];
      if (!escala) return;
      for (const detalle of escala.detalles) {
        const factor = factorDeConversion(
          detalle.unidadMedida.sigla,
          detalle.insumo.unidadMedida.sigla,
        );
        if (factor === null) continue;
        const cantidad =
          (detalle.cantidadRequerida * factor * veces) / escala.unidadesRinde;
        total.set(
          detalle.insumo.id,
          sumarCantidades([total.get(detalle.insumo.id) ?? 0, cantidad]),
        );
      }
    };

    if (pedido.pisos.length > 0) {
      const opciones = await this.opciones.listar();
      const idDe = (tipo: TipoOpcionTorta, nombre: string) =>
        opciones.find(
          (o) =>
            o.tipo === tipo &&
            claveDeOpcion(o.nombre) === claveDeOpcion(nombre),
        )?.id;
      const ids = pedido.pisos.flatMap((p) => [
        idDe(TipoOpcionTorta.Sabor, p.sabor),
        idDe(TipoOpcionTorta.Relleno, p.relleno),
      ]);
      const recetasDeOpciones = await this.recetas.deOpcionesTorta(
        ids.filter((id): id is string => id !== undefined),
      );
      for (const piso of pedido.pisos) {
        for (const [tipo, nombre] of [
          [TipoOpcionTorta.Sabor, piso.sabor],
          [TipoOpcionTorta.Relleno, piso.relleno],
        ] as const) {
          const id = idDe(tipo, nombre);
          sumar(id ? recetasDeOpciones.get(id) : undefined, piso.pesoKg);
        }
      }
      if (pedido.cubierta) {
        const presentacion = await this.productos.buscarPresentacionPorNombre(
          PRODUCTO_DE_CUBIERTA[
            pedido.cubierta as keyof typeof PRODUCTO_DE_CUBIERTA
          ],
          'Kilo',
        );
        const productoId = presentacion?.producto.id;
        if (productoId) {
          const receta = (await this.recetas.deProductos([productoId])).get(
            productoId,
          );
          const referencia =
            receta?.escalas.find((e) => e.esReferencia) ?? receta?.escalas[0];
          if (receta && referencia) {
            sumar(
              { ...receta, escalas: [referencia] },
              sumarCantidades(pedido.pisos.map((p) => p.pesoKg)),
            );
          }
        }
      }
    }

    if (pedido.detalles.length > 0) {
      const ids = pedido.detalles.map((d) => d.producto.id);
      const recetas = await this.recetas.deProductos(ids);
      for (const detalle of pedido.detalles) {
        const receta = recetas.get(detalle.producto.id);
        if (!receta || receta.escalas.length === 0) continue;
        // Se combinan escalas: primero la que más rinde que entre, hasta cubrir la cantidad.
        let pendiente = detalle.cantidad;
        const escalas = escalasDeMayorAMenor(receta);
        while (pendiente > 0) {
          const escala =
            escalas.find((e) => e.unidadesRinde <= pendiente) ??
            escalas[escalas.length - 1];
          sumar({ ...receta, escalas: [escala] }, escala.unidadesRinde);
          pendiente -= escala.unidadesRinde;
        }
      }
    }
    return [...total.entries()].map(([insumoId, cantidad]) => ({
      insumoId,
      cantidad: Math.round(cantidad * 1000) / 1000,
    }));
  }

  /**
   * Lo que costaron los insumos de la torta de cada pedido (sin los de su mesa dulce, que ya se
   * cuentan con el costo de cada producto). Un pedido sin consumos registrados no figura.
   */
  async costoDeInsumosDeTortas(
    pedidos: (PedidoParaInsumos & { id: string })[],
  ): Promise<Map<string, number>> {
    const consumido = await this.reservas.consumidoPorPedidos(
      pedidos.map((p) => p.id),
    );
    const costos = new Map<string, number>();
    for (const pedido of pedidos) {
      const lineas = consumido.get(pedido.id);
      if (!lineas) continue;
      let parteDeLaTorta = (_insumoId: string) => 1;
      if (pedido.detalles.length > 0) {
        // Un insumo que usan las dos partes se reparte según lo que pide cada receta.
        const [torta, mesa] = await Promise.all(
          [
            { ...pedido, detalles: [] },
            { ...pedido, pisos: [] },
          ].map(
            async (parte) =>
              new Map(
                (await this.necesidades(parte)).map((n) => [
                  n.insumoId,
                  n.cantidad,
                ]),
              ),
          ),
        );
        parteDeLaTorta = (insumoId) => {
          const deLaMesa = mesa.get(insumoId) ?? 0;
          const deLaTorta = torta.get(insumoId) ?? 0;
          return deLaMesa === 0 ? 1 : deLaTorta / (deLaTorta + deLaMesa);
        };
      }
      const costo = lineas.reduce(
        (suma, l) => suma + l.costo * parteDeLaTorta(l.insumoId),
        0,
      );
      costos.set(pedido.id, Math.round(costo * 100) / 100);
    }
    return costos;
  }

  /**
   * Reserva los insumos del pedido recién creado, dentro de la misma transacción: si alguno no
   * alcanza, no se toma el pedido y se dice qué falta.
   */
  async reservarAlCrear(
    manager: EntityManager,
    pedidoId: string,
  ): Promise<void> {
    const pedido = await manager.getRepository(Pedido).findOneOrFail({
      where: { id: pedidoId },
      relations: { pisos: true, detalles: { producto: true } },
    });
    await this.reservas.reservar(
      manager,
      pedidoId,
      await this.necesidades(pedido),
      fechaLocalISO(pedido.fechaEntregaComprometida),
      false,
    );
  }

  /** Cómo están los insumos de un pedido: lo necesario, lo reservado, lo que falta y los avisos. */
  async estado(pedido: Pedido): Promise<EstadoDeInsumos | null> {
    if (!(await this.reservas.tieneReservas(pedido.id))) return null;
    const [necesidades, reservas] = await Promise.all([
      this.necesidades(pedido),
      this.reservas.delPedido(pedido.id),
    ]);
    const retiro = fechaLocalISO(pedido.fechaEntregaComprometida);
    const enCurso = (ESTADOS_CON_RESERVA as string[]).includes(
      pedido.estado.nombre,
    );
    const porInsumo = new Map<string, InsumoDelPedido>();
    for (const r of reservas) {
      const linea = porInsumo.get(r.insumoId) ?? {
        insumoId: r.insumoId,
        insumo: r.insumo,
        unidad: r.unidad,
        necesario: 0,
        reservado: 0,
        consumido: 0,
        faltante: 0,
        venceAntesDelRetiro: false,
      };
      if (r.estado === 'Activa') {
        linea.reservado = sumarCantidades([linea.reservado, r.cantidad]);
        if (r.venceElLote !== null && r.venceElLote < retiro)
          linea.venceAntesDelRetiro = true;
      } else {
        linea.consumido = sumarCantidades([linea.consumido, r.cantidad]);
      }
      porInsumo.set(r.insumoId, linea);
    }
    // Un insumo que necesita y del que no tiene nada reservado (por ejemplo, porque venció su
    // lote) también se muestra: es lo que falta.
    const sinReserva = necesidades.filter((n) => !porInsumo.has(n.insumoId));
    const nombres = new Map(
      (await this.insumos.listarPorIds(sinReserva.map((n) => n.insumoId))).map(
        (i) => [i.id, i],
      ),
    );
    for (const n of sinReserva) {
      const insumo = nombres.get(n.insumoId);
      if (!insumo) continue;
      porInsumo.set(n.insumoId, {
        insumoId: n.insumoId,
        insumo: insumo.nombre,
        unidad: insumo.unidadMedida.sigla,
        necesario: 0,
        reservado: 0,
        consumido: 0,
        faltante: 0,
        venceAntesDelRetiro: false,
      });
    }
    for (const n of necesidades) {
      const linea = porInsumo.get(n.insumoId);
      if (linea) linea.necesario = n.cantidad;
    }
    const insumos = [...porInsumo.values()].map((l) => ({
      ...l,
      faltante: enCurso
        ? Math.max(0, Math.round((l.necesario - l.reservado) * 1000) / 1000)
        : 0,
    }));
    const avisos = [
      ...insumos
        .filter((i) => i.faltante > 0)
        .map(
          (i) =>
            `Faltan ${i.faltante} ${i.unidad} de ${i.insumo}: se reservan cuando entre un lote.`,
        ),
      ...insumos
        .filter((i) => enCurso && i.venceAntesDelRetiro)
        .map(
          (i) =>
            `Parte de ${i.insumo} reservado vence antes del día de retiro.`,
        ),
    ];
    return {
      insumos: insumos.sort((a, b) => a.insumo.localeCompare(b.insumo, 'es')),
      avisos,
    };
  }

  /** Los pedidos en curso con insumos faltantes o con lotes que vencen antes del retiro. */
  async pedidosConAvisos(): Promise<PedidoConAvisoDeInsumos[]> {
    const enCurso = await this.cargarEnCurso();
    const resultado: PedidoConAvisoDeInsumos[] = [];
    for (const pedido of enCurso) {
      const estado = await this.estado(pedido);
      if (estado && estado.avisos.length > 0) {
        resultado.push({
          pedidoId: pedido.id,
          numero: pedido.numeroPedido,
          fechaRetiro: pedido.fechaEntregaComprometida,
          avisos: estado.avisos,
        });
      }
    }
    return resultado;
  }

  /**
   * Entró un lote del insumo: a los pedidos en curso que les falta ese insumo se les reserva lo
   * que falta, del retiro más próximo al más lejano.
   */
  async completarFaltantes(insumoId: string): Promise<void> {
    const enCurso = await this.cargarEnCurso();
    if (enCurso.length === 0) return;
    const reservado = await this.reservas.reservadoPorPedido(
      enCurso.map((p) => p.id),
    );
    for (const pedido of enCurso) {
      if (!(await this.reservas.tieneReservas(pedido.id))) continue;
      const necesidad = (await this.necesidades(pedido)).find(
        (n) => n.insumoId === insumoId,
      );
      if (!necesidad) continue;
      const falta =
        Math.round(
          (necesidad.cantidad -
            (reservado.get(pedido.id)?.get(insumoId) ?? 0)) *
            1000,
        ) / 1000;
      if (falta <= 0) continue;
      await this.dataSource.transaction((manager) =>
        this.reservas.reservar(
          manager,
          pedido.id,
          [{ insumoId, cantidad: falta }],
          fechaLocalISO(pedido.fechaEntregaComprometida),
          true,
        ),
      );
    }
  }

  private cargarEnCurso(): Promise<Pedido[]> {
    return this.pedidos.find({
      where: { estado: { nombre: In(ESTADOS_CON_RESERVA) } },
      relations: { estado: true, pisos: true, detalles: { producto: true } },
      order: { fechaEntregaComprometida: 'ASC' },
    });
  }
}
