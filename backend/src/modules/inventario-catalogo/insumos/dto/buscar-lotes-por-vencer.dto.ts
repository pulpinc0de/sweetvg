import { IsIn, IsOptional, IsUUID } from 'class-validator';

export const EstadoVencimiento = {
  PorVencer: 'PorVencer',
  Vencido: 'Vencido',
} as const;
export type EstadoVencimiento =
  (typeof EstadoVencimiento)[keyof typeof EstadoVencimiento];

export class BuscarLotesPorVencerDto {
  @IsOptional()
  @IsUUID()
  insumoId?: string;

  @IsOptional()
  @IsUUID()
  proveedorId?: string;

  @IsOptional()
  @IsIn(Object.values(EstadoVencimiento))
  estado?: EstadoVencimiento;
}
