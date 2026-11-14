import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ErrorDeNegocio } from '../../../common/errores/excepciones';
import { NombreEstadoPedido } from '../../pedidos-produccion/pedidos/entities/estado-pedido.entity';
import { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import { MotivoPrecioProducto } from '../precios/entities/historial-precio-producto.entity';
import { PreciosService } from '../precios/precios.service';
import type { Producto } from '../productos/entities/producto.entity';
import { ProductosService } from '../productos/productos.service';
import { RecetasService } from '../recetas/recetas.service';
import { CostosProductoService } from './costos-producto.service';
import type { CostosCalculados } from './dto/respuesta-producto.dto';

/** Los pedidos que todavía no terminaron: mientras un producto esté en uno, no se desactiva. */
const PEDIDOS_EN_CURSO: NombreEstadoPedido[] = [
  NombreEstadoPedido.PendienteDeSena,
  NombreEstadoPedido.Senado,
  NombreEstadoPedido.EnProduccion,
  NombreEstadoPedido.ListoParaEntrega,
];

const productoNoEncontrado = () =>
  new ErrorDeNegocio('No encontramos el producto.', 404, 'NO_ENCONTRADO');

/** Desactivar y Reactivar Producto del Catálogo. */
@Injectable()
export class EstadoProductosService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly productos: ProductosService,
    private readonly recetas: RecetasService,
    private readonly precios: PreciosService,
    private readonly costos: CostosProductoService,
    private readonly pedidos: PedidosService,
  ) {}

  /** Por qué no se puede desactivar (o `null` si se puede). */
  async motivoParaNoDesactivar(producto: Producto): Promise<string | null> {
    if (!producto.activo) return 'El producto ya está inactivo.';
    const enPedidos = await this.pedidos.contarConProductoEnEstados(
      producto.id,
      PEDIDOS_EN_CURSO,
    );
    return enPedidos > 0
      ? 'El producto forma parte de pedidos personalizados en curso. No se puede ocultar hasta entregarlos o cancelarlos.'
      : null;
  }

  /**
   * Por qué no se puede reactivar (o `null` si se puede): sus insumos y componentes tienen que
   * seguir activos, y su costo se tiene que poder calcular con los precios vigentes.
   */
  async motivoParaNoReactivar(
    producto: Producto,
    costos: CostosCalculados,
  ): Promise<string | null> {
    if (producto.activo) return 'El producto ya está activo.';
    const inactivos = [
      ...producto.componentes
        .filter((c) => !c.componente.activo)
        .map((c) => c.componente.nombre),
      ...(await this.insumosInactivos(producto.id)),
    ];
    if (inactivos.length > 0) {
      return `Usa ${inactivos.join(', ')}, que ya no están activos. Corregilo en "Modificar producto" antes de reactivarlo.`;
    }
    if (costos.faltantes.length > 0 || !costos.costo) {
      return `No se puede calcular su costo. ${costos.faltantes.join(' ')}`;
    }
    return null;
  }

  /** Baja lógica: deja de verse en el punto de venta y en la tienda. Su historial queda. */
  async desactivar(id: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const producto = await this.productos.bloquear(manager, id);
      if (!producto) throw productoNoEncontrado();
      const motivo = await this.motivoParaNoDesactivar(producto);
      if (motivo) throw new ErrorDeNegocio(motivo, 409);
      await this.productos.guardarProducto(manager, { id, activo: false });
    });
  }

  /**
   * Lo vuelve a poner a la venta con su receta y sus precios. Si su costo cambió mientras estuvo
   * inactivo, registra el nuevo en el historial de cada presentación.
   */
  async reactivar(id: string, usuarioId: string): Promise<void> {
    const producto = await this.productos.cargarCompleto(id);
    if (!producto) throw productoNoEncontrado();
    const costos = await this.costos.deProductoGuardado(producto);
    const motivo = await this.motivoParaNoReactivar(producto, costos);
    if (motivo) throw new ErrorDeNegocio(motivo, 409);

    const vigentes = await this.precios.vigentesDePresentaciones(
      producto.modalidades.map((m) => m.id),
    );
    await this.dataSource.transaction(async (manager) => {
      const bloqueado = await this.productos.bloquear(manager, id);
      if (!bloqueado || bloqueado.activo) {
        throw new ErrorDeNegocio('El producto ya está activo.', 409);
      }
      await this.productos.guardarProducto(manager, { id, activo: true });
      const momento = new Date();
      for (const presentacion of costos.presentaciones) {
        const modalidad = producto.modalidades.find(
          (m) => m.id === presentacion.id,
        );
        if (!modalidad || presentacion.costo === null) continue;
        if (vigentes.get(modalidad.id)?.costoTotal === presentacion.costo) {
          continue;
        }
        await this.precios.registrarPresentacion(
          manager,
          {
            modalidad,
            costoTotal: presentacion.costo,
            precioVenta: modalidad.precioVenta,
            motivo: MotivoPrecioProducto.Reactivacion,
            usuarioId,
          },
          momento,
        );
      }
    });
  }

  private async insumosInactivos(productoId: string): Promise<string[]> {
    const receta = (await this.recetas.deProductos([productoId])).get(
      productoId,
    );
    const nombres = new Set<string>();
    for (const escala of receta?.escalas ?? []) {
      for (const detalle of escala.detalles) {
        if (!detalle.insumo.activo) nombres.add(detalle.insumo.nombre);
      }
    }
    return [...nombres];
  }
}
