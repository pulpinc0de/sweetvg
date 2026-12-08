import type { Repository } from 'typeorm';
import type { RecetasService } from '../../inventario-catalogo/recetas/recetas.service';
import { ErrorDeCampos } from '../../../common/errores/excepciones';
import type { OpcionTorta } from './entities/opcion-torta.entity';
import { claveDeOpcion, OpcionesTortaService } from './opciones-torta.service';

describe('Opciones de la torta', () => {
  it('compara los nombres sin mayúsculas, tildes ni espacios', () => {
    expect(claveDeOpcion('Dulce de leche')).toBe(claveDeOpcion('DulceDeLeche'));
    expect(claveDeOpcion('Café')).toBe(claveDeOpcion('CAFE'));
    expect(claveDeOpcion('Limón')).not.toBe(claveDeOpcion('Lima'));
  });

  describe('normalizarPisos', () => {
    const activas: Partial<OpcionTorta>[] = [
      { id: 'cafe', nombre: 'Café', tipo: 'Sabor', activo: true },
      { id: 'coco', nombre: 'Coco', tipo: 'Sabor', activo: true },
      { id: 'ddl', nombre: 'Dulce de leche', tipo: 'Relleno', activo: true },
    ];
    // "Coco" está activo pero no tiene receta por kilo: no se ofrece.
    const recetas = {
      deOpcionesTorta: jest.fn((ids: string[]) =>
        Promise.resolve(
          new Map(ids.filter((id) => id !== 'coco').map((id) => [id, {}])),
        ),
      ),
    } as unknown as RecetasService;
    const repositorio = {
      find: jest.fn(({ where }: { where: { tipo: string } }) =>
        Promise.resolve(activas.filter((o) => o.tipo === where.tipo)),
      ),
    } as unknown as Repository<OpcionTorta>;
    const servicio = new OpcionesTortaService(repositorio, recetas);

    it('guarda el nombre tal como está en la lista', async () => {
      const pisos = await servicio.normalizarPisos([
        { sabor: 'cafe', relleno: 'DulceDeLeche' },
      ]);
      expect(pisos).toEqual([{ sabor: 'Café', relleno: 'Dulce de leche' }]);
    });

    it('ya no acepta "Otro" ni un sabor sin receta por kilo', async () => {
      await expect(
        servicio.normalizarPisos([
          { sabor: 'Otro', relleno: 'Dulce de leche' },
          { sabor: 'Coco', relleno: 'Dulce de leche' },
        ]),
      ).rejects.toMatchObject(
        new ErrorDeCampos({
          'pisos.0.sabor': ['Elegí un sabor de la lista.'],
          'pisos.1.sabor': ['Elegí un sabor de la lista.'],
        }),
      );
    });

    it('rechaza lo que no está en la lista, junto al campo del piso', async () => {
      await expect(
        servicio.normalizarPisos([
          { sabor: 'Frambuesa', relleno: 'Dulce de leche' },
        ]),
      ).rejects.toMatchObject(
        new ErrorDeCampos({ 'pisos.0.sabor': ['Elegí un sabor de la lista.'] }),
      );
    });

    it('también señala un relleno que no está en la lista', async () => {
      await expect(
        servicio.normalizarPisos([{ sabor: 'Café', relleno: 'Crema' }]),
      ).rejects.toMatchObject({
        errores: { 'pisos.0.relleno': ['Elegí un relleno de la lista.'] },
      });
    });
  });
});
