import { validarEntorno, VariablesEntorno } from './variables-entorno';

/** Configuración tipada de la aplicación, leída de las variables de entorno. */
export interface Configuracion {
  entorno: string;
  puerto: number;
  urlFrontend: string;
  baseDeDatos: {
    host: string;
    puerto: number;
    nombre: string;
    usuario: string;
    contrasena: string;
  };
  jwt: {
    secreto: string;
    expiracion: string;
  };
  correo: {
    apiKey?: string;
    remitente: string;
  };
  google: {
    clientId?: string;
  };
  mercadoPago: {
    accessToken?: string;
    webhookSecret?: string;
  };
  almacenamiento: {
    url?: string;
    claveServicio?: string;
    bucket?: string;
  };
}

/**
 * La dirección base de un proyecto de Supabase (`https://xxxx.supabase.co`). Si se pegó otra
 * dirección del panel (por ejemplo la de la API de datos, que termina en `/rest/v1/`), se deja
 * solo el sitio: el almacenamiento tiene su propia ruta dentro del mismo sitio.
 */
export function direccionBase(
  direccion: string | undefined,
): string | undefined {
  const limpia = direccion?.trim();
  if (!limpia) return undefined;
  const sinBarraFinal = limpia.replace(/\/+$/, '');
  try {
    const { origin } = new URL(limpia);
    // Un texto que no es una dirección completa no tiene "origen": se conserva como vino.
    return origin === 'null' ? sinBarraFinal : origin;
  } catch {
    return sinBarraFinal;
  }
}

export function armarConfiguracion(env: VariablesEntorno): Configuracion {
  return {
    entorno: env.NODE_ENV,
    puerto: env.PORT,
    urlFrontend: env.FRONTEND_URL,
    baseDeDatos: {
      host: env.DB_HOST,
      puerto: env.DB_PORT,
      nombre: env.DB_NAME,
      usuario: env.DB_USER,
      contrasena: env.DB_PASSWORD,
    },
    jwt: {
      secreto: env.JWT_SECRET,
      expiracion: env.JWT_EXPIRACION,
    },
    correo: {
      apiKey: env.SENDGRID_API_KEY || undefined,
      remitente: env.CORREO_REMITENTE,
    },
    google: {
      clientId: env.GOOGLE_CLIENT_ID || undefined,
    },
    mercadoPago: {
      accessToken: env.MERCADOPAGO_ACCESS_TOKEN || undefined,
      webhookSecret: env.MERCADOPAGO_WEBHOOK_SECRET || undefined,
    },
    almacenamiento: {
      url: direccionBase(env.SUPABASE_URL),
      claveServicio: env.SUPABASE_SERVICE_KEY || undefined,
      bucket: env.SUPABASE_BUCKET || undefined,
    },
  };
}

/** Lee y valida `process.env` (usado también por los comandos de migración). */
export function leerConfiguracion(
  entorno: Record<string, unknown> = process.env,
): Configuracion {
  return armarConfiguracion(validarEntorno(entorno));
}
