import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Salud (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = modulo.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/salud confirma la conexión con la base de datos', async () => {
    const respuesta = await request(app.getHttpServer())
      .get('/api/salud')
      .expect(200);
    expect(respuesta.body).toEqual({ estado: 'ok', baseDeDatos: 'conectada' });
  });

  it('una ruta inexistente responde con el contrato de errores', async () => {
    const respuesta = await request(app.getHttpServer())
      .get('/api/no-existe')
      .expect(404);
    expect(respuesta.body).toEqual({
      statusCode: 404,
      codigo: 'NO_ENCONTRADO',
      errores: {},
      erroresGenerales: ['No encontramos lo que buscás.'],
    });
  });
});
