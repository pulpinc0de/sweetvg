import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { QueryFailedError } from 'typeorm';
import {
  ErrorDeCampo,
  ErrorDeCampos,
  ErrorDeNegocio,
  ErrorDeValidacion,
} from './excepciones';
import {
  CodigoError,
  MENSAJE_ERROR_INTERNO,
  RespuestaError,
} from './respuesta-error';

const CODIGO_POSTGRES_DUPLICADO = '23505';

/** Convierte cualquier error en una respuesta con el contrato de errores. */
@Catch()
export class FiltroExcepciones implements ExceptionFilter {
  private readonly logger = new Logger(FiltroExcepciones.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const respuesta = host.switchToHttp().getResponse<Response>();
    const cuerpo = this.armarRespuesta(exception);
    respuesta.status(cuerpo.statusCode).json(cuerpo);
  }

  private armarRespuesta(exception: unknown): RespuestaError {
    if (exception instanceof ErrorDeValidacion) {
      return crear(400, 'DATOS_INVALIDOS', exception.errores, []);
    }
    if (exception instanceof ErrorDeCampo) {
      return crear(
        exception.getStatus(),
        'REGLA_DE_NEGOCIO',
        { [exception.campo]: [exception.mensaje] },
        [],
      );
    }
    if (exception instanceof ErrorDeCampos) {
      return crear(
        exception.getStatus(),
        'REGLA_DE_NEGOCIO',
        exception.errores,
        [],
      );
    }
    if (exception instanceof ErrorDeNegocio) {
      return crear(exception.getStatus(), exception.codigo, {}, [
        exception.mensaje,
      ]);
    }
    if (exception instanceof HttpException) {
      return this.desdeHttp(exception.getStatus());
    }
    if (exception instanceof QueryFailedError) {
      const codigo = (exception as QueryFailedError & { code?: string }).code;
      if (codigo === CODIGO_POSTGRES_DUPLICADO) {
        return crear(409, 'REGLA_DE_NEGOCIO', {}, [
          'Ya existe un registro con esos datos.',
        ]);
      }
    }
    // Errores del cuerpo de la petición (por ejemplo, JSON mal formado).
    const estado = (exception as { status?: unknown } | null)?.status;
    if (typeof estado === 'number' && estado >= 400 && estado < 500) {
      return this.desdeHttp(estado);
    }

    this.logger.error(
      exception instanceof Error
        ? (exception.stack ?? exception.message)
        : String(exception),
    );
    return crear(500, 'ERROR_INTERNO', {}, [MENSAJE_ERROR_INTERNO]);
  }

  private desdeHttp(status: number): RespuestaError {
    switch (status) {
      case HttpStatus.UNAUTHORIZED:
        return crear(401, 'SESION_REQUERIDA', {}, [
          'Tu sesión venció. Ingresá nuevamente.',
        ]);
      case HttpStatus.FORBIDDEN:
        return crear(403, 'SIN_PERMISO', {}, [
          'No tenés permiso para realizar esta acción.',
        ]);
      case HttpStatus.NOT_FOUND:
        return crear(404, 'NO_ENCONTRADO', {}, [
          'No encontramos lo que buscás.',
        ]);
      case HttpStatus.TOO_MANY_REQUESTS:
        return crear(429, 'DEMASIADOS_INTENTOS', {}, [
          'Hiciste demasiados intentos. Esperá un momento y volvé a probar.',
        ]);
      case HttpStatus.PAYLOAD_TOO_LARGE:
        return crear(413, 'DATOS_INVALIDOS', {}, [
          'El archivo es demasiado grande. El máximo es de 5 MB.',
        ]);
      default:
        if (status >= 500) {
          return crear(500, 'ERROR_INTERNO', {}, [MENSAJE_ERROR_INTERNO]);
        }
        return crear(status, 'DATOS_INVALIDOS', {}, [
          'No pudimos procesar la solicitud. Revisá los datos e intentá de nuevo.',
        ]);
    }
  }
}

function crear(
  statusCode: number,
  codigo: CodigoError,
  errores: Record<string, string[]>,
  erroresGenerales: string[],
): RespuestaError {
  return { statusCode, codigo, errores, erroresGenerales };
}
