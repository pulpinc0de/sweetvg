import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Configuracion } from '../config/configuracion';
import { crearOpcionesDeConexion } from './opciones-conexion';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<{ app: Configuracion }, true>) =>
        crearOpcionesDeConexion(config.get('app', { infer: true }).baseDeDatos),
    }),
  ],
})
export class DatabaseModule {}
