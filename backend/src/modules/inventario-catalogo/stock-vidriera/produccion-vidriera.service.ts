import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import type { Usuario } from '../../seguridad-acceso/empleados/entities/usuario.entity';
import { AvisosDeStockBajo } from '../insumos/avisos-stock-bajo';
import {
  type Consumo,
  ConsumoInsumosService,
  type ConsumoVerificado,
} from '../insumos/consumo-insumos.service';
import {
  type Producto,
  TipoProducto,
} from '../productos/entities/producto.entity';
import { ProductosService } from '../productos/productos.service';
import { factorDeConversion } from '../recetas/conversiones';
import type { EscalaReceta } from '../recetas/entities/escala-receta.entity';
import { RecetasService } from '../recetas/recetas.service';
import type {
  BuscarProductosParaProducirDto,
  RegistrarProduccionDto,
} from './dto/produccion-vidriera.dto';
import { ProduccionVidriera } from './entities/produccion-vidriera.entity';
import { desglosarStock } from './existencias-vidriera.service';
import { StockVidrieraService } from './stock-vidriera.service';

/** Un producto que se puede elaborar para la vitrina, con las escalas de su receta y su stock. */
export interface ProductoParaProducir {
  id: string;
  nombre: string;
  unidadBase: string;
  stock: number;
  escalas: {
    id: string;
    unidadesRinde: number;
    tiempoElaboracionHoras: number;
  }[];
}

/** Lo que va a pasar si se confirma la producción. */
export interface ProduccionCalculada {
  unidadesAAgregar: number;
  insumos: ConsumoVerificado[];
  /** Si alcanzan todos los insumos. */
  sePuedeRegistrar: boolean;
}

export interface ProduccionRegistrada {
  unidadesAgregadas: number;
  stockNuevo: number;
  desglose: { presentacion: string; cantidad: number }[];
  /** Por ejemplo, insumos que quedaron debajo de su mínimo. */
  avisos: string[];
}

/**
 * Registrar Producción de Vidriera: suma al stock del producto lo que se elaboró y descuenta de
 * los lotes (los que vencen primero) los insumos de la receta.
 */
@Injectable()
export class ProduccionVidrieraService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly productos: ProductosService,
    private readonly recetas: RecetasService,
    private readonly stock: StockVidrieraService,
    private readonly consumo: ConsumoInsumosService,
    private readonly avisosDeStockBajo: AvisosDeStockBajo,
  ) {}

  /** Productos activos de vidriera que se elaboran con receta, que coinciden con el texto. */
  async productosParaProducir(
    filtros: BuscarProductosParaProducirDto,
  ): Promise<ProductoParaProducir[]> {
    const texto = filtros.busqueda?.toLocaleLowerCase('es');
    const elaborados = (await this.productos.listarActivosDeVidriera()).filter(
      (p) =>
        p.tipoProducto === TipoProducto.Elaborado &&
        (!texto || p.nombre.toLocaleLowerCase('es').includes(texto)),
    );
    const [recetas, disponibles] = await Promise.all([
      this.recetas.deProductos(elaborados.map((p) => p.id)),
      this.stock.unidadesDisponibles(elaborados),
    ]);
    return elaborados
      .filter((p) => (recetas.get(p.id)?.escalas.length ?? 0) > 0)
      .map((p) => ({
        id: p.id,
        nombre: p.nombre,
        unidadBase: p.unidadBase,
        stock: disponibles.get(p.id) ?? 0,
        escalas: recetas.get(p.id)!.escalas.map((e) => ({
          id: e.id,
          unidadesRinde: e.unidadesRinde,
          tiempoElaboracionHoras: e.tiempoElaboracionHoras,
        })),
      }));
  }

  async calcular(datos: RegistrarProduccionDto): Promise<ProduccionCalculada> {
    const { escala } = await this.cargar(datos);
    const insumos = await this.consumo.verificar(
      consumosDeLaEscala(escala, datos.cantidadEscalas),
    );
    return {
      unidadesAAgregar: escala.unidadesRinde * datos.cantidadEscalas,
      insumos,
      sePuedeRegistrar: insumos.every((i) => i.alcanza),
    };
  }

  async registrar(
    datos: RegistrarProduccionDto,
    usuarioId: string,
  ): Promise<ProduccionRegistrada> {
    const { producto, escala } = await this.cargar(datos);
    const unidades = escala.unidadesRinde * datos.cantidadEscalas;
    const consumido = await this.dataSource.transaction(async (manager) => {
      const produccion = await manager.getRepository(ProduccionVidriera).save({
        fechaHora: new Date(),
        cantidadEscalas: datos.cantidadEscalas,
        producto,
        escala,
        usuario: { id: usuarioId } as Usuario,
      });
      const resultado = await this.consumo.consumir(
        manager,
        consumosDeLaEscala(escala, datos.cantidadEscalas),
        usuarioId,
        produccion,
      );
      await this.stock.reponer(manager, [{ producto, unidades }]);
      return resultado;
    });
    // Con la producción ya guardada se pide cotización por los insumos que quedaron bajos (MI-02).
    const avisos = [
      ...consumido.avisos,
      ...(await this.avisosDeStockBajo.notificar(consumido.insumosBajoMinimo)),
    ];
    const stockNuevo =
      (await this.stock.unidadesDisponibles([producto])).get(producto.id) ?? 0;
    return {
      unidadesAgregadas: unidades,
      stockNuevo,
      desglose: desglosarStock(stockNuevo, producto.modalidades ?? []),
      avisos,
    };
  }

  private async cargar(
    datos: RegistrarProduccionDto,
  ): Promise<{ producto: Producto; escala: EscalaReceta }> {
    const producto = await this.productos.cargarCompleto(datos.productoId);
    if (
      !producto ||
      !producto.activo ||
      !producto.vendeEnVidriera ||
      producto.tipoProducto !== TipoProducto.Elaborado
    ) {
      throw new ErrorDeCampo(
        'productoId',
        'Elegí un producto activo de la vidriera que se elabore con receta.',
      );
    }
    producto.modalidades = producto.modalidades.filter((m) => m.activo);
    const receta = (await this.recetas.deProductos([producto.id])).get(
      producto.id,
    );
    const escala = receta?.escalas.find((e) => e.id === datos.escalaId);
    if (!escala) {
      throw new ErrorDeCampo(
        'escalaId',
        'Elegí una de las escalas de la receta.',
      );
    }
    if (escala.detalles.length === 0) {
      throw new ErrorDeNegocio(
        'Esa escala de la receta no tiene insumos.',
        422,
      );
    }
    return { producto, escala };
  }
}

/** Lo que consume la escala por la cantidad de tandas, en la unidad de cada insumo. */
function consumosDeLaEscala(escala: EscalaReceta, tandas: number): Consumo[] {
  return escala.detalles.map((detalle) => {
    const factor =
      factorDeConversion(
        detalle.unidadMedida.sigla,
        detalle.insumo.unidadMedida.sigla,
      ) ?? 1;
    return {
      insumoId: detalle.insumo.id,
      // Hasta tres decimales, como cualquier cantidad de insumo.
      cantidad:
        Math.round(detalle.cantidadRequerida * factor * tandas * 1000) / 1000,
    };
  });
}
