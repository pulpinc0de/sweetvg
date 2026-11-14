import { DataSource } from 'typeorm';
import {
  SiglaUnidad,
  UnidadMedida,
} from '../../modules/inventario-catalogo/insumos/entities/unidad-medida.entity';
import { Seed } from './seed.interface';

const UNIDADES: { nombre: string; sigla: SiglaUnidad }[] = [
  { nombre: 'Kilogramo', sigla: SiglaUnidad.Kilogramo },
  { nombre: 'Gramo', sigla: SiglaUnidad.Gramo },
  { nombre: 'Litro', sigla: SiglaUnidad.Litro },
  { nombre: 'Mililitro', sigla: SiglaUnidad.Mililitro },
  { nombre: 'Unidad', sigla: SiglaUnidad.Unidad },
];

/** Datos iniciales: las unidades de medida de los insumos y las recetas. */
export const unidadesMedidaSeed: Seed = {
  nombre: 'unidades de medida',
  async ejecutar(dataSource: DataSource): Promise<void> {
    const repositorio = dataSource.getRepository(UnidadMedida);
    for (const unidad of UNIDADES) {
      if (!(await repositorio.existsBy({ sigla: unidad.sigla }))) {
        await repositorio.save(repositorio.create(unidad));
      }
    }
  },
};
