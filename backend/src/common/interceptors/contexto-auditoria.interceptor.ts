import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { conContextoDeAuditoria } from '../auditoria/contexto-auditoria';
import type { PeticionAutenticada } from '../decorators/usuario-actual.decorator';

/**
 * Deja disponible, para todo lo que haga el pedido, quién lo hace (si inició sesión) y su IP. La
 * base la usa para registrar en la auditoría quién hizo cada cambio. Corre después de los guards,
 * así que el usuario ya está identificado.
 */
@Injectable()
export class ContextoAuditoriaInterceptor implements NestInterceptor {
  intercept(
    contexto: ExecutionContext,
    siguiente: CallHandler,
  ): Observable<unknown> {
    const peticion = contexto.switchToHttp().getRequest<PeticionAutenticada>();
    const datos = {
      usuarioId: peticion.usuario?.id ?? null,
      ip: peticion.ip ?? null,
    };
    return new Observable((suscriptor) =>
      conContextoDeAuditoria(datos, () =>
        siguiente.handle().subscribe(suscriptor),
      ),
    );
  }
}
