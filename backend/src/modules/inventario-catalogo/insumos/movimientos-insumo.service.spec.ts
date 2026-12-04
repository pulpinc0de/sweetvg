import type { DataSource } from 'typeorm';
import { instanteLocal } from '../../../common/utils/fechas';
import type { PreciosService } from '../precios/precios.service';
import type { ProveedoresService } from '../proveedores/proveedores.service';
import type { AvisosDeLoteNuevo } from './avisos-lote-nuevo';
import type { AvisosDePrecioInsumo } from './avisos-precio-insumo';
import type { AvisosDeStockBajo } from './avisos-stock-bajo';
import type { RegistrarMovimientoDto } from './dto/registrar-movimiento.dto';
import { EstadoLote } from './entities/lote-insumo.entity';
import { TipoMovimientoInsumo } from './entities/movimiento-insumo.entity';
import type { GestionInsumosService } from './gestion-insumos.service';
import type { InsumosService } from './insumos.service';
import type { LotesService } from './lotes.service';
import { MovimientosInsumoService } from './movimientos-insumo.service';
import type { ReservasInsumoService } from './reservas-insumo.service';

const AHORA = instanteLocal('2026-11-20', '10:00');

const insumo = (datos: object = {}) => ({
  id: 'i1',
  nombre: 'Harina',
  activo: true,
  esPerecedero: true,
  stockMinimo: 5,
  unidadMedida: { sigla: 'kg' },
  ...datos,
});

const libre = (id: string, saldo: number, disponible = saldo) => ({
  lote: { id, cantidadRestante: saldo },
  libre: disponible,
});

