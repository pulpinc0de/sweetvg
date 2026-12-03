import { createHmac, randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { SchedulerRegistry } from '@nestjs/schedule';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { json, type Request, type Response } from 'express';
import { AppModule } from '../src/app.module';
import type { Configuracion } from '../src/config/configuracion';
import {
  CorreoService,
  type MensajeCorreo,
} from '../src/integraciones/correo/correo.service';
import { MercadoPagoService } from '../src/integraciones/mercadopago/mercadopago.service';
import { TareasProgramadasService } from '../src/modules/reportes-automatizaciones/automatizaciones/tareas-programadas/tareas-programadas.service';
import { MercadoPagoSimulado } from './mercadopago-simulado';

/**
 * El backend para las pruebas de punta a punta con navegador (Playwright).
 *
 * Es el mismo sistema (mismo AppModule, misma base de datos) pero con MercadoPago y el correo
 * simulados, para que una prueba pueda "pagar" una seña sin gastar dinero ni mandar mails de verdad.
 * Agrega unas pocas rutas `/api/test/*` para que la prueba maneje esos simulacros. Esas rutas
 * existen solo acá: el backend real (`src/main.ts`) no las tiene.
 *
 * Las tareas programadas no corren solas (con el correo simulado, un aviso real se perdería):
 * cada prueba dispara la que necesita.
 */
const SECRETO = 'secreto-del-servidor-e2e';

async function iniciar() {
  const mercadoPago = new MercadoPagoSimulado(SECRETO);
  const correos: MensajeCorreo[] = [];

  const modulo = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(MercadoPagoService)
    .useValue(mercadoPago)
    .overrideProvider(CorreoService)
    .useValue({
      enviar: (mensaje: MensajeCorreo) => {
        correos.push(mensaje);
        return Promise.resolve();
      },
    })
    .compile();
  const servidor = modulo.createNestApplication<NestExpressApplication>();
  const { puerto, urlFrontend } = servidor
    .get<ConfigService<{ app: Configuracion }, true>>(ConfigService)
    .get('app', { infer: true });

  servidor.set('trust proxy', 'loopback, linklocal, uniquelocal');
  servidor.setGlobalPrefix('api');
  servidor.enableCors({ origin: urlFrontend, credentials: true });

  const express = servidor.getHttpAdapter().getInstance();
  express.get('/api/test/estado', (_pedido: Request, res: Response) => {
    res.json({ simulado: true });
  });
  express.get('/api/test/correos', (pedido: Request, res: Response) => {
    const para = String(pedido.query.para ?? '');
    res.json(correos.filter((c) => !para || c.para === para));
  });
  express.post(
    '/api/test/pagar-orden',
    json(),
    async (pedido: Request, res: Response) => {
      const idOrden: string = pedido.body?.idOrden ?? mercadoPago.ultimaOrden;
      const monto = mercadoPago.montoDe(idOrden);
      mercadoPago.pagar(idOrden, monto);
      // Para probar qué pasa cuando el pago se hizo pero el aviso nunca llegó.
      if (pedido.body?.sinAviso) {
        res.json({ idOrden, monto });
        return;
      }
      // El aviso que MercadoPago le manda al sistema, firmado como lo hace MercadoPago.
      const ts = String(Date.now());
      const idPedido = randomUUID();
      const firma = createHmac('sha256', SECRETO)
        .update(`id:${idOrden};request-id:${idPedido};ts:${ts};`)
        .digest('hex');
      const respuesta = await fetch(
        `http://localhost:${puerto}/api/pagos-online/webhook?data.id=${encodeURIComponent(idOrden)}&type=order`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-request-id': idPedido,
            'x-signature': `ts=${ts},v1=${firma}`,
          },
          body: JSON.stringify({
            type: 'order',
            action: 'order.processed',
            data: { id: idOrden },
          }),
        },
      );
      res.status(respuesta.status).json({ idOrden, monto });
    },
  );

  const tareas = servidor.get(TareasProgramadasService);
  const disparables: Record<string, () => Promise<void>> = {
    'senas-impagas': () => tareas.cancelarPedidosConSenaVencida(),
    'lotes-vencidos': () => tareas.marcarLotesVencidos(),
  };
  express.post(
    '/api/test/tarea/:nombre',
    async (pedido: Request, res: Response) => {
      const tarea = disparables[String(pedido.params.nombre)];
      if (!tarea) {
        res.status(404).json({});
        return;
      }
      await tarea();
      res.json({ ejecutada: true });
    },
  );

  servidor.enableShutdownHooks();
  await servidor.listen(puerto);
  servidor
    .get(SchedulerRegistry)
    .getCronJobs()
    .forEach((trabajo) => void trabajo.stop());
  console.log(
    `Backend de pruebas (con MercadoPago y correo simulados) en el puerto ${puerto}`,
  );
}

void iniciar();
