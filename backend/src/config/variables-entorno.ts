import { plainToInstance } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

/**
 * Variables de entorno que necesita el backend para arrancar.
 * Si falta alguna o tiene un valor inválido, la aplicación no inicia
 * y avisa cuál es el problema.
 */
export class VariablesEntorno {
  @IsOptional()
  @IsIn(['development', 'production', 'test'])
  NODE_ENV: string = 'development';

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3000;

  @IsOptional()
  @IsString()
  FRONTEND_URL: string = 'http://localhost:3001';

  @IsString()
  @IsNotEmpty()
  DB_HOST!: string;

  @IsInt()
  @Min(1)
  @Max(65535)
  DB_PORT!: number;

  @IsString()
  @IsNotEmpty()
  DB_NAME!: string;

  @IsString()
  @IsNotEmpty()
  DB_USER!: string;

  @IsString()
  @IsNotEmpty()
  DB_PASSWORD!: string;

  /** Clave con la que se firman los tokens de sesión. Mínimo 32 caracteres. */
  @IsString()
  @MinLength(32)
  JWT_SECRET!: string;

  /** Duración de la sesión (por ejemplo `8h`, `30m`). */
  @IsOptional()
  @IsString()
  JWT_EXPIRACION: string = '8h';

  /** ID de cliente de Google (OAuth 2.0). Sin él, el ingreso con Google no está disponible. */
  @IsOptional()
  @IsString()
  GOOGLE_CLIENT_ID?: string;

  /** Clave de SendGrid. Sin ella (solo fuera de producción) los correos se muestran en la consola. */
  @IsOptional()
  @IsString()
  SENDGRID_API_KEY?: string;

  /** Access Token de MercadoPago. Sin él, el pago online no está disponible. */
  @IsOptional()
  @IsString()
  MERCADOPAGO_ACCESS_TOKEN?: string;

  /** Clave secreta con la que MercadoPago firma sus notificaciones (webhook). */
  @IsOptional()
  @IsString()
  MERCADOPAGO_WEBHOOK_SECRET?: string;

  /** Dirección del proyecto de Supabase (`https://xxxx.supabase.co`). Sin ella no se pueden guardar imágenes. */
  @IsOptional()
  @IsString()
  SUPABASE_URL?: string;

  /** Clave secreta de Supabase: solo la usa el servidor. Nunca va en el frontend ni en el repositorio. */
  @IsOptional()
  @IsString()
  SUPABASE_SERVICE_KEY?: string;

  /** Nombre del bucket privado donde se guardan las imágenes de referencia. */
  @IsOptional()
  @IsString()
  SUPABASE_BUCKET?: string;

  /** Dirección que figura como remitente; debe estar verificada en SendGrid. */
  @IsOptional()
  @IsString()
  CORREO_REMITENTE: string = 'no-responder@sweetvg.local';
}

export function validarEntorno(
  entorno: Record<string, unknown>,
): VariablesEntorno {
  const variables = plainToInstance(VariablesEntorno, entorno, {
    enableImplicitConversion: true,
  });
  const errores = validateSync(variables, { skipMissingProperties: false });
  if (errores.length > 0) {
    const detalle = errores
      .map((e) => `- ${e.property}: falta o no es válida`)
      .join('\n');
    throw new Error(
      `Faltan variables de entorno o tienen un valor inválido (revisá tu archivo .env):\n${detalle}`,
    );
  }
  return variables;
}
