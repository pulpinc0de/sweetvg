import { DataSource } from 'typeorm';
import {
  MedioPago,
  NombreMedioPago,
} from '../../modules/punto-venta/pagos/entities/medio-pago.entity';
import { Seed } from './seed.interface';

const MEDIOS: { nombre: NombreMedioPago; descripcion: string }[] = [
  {
    nombre: NombreMedioPago.Efectivo,
    descripcion:
      'Pago en efectivo en el mostrador. Se registra el monto recibido y el vuelto.',
  },
  {
    nombre: NombreMedioPago.Transferencia,
    descripcion: 'Transferencia bancaria recibida por fuera del sistema.',
  },
  {
    nombre: NombreMedioPago.QR,
    descripcion: 'Código QR de MercadoPago en el mostrador.',
  },
  {
    nombre: NombreMedioPago.BilleteraVirtual,
    descripcion:
      'Pago online con billetera virtual (MercadoPago) desde la tienda.',
  },
];

/** Datos iniciales: los medios de pago que existen en el sistema. */
export const mediosPagoSeed: Seed = {
  nombre: 'medios de pago',
  async ejecutar(dataSource: DataSource): Promise<void> {
    const repositorio = dataSource.getRepository(MedioPago);
    for (const medio of MEDIOS) {
      if (!(await repositorio.existsBy({ nombre: medio.nombre }))) {
        await repositorio.save(repositorio.create(medio));
      }
    }
  },
};
