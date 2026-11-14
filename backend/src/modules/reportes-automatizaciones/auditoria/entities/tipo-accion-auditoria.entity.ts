import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Las clases de acción que se auditan. Los cambios de datos los clasifica el trigger de la base. */
export const NombreTipoAccion = {
  Alta: 'Alta',
  Modificacion: 'Modificacion',
  Baja: 'Baja',
  InicioSesion: 'InicioSesion',
  InicioSesionFallido: 'InicioSesionFallido',
  CierreSesion: 'CierreSesion',
  ConsultaReporte: 'ConsultaReporte',
  ExportacionReporte: 'ExportacionReporte',
} as const;
export type NombreTipoAccion =
  (typeof NombreTipoAccion)[keyof typeof NombreTipoAccion];

export const ETIQUETAS_TIPO_ACCION: Record<NombreTipoAccion, string> = {
  Alta: 'Alta',
  Modificacion: 'Modificación',
  Baja: 'Baja',
  InicioSesion: 'Inicio de sesión',
  InicioSesionFallido: 'Inicio de sesión fallido',
  CierreSesion: 'Cierre de sesión',
  ConsultaReporte: 'Consulta de reporte',
  ExportacionReporte: 'Exportación de reporte',
};

@Entity('tipo_accion_auditoria')
export class TipoAccionAuditoria {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 40, unique: true })
  nombre!: NombreTipoAccion;
}
