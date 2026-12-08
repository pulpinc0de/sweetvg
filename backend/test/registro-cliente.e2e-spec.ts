import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { DataSource, In } from 'typeorm';
import { AppModule } from '../src/app.module';
import {
  CorreoService,
  MensajeCorreo,
} from '../src/integraciones/correo/correo.service';
import {
  CanalAlta,
  Cliente,
} from '../src/modules/clientes/entities/cliente.entity';
import { Persona } from '../src/modules/seguridad-acceso/empleados/entities/persona.entity';
import { Usuario } from '../src/modules/seguridad-acceso/empleados/entities/usuario.entity';

const EMAIL_NUEVO = 'prueba.registro.nuevo@sweetvg.test';
const EMAIL_LOCAL = 'prueba.registro.local@sweetvg.test';
const EMAILS = [EMAIL_NUEVO, EMAIL_LOCAL];
const TEL_NUEVO = '3751000001';
const TEL_LOCAL = '3751000002';
const CONTRASENA = 'Clave2026';

const datosDeRegistro = (cambios: Record<string, unknown> = {}) => ({
  nombre: 'Prueba',
  apellido: 'Registro',
  telefono: TEL_NUEVO,
  email: EMAIL_NUEVO,
  contrasena: CONTRASENA,
  confirmacionContrasena: CONTRASENA,
  aceptaTerminos: true,
  ...cambios,
});

