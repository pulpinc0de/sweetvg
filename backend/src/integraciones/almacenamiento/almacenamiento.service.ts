import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErrorDeNegocio } from '../../common/errores/excepciones';
import type { Configuracion } from '../../config/configuracion';

const ESPERA_MAXIMA_MS = 15_000;
/** Cuánto dura por defecto una dirección firmada para ver un archivo. */
const VIGENCIA_POR_DEFECTO_SEGUNDOS = 10 * 60;

const servicioNoDisponible = (mensaje: string) =>
  new ErrorDeNegocio(mensaje, 503, 'SERVICIO_NO_DISPONIBLE');

/**
 * Único punto de contacto con el almacenamiento de archivos (Supabase Storage). Los archivos
 * quedan en un bucket privado: nadie los ve por una dirección fija, solo con una dirección
 * firmada que vence. Ningún otro módulo habla con el servicio externo.
 */
@Injectable()
export class AlmacenamientoService {
  private readonly logger = new Logger(AlmacenamientoService.name);
  private readonly url?: string;
  private readonly claveServicio?: string;
  private readonly bucket?: string;

  constructor(config: ConfigService<{ app: Configuracion }, true>) {
    const { almacenamiento } = config.get('app', { infer: true });
    this.url = almacenamiento.url;
    this.claveServicio = almacenamiento.claveServicio;
    this.bucket = almacenamiento.bucket;
  }

  /** Guarda un archivo en la ruta indicada. Si ya existe uno con esa ruta, falla: no se pisa nada. */
  async guardar(
    ruta: string,
    contenido: Buffer,
    tipoContenido: string,
  ): Promise<void> {
    await this.llamar(
      'POST',
      `/object/${this.bucketSeguro()}/${this.rutaCodificada(ruta)}`,
      {
        cuerpo: new Uint8Array(contenido),
        tipoContenido,
        cabeceras: { 'x-upsert': 'false' },
      },
      'No pudimos guardar el archivo. Intentá de nuevo en unos minutos.',
    );
  }

  /** Una dirección para ver el archivo, válida solo durante `segundos`. */
  async urlFirmada(
    ruta: string,
    segundos = VIGENCIA_POR_DEFECTO_SEGUNDOS,
  ): Promise<string> {
    const respuesta = await this.llamar(
      'POST',
      `/object/sign/${this.bucketSeguro()}/${this.rutaCodificada(ruta)}`,
      { cuerpo: JSON.stringify({ expiresIn: segundos }) },
      'No pudimos mostrar el archivo. Intentá de nuevo en unos minutos.',
    );
    const { signedURL } = (await respuesta.json()) as { signedURL?: string };
    if (!signedURL) {
      this.logger.error(
        'El almacenamiento respondió sin la dirección firmada.',
      );
      throw servicioNoDisponible(
        'No pudimos mostrar el archivo. Intentá de nuevo en unos minutos.',
      );
    }
    const relativa = signedURL.startsWith('/storage/v1')
      ? signedURL.slice('/storage/v1'.length)
      : signedURL;
    return `${this.url}/storage/v1${relativa}`;
  }

  /** Borra archivos. Si alguno ya no existe no es un error: el resultado buscado es el mismo. */
  async eliminar(rutas: string[]): Promise<void> {
    if (rutas.length === 0) return;
    await this.llamar(
      'DELETE',
      `/object/${this.bucketSeguro()}`,
      { cuerpo: JSON.stringify({ prefixes: rutas }) },
      'No pudimos borrar el archivo. Intentá de nuevo en unos minutos.',
    );
  }

  private bucketSeguro(): string {
    return encodeURIComponent(this.bucket ?? '');
  }

  /** Cada tramo de la ruta se codifica por separado: las barras se conservan. */
  private rutaCodificada(ruta: string): string {
    return ruta.split('/').map(encodeURIComponent).join('/');
  }

  private async llamar(
    metodo: 'POST' | 'DELETE',
    ruta: string,
    datos: {
      cuerpo: string | Uint8Array;
      tipoContenido?: string;
      cabeceras?: Record<string, string>;
    },
    mensajeDeError: string,
  ): Promise<Response> {
    if (!this.url || !this.claveServicio || !this.bucket) {
      throw servicioNoDisponible(
        'El almacenamiento de archivos no está disponible en este momento.',
      );
    }
    let respuesta: Response;
    try {
      respuesta = await fetch(`${this.url}/storage/v1${ruta}`, {
        method: metodo,
        headers: {
          apikey: this.claveServicio,
          // Las claves nuevas (sb_secret_...) no son tokens: solo viajan en `apikey`.
          ...(this.claveServicio.startsWith('eyJ')
            ? { Authorization: `Bearer ${this.claveServicio}` }
            : {}),
          'Content-Type': datos.tipoContenido ?? 'application/json',
          ...datos.cabeceras,
        },
        body: datos.cuerpo as BodyInit,
        signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
      });
    } catch (error) {
      this.logger.error(
        `No se pudo comunicar con el almacenamiento: ${error instanceof Error ? error.message : 'error desconocido'}`,
      );
      throw servicioNoDisponible(mensajeDeError);
    }
    if (!respuesta.ok) {
      // El detalle va al registro del servidor; a la persona solo le decimos que reintente.
      this.logger.error(
        `El almacenamiento respondió ${respuesta.status} a ${metodo} ${ruta}: ${await respuesta.text().catch(() => '')}`,
      );
      throw servicioNoDisponible(mensajeDeError);
    }
    return respuesta;
  }
}
