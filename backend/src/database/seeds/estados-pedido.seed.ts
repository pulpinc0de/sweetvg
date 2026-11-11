import { DataSource } from 'typeorm';
import {
  EstadoPedido,
  NombreEstadoPedido,
} from '../../modules/pedidos-produccion/pedidos/entities/estado-pedido.entity';
import { Seed } from './seed.interface';

const ESTADOS: { nombre: NombreEstadoPedido; descripcion: string }[] = [
  {
    nombre: NombreEstadoPedido.PendienteDeSena,
    descripcion:
      'Confirmado por el negocio: espera que el cliente pague la seña.',
  },
  {
    nombre: NombreEstadoPedido.Senado,
    descripcion:
      'La seña fue acreditada: el pedido está confirmado y listo para producirse.',
  },
  {
    nombre: NombreEstadoPedido.EnProduccion,
    descripcion: 'Se está preparando. Ya no se puede cancelar.',
  },
  {
    nombre: NombreEstadoPedido.ListoParaEntrega,
    descripcion: 'Terminado y esperando que el cliente lo retire.',
  },
  {
    nombre: NombreEstadoPedido.Entregado,
    descripcion: 'El cliente lo retiró y el saldo está cobrado.',
  },
  {
    nombre: NombreEstadoPedido.Cancelado,
    descripcion: 'Se canceló. La seña, si se había pagado, no se reintegra.',
  },
];

/** Datos iniciales: los estados por los que pasa un pedido. */
export const estadosPedidoSeed: Seed = {
  nombre: 'estados de pedido',
  async ejecutar(dataSource: DataSource): Promise<void> {
    const repositorio = dataSource.getRepository(EstadoPedido);
    for (const estado of ESTADOS) {
      if (!(await repositorio.existsBy({ nombre: estado.nombre }))) {
        await repositorio.save(repositorio.create(estado));
      }
    }
  },
};
