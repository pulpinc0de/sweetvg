import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { DataSource, In } from 'typeorm';
import { AppModule } from '../src/app.module';
import { ErrorDeNegocio } from '../src/common/errores/excepciones';
import {
  IdentidadGoogle,
  GoogleService,
} from '../src/integraciones/google/google.service';
import {
  CanalAlta,
  Cliente,
} from '../src/modules/clientes/entities/cliente.entity';
import { Empleado } from '../src/modules/seguridad-acceso/empleados/entities/empleado.entity';
import { Persona } from '../src/modules/seguridad-acceso/empleados/entities/persona.entity';
import { Rol } from '../src/modules/seguridad-acceso/empleados/entities/rol.entity';
import { Usuario } from '../src/modules/seguridad-acceso/empleados/entities/usuario.entity';

const EMAIL_CLIENTE = 'prueba.google.cliente@sweetvg.test';
const EMAIL_EMPLEADO = 'prueba.google.empleado@sweetvg.test';
const EMAIL_LOCAL = 'prueba.google.local@sweetvg.test';
const EMAIL_SIN_CUENTA = 'prueba.google.desconocido@sweetvg.test';
const EMAILS = [EMAIL_CLIENTE, EMAIL_EMPLEADO, EMAIL_LOCAL, EMAIL_SIN_CUENTA];

/** Google simulado: la "credencial" es `correo|nombre|apellido`; cualquier otra cosa es inválida. */
const googleSimulado = {
  validarCredencial(credencial: string): Promise<IdentidadGoogle> {
    const [email, nombre, apellido] = credencial.split('|');
    if (!email || !email.includes('@')) {
      return Promise.reject(
        new ErrorDeNegocio(
          'No pudimos validar tu cuenta de Google. Intentá de nuevo.',
          401,
        ),
      );
    }
    return Promise.resolve({
      email,
      nombre: nombre ?? 'Sin',
      apellido: apellido ?? 'Nombre',
    });
  },
};
const credencialDe = (email: string) => `${email}|Gabi|Google`;

