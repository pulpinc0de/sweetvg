import { ValidationError, ValidationPipe } from '@nestjs/common';
import { ErrorDeValidacion } from './excepciones';
import {
  MENSAJE_VALIDACION_GENERICO,
  MENSAJES_VALIDACION,
} from './mensajes-validacion';

/**
 * Convierte los errores de class-validator (incluidos los anidados) en un mapa
 * `ruta.del.campo -> mensajes`, con textos en español.
 */
export function aplanarErroresDeValidacion(
  errores: ValidationError[],
  prefijo = '',
  salida: Record<string, string[]> = {},
): Record<string, string[]> {
  for (const error of errores) {
    const ruta = prefijo ? `${prefijo}.${error.property}` : error.property;
    if (error.constraints) {
      const mensajes = Object.entries(error.constraints).map(
        ([regla, textoPorDefecto]) =>
          // Si el DTO definió su propio mensaje (distinto al de la librería), se respeta.
          esMensajePropio(error, regla, textoPorDefecto)
            ? textoPorDefecto
            : (MENSAJES_VALIDACION[regla] ?? MENSAJE_VALIDACION_GENERICO),
      );
      salida[ruta] = [...(salida[ruta] ?? []), ...new Set(mensajes)];
    }
    if (error.children?.length) {
      aplanarErroresDeValidacion(error.children, ruta, salida);
    }
  }
  return salida;
}

function esMensajePropio(
  error: ValidationError,
  _regla: string,
  texto: string,
): boolean {
  // Los mensajes por defecto de class-validator están en inglés y empiezan con el nombre
  // de la propiedad ("email must be an email", "property x should not exist",
  // "each value in ..."). Un mensaje propio de un DTO (en español) no tiene esa forma.
  const porDefecto =
    texto.startsWith(error.property) ||
    texto.startsWith('property ') ||
    texto.startsWith('each value in ') ||
    texto.startsWith('nested property ');
  return !porDefecto;
}

/** Pipe global: valida los DTO y responde con el contrato de errores. */
export function crearPipeDeValidacion(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    stopAtFirstError: true,
    exceptionFactory: (errores) =>
      new ErrorDeValidacion(aplanarErroresDeValidacion(errores)),
  });
}
