import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { FiltroExcepciones } from './common/errores/filtro-excepciones';
import { crearPipeDeValidacion } from './common/errores/validacion.pipe';
import { leerConfiguracion } from './config/configuracion';
import { DatabaseModule } from './database/database.module';
import { SaludModule } from './salud/salud.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // Si falta una variable o es inválida, `leerConfiguracion` corta el arranque con un mensaje claro.
      load: [() => ({ app: leerConfiguracion() })],
    }),
    DatabaseModule,
    SaludModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: FiltroExcepciones },
    { provide: APP_PIPE, useFactory: crearPipeDeValidacion },
  ],
})
export class AppModule {}
