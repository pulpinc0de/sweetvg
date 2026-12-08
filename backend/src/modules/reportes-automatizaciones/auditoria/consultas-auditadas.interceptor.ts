import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  Logger,
  type NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { type Observable, tap } from 'rxjs';
import { CLAVE_CONSULTA_AUDITADA } from '../../../common/decorators/consulta-auditada.decorator';
import { AuditoriaService } from './auditoria.service';
import { NombreTipoAccion } from './entities/tipo-accion-auditoria.entity';

/**
 * Registra en la auditoría cada consulta o descarga de un reporte marcado con `@ConsultaAuditada`,
 * cuando sale bien. Si no se pudo registrar, el reporte se entrega igual.
 */
@Injectable()
export class ConsultasAuditadasInterceptor implements NestInterceptor {
  private readonly logger = new Logger(ConsultasAuditadasInterceptor.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly auditoria: AuditoriaService,
  ) {}

  intercept(
    contexto: ExecutionContext,
    siguiente: CallHandler,
  ): Observable<unknown> {
    const reporte = this.reflector.get<string | undefined>(
      CLAVE_CONSULTA_AUDITADA,
      contexto.getHandler(),
    );
    if (!reporte) return siguiente.handle();
    const ruta = contexto.switchToHttp().getRequest<Request>().path;
    const tipo = /\/(pdf|excel)$/.test(ruta)
      ? NombreTipoAccion.ExportacionReporte
      : NombreTipoAccion.ConsultaReporte;
    return siguiente.handle().pipe(
      tap({
        next: () => {
          this.auditoria
            .registrarEvento({ tipo, entidad: reporte })
            .catch((error: unknown) =>
              this.logger.error(
                'No se pudo registrar la consulta de un reporte en la auditoría.',
                error instanceof Error ? error.stack : undefined,
              ),
            );
        },
      }),
    );
  }
}