describe('Ingreso con Google (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  const http = () => request(app.getHttpServer());
  const entrar = (superficie: 'panel' | 'tienda', credencial: string) =>
    http().post(`/api/auth/${superficie}/google`).send({ credencial });

  async function limpiar() {
    const personas = await dataSource
      .getRepository(Persona)
      .findBy({ email: In(EMAILS) });
    const ids = personas.map((p) => p.id);
    if (ids.length === 0) return;
    await dataSource
      .getRepository(Usuario)
      .delete({ persona: { id: In(ids) } });
    await dataSource.getRepository(Empleado).delete({ id: In(ids) });
    await dataSource.getRepository(Cliente).delete({ id: In(ids) });
    await dataSource.getRepository(Persona).delete({ id: In(ids) });
  }

  async function crearCuenta(
    email: string,
    nombreRol: 'Empleado' | 'Cliente',
    activo = true,
    primerLogin = false,
  ) {
    const rol = await dataSource
      .getRepository(Rol)
      .findOneByOrFail({ nombre: nombreRol });
    const persona = await dataSource
      .getRepository(Persona)
      .save({ nombre: 'Prueba', apellido: 'Google', telefono: null, email });
    if (nombreRol === 'Empleado') {
      await dataSource
        .getRepository(Empleado)
        .save({ id: persona.id, fechaAlta: '2026-01-01', primerLogin });
    } else {
      await dataSource.getRepository(Cliente).save({
        id: persona.id,
        fechaRegistro: '2026-01-01',
        canalAlta: CanalAlta.Online,
      });
    }
    await dataSource
      .getRepository(Usuario)
      .save({ persona, rol, contrasena: null, activo });
    return persona;
  }

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(GoogleService)
      .useValue(googleSimulado)
      .overrideProvider(ThrottlerStorage)
      .useValue({
        increment: () =>
          Promise.resolve({
            totalHits: 1,
            timeToExpire: 0,
            isBlocked: false,
            timeToBlockExpire: 0,
          }),
      })
      .compile();
    app = modulo.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    dataSource = app.get(DataSource);
  });

  afterAll(async () => {
    await limpiar();
    await app.close();
  });

  beforeEach(limpiar);

  it('un cliente nuevo se da de alta solo en la tienda y vuelve a entrar a la misma cuenta', async () => {
    const primera = await entrar('tienda', credencialDe(EMAIL_CLIENTE)).expect(
      200,
    );
    expect(primera.body.usuario).toMatchObject({
      email: EMAIL_CLIENTE,
      nombre: 'Gabi',
      apellido: 'Google',
      rol: 'Cliente',
    });

    const persona = await dataSource
      .getRepository(Persona)
      .findOneByOrFail({ email: EMAIL_CLIENTE });
    expect(persona.telefono).toBeNull();
    const cuenta = await dataSource.getRepository(Usuario).findOneOrFail({
      where: { persona: { id: persona.id } },
      select: { contrasena: true, origenAuth: true, id: true },
    });
    expect(cuenta.origenAuth).toBe('Google');
    expect(cuenta.contrasena).toBeNull();
    const cliente = await dataSource
      .getRepository(Cliente)
      .findOneByOrFail({ id: persona.id });
    expect(cliente.canalAlta).toBe('Online');

    const segunda = await entrar('tienda', credencialDe(EMAIL_CLIENTE)).expect(
      200,
    );
    expect(segunda.body.usuario.id).toBe(primera.body.usuario.id);
    expect(
      await dataSource.getRepository(Persona).countBy({ email: EMAIL_CLIENTE }),
    ).toBe(1);

    await http()
      .get('/api/auth/yo')
      .set('Authorization', `Bearer ${segunda.body.token}`)
      .expect(200);
  });

  it('una cuenta que solo usa Google no entra con contraseña', async () => {
    await entrar('tienda', credencialDe(EMAIL_CLIENTE)).expect(200);
    const respuesta = await http()
      .post('/api/auth/tienda/login')
      .send({ email: EMAIL_CLIENTE, contrasena: 'Clave2026' })
      .expect(401);
    expect(respuesta.body.erroresGenerales).toEqual([
      'Correo o contraseña incorrectos.',
    ]);
  });

  it('un empleado registrado ingresa al panel con Google, pero no a la tienda', async () => {
    await crearCuenta(EMAIL_EMPLEADO, 'Empleado');
    const panel = await entrar('panel', credencialDe(EMAIL_EMPLEADO)).expect(
      200,
    );
    expect(panel.body.usuario.rol).toBe('Empleado');
    await entrar('tienda', credencialDe(EMAIL_EMPLEADO)).expect(401);
  });

  it('un empleado con contraseña provisoria que entra con Google no tiene que cambiarla', async () => {
    await crearCuenta(EMAIL_EMPLEADO, 'Empleado', true, true);
    const respuesta = await entrar(
      'panel',
      credencialDe(EMAIL_EMPLEADO),
    ).expect(200);
    expect(respuesta.body.usuario.cambioObligatorio).toBe(false);

    const perfil = await http()
      .get('/api/auth/yo')
      .set('Authorization', `Bearer ${respuesta.body.token}`)
      .expect(200);
    expect(perfil.body.cambioObligatorio).toBe(false);
  });

  it('un cliente no entra al panel con Google', async () => {
    await crearCuenta(EMAIL_CLIENTE, 'Cliente');
    await entrar('panel', credencialDe(EMAIL_CLIENTE)).expect(401);
  });

  it('un correo que no está registrado no puede entrar al panel y no se crea nada', async () => {
    const respuesta = await entrar(
      'panel',
      credencialDe(EMAIL_SIN_CUENTA),
    ).expect(401);
    expect(respuesta.body.erroresGenerales[0]).toContain('no está habilitada');
    expect(
      await dataSource
        .getRepository(Persona)
        .countBy({ email: EMAIL_SIN_CUENTA }),
    ).toBe(0);
  });

  it('un cliente cargado en el local queda vinculado a su mismo perfil', async () => {
    const local = await dataSource.getRepository(Persona).save({
      nombre: 'Lucía',
      apellido: 'Del Local',
      telefono: '3751000003',
      email: EMAIL_LOCAL,
    });
    await dataSource.getRepository(Cliente).save({
      id: local.id,
      fechaRegistro: '2026-01-01',
      canalAlta: CanalAlta.Presencial,
    });

    const respuesta = await entrar('tienda', credencialDe(EMAIL_LOCAL)).expect(
      200,
    );

    expect(respuesta.body.usuario).toMatchObject({
      nombre: 'Lucía',
      apellido: 'Del Local',
    });
    expect(
      await dataSource.getRepository(Persona).countBy({ email: EMAIL_LOCAL }),
    ).toBe(1);
    const cliente = await dataSource
      .getRepository(Cliente)
      .findOneByOrFail({ id: local.id });
    expect(cliente.canalAlta).toBe('Presencial');
  });

  it('una cuenta suspendida no entra', async () => {
    await crearCuenta(EMAIL_CLIENTE, 'Cliente', false);
    const respuesta = await entrar(
      'tienda',
      credencialDe(EMAIL_CLIENTE),
    ).expect(403);
    expect(respuesta.body.codigo).toBe('SIN_PERMISO');
    expect(respuesta.body.erroresGenerales[0]).toContain('suspendido');
  });

  it('una credencial que Google no valida se rechaza con un mensaje claro', async () => {
    const respuesta = await entrar('tienda', 'esto-no-es-valido').expect(401);
    expect(respuesta.body.erroresGenerales).toEqual([
      'No pudimos validar tu cuenta de Google. Intentá de nuevo.',
    ]);
  });

  it('pide la credencial', async () => {
    const respuesta = await http()
      .post('/api/auth/tienda/google')
      .send({})
      .expect(400);
    expect(respuesta.body.errores.credencial).toBeDefined();
  });
});
