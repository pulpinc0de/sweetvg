import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { DataSource } from 'typeorm';
import type { OpcionesTortaService } from '../../reportes-automatizaciones/configuracion/opciones-torta.service';
import type { InsumosService } from '../insumos/insumos.service';
import type { RecetasService } from '../recetas/recetas.service';
import { GuardarRecetaTortaDto } from './dto/guardar-receta-torta.dto';
import { RecetasTortaController } from './recetas-torta.controller';
import { RecetasTortaService } from './recetas-torta.service';

const insumo = (id: string, sigla = 'kg') => ({
  id,
  nombre: id,
  unidadMedida: { id: sigla, sigla },
});
const detalle = (nombre: string) => ({
  insumo: { id: nombre, nombre },
  cantidadRequerida: 1,
  unidadMedida: { id: 'kg', sigla: 'kg' },
});
const linea = (insumoId: string, unidadMedidaId = 'kg') => ({
  insumoId,
  cantidad: 1,
  unidadMedidaId,
});

describe('RecetasTortaService', () => {
  let opciones: Record<string, jest.Mock>;
  let recetas: Record<string, jest.Mock>;
  let servicio: RecetasTortaService;

  beforeEach(() => {
    opciones = {
      listar: jest.fn().mockResolvedValue([{ id: 'vainilla' }, { id: 'coco' }]),
      buscar: jest.fn().mockResolvedValue({ id: 'vainilla' }),
    };
    recetas = {
      deOpcionesTorta: jest
        .fn()
        .mockResolvedValue(
          new Map([
            [
              'vainilla',
              { escalas: [{ detalles: [detalle('Sal'), detalle('Azúcar')] }] },
            ],
          ]),
        ),
      guardarDeOpcionTorta: jest.fn(),
    };
    servicio = new RecetasTortaService(
      {
        transaction: (trabajo: (m: unknown) => unknown) => trabajo({}),
      } as unknown as DataSource,
      opciones as unknown as OpcionesTortaService,
      recetas as unknown as RecetasService,
      {
        buscar: jest.fn().mockResolvedValue({
          filas: [insumo('Sal'), insumo('Azúcar', 'x')],
        }),
        listarUnidades: jest
          .fn()
          .mockResolvedValue([{ id: 'kg', sigla: 'kg' }]),
      } as unknown as InsumosService,
    );
  });

  it('lista cuántos insumos tiene cada receta', async () => {
    const lista = await servicio.listar();

    expect(lista.map((o) => o.cantidadDeInsumos)).toEqual([2, 0]);
  });

  it('muestra la receta y los insumos que se pueden sumar', async () => {
    const vista = await servicio.ver('vainilla');

    expect(vista.insumos.map((i) => i.nombre)).toEqual(['Azúcar', 'Sal']);
    expect(vista.insumosDisponibles).toEqual([
      expect.objectContaining({ id: 'Azúcar', unidadesPermitidas: [] }),
      expect.objectContaining({
        id: 'Sal',
        unidadesPermitidas: [{ id: 'kg', sigla: 'kg' }],
      }),
    ]);
  });

  it('una opción sin receta se ve vacía', async () => {
    recetas.deOpcionesTorta.mockResolvedValue(new Map());

    await expect(servicio.ver('coco')).resolves.toMatchObject({ insumos: [] });
  });

  it('guarda una receta válida', async () => {
    await servicio.guardar('vainilla', { insumos: [linea('Sal')] });

    expect(recetas.guardarDeOpcionTorta).toHaveBeenCalled();
  });

  it.each([
    [[linea('otro')]],
    [[linea('Sal'), linea('Sal')]],
    [[linea('Sal', 'no')]],
    [[linea('Azúcar')]],
  ])('no guarda %j', async (insumos) => {
    await expect(
      servicio.guardar('vainilla', { insumos }),
    ).rejects.toBeDefined();
    expect(recetas.guardarDeOpcionTorta).not.toHaveBeenCalled();
  });

  it.each(['ver', 'guardar'] as const)(
    '%s avisa si la opción no existe',
    async (metodo) => {
      opciones.buscar.mockResolvedValue(null);

      await expect(
        servicio[metodo]('x', { insumos: [] }),
      ).rejects.toMatchObject({
        mensaje: 'No encontramos ese sabor o relleno.',
      });
    },
  );

  it('el controlador delega y los datos se validan', async () => {
    const dobles = { listar: jest.fn(), ver: jest.fn(), guardar: jest.fn() };
    const controlador = new RecetasTortaController(
      dobles as unknown as RecetasTortaService,
    );

    await controlador.listar();
    await controlador.ver('o');
    await controlador.guardar('o', { insumos: [] });
    const errores = await validate(
      plainToInstance(GuardarRecetaTortaDto, { insumos: [{}] }),
    );

    expect(dobles.guardar).toHaveBeenCalledWith('o', { insumos: [] });
    expect(errores.map((e) => e.property)).toEqual(['insumos']);
  });
});
