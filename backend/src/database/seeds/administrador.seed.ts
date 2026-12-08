import { DataSource } from 'typeorm';
import {
  MENSAJE_REGLA_CONTRASENA,
  REGLA_CONTRASENA,
  hashearContrasena,
} from '../../common/utils/contrasena';
import { fechaLocalISO } from '../../common/utils/fechas';
import { Empleado } from '../../modules/seguridad-acceso/empleados/entities/empleado.entity';
import { Persona } from '../../modules/seguridad-acceso/empleados/entities/persona.entity';
import {
  NombreRol,
  Rol,
} from '../../modules/seguridad-acceso/empleados/entities/rol.entity';
import { Usuario } from '../../modules/seguridad-acceso/empleados/entities/usuario.entity';
import { Seed } from './seed.interface';

/**
 * Crea la primera cuenta Administrador, necesaria para entrar al panel por primera vez.
 * Toma los datos de ADMIN_EMAIL y ADMIN_CONTRASENA (y opcionalmente ADMIN_NOMBRE y ADMIN_APELLIDO).
 * No hace nada si ya existe un Administrador. La contraseña es provisoria: se pide cambiarla al ingresar.
 */
export const administradorSeed: Seed = {
  nombre: 'administrador inicial',
  async ejecutar(dataSource: DataSource): Promise<void> {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const contrasena = process.env.ADMIN_CONTRASENA;
    if (!email || !contrasena) {
      console.log(
        '  Sin ADMIN_EMAIL y ADMIN_CONTRASENA: no se crea el Administrador.',
      );
      return;
    }
    if (!REGLA_CONTRASENA.test(contrasena)) {
      throw new Error(
        `ADMIN_CONTRASENA no es válida. ${MENSAJE_REGLA_CONTRASENA}`,
      );
    }

    const rol = await dataSource
      .getRepository(Rol)
      .findOneByOrFail({ nombre: NombreRol.Administrador });
    const yaHayAdministrador = await dataSource
      .getRepository(Usuario)
      .existsBy({ rol: { id: rol.id } });
    if (yaHayAdministrador) {
      console.log('  Ya existe un Administrador: no se crea otro.');
      return;
    }

    const contrasenaHasheada = await hashearContrasena(contrasena);
    await dataSource.transaction(async (manager) => {
      const persona = await manager.save(
        manager.create(Persona, {
          nombre: process.env.ADMIN_NOMBRE?.trim() || 'Vanesa',
          apellido: process.env.ADMIN_APELLIDO?.trim() || 'Gamón',
          telefono: null,
          email,
        }),
      );
      await manager.save(
        manager.create(Usuario, {
          persona,
          rol,
          contrasena: contrasenaHasheada,
        }),
      );
      await manager.save(
        manager.create(Empleado, {
          id: persona.id,
          persona,
          fechaAlta: fechaLocalISO(),
        }),
      );
    });
    console.log(`  Administrador creado: ${email}`);
  },
};
