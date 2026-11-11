import {
  ArgumentsHost,
  ForbiddenException,
  PayloadTooLargeException,
  UnauthorizedException,
} from '@nestjs/common';
import { ErrorDeCampo, ErrorDeNegocio, ErrorDeValidacion } from './excepciones';
import { FiltroExcepciones } from './filtro-excepciones';

function ejecutar(error: unknown) {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({ getResponse: () => ({ status }) }),
  } as unknown as ArgumentsHost;
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  new FiltroExcepciones().catch(error, host);
  return { status: status.mock.calls[0][0], cuerpo: json.mock.calls[0][0] };
}

describe('FiltroExcepciones', () => {
  it('devuelve los errores por campo', () => {
    const { status, cuerpo } = ejecutar(
      new ErrorDeValidacion({
        email: ['Ingresá un correo electrónico válido.'],
      }),
    );
    expect(status).toBe(400);
    expect(cuerpo).toEqual({
      statusCode: 400,
      codigo: 'DATOS_INVALIDOS',
      errores: { email: ['Ingresá un correo electrónico válido.'] },
      erroresGenerales: [],
    });
  });

  it('devuelve un error de negocio general', () => {
    const { status, cuerpo } = ejecutar(
      new ErrorDeNegocio('Ya tenés un pedido personalizado activo.'),
    );
    expect(status).toBe(409);
    expect(cuerpo.codigo).toBe('REGLA_DE_NEGOCIO');
    expect(cuerpo.erroresGenerales).toEqual([
      'Ya tenés un pedido personalizado activo.',
    ]);
  });

  it('asocia un error de negocio a un campo', () => {
    const { cuerpo } = ejecutar(
      new ErrorDeCampo(
        'fechaRetiroSolicitada',
        'Necesitamos más anticipación.',
      ),
    );
    expect(cuerpo.errores).toEqual({
      fechaRetiroSolicitada: ['Necesitamos más anticipación.'],
    });
    expect(cuerpo.erroresGenerales).toEqual([]);
  });

  it('devuelve errores de permisos', () => {
    expect(ejecutar(new UnauthorizedException()).cuerpo.codigo).toBe(
      'SESION_REQUERIDA',
    );
    expect(ejecutar(new ForbiddenException()).cuerpo.codigo).toBe(
      'SIN_PERMISO',
    );
  });

  it('avisa en lenguaje natural cuando un archivo es demasiado grande', () => {
    const { status, cuerpo } = ejecutar(new PayloadTooLargeException());

    expect(status).toBe(413);
    expect(cuerpo.erroresGenerales).toEqual([
      'El archivo es demasiado grande. El máximo es de 5 MB.',
    ]);
  });

  it('no filtra detalles técnicos en errores inesperados', () => {
    const { status, cuerpo } = ejecutar(
      new Error('password authentication failed for user x'),
    );
    expect(status).toBe(500);
    expect(cuerpo.codigo).toBe('ERROR_INTERNO');
    expect(JSON.stringify(cuerpo)).not.toContain('password');
  });
});
