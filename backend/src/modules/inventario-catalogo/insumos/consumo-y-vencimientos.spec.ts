import { Logger } from '@nestjs/common';
import type { DataSource, EntityManager } from 'typeorm';
import { instanteLocal } from '../../../common/utils/fechas';
import type { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import { AvisosDeLoteNuevo } from './avisos-lote-nuevo';
import { AvisosDePrecioInsumo } from './avisos-precio-insumo';
import { AvisosDeStockBajo } from './avisos-stock-bajo';
import { repartirFEFO, repartirLibreFEFO } from './cantidades';
import { ConsumoInsumosService } from './consumo-insumos.service';
import { Semaforo } from './dto/consultar-existencias.dto';
import type { InsumosService } from './insumos.service';
import {
  quedoBajoElNuevoMinimo,
  semaforoDelStock,
  situacionDelLote,
} from './inventario.calculos';
import type { LotesService } from './lotes.service';
import type { ReservasInsumoService } from './reservas-insumo.service';
import { VencimientosService } from './vencimientos.service';

const AHORA = instanteLocal('2026-11-20', '10:00');

const insumo = (id: string, datos: object = {}) => ({
  id,
  nombre: id,
  activo: true,
  stockMinimo: 5,
  unidadMedida: { sigla: 'kg' },
  ...datos,
});

describe('ConsumoInsumosService', () => {
  const manager = {} as EntityManager;
  let lotes: Record<string, jest.Mock>;
  let reservas: Record<string, jest.Mock>;
  let servicio: ConsumoInsumosService;

  beforeEach(() => {
    lotes = {
      stockPorInsumo: jest.fn().mockResolvedValue(new Map([['harina', 8]])),
      alertasDeVencimiento: jest
        .fn()
        .mockResolvedValue(new Map([['harina', { vencidos: true }]])),
      registrarMovimiento: jest.fn(),
      actualizarLote: jest.fn(),
    };
    reservas = {
      reservadoPorInsumo: jest.fn().mockResolvedValue(new Map([['harina', 2]])),
      libresParaConsumir: jest
        .fn()
        .mockResolvedValue([
          { lote: { id: 'l1', cantidadRestante: 6 }, libre: 6 },
        ]),
    };
    servicio = new ConsumoInsumosService(
      {
        listarPorIds: jest
          .fn()
          .mockResolvedValue([insumo('harina'), insumo('huevo')]),
      } as unknown as InsumosService,
      lotes as unknown as LotesService,
      reservas as unknown as ReservasInsumoService,
    );
  });

  it('verifica contra lo disponible sin contar lo reservado', async () => {
    await expect(
      servicio.verificar([
        { insumoId: 'harina', cantidad: 6 },
        { insumoId: 'huevo', cantidad: 1 },
      ]),
    ).resolves.toEqual([
      expect.objectContaining({
        disponible: 6,
        alcanza: true,
        tieneVencidos: true,
      }),
      expect.objectContaining({
        disponible: 0,
        alcanza: false,
        tieneVencidos: false,
      }),
    ]);
  });

  const consumir = (cantidad: number) =>
    servicio.consumir(manager, [{ insumoId: 'harina', cantidad }], 'u1', {
      id: 'prod',
    } as never);

  it('descuenta y avisa si cruza el mínimo', async () => {
    const resultado = await consumir(6);

    expect(resultado.insumosBajoMinimo).toEqual(['harina']);
    expect(resultado.avisos[0]).toContain('quedan 0 kg');
    expect(lotes.actualizarLote).toHaveBeenCalledWith(manager, 'l1', {
      cantidadRestante: 0,
      estado: 'Agotado',
    });
  });

  it('si no cruza el mínimo no avisa', async () => {
    await expect(consumir(1)).resolves.toEqual({
      avisos: [],
      insumosBajoMinimo: [],
    });
    expect(lotes.actualizarLote.mock.calls[0][2].estado).toBe('Vigente');
  });

  it('si no alcanza, no descuenta nada', async () => {
    await expect(consumir(9)).rejects.toMatchObject({
      mensaje: expect.stringContaining('harina: faltan 3 kg'),
    });
    expect(lotes.registrarMovimiento).not.toHaveBeenCalled();
  });
});

describe('VencimientosService', () => {
  let lotes: Record<string, jest.Mock>;
  let insumos: { listarPorIds: jest.Mock };
  let avisos: { notificar: jest.Mock };
  let reservas: { reubicarDeLotes: jest.Mock };
  let servicio: VencimientosService;

  const lote = (fechaVencimiento: string, proveedor: object | null) => ({
    id: 'l1',
    insumo: { id: 'i1', nombre: 'Harina', unidadMedida: { sigla: 'kg' } },
    proveedor,
    fechaIngreso: AHORA,
    fechaVencimiento,
    cantidadRestante: 1,
  });

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(AHORA);
    lotes = {
      conVencimientoProximo: jest
        .fn()
        .mockResolvedValue([
          lote('2026-11-01', null),
          lote('2026-11-25', { id: 'p', nombre: 'Molino' }),
        ]),
      marcarVencidos: jest.fn().mockResolvedValue({
        cantidad: 2,
        saldoPorInsumo: new Map([
          ['harina', 4],
          ['huevo', 4],
        ]),
        loteIds: ['l1'],
      }),
      stockPorInsumo: jest.fn().mockResolvedValue(new Map([['harina', 2]])),
    };
    insumos = {
      listarPorIds: jest
        .fn()
        .mockResolvedValue([
          insumo('harina'),
          insumo('huevo', { activo: false }),
        ]),
    };
    avisos = { notificar: jest.fn().mockResolvedValue(['Se pidió precio.']) };
    reservas = { reubicarDeLotes: jest.fn() };
    servicio = new VencimientosService(
      {
        transaction: (trabajo: (m: unknown) => unknown) => trabajo({}),
      } as unknown as DataSource,
      lotes as unknown as LotesService,
      {
        obtener: jest.fn().mockResolvedValue({ diasAlertaVencimiento: 15 }),
      } as unknown as ConfiguracionService,
      insumos as unknown as InsumosService,
      avisos as unknown as AvisosDeStockBajo,
      reservas as unknown as ReservasInsumoService,
    );
  });

  afterEach(() => jest.useRealTimers());

  it.each([
    [undefined, undefined],
    ['Vencido', true],
    ['PorVencer', false],
  ] as const)('filtra por estado %s', async (estado, vencidos) => {
    const filas = await servicio.lotesPorVencer({ estado });

    expect(lotes.conVencimientoProximo).toHaveBeenCalledWith(
      expect.objectContaining({ vencidos }),
    );
    expect(filas.map((f) => f.situacion)).toEqual(['Vencido', 'PorVencer']);
  });

  it('resume lo vencido y lo que está por vencer', async () => {
    await expect(servicio.resumen()).resolves.toEqual({
      porVencer: 1,
      vencidos: 1,
      diasAlerta: 15,
    });
  });

  it('al vencer reubica reservas y avisa los que cruzaron el mínimo', async () => {
    const registro = jest.spyOn(Logger.prototype, 'log').mockImplementation();

    await expect(servicio.marcarLotesVencidos()).resolves.toBe(2);

    expect(reservas.reubicarDeLotes).toHaveBeenCalledWith({}, ['l1']);
    expect(avisos.notificar).toHaveBeenCalledWith(['harina']);
    expect(registro).toHaveBeenCalledWith('Se pidió precio.');
    registro.mockRestore();
  });

  it('sin stock ni saldo informado cuenta cero', async () => {
    lotes.stockPorInsumo.mockResolvedValue(new Map());
    lotes.marcarVencidos.mockResolvedValue({
      cantidad: 1,
      saldoPorInsumo: new Map([['otro', 1]]),
      loteIds: [],
    });
    avisos.notificar.mockResolvedValue([]);

    await servicio.marcarLotesVencidos();

    expect(avisos.notificar).toHaveBeenCalledWith([]);
  });

  it('si no venció nada, no revisa insumos', async () => {
    lotes.marcarVencidos.mockResolvedValue({
      cantidad: 0,
      saldoPorInsumo: new Map(),
      loteIds: [],
    });

    await servicio.marcarLotesVencidos();

    expect(insumos.listarPorIds).not.toHaveBeenCalled();
  });
});

