import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { StockVidriera } from './entities/stock-vidriera.entity';

@Injectable()
export class StockVidrieraService {
  constructor(
    @InjectRepository(StockVidriera)
    private readonly stock: Repository<StockVidriera>,
  ) {}

  /**
   * Cantidad disponible (en unidad base) de cada producto pedido. Los productos que nunca
   * tuvieron stock registrado no figuran en el resultado: quien consulta los toma como cero.
   */
  async cantidadesPorProducto(
    productoIds: string[],
  ): Promise<Map<string, number>> {
    if (productoIds.length === 0) return new Map();
    const filas = await this.stock.find({
      where: { productoId: In(productoIds) },
      select: { productoId: true, cantidadDisponible: true },
    });
    return new Map(filas.map((f) => [f.productoId, f.cantidadDisponible]));
  }
}
