import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ErrorDeNegocio } from '../common/errores/excepciones';

@Injectable()
export class SaludService {
  private readonly logger = new Logger(SaludService.name);

  constructor(private readonly dataSource: DataSource) {}

  async verificar(): Promise<{ estado: string; baseDeDatos: string }> {
    try {
      await this.dataSource.query('SELECT 1');
    } catch (error) {
      this.logger.error(error instanceof Error ? error.message : String(error));
      throw new ErrorDeNegocio(
        'No se pudo conectar con la base de datos.',
        HttpStatus.SERVICE_UNAVAILABLE,
        'SERVICIO_NO_DISPONIBLE',
      );
    }
    return { estado: 'ok', baseDeDatos: 'conectada' };
  }
}
