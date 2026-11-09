import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { hashearContrasena } from '../src/common/utils/contrasena';
import { Empleado } from '../src/modules/seguridad-acceso/empleados/entities/empleado.entity';
import { Persona } from '../src/modules/seguridad-acceso/empleados/entities/persona.entity';
import { Rol } from '../src/modules/seguridad-acceso/empleados/entities/rol.entity';
import { Usuario } from '../src/modules/seguridad-acceso/empleados/entities/usuario.entity';

const EMAIL = 'prueba.e2e.auth@sweetvg.test';
const CONTRASENA = 'Clave2026';

describe('Autenticación (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  const http = () => request(app.getHttpServer());
  const ingresar = (contrasena = CONTRASENA) =>
    http().post('/api/auth/panel/login').send({ email: EMAIL, contrasena });

  async function borrarUsuarioDePrueba() {
    const persona = await dataSource
      .getRepository(Persona)
      .findOneBy({ email: EMAIL });
    if (!persona) return;
    // Las sesiones se borran solas junto con el usuario.
    await dataSource
      .getRepository(Usuario)
      .delete({ persona: { id: persona.id } });
    await dataSource.getRepository(Empleado).delete({ id: persona.id });
    await dataSource.getRepository(Persona).delete({ id: persona.id });
  }

  async function crearEmpleadoDePrueba(primerLogin: boolean) {
    const rol = await dataSource
      .getRepository(Rol)
      .findOneByOrFail({ nombre: 'Empleado' });
    const persona = await dataSource
      .getRepository(Persona)
      .save({
        nombre: 'Prueba',
        apellido: 'Automática',
        telefono: null,
        email: EMAIL,
      });
    await dataSource.getRepository(Usuario).save({
      persona,
      rol,
      contrasena: await hashearContrasena(CONTRASENA),
    });
    await dataSource.getRepository(Empleado).save({
      id: persona.id,
      fechaAlta: '2026-01-01',
      primerLogin,
    });
  }

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = modulo.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    dataSource = app.get(DataSource);
  });

  afterAll(async () => {
    await borrarUsuarioDePrueba();
    await app.close();
  });

  beforeEach(async () => {
    await borrarUsuarioDePrueba();
    await crearEmpleadoDePrueba(false);
  });

  it('una ruta protegida sin sesión responde SESION_REQUERIDA', async () => {
    const respuesta = await http().get('/api/auth/yo').expect(401);
    expect(respuesta.body.codigo).toBe('SESION_REQUERIDA');
  });

  it('ingresa, consulta su perfil, cierra sesión y el token deja de servir', async () => {
    const login = await ingresar().expect(200);
    expect(login.body.usuario).toMatchObject({
      email: EMAIL,
      rol: 'Empleado',
      cambioObligatorio: false,
    });
    expect(JSON.stringify(login.body)).not.toContain('contrasena');
    const autorizacion = `Bearer ${login.body.token}`;

    const perfil = await http()
      .get('/api/auth/yo')
      .set('Authorization', autorizacion)
      .expect(200);
    expect(perfil.body.email).toBe(EMAIL);

    await http()
      .post('/api/auth/cerrar-sesion')
      .set('Authorization', autorizacion)
      .expect(204);

    const luego = await http()
      .get('/api/auth/yo')
      .set('Authorization', autorizacion)
      .expect(401);
    expect(luego.body.codigo).toBe('SESION_REQUERIDA');
  });

  it('un empleado con contraseña provisoria solo puede usar las rutas de cambio y cierre de sesión', async () => {
    await borrarUsuarioDePrueba();
    await crearEmpleadoDePrueba(true);
    const login = await ingresar().expect(200);
    expect(login.body.usuario.cambioObligatorio).toBe(true);
    const autorizacion = `Bearer ${login.body.token}`;

    await http()
      .get('/api/auth/yo')
      .set('Authorization', autorizacion)
      .expect(200);
    await http()
      .post('/api/auth/cerrar-sesion')
      .set('Authorization', autorizacion)
      .expect(204);
  });

  it('los errores de datos llegan por campo', async () => {
    const respuesta = await http()
      .post('/api/auth/panel/login')
      .send({ email: 'no-es-un-correo', contrasena: '' })
      .expect(400);
    expect(respuesta.body.codigo).toBe('DATOS_INVALIDOS');
    expect(respuesta.body.errores.email).toBeDefined();
    expect(respuesta.body.errores.contrasena).toBeDefined();
  });

  it('un empleado no puede ingresar por la tienda online', async () => {
    const respuesta = await http()
      .post('/api/auth/tienda/login')
      .send({ email: EMAIL, contrasena: CONTRASENA })
      .expect(401);
    expect(respuesta.body.erroresGenerales).toEqual([
      'Correo o contraseña incorrectos.',
    ]);
  });

  it('tras 5 intentos fallidos bloquea la cuenta aunque después llegue la contraseña correcta', async () => {
    for (let i = 1; i <= 4; i++) {
      const respuesta = await ingresar('Incorrecta1').expect(401);
      expect(respuesta.body.erroresGenerales).toEqual([
        'Correo o contraseña incorrectos.',
      ]);
    }
    const quinto = await ingresar('Incorrecta1').expect(429);
    expect(quinto.body.codigo).toBe('DEMASIADOS_INTENTOS');
    expect(quinto.body.erroresGenerales[0]).toContain('15 minutos');

    const conCorrecta = await ingresar().expect(429);
    expect(conCorrecta.body.codigo).toBe('DEMASIADOS_INTENTOS');
  });
});
