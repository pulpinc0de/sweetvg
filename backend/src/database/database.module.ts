import { Module, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Configuracion } from '../config/configuracion';
import { informarContextoEnCadaConexion } from './contexto-en-conexion';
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
export class DatabaseModule implements OnModuleInit {
  constructor(private readonly dataSource: DataSource) {}

  /** Para la auditoría: cada conexión sabe quién hace el pedido en curso (ver la migración de triggers). */
  onModuleInit(): void {
    informarContextoEnCadaConexion(this.dataSource);
  }
}
