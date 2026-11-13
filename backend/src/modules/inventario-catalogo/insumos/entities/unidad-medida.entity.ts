import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Siglas de las unidades de medida del sistema (se cargan con el seed). */
export const SiglaUnidad = {
  Kilogramo: 'kg',
  Gramo: 'g',
  Litro: 'l',
  Mililitro: 'ml',
  Unidad: 'u',
} as const;
export type SiglaUnidad = (typeof SiglaUnidad)[keyof typeof SiglaUnidad];

/** Unidad con la que se cuantifican los insumos y las recetas (kilogramo, litro, unidad...). */
@Entity('unidad_medida')
export class UnidadMedida {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 30, unique: true })
  nombre!: string;

  @Column({ type: 'varchar', length: 10, unique: true })
  sigla!: string;
}
