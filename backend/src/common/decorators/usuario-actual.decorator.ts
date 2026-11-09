import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { UsuarioAutenticado } from '../guards/usuario-autenticado';

export type PeticionAutenticada = Request & { usuario?: UsuarioAutenticado };

/** Entrega al método del controlador el usuario autenticado de la petición. */
export const UsuarioActual = createParamDecorator(
  (_dato: unknown, contexto: ExecutionContext): UsuarioAutenticado => {
    const peticion = contexto.switchToHttp().getRequest<PeticionAutenticada>();
    return peticion.usuario as UsuarioAutenticado;
  },
);
