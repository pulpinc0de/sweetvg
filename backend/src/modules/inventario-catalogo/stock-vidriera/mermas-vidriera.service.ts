import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ErrorDeCampo } from '../../../common/errores/excepciones';
import type { Usuario } from '../../seguridad-acceso/empleados/entities/usuario.entity';
import { TipoProducto } from '../productos/entities/producto.entity';
import { ProductosService } from '../productos/productos.service';
import type { RegistrarMermaDto } from './dto/produccion-vidriera.dto';
import { MermaVidriera } from './entities/merma-vidriera.entity';
import { desglosarStock } from './existencias-vidriera.service';
import { StockVidrieraService } from './stock-vidriera.service';

export interface MermaRegistrada {
  stockNuevo: number;
  desglose: { presentacion: string; cantidad: number }[];
}

/**
 * Registrar Merma de Vidriera: productos terminados que se perdieron sin venderse. Descuenta el
 * stock de la vidriera y deja quién, cuándo y por qué.
 */
@Injectable()
export class MermasVidrieraService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly productos: ProductosService,
    private readonly stock: StockVidrieraService,
  ) {}

  async registrar(
    datos: RegistrarMermaDto,
    usuarioId: string,
  ): Promise<MermaRegistrada> {
    const producto = await this.productos.cargarCompleto(datos.productoId);
    if (!producto || !producto.activo || !producto.vendeEnVidriera) {
      throw new ErrorDeCampo(
        'productoId',
        'Elegí un producto activo de la vidriera.',
      );
    }
    if (producto.tipoProducto === TipoProducto.Compuesto) {
      throw new ErrorDeCampo(
        'productoId',
        'Las cajas y los packs no tienen stock propio: registrá la merma de cada producto que la compone.',
      );
    }
    await this.dataSource.transaction(async (manager) => {
      // Se descuenta con la fila del stock bloqueada; si no alcanza, no se guarda nada.
      const [faltante] = await this.stock.descontar(manager, [
        { producto, unidades: datos.cantidad },
      ]);
      if (faltante) {
        throw new ErrorDeCampo(
          'cantidad',
          `En la vidriera hay ${faltante.disponibles} ${producto.unidadBase}: no se puede registrar una merma mayor.`,
        );
      }
      await manager.getRepository(MermaVidriera).save({
        fechaHora: new Date(),
        cantidad: datos.cantidad,
        motivo: datos.motivo,
        producto,
        usuario: { id: usuarioId } as Usuario,
      });
    });
    const stockNuevo =
      (await this.stock.unidadesDisponibles([producto])).get(producto.id) ?? 0;
    return {
      stockNuevo,
      desglose: desglosarStock(
        stockNuevo,
        producto.modalidades.filter((m) => m.activo),
      ),
    };
  }
}
