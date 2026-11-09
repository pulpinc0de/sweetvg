import { SetMetadata } from '@nestjs/common';

export const ES_PUBLICO = 'esPublico';

/** Marca una ruta como abierta a cualquiera, sin sesión. Por defecto toda ruta la exige. */
export const Publico = () => SetMetadata(ES_PUBLICO, true);
