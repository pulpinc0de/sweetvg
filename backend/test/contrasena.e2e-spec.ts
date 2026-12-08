import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { DataSource, In } from 'typeorm';
import { AppModule } from '../src/app.module';
import { hashearContrasena } from '../src/common/utils/contrasena';
import {
  CorreoService,
  MensajeCorreo,
} from '../src/integraciones/correo/correo.service';
import {
  CanalAlta,
  Cliente,
} from '../src/modules/clientes/entities/cliente.entity';
import { Empleado } from '../src/modules/seguridad-acceso/empleados/entities/empleado.entity';
import { Persona } from '../src/modules/seguridad-acceso/empleados/entities/persona.entity';
import { Rol } from '../src/modules/seguridad-acceso/empleados/entities/rol.entity';
import { Usuario } from '../src/modules/seguridad-acceso/empleados/entities/usuario.entity';

const EMAIL_EMPLEADO = 'prueba.contrasena.empleado@sweetvg.test';
const EMAIL_CLIENTE = 'prueba.contrasena.cliente@sweetvg.test';
const EMAILS = [EMAIL_EMPLEADO, EMAIL_CLIENTE];
const ACTUAL = 'Actual2026';
const NUEVA = 'Nueva2026';

describe('Recuperar y cambiar contraseña (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let correos: MensajeCorreo[];

  const http = () => request(app.getHttpServer());
  const ingresarPanel = (contrasena = ACTUAL) =>
    http()
      .post('/api/auth/panel/login')
      .send({ email: EMAIL_EMPLEADO, contrasena });
  const ingresarTienda = (contrasena = ACTUAL) =>
    http()
      .post('/api/auth/tienda/login')
      .send({ email: EMAIL_CLIENTE, contrasena });
  const pedirEnlace = (email: string) =>
    http().post('/api/auth/recuperar').send({ email });
  const tokenDelUltimoCorreo = () =>
    decodeURIComponent(correos.at(-1)!.texto.match(/token=([^\s]+)/)![1]);
  const cambiar = (token: string, cuerpo: object) =>
    http()
      .post('/api/auth/cambiar-contrasena')
      .set('Authorization', `Bearer ${token}`)
      .send(cuerpo);
  const perfil = (token: string) =>
    http().get('/api/auth/yo').set('Authorization', `Bearer ${token}`);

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

  async function crearEmpleado(primerLogin: boolean) {
    const rol = await dataSource
      .getRepository(Rol)
      .findOneByOrFail({ nombre: 'Empleado' });
    const persona = await dataSource.getRepository(Persona).save({
      nombre: 'Prueba',
      apellido: 'Empleado',
      telefono: null,
      email: EMAIL_EMPLEADO,
    });
    await dataSource.getRepository(Usuario).save({
      persona,
      rol,
      contrasena: await hashearContrasena(ACTUAL),
    });
    await dataSource.getRepository(Empleado).save({
      id: persona.id,
      fechaAlta: '2026-01-01',
      primerLogin,
    });
  }

  /** Deja al empleado como recién dado de alta: con la contraseña provisoria. */
  function marcarContrasenaProvisoria() {
    return dataSource.query(
      `UPDATE empleado SET "primerLogin" = true
       WHERE id IN (SELECT id FROM persona WHERE email = $1)`,
      [EMAIL_EMPLEADO],
    );
  }

  async function crearCliente() {
    const rol = await dataSource
      .getRepository(Rol)
      .findOneByOrFail({ nombre: 'Cliente' });
    const persona = await dataSource.getRepository(Persona).save({
      nombre: 'Prueba',
      apellido: 'Cliente',
      telefono: null,
      email: EMAIL_CLIENTE,
    });
    await dataSource.getRepository(Cliente).save({
      id: persona.id,
      fechaRegistro: '2026-01-01',
      canalAlta: CanalAlta.Online,
    });
    await dataSource.getRepository(Usuario).save({
      persona,
      rol,
      contrasena: await hashearContrasena(ACTUAL),
    });
  }

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CorreoService)
      .useValue({
        enviar: (mensaje: MensajeCorreo) => {
          correos.push(mensaje);
          return Promise.resolve();
        },
      })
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

  beforeEach(async () => {
    correos = [];
    await limpiar();
    await crearEmpleado(false);
    await crearCliente();
  });

  describe('recuperar la contraseña', () => {
    it('recorre todo el camino: pedir enlace, validarlo, elegir una contraseña nueva e ingresar', async () => {
      const sesionVieja = await ingresarPanel().expect(200);

      const pedido = await pedirEnlace(EMAIL_EMPLEADO).expect(200);
      expect(pedido.body.mensaje).toBe(
        'Si el correo está registrado, recibirás un enlace en breve.',
      );
      expect(correos).toHaveLength(1);
      expect(correos[0].para).toBe(EMAIL_EMPLEADO);
      const token = tokenDelUltimoCorreo();

      await http()
        .post('/api/auth/recuperar/validar-enlace')
        .send({ token })
        .expect(204);

      const respuesta = await http()
        .post('/api/auth/restablecer')
        .send({
          token,
          nuevaContrasena: NUEVA,
          confirmacionContrasena: NUEVA,
        })
        .expect(200);
      expect(respuesta.body.origen).toBe('panel');

      await ingresarPanel(ACTUAL).expect(401);
      await ingresarPanel(NUEVA).expect(200);
      // La sesión que estaba abierta se cerró.
      await perfil(sesionVieja.body.token).expect(401);
    });

    it('el enlace sirve una sola vez', async () => {
      await pedirEnlace(EMAIL_EMPLEADO).expect(200);
      const token = tokenDelUltimoCorreo();
      const cuerpo = {
        token,
        nuevaContrasena: NUEVA,
        confirmacionContrasena: NUEVA,
      };
      await http().post('/api/auth/restablecer').send(cuerpo).expect(200);
      const segunda = await http()
        .post('/api/auth/restablecer')
        .send(cuerpo)
        .expect(410);
      expect(segunda.body.erroresGenerales[0]).toContain(
        'Podés pedir uno nuevo',
      );
      await http()
        .post('/api/auth/recuperar/validar-enlace')
        .send({ token })
        .expect(410);
    });

    it('un enlace nuevo invalida el anterior', async () => {
      await pedirEnlace(EMAIL_EMPLEADO).expect(200);
      const viejo = tokenDelUltimoCorreo();
      await pedirEnlace(EMAIL_EMPLEADO).expect(200);
      const nuevo = tokenDelUltimoCorreo();
      expect(nuevo).not.toBe(viejo);

      await http()
        .post('/api/auth/recuperar/validar-enlace')
        .send({ token: viejo })
        .expect(410);
      await http()
        .post('/api/auth/recuperar/validar-enlace')
        .send({ token: nuevo })
        .expect(204);
    });

    it('un enlace vencido no permite cambiar la contraseña', async () => {
      await pedirEnlace(EMAIL_EMPLEADO).expect(200);
      const token = tokenDelUltimoCorreo();
      await dataSource.query(
        `UPDATE usuario SET "fechaExpiracionToken" = now() - interval '1 second'
         WHERE "personaId" IN (SELECT id FROM persona WHERE email = $1)`,
        [EMAIL_EMPLEADO],
      );
      await http()
        .post('/api/auth/restablecer')
        .send({
          token,
          nuevaContrasena: NUEVA,
          confirmacionContrasena: NUEVA,
        })
        .expect(410);
      await ingresarPanel(ACTUAL).expect(200);
    });

    it('responde lo mismo, sin enviar nada, si el correo no existe', async () => {
      const respuesta = await pedirEnlace('nadie@sweetvg.test').expect(200);
      expect(respuesta.body.mensaje).toBe(
        'Si el correo está registrado, recibirás un enlace en breve.',
      );
      expect(correos).toHaveLength(0);
    });

    it('no envía nada a una cuenta suspendida', async () => {
      await dataSource.query(
        `UPDATE usuario SET activo = false
         WHERE "personaId" IN (SELECT id FROM persona WHERE email = $1)`,
        [EMAIL_EMPLEADO],
      );
      await pedirEnlace(EMAIL_EMPLEADO).expect(200);
      expect(correos).toHaveLength(0);
    });

    it('lleva a un cliente de vuelta a la tienda', async () => {
      await pedirEnlace(EMAIL_CLIENTE).expect(200);
      const respuesta = await http()
        .post('/api/auth/restablecer')
        .send({
          token: tokenDelUltimoCorreo(),
          nuevaContrasena: NUEVA,
          confirmacionContrasena: NUEVA,
        })
        .expect(200);
      expect(respuesta.body.origen).toBe('tienda');
      await ingresarTienda(NUEVA).expect(200);
    });

    it('un empleado con contraseña provisoria que elige la suya deja de tener que cambiarla', async () => {
      await marcarContrasenaProvisoria();
      await pedirEnlace(EMAIL_EMPLEADO).expect(200);
      await http()
        .post('/api/auth/restablecer')
        .send({
          token: tokenDelUltimoCorreo(),
          nuevaContrasena: NUEVA,
          confirmacionContrasena: NUEVA,
        })
        .expect(200);
      const login = await ingresarPanel(NUEVA).expect(200);
      expect(login.body.usuario.cambioObligatorio).toBe(false);
    });

    it('levanta el bloqueo por intentos fallidos', async () => {
      for (let i = 0; i < 5; i++) await ingresarPanel('Incorrecta1');
      await ingresarPanel(ACTUAL).expect(429);

      await pedirEnlace(EMAIL_EMPLEADO).expect(200);
      await http()
        .post('/api/auth/restablecer')
        .send({
          token: tokenDelUltimoCorreo(),
          nuevaContrasena: NUEVA,
          confirmacionContrasena: NUEVA,
        })
        .expect(200);
      await ingresarPanel(NUEVA).expect(200);
    });

    it('señala cada dato inválido junto a su campo', async () => {
      const respuesta = await http()
        .post('/api/auth/restablecer')
        .send({
          token: 'x',
          nuevaContrasena: 'corta',
          confirmacionContrasena: 'otra',
        })
        .expect(400);
      expect(Object.keys(respuesta.body.errores).sort()).toEqual([
        'confirmacionContrasena',
        'nuevaContrasena',
      ]);
      const sinCorreo = await http()
        .post('/api/auth/recuperar')
        .send({ email: 'no-es-un-correo' })
        .expect(400);
      expect(sinCorreo.body.errores.email).toBeDefined();
    });
  });

  describe('cambiar la contraseña', () => {
    it('con la contraseña actual correcta la cambia, y la anterior deja de servir', async () => {
      const sesion = await ingresarPanel().expect(200);
      const respuesta = await cambiar(sesion.body.token, {
        contrasenaActual: ACTUAL,
        nuevaContrasena: NUEVA,
        confirmacionContrasena: NUEVA,
      }).expect(200);
      expect(respuesta.body.mensaje).toBe(
        'Tu contraseña se cambió correctamente.',
      );

      await ingresarPanel(ACTUAL).expect(401);
      await ingresarPanel(NUEVA).expect(200);
      // La sesión desde la que se cambió sigue abierta.
      await perfil(sesion.body.token).expect(200);
    });

    it('cierra las demás sesiones abiertas', async () => {
      const celular = await ingresarPanel().expect(200);
      const computadora = await ingresarPanel().expect(200);
      await cambiar(computadora.body.token, {
        contrasenaActual: ACTUAL,
        nuevaContrasena: NUEVA,
        confirmacionContrasena: NUEVA,
      }).expect(200);

      await perfil(celular.body.token).expect(401);
      await perfil(computadora.body.token).expect(200);
    });

    it('un empleado con contraseña provisoria puede cambiarla y desde ahí queda habilitado', async () => {
      await marcarContrasenaProvisoria();
      const sesion = await ingresarPanel().expect(200);
      expect(sesion.body.usuario.cambioObligatorio).toBe(true);

      await cambiar(sesion.body.token, {
        contrasenaActual: ACTUAL,
        nuevaContrasena: NUEVA,
        confirmacionContrasena: NUEVA,
      }).expect(200);

      const luego = await perfil(sesion.body.token).expect(200);
      expect(luego.body.cambioObligatorio).toBe(false);
    });

    it('rechaza una contraseña actual incorrecta, junto a su campo', async () => {
      const sesion = await ingresarPanel().expect(200);
      const respuesta = await cambiar(sesion.body.token, {
        contrasenaActual: 'Incorrecta1',
        nuevaContrasena: NUEVA,
        confirmacionContrasena: NUEVA,
      }).expect(422);
      expect(respuesta.body.errores.contrasenaActual).toEqual([
        'La contraseña actual no es correcta.',
      ]);
      await ingresarPanel(ACTUAL).expect(200);
    });

    it('rechaza una nueva contraseña igual a la actual', async () => {
      const sesion = await ingresarPanel().expect(200);
      const respuesta = await cambiar(sesion.body.token, {
        contrasenaActual: ACTUAL,
        nuevaContrasena: ACTUAL,
        confirmacionContrasena: ACTUAL,
      }).expect(422);
      expect(respuesta.body.errores.nuevaContrasena).toEqual([
        'La nueva contraseña debe ser distinta de la actual.',
      ]);
    });

    it('rechaza una nueva contraseña débil o que no coincide con su confirmación', async () => {
      const sesion = await ingresarPanel().expect(200);
      const respuesta = await cambiar(sesion.body.token, {
        contrasenaActual: ACTUAL,
        nuevaContrasena: 'corta',
        confirmacionContrasena: 'otra',
      }).expect(400);
      expect(Object.keys(respuesta.body.errores).sort()).toEqual([
        'confirmacionContrasena',
        'nuevaContrasena',
      ]);
    });

    it('exige estar con la sesión iniciada', async () => {
      const respuesta = await http()
        .post('/api/auth/cambiar-contrasena')
        .send({
          contrasenaActual: ACTUAL,
          nuevaContrasena: NUEVA,
          confirmacionContrasena: NUEVA,
        })
        .expect(401);
      expect(respuesta.body.codigo).toBe('SESION_REQUERIDA');
    });
  });
});
