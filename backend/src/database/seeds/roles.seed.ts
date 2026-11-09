import { DataSource } from 'typeorm';
import {
  NombreRol,
  Rol,
} from '../../modules/seguridad-acceso/empleados/entities/rol.entity';
import { Seed } from './seed.interface';

const ROLES: { nombre: NombreRol; descripcion: string }[] = [
  {
    nombre: NombreRol.Administrador,
    descripcion: 'Acceso total al sistema.',
  },
  {
    nombre: NombreRol.Empleado,
    descripcion:
      'Punto de venta, pedidos, producción y existencias. Sin reportes, usuarios ni configuración.',
  },
  {
    nombre: NombreRol.Cliente,
    descripcion: 'Compra y solicita pedidos desde la tienda online.',
  },
];

export const rolesSeed: Seed = {
  nombre: 'roles',
  async ejecutar(dataSource: DataSource): Promise<void> {
    const repositorio = dataSource.getRepository(Rol);
    for (const rol of ROLES) {
      const existe = await repositorio.existsBy({ nombre: rol.nombre });
      if (!existe) await repositorio.save(repositorio.create(rol));
    }
  },
};
