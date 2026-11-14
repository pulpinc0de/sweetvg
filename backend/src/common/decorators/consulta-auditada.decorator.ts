import { SetMetadata } from '@nestjs/common';

export const CLAVE_CONSULTA_AUDITADA = 'consultaAuditada';

/**
 * Marca una ruta de reporte: cada vez que se consulta (o se descarga), queda registrado en la
 * auditoría quién lo hizo, cuándo y desde dónde. El texto es el nombre del reporte.
 */
export const ConsultaAuditada = (reporte: string) =>
  SetMetadata(CLAVE_CONSULTA_AUDITADA, reporte);
