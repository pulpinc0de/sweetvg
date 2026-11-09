import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Configuracion } from './config/configuracion';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const { puerto, urlFrontend } = app
    .get<ConfigService<{ app: Configuracion }, true>>(ConfigService)
    .get('app', { infer: true });

  app.setGlobalPrefix('api');
  app.enableCors({ origin: urlFrontend, credentials: true });
  app.enableShutdownHooks();

  await app.listen(puerto);
}
void bootstrap();
