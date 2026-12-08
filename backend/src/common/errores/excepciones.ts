import { HttpException, HttpStatus } from '@nestjs/common';
import { CodigoError } from './respuesta-error';

/** Error de validación de entrada, con mensajes por campo. Lo lanza el pipe global. */
export class ErrorDeValidacion extends HttpException {
  constructor(public readonly errores: Record<string, string[]>) {
    super('Datos inválidos', HttpStatus.BAD_REQUEST);
  }
}

/**
 * Error general que no corresponde a un campo (regla de negocio incumplida,
 * servicio no disponible, etc.). El mensaje debe estar en lenguaje natural.
 */
export class ErrorDeNegocio extends HttpException {
  constructor(
    public readonly mensaje: string,
    status: number = HttpStatus.CONFLICT,
    public readonly codigo: CodigoError = 'REGLA_DE_NEGOCIO',
  ) {
    super(mensaje, status);
  }
}

/** Regla de negocio incumplida que corresponde a un campo concreto del formulario. */
export class ErrorDeCampo extends HttpException {
  constructor(
    public readonly campo: string,
    public readonly mensaje: string,
    status: number = HttpStatus.UNPROCESSABLE_ENTITY,
  ) {
    super(mensaje, status);
  }
}

/** Regla de negocio incumplida en varios campos a la vez (por ejemplo, varias líneas sin stock). */
export class ErrorDeCampos extends HttpException {
  constructor(
    public readonly errores: Record<string, string[]>,
    status: number = HttpStatus.UNPROCESSABLE_ENTITY,
  ) {
    super('Regla de negocio incumplida', status);
  }
}
