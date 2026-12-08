import { NestExpressApplication } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Configuracion } from './config/configuracion';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const { puerto, urlFrontend } = app
    .get<ConfigService<{ app: Configuracion }, true>>(ConfigService)
    .get('app', { infer: true });

  // El frontend le reenvía los pedidos al backend desde su servidor. Para que el límite de intentos
  // se aplique a cada usuario y no al servidor del frontend, se confía en la dirección que este
  // informa, pero solo cuando el pedido llega desde la misma máquina o una red privada.
  app.set('trust proxy', 'loopback, linklocal, uniquelocal');
  app.setGlobalPrefix('api');
  app.enableCors({ origin: urlFrontend, credentials: true });
  app.enableShutdownHooks();

  await app.listen(puerto);
}
void bootstrap();
