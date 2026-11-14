import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmpleadosModule } from '../../seguridad-acceso/empleados/empleados.module';
import { AuditoriaController } from './auditoria.controller';
import { AuditoriaService } from './auditoria.service';
import { ConsultasAuditadasInterceptor } from './consultas-auditadas.interceptor';
import { Auditoria } from './entities/auditoria.entity';
import { DetalleAuditoria } from './entities/detalle-auditoria.entity';
import { TipoAccionAuditoria } from './entities/tipo-accion-auditoria.entity';

/**
 * Auditoría: los cambios de datos los registran triggers de la base (ver la migración
 * AgregarTriggersDeAuditoria); este módulo registra los eventos y permite consultarlo todo.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Auditoria,
      DetalleAuditoria,
      TipoAccionAuditoria,
    ]),
    EmpleadosModule,
  ],
  controllers: [AuditoriaController],
  providers: [
    AuditoriaService,
    { provide: APP_INTERCEPTOR, useClass: ConsultasAuditadasInterceptor },
  ],
  exports: [AuditoriaService],
})
export class AuditoriaModule {}
