import { IsBoolean, IsOptional, Matches } from 'class-validator';

export class IniciarCompraDto {
  /** Día de retiro, `AAAA-MM-DD`. */
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Elegí el día en que vas a retirar.',
  })
  fecha!: string;

  /** Hora de retiro, `HH:mm`. */
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'Elegí la hora en que vas a retirar.',
  })
  hora!: string;

  /** Si el cliente usa su cupón de la campaña de reactivación. */
  @IsOptional()
  @IsBoolean({ message: 'Indicá si querés usar tu cupón.' })
  usarCupon?: boolean;
}
