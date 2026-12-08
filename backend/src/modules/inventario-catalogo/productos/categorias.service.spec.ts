import type { Repository } from 'typeorm';
import { ErrorDeCampo } from '../../../common/errores/excepciones';
import { claveDeComparacion } from '../../../common/utils/texto';
import { CategoriasService } from './categorias.service';
import type { CategoriaProducto } from './entities/categoria-producto.entity';

describe('Categorías de producto', () => {
  it('compara los nombres sin mayúsculas, tildes ni espacios', () => {
    expect(claveDeComparacion('Cajas Dulces')).toBe(
      claveDeComparacion('cajasdulces'),
    );
    expect(claveDeComparacion('Budínes')).toBe(claveDeComparacion('BUDINES'));
    expect(claveDeComparacion('Tortas')).not.toBe(claveDeComparacion('Tartas'));
  });

  const existentes: Partial<CategoriaProducto>[] = [
    { id: 'a', nombre: 'Tortas', descripcion: null },
  ];
  const repositorio = {
    find: jest.fn(() => Promise.resolve(existentes)),
    create: jest.fn((datos: object) => datos),
    save: jest.fn((datos: object) => Promise.resolve({ id: 'b', ...datos })),
  } as unknown as Repository<CategoriaProducto>;
  const servicio = new CategoriasService(repositorio);

  it('rechaza un nombre repetido junto al campo', async () => {
    await expect(servicio.crear({ nombre: 'TORTAS' })).rejects.toBeInstanceOf(
      ErrorDeCampo,
    );
  });

  it('crea la categoría y guarda una descripción vacía como nula', async () => {
    await expect(
      servicio.crear({ nombre: 'Tartas', descripcion: '' }),
    ).resolves.toEqual({
      id: 'b',
      nombre: 'Tartas',
      descripcion: null,
      cantidadProductos: 0,
    });
  });
});
