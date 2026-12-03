import type { EntityManager, Repository } from 'typeorm';
import type { Producto } from '../productos/entities/producto.entity';
import type { DetalleReceta } from './entities/detalle-receta.entity';
import { EscalaReceta } from './entities/escala-receta.entity';
import { Receta } from './entities/receta.entity';
import { RecetasService } from './recetas.service';

const repo = () => ({
  find: jest.fn().mockResolvedValue([]),
  findOne: jest.fn().mockResolvedValue(null),
  create: jest.fn((d: object) => d),
  save: jest.fn((d: object) => Promise.resolve({ id: 'nuevo', ...d })),
  update: jest.fn(),
  delete: jest.fn(),
});

const linea = { insumoId: 'i', cantidad: 1, unidadMedidaId: 'u' };
const escala = (unidadesRinde: number, esReferencia = false) => ({
  unidadesRinde,
  tiempoElaboracionHoras: 1,
  esReferencia,
  insumos: [linea],
});

describe('RecetasService', () => {
  let recetas: ReturnType<typeof repo>;
  let escalas: ReturnType<typeof repo>;
  let detalles: ReturnType<typeof repo>;
  let manager: EntityManager;
  let servicio: RecetasService;

  beforeEach(() => {
    recetas = repo();
    escalas = repo();
    detalles = repo();
    manager = {
      getRepository: (entidad: unknown) =>
        entidad === Receta
          ? recetas
          : entidad === EscalaReceta
            ? escalas
            : detalles,
    } as unknown as EntityManager;
    servicio = new RecetasService(
      recetas as unknown as Repository<Receta>,
      detalles as unknown as Repository<DetalleReceta>,
    );
  });

  it('agrupa las recetas por producto y por sabor', async () => {
    await expect(servicio.deProductos([])).resolves.toEqual(new Map());
    await expect(servicio.deOpcionesTorta([])).resolves.toEqual(new Map());
    expect(recetas.find).not.toHaveBeenCalled();

    recetas.find.mockResolvedValue([
      { producto: { id: 'p' }, opcionTorta: { id: 'o' } },
    ]);

    expect([...(await servicio.deProductos(['p'])).keys()]).toEqual(['p']);
    expect([...(await servicio.deOpcionesTorta(['o'])).keys()]).toEqual(['o']);
  });

  describe('receta por kilo de un sabor o relleno', () => {
    const guardar = (insumos: (typeof linea)[]) =>
      servicio.guardarDeOpcionTorta(
        manager,
        { id: 'o', nombre: 'Vainilla' },
        insumos,
      );

    it('sin insumos borra la que hubiera', async () => {
      await guardar([]);
      expect(recetas.delete).not.toHaveBeenCalled();

      recetas.findOne.mockResolvedValue({ id: 'r', escalas: [] });
      await guardar([]);
      expect(recetas.delete).toHaveBeenCalledWith('r');
    });

    it('la crea con su única escala', async () => {
      await guardar([linea]);

      expect(recetas.save).toHaveBeenCalled();
      expect(escalas.save).toHaveBeenCalled();
      expect(detalles.save).toHaveBeenCalled();
    });

    it('la actualiza reemplazando sus insumos', async () => {
      recetas.findOne.mockResolvedValue({ id: 'r', escalas: [{ id: 'e' }] });

      await guardar([linea]);

      expect(recetas.update).toHaveBeenCalledWith('r', {
        nombre: 'Vainilla (por kilo)',
      });
      expect(detalles.delete).toHaveBeenCalledWith({ escala: { id: 'e' } });
      expect(escalas.save).not.toHaveBeenCalled();
    });
  });

  describe('receta de un producto', () => {
    const guardar = (nuevas: ReturnType<typeof escala>[]) =>
      servicio.guardar(
        manager,
        { id: 'p' } as Producto,
        { nombre: 'x', descripcionElaboracion: null },
        nuevas,
      );
    const existente = {
      id: 'r',
      escalas: [
        { id: 'e6', unidadesRinde: 6 },
        { id: 'e12', unidadesRinde: 12 },
      ],
    };

    it('crea receta y escalas, marcando la de referencia', async () => {
      await guardar([escala(6, true)]);

      expect(recetas.save).toHaveBeenCalled();
      expect(escalas.update).toHaveBeenLastCalledWith(
        { receta: { id: 'nuevo' }, unidadesRinde: 6 },
        { esReferencia: true },
      );
    });

    it('actualiza las que siguen y quita las que sobran', async () => {
      recetas.findOne.mockResolvedValue(existente);

      await guardar([escala(6)]);

      expect(escalas.delete).toHaveBeenCalledWith(['e12']);
      expect(escalas.update).toHaveBeenCalledWith('e6', {
        tiempoElaboracionHoras: 1,
      });
      expect(escalas.update).toHaveBeenCalledTimes(2);
    });

    it('no quita una escala con producciones', async () => {
      recetas.findOne.mockResolvedValue(existente);
      escalas.delete.mockRejectedValue({ driverError: { code: '23503' } });

      await expect(guardar([escala(6)])).rejects.toMatchObject({
        mensaje: expect.stringContaining('escala de 12 unidades'),
      });
    });

    it('otro error al quitar se propaga', async () => {
      recetas.findOne.mockResolvedValue(existente);
      escalas.delete.mockRejectedValue(new Error('caída'));

      await expect(guardar([escala(6)])).rejects.toThrow('caída');
    });
  });

  it('borra la receta de un producto', async () => {
    await servicio.borrar(manager, 'p');

    expect(recetas.delete).toHaveBeenCalledWith({ producto: { id: 'p' } });
  });

  it('dice qué productos usan un insumo, sin repetir', async () => {
    const uso = (producto: object | null) => ({
      escala: { receta: { producto } },
    });
    detalles.find.mockResolvedValue([
      uso({ id: 'p' }),
      uso({ id: 'p' }),
      uso(null),
    ]);

    await expect(servicio.productosCuyoCostoUsa('i')).resolves.toEqual(['p']);
    await expect(servicio.productosQueUsan('i')).resolves.toEqual(['p']);
    await expect(servicio.usosDelInsumo('i')).resolves.toHaveLength(2);
  });
});