describe('Registro de clientes (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let correosEnviados: MensajeCorreo[];

  const http = () => request(app.getHttpServer());
  const registrar = (cambios: Record<string, unknown> = {}) =>
    http().post('/api/auth/tienda/registro').send(datosDeRegistro(cambios));
  const tokenDelUltimoCorreo = () => {
    const texto = correosEnviados.at(-1)!.texto;
    return decodeURIComponent(texto.match(/token=([^\s]+)/)![1]);
  };

  async function limpiar() {
    const personas = await dataSource
      .getRepository(Persona)
      .findBy({ email: In(EMAILS) });
    const ids = personas.map((p) => p.id);
    if (ids.length === 0) return;
    await dataSource
      .getRepository(Usuario)
      .delete({ persona: { id: In(ids) } });
    await dataSource.getRepository(Cliente).delete({ id: In(ids) });
    await dataSource.getRepository(Persona).delete({ id: In(ids) });
  }

  /** Un cliente cargado en el local: tiene perfil pero no cuenta para la tienda. */
  async function crearClienteDelLocal(telefono: string | null) {
    const persona = await dataSource.getRepository(Persona).save({
      nombre: 'Lucía',
      apellido: 'Del Local',
      telefono,
      email: EMAIL_LOCAL,
    });
    await dataSource.getRepository(Cliente).save({
      id: persona.id,
      fechaRegistro: '2026-01-01',
      canalAlta: CanalAlta.Presencial,
    });
    return persona;
  }

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      // Estas pruebas hacen muchos registros seguidos desde la misma dirección.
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
      .overrideProvider(CorreoService)
      .useValue({
        enviar: (mensaje: MensajeCorreo) => {
          correosEnviados.push(mensaje);
          return Promise.resolve();
        },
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
    correosEnviados = [];
    await limpiar();
  });

  describe('cliente nuevo', () => {
    it('se registra, queda con la sesión iniciada como Cliente y no recibe correo', async () => {
      const respuesta = await registrar().expect(201);
      expect(respuesta.body.verificacionPendiente).toBe(false);
      expect(respuesta.body.sesion.usuario).toMatchObject({
        email: EMAIL_NUEVO,
        rol: 'Cliente',
        cambioObligatorio: false,
      });
      expect(correosEnviados).toHaveLength(0);

      const perfil = await http()
        .get('/api/auth/yo')
        .set('Authorization', `Bearer ${respuesta.body.sesion.token}`)
        .expect(200);
      expect(perfil.body.rol).toBe('Cliente');
    });

    it('después puede ingresar a la tienda con su correo y contraseña', async () => {
      await registrar().expect(201);
      await http()
        .post('/api/auth/tienda/login')
        .send({ email: EMAIL_NUEVO, contrasena: CONTRASENA })
        .expect(200);
    });

    it('guarda al cliente como alta online', async () => {
      await registrar().expect(201);
      const persona = await dataSource
        .getRepository(Persona)
        .findOneByOrFail({ email: EMAIL_NUEVO });
      const cliente = await dataSource
        .getRepository(Cliente)
        .findOneByOrFail({ id: persona.id });
      expect(cliente).toMatchObject({ canalAlta: 'Online', estado: 'Activo' });
    });

    it('no deja registrar dos veces el mismo correo', async () => {
      await registrar().expect(201);
      const respuesta = await registrar({ telefono: '3751000009' }).expect(409);
      expect(respuesta.body.errores.email).toEqual([
        'El correo electrónico ingresado ya pertenece a una cuenta existente.',
      ]);
    });

    it('no deja usar el teléfono de otro cliente', async () => {
      await registrar().expect(201);
      const respuesta = await registrar({ email: EMAIL_LOCAL }).expect(409);
      expect(respuesta.body.errores.telefono[0]).toContain(
        'comunicate con la pastelería',
      );
    });

    it('señala cada dato inválido junto a su campo', async () => {
      const respuesta = await registrar({
        telefono: '12ab',
        contrasena: 'corta',
        confirmacionContrasena: 'otra',
        aceptaTerminos: false,
      }).expect(400);
      expect(respuesta.body.codigo).toBe('DATOS_INVALIDOS');
      expect(Object.keys(respuesta.body.errores).sort()).toEqual(
        [
          'aceptaTerminos',
          'confirmacionContrasena',
          'contrasena',
          'telefono',
        ].sort(),
      );
    });

    it('rechaza una confirmación distinta de la contraseña', async () => {
      const respuesta = await registrar({
        confirmacionContrasena: 'Distinta2026',
      }).expect(400);
      expect(respuesta.body.errores.confirmacionContrasena).toEqual([
        'Las contraseñas no coinciden.',
      ]);
    });
  });

  describe('cliente que ya estaba cargado en el local', () => {
    it('pide confirmar el correo, no deja ingresar antes y al confirmar vincula el perfil existente', async () => {
      const local = await crearClienteDelLocal(null);

      const registro = await registrar({
        email: EMAIL_LOCAL,
        telefono: TEL_LOCAL,
      }).expect(201);
      expect(registro.body.verificacionPendiente).toBe(true);
      expect(registro.body.sesion).toBeUndefined();
      expect(correosEnviados).toHaveLength(1);
      expect(correosEnviados[0].para).toBe(EMAIL_LOCAL);

      const antes = await http()
        .post('/api/auth/tienda/login')
        .send({ email: EMAIL_LOCAL, contrasena: CONTRASENA })
        .expect(403);
      expect(antes.body.erroresGenerales[0]).toContain('confirmar tu correo');

      const verificacion = await http()
        .post('/api/auth/tienda/verificar-correo')
        .send({ token: tokenDelUltimoCorreo() })
        .expect(200);
      expect(verificacion.body.usuario).toMatchObject({
        id: expect.any(String),
        email: EMAIL_LOCAL,
        rol: 'Cliente',
      });

      // Sigue siendo el mismo perfil del local, con su historial: no se creó otro cliente.
      const personas = await dataSource
        .getRepository(Persona)
        .findBy({ email: EMAIL_LOCAL });
      expect(personas).toHaveLength(1);
      expect(personas[0].id).toBe(local.id);
      expect(personas[0].telefono).toBe(TEL_LOCAL);
      const cliente = await dataSource
        .getRepository(Cliente)
        .findOneByOrFail({ id: local.id });
      expect(cliente.canalAlta).toBe('Presencial');

      await http()
        .post('/api/auth/tienda/login')
        .send({ email: EMAIL_LOCAL, contrasena: CONTRASENA })
        .expect(200);
    });

    it('el enlace sirve una sola vez', async () => {
      await crearClienteDelLocal(null);
      await registrar({ email: EMAIL_LOCAL, telefono: TEL_LOCAL }).expect(201);
      const token = tokenDelUltimoCorreo();

      await http()
        .post('/api/auth/tienda/verificar-correo')
        .send({ token })
        .expect(200);
      const segunda = await http()
        .post('/api/auth/tienda/verificar-correo')
        .send({ token })
        .expect(410);
      expect(segunda.body.erroresGenerales[0]).toContain(
        'Podés pedir uno nuevo',
      );
    });

    it('un enlace vencido no activa la cuenta', async () => {
      await crearClienteDelLocal(null);
      await registrar({ email: EMAIL_LOCAL, telefono: TEL_LOCAL }).expect(201);
      const token = tokenDelUltimoCorreo();
      await dataSource.query(
        `UPDATE usuario SET "fechaExpiracionToken" = now() - interval '1 second'
         WHERE "personaId" IN (SELECT id FROM persona WHERE email = $1)`,
        [EMAIL_LOCAL],
      );

      await http()
        .post('/api/auth/tienda/verificar-correo')
        .send({ token })
        .expect(410);
    });

    it('un enlace con datos inventados se rechaza', async () => {
      await http()
        .post('/api/auth/tienda/verificar-correo')
        .send({ token: 'esto-no-es-un-token' })
        .expect(410);
    });

    it('un enlace nuevo invalida el anterior', async () => {
      await crearClienteDelLocal(null);
      await registrar({ email: EMAIL_LOCAL, telefono: TEL_LOCAL }).expect(201);
      const viejo = tokenDelUltimoCorreo();

      await http()
        .post('/api/auth/tienda/reenviar-verificacion')
        .send({ email: EMAIL_LOCAL })
        .expect(200);
      expect(correosEnviados).toHaveLength(2);
      const nuevo = tokenDelUltimoCorreo();
      expect(nuevo).not.toBe(viejo);

      await http()
        .post('/api/auth/tienda/verificar-correo')
        .send({ token: viejo })
        .expect(410);
      await http()
        .post('/api/auth/tienda/verificar-correo')
        .send({ token: nuevo })
        .expect(200);
    });

    it('rechaza un teléfono que ya es de otra persona', async () => {
      await crearClienteDelLocal(null);
      await registrar().expect(201);
      const respuesta = await registrar({ email: EMAIL_LOCAL }).expect(409);
      expect(respuesta.body.errores.telefono).toBeDefined();
      expect(correosEnviados).toHaveLength(0);
    });
  });

  it('reenviar la verificación responde lo mismo aunque no exista el registro', async () => {
    const respuesta = await http()
      .post('/api/auth/tienda/reenviar-verificacion')
      .send({ email: 'nadie@sweetvg.test' })
      .expect(200);
    expect(respuesta.body.mensaje).toContain('Si hay un registro pendiente');
    expect(correosEnviados).toHaveLength(0);
  });
});
