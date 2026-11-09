import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Publico } from '../decorators/publico.decorator';
import { PermiteContrasenaProvisoria } from '../decorators/permite-contrasena-provisoria.decorator';
import { ErrorDeNegocio } from '../errores/excepciones';
import { AutenticacionGuard } from './autenticacion.guard';
import type { PayloadToken, UsuarioAutenticado } from './usuario-autenticado';
import type { ValidadorSesion } from './validador-sesion';

class RutaComun {
  ruta() {}
}
class RutaPublica {
  @Publico()
  ruta() {}
}
class RutaParaCambiarContrasena {
  @PermiteContrasenaProvisoria()
  ruta() {}
}

const usuario: UsuarioAutenticado = {
  id: 'u1',
  rol: 'Empleado',
  sesionId: 's1',
  cambioObligatorio: false,
};

describe('AutenticacionGuard', () => {
  const jwt = new JwtService({
    secret: 'x'.repeat(32),
    signOptions: { expiresIn: '1h' },
  });
  let validar: jest.Mock;
  let guard: AutenticacionGuard;

  const payload: PayloadToken = { sub: 'u1', rol: 'Empleado', sid: 's1' };

  function contexto(clase: new () => object, autorizacion?: string) {
    const peticion: {
      headers: Record<string, string>;
      usuario?: UsuarioAutenticado;
    } = {
      headers: autorizacion ? { authorization: autorizacion } : {},
    };
    const ctx = {
      getHandler: () => clase.prototype.ruta,
      getClass: () => clase,
      switchToHttp: () => ({ getRequest: () => peticion }),
    } as unknown as ExecutionContext;
    return { ctx, peticion };
  }

  beforeEach(() => {
    validar = jest.fn().mockResolvedValue(usuario);
    guard = new AutenticacionGuard(new Reflector(), jwt, {
      validar,
    } as unknown as ValidadorSesion);
  });

  it('deja pasar una ruta pública sin token', async () => {
    const { ctx } = contexto(RutaPublica);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(validar).not.toHaveBeenCalled();
  });

  it('rechaza sin token con SESION_REQUERIDA', async () => {
    const { ctx } = contexto(RutaComun);
    await expect(guard.canActivate(ctx)).rejects.toMatchObject({
      codigo: 'SESION_REQUERIDA',
    });
  });

  it('rechaza un token con firma inválida', async () => {
    const otro = new JwtService({ secret: 'y'.repeat(32) });
    const { ctx } = contexto(RutaComun, `Bearer ${otro.sign(payload)}`);
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(ErrorDeNegocio);
  });

  it('rechaza un token vencido', async () => {
    const token = jwt.sign(payload, { expiresIn: '-10s' });
    const { ctx } = contexto(RutaComun, `Bearer ${token}`);
    await expect(guard.canActivate(ctx)).rejects.toMatchObject({
      codigo: 'SESION_REQUERIDA',
    });
  });

  it('rechaza si la sesión ya no está activa en el servidor', async () => {
    validar.mockResolvedValue(null);
    const { ctx } = contexto(RutaComun, `Bearer ${jwt.sign(payload)}`);
    await expect(guard.canActivate(ctx)).rejects.toMatchObject({
      codigo: 'SESION_REQUERIDA',
    });
  });

  it('con sesión válida deja pasar y adjunta el usuario', async () => {
    const token = jwt.sign(payload);
    const { ctx, peticion } = contexto(RutaComun, `Bearer ${token}`);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(validar).toHaveBeenCalledWith(
      expect.objectContaining(payload),
      token,
    );
    expect(peticion.usuario).toEqual(usuario);
  });

  it('bloquea el resto del sistema si debe cambiar la contraseña provisoria', async () => {
    validar.mockResolvedValue({ ...usuario, cambioObligatorio: true });
    const { ctx } = contexto(RutaComun, `Bearer ${jwt.sign(payload)}`);
    await expect(guard.canActivate(ctx)).rejects.toMatchObject({
      codigo: 'SIN_PERMISO',
    });
  });

  it('permite la ruta de cambio de contraseña con contraseña provisoria', async () => {
    validar.mockResolvedValue({ ...usuario, cambioObligatorio: true });
    const { ctx } = contexto(
      RutaParaCambiarContrasena,
      `Bearer ${jwt.sign(payload)}`,
    );
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
  });
});
