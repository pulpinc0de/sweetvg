import type { Repository } from 'typeorm';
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
      { nombre: 'Café', tipo: 'Sabor', activo: true },
      { nombre: 'Dulce de leche', tipo: 'Relleno', activo: true },
    ];
    const repositorio = {
      find: jest.fn(({ where }: { where: { tipo: string } }) =>
        Promise.resolve(activas.filter((o) => o.tipo === where.tipo)),
      ),
    } as unknown as Repository<OpcionTorta>;
    const servicio = new OpcionesTortaService(repositorio);

    it('guarda el nombre tal como está en la lista y acepta "Otro"', async () => {
      const pisos = await servicio.normalizarPisos([
        { sabor: 'cafe', relleno: 'DulceDeLeche' },
        { sabor: 'Otro', relleno: 'dulce de leche' },
      ]);
      expect(pisos).toEqual([
        { sabor: 'Café', relleno: 'Dulce de leche' },
        { sabor: 'Otro', relleno: 'Dulce de leche' },
      ]);
    });

    it('rechaza lo que no está en la lista, junto al campo del piso', async () => {
      await expect(
        servicio.normalizarPisos([
          { sabor: 'Coco', relleno: 'Dulce de leche' },
        ]),
      ).rejects.toMatchObject(
        new ErrorDeCampos({ 'pisos.0.sabor': ['Elegí un sabor de la lista.'] }),
      );
    });
  });
});
