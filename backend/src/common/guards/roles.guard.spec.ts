import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Roles } from '../decorators/roles.decorator';
import type { UsuarioAutenticado } from './usuario-autenticado';
import { RolesGuard } from './roles.guard';

class SoloAdministrador {
  @Roles('Administrador')
  ruta() {}
}
class SinRestriccion {
  ruta() {}
}

function contexto(clase: new () => object, rol?: UsuarioAutenticado['rol']) {
  const usuario = rol
    ? { id: 'u1', rol, sesionId: 's1', cambioObligatorio: false }
    : undefined;
  return {
    getHandler: () => clase.prototype.ruta,
    getClass: () => clase,
    switchToHttp: () => ({ getRequest: () => ({ usuario }) }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());

  it('sin @Roles deja pasar a cualquier usuario autenticado', () => {
    expect(guard.canActivate(contexto(SinRestriccion, 'Cliente'))).toBe(true);
  });

  it('deja pasar al rol permitido', () => {
    expect(
      guard.canActivate(contexto(SoloAdministrador, 'Administrador')),
    ).toBe(true);
  });

  it.each(['Empleado', 'Cliente'] as const)('rechaza al rol %s', (rol) => {
    expect(() => guard.canActivate(contexto(SoloAdministrador, rol))).toThrow(
      expect.objectContaining({ codigo: 'SIN_PERMISO' }),
    );
  });

  it('rechaza si no hay usuario en la petición', () => {
    expect(() => guard.canActivate(contexto(SoloAdministrador))).toThrow(
      expect.objectContaining({ codigo: 'SIN_PERMISO' }),
    );
  });
});