describe('Avisos de inventario', () => {
  let error: jest.SpyInstance;

  beforeEach(() => {
    error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });
  afterEach(() => error.mockRestore());

  it.each([
    ['lote nuevo', () => new AvisosDeLoteNuevo()],
    ['precio de insumo', () => new AvisosDePrecioInsumo()],
  ])('el de %s sigue aunque un oyente falle', async (_caso, crear) => {
    const avisos = crear() as AvisosDePrecioInsumo;
    const ultimo = jest.fn();
    avisos.suscribir(() => Promise.reject(new Error('falla')));
    avisos.suscribir(() => Promise.reject('sin detalle'));
    avisos.suscribir(ultimo);

    await avisos.notificar('i1', 'u1');

    expect(ultimo).toHaveBeenCalled();
    expect(error).toHaveBeenCalledTimes(2);
  });

  it('el de stock bajo junta los mensajes y avisa si falla', async () => {
    const avisos = new AvisosDeStockBajo();
    avisos.suscribir(() => Promise.resolve(['pedida']));
    avisos.suscribir(() => Promise.reject(new Error('falla')));
    avisos.suscribir(() => Promise.reject('sin detalle'));

    await expect(avisos.notificar([])).resolves.toEqual([]);
    const mensajes = await avisos.notificar(['i1']);

    expect(mensajes).toHaveLength(3);
    expect(mensajes[1]).toContain('Pedila por tu cuenta');
  });
});

describe('Cuentas de inventario', () => {
  it('reparte salteando los lotes sin saldo', () => {
    expect(
      repartirFEFO(
        [
          { id: 'a', cantidadRestante: 0 },
          { id: 'b', cantidadRestante: 3 },
          { id: 'c', cantidadRestante: 3 },
        ],
        2,
      ),
    ).toEqual([{ loteId: 'b', cantidad: 2, restante: 1 }]);
    expect(repartirLibreFEFO([], 1)).toBeNull();
  });

  it.each([
    [null, null],
    ['2026-11-01', 'Vencido'],
    ['2026-11-25', 'PorVencer'],
    ['2027-01-01', 'Vigente'],
  ])('sitúa el lote que vence %s', (fecha, situacion) => {
    expect(situacionDelLote(fecha, '2026-11-20', 15).situacion).toBe(
      situacion ?? 'Vigente',
    );
  });

  it.each([
    [1, null, Semaforo.SinUmbral],
    [1, 5, Semaforo.Rojo],
    [6, 5, Semaforo.Amarillo],
    [7, 5, Semaforo.Verde],
  ])('el semáforo de %i con mínimo %s', (stock, minimo, color) => {
    expect(semaforoDelStock(stock, minimo)).toBe(color);
  });

  it.each([
    [1, null, null, false],
    [9, null, 5, false],
    [1, null, 5, true],
    [4, 3, 5, true],
    [2, 3, 5, false],
  ])(
    'con %i, de mínimo %s a %s, cruza: %s',
    (stock, anterior, nuevo, cruza) => {
      expect(quedoBajoElNuevoMinimo(stock, anterior, nuevo)).toBe(cruza);
    },
  );
});