describe('MovimientosInsumoService', () => {
  let insumos: { bloquear: jest.Mock; buscarPorId: jest.Mock };
  let lotes: Record<string, jest.Mock>;
  let proveedores: { buscarPorId: jest.Mock };
  let precios: { cambiarPrecioInsumo: jest.Mock };
  let dePrecio: { notificar: jest.Mock };
  let deStock: { notificar: jest.Mock };
  let reservas: Record<string, jest.Mock>;
  let servicio: MovimientosInsumoService;

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(AHORA);
    insumos = {
      bloquear: jest.fn().mockResolvedValue(insumo()),
      buscarPorId: jest.fn().mockResolvedValue(insumo()),
    };
    lotes = {
      precioVigentePorInsumo: jest
        .fn()
        .mockResolvedValue(new Map([['i1', 100]])),
      stockPorInsumo: jest.fn().mockResolvedValue(new Map([['i1', 10]])),
      crearLote: jest.fn().mockResolvedValue({ id: 'nuevo' }),
      registrarMovimiento: jest.fn(),
      actualizarLote: jest.fn(),
      bloquearLote: jest.fn(),
    };
    proveedores = {
      buscarPorId: jest.fn().mockResolvedValue({ id: 'p1', activo: true }),
    };
    precios = { cambiarPrecioInsumo: jest.fn() };
    dePrecio = { notificar: jest.fn() };
    deStock = { notificar: jest.fn().mockResolvedValue(['Se pidió precio.']) };
    reservas = {
      libresParaConsumir: jest.fn().mockResolvedValue([libre('l1', 10)]),
      reubicarDeLotes: jest.fn(),
    };
    servicio = new MovimientosInsumoService(
      {
        transaction: (trabajo: (m: unknown) => unknown) => trabajo({}),
      } as unknown as DataSource,
      insumos as unknown as InsumosService,
      lotes as unknown as LotesService,
      proveedores as unknown as ProveedoresService,
      {
        ficha: jest.fn().mockResolvedValue({ id: 'i1' }),
      } as unknown as GestionInsumosService,
      precios as unknown as PreciosService,
      dePrecio as unknown as AvisosDePrecioInsumo,
      deStock as unknown as AvisosDeStockBajo,
      reservas as unknown as ReservasInsumoService,
      { notificar: jest.fn() } as unknown as AvisosDeLoteNuevo,
    );
  });

  afterEach(() => jest.useRealTimers());

  describe('entrada de lote', () => {
    const entrada = (datos: object = {}) =>
      servicio.registrarEntrada(
        'i1',
        {
          cantidad: 5,
          precioUnitario: 120,
          fechaVencimiento: '2026-12-31',
          ...datos,
        },
        'u1',
      );

    it('guarda el lote y, si cambió el precio, lo actualiza', async () => {
      await expect(entrada({ proveedorId: 'p1' })).resolves.toEqual({
        id: 'i1',
        avisos: [],
      });
      expect(precios.cambiarPrecioInsumo).toHaveBeenCalled();
      expect(dePrecio.notificar).toHaveBeenCalledWith('i1', 'u1');
    });

    it('al mismo precio no toca el historial', async () => {
      await entrada({ precioUnitario: 100 });

      expect(precios.cambiarPrecioInsumo).not.toHaveBeenCalled();
      expect(dePrecio.notificar).not.toHaveBeenCalled();
    });

    it('un insumo no perecedero puede ir sin vencimiento', async () => {
      insumos.bloquear.mockResolvedValue(insumo({ esPerecedero: false }));

      await entrada({ fechaVencimiento: undefined });

      expect(lotes.crearLote.mock.calls[0][1]).toMatchObject({
        fechaVencimiento: null,
        proveedor: null,
      });
    });

    it.each([
      [{ fechaVencimiento: undefined }, 'fechaVencimiento'],
      [{ fechaVencimiento: '2026-11-20' }, 'fechaVencimiento'],
    ])('rechaza el vencimiento de %j', async (datos, campo) => {
      await expect(entrada(datos)).rejects.toMatchObject({ campo });
    });

    it.each([null, { activo: false }])(
      'exige un proveedor activo (%j)',
      async (proveedor) => {
        proveedores.buscarPorId.mockResolvedValue(proveedor);

        await expect(entrada({ proveedorId: 'p1' })).rejects.toMatchObject({
          campo: 'proveedorId',
        });
      },
    );

    it.each([
      [null, 'No encontramos el insumo.'],
      [insumo({ activo: false }), 'dado de baja'],
    ])('no ingresa en %j', async (encontrado, mensaje) => {
      insumos.bloquear.mockResolvedValue(encontrado);

      await expect(entrada()).rejects.toMatchObject({
        mensaje: expect.stringContaining(mensaje),
      });
    });
  });

  describe('salidas', () => {
    const salida = (datos: object = {}) =>
      servicio.registrarMovimiento(
        'i1',
        {
          tipoMovimiento: TipoMovimientoInsumo.EgresoConsumo,
          cantidad: 2,
          ...datos,
        } as RegistrarMovimientoDto,
        'u1',
      );

    it('descuenta sin avisar si sigue sobre el mínimo', async () => {
      await expect(salida()).resolves.toEqual({ id: 'i1', avisos: [] });
      expect(lotes.actualizarLote).toHaveBeenCalledWith({}, 'l1', {
        cantidadRestante: 8,
        estado: EstadoLote.Vigente,
      });
      expect(deStock.notificar).not.toHaveBeenCalled();
    });

    it('al cruzar el mínimo avisa y pide cotización', async () => {
      const respuesta = await salida({ cantidad: 10 });

      expect(respuesta.avisos).toHaveLength(2);
      expect(respuesta.avisos[0]).toContain('quedan 0 kg');
      expect(lotes.actualizarLote.mock.calls[0][2].estado).toBe(
        EstadoLote.Agotado,
      );
    });

    it('sin stock registrado parte de cero', async () => {
      lotes.stockPorInsumo.mockResolvedValue(new Map());

      await expect(salida()).resolves.toMatchObject({ avisos: [] });
    });

    it.each([
      [[libre('l1', 10, 1)], 'están reservados'],
      [[libre('l1', 1)], 'hay 1 kg disponibles.'],
    ])('explica por qué no alcanza (%#)', async (libres, mensaje) => {
      reservas.libresParaConsumir.mockResolvedValue(libres);

      await expect(salida()).rejects.toMatchObject({
        campo: 'cantidad',
        mensaje: expect.stringContaining(mensaje),
      });
    });

    it.each([
      [{ cantidad: undefined }, 'cantidad'],
      [
        {
          tipoMovimiento: TipoMovimientoInsumo.AjusteDesperdicio,
          motivo: '  ',
        },
        'motivo',
      ],
    ])('rechaza %j', async (datos, campo) => {
      await expect(salida(datos)).rejects.toMatchObject({ campo });
    });

    it.each([
      [null, 'No encontramos el insumo.'],
      [insumo({ activo: false }), 'dado de baja'],
    ])('no registra en %j', async (encontrado, mensaje) => {
      insumos.bloquear.mockResolvedValue(encontrado);

      await expect(salida()).rejects.toMatchObject({
        mensaje: expect.stringContaining(mensaje),
      });
    });

    describe('baja por vencimiento', () => {
      const vencido = (datos: object = {}) => ({
        id: 'l1',
        insumo: { id: 'i1' },
        fechaVencimiento: '2026-11-01',
        cantidadRestante: 3,
        ...datos,
      });
      const baja = (loteId: string | undefined = 'l1') =>
        salida({
          tipoMovimiento: TipoMovimientoInsumo.BajaVencimiento,
          motivo: 'venció',
          loteId,
        });

      it('descarta el saldo y reubica las reservas', async () => {
        lotes.bloquearLote.mockResolvedValue(vencido());

        await expect(baja()).resolves.toMatchObject({ avisos: [] });
        expect(lotes.actualizarLote).toHaveBeenCalledWith({}, 'l1', {
          cantidadRestante: 0,
          estado: EstadoLote.Vencido,
        });
        expect(reservas.reubicarDeLotes).toHaveBeenCalledWith({}, ['l1']);
      });

      it.each([
        [null, 'de este insumo'],
        [vencido({ insumo: { id: 'otro' } }), 'de este insumo'],
        [vencido({ fechaVencimiento: null }), 'todavía está vigente'],
        [vencido({ fechaVencimiento: '2026-11-20' }), 'todavía está vigente'],
        [vencido({ cantidadRestante: 0 }), 'ya no tiene saldo'],
      ])('no da de baja %j', async (lote, mensaje) => {
        lotes.bloquearLote.mockResolvedValue(lote);

        await expect(baja()).rejects.toMatchObject({
          campo: 'loteId',
          mensaje: expect.stringContaining(mensaje),
        });
      });

      it('exige elegir el lote', async () => {
        await expect(baja('')).rejects.toMatchObject({ campo: 'loteId' });
      });
    });
  });
});
