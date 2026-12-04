import type { DataSource, Repository } from 'typeorm';
import type { AvisosDeLoteNuevo } from '../../inventario-catalogo/insumos/avisos-lote-nuevo';
import type { InsumosService } from '../../inventario-catalogo/insumos/insumos.service';
import type { ReservasInsumoService } from '../../inventario-catalogo/insumos/reservas-insumo.service';
import type { ProductosService } from '../../inventario-catalogo/productos/productos.service';
import type { RecetasService } from '../../inventario-catalogo/recetas/recetas.service';
import type { OpcionesTortaService } from '../../reportes-automatizaciones/configuracion/opciones-torta.service';
import type { Pedido } from './entities/pedido.entity';
import { InsumosDelPedidoService } from './insumos-del-pedido.service';

const kg = { sigla: 'kg' };

/** Una receta con una escala: `[rinde, insumo, cantidad, unidad]`. */
const escala = (
  unidadesRinde: number,
  insumo: string,
  cantidad: number,
  sigla = 'kg',
  esReferencia = false,
) => ({
  unidadesRinde,
  esReferencia,
  detalles: [
    {
      cantidadRequerida: cantidad,
      unidadMedida: { sigla },
      insumo: { id: insumo, unidadMedida: kg },
    },
  ],
});
const receta = (...escalas: object[]) => ({ escalas });

const pedido = (datos: object = {}) =>
  ({
    id: 'pe1',
    numeroPedido: 3,
    cubierta: 'Crema',
    pisos: [{ pesoKg: 2, sabor: 'Vainilla', relleno: 'Dulce de leche' }],
    detalles: [],
    estado: { nombre: 'Senado' },
    fechaEntregaComprometida: new Date('2026-12-01T09:00:00-03:00'),
    ...datos,
  }) as unknown as Pedido;

describe('InsumosDelPedidoService', () => {
  let pedidos: { find: jest.Mock };
  let recetas: { deOpcionesTorta: jest.Mock; deProductos: jest.Mock };
  let productos: { buscarPresentacionPorNombre: jest.Mock };
  let reservas: Record<string, jest.Mock>;
  let insumos: { listarPorIds: jest.Mock };
  let suscripto: (insumoId: string) => Promise<void>;
  let servicio: InsumosDelPedidoService;

  beforeEach(() => {
    pedidos = { find: jest.fn().mockResolvedValue([]) };
    recetas = {
      deOpcionesTorta: jest.fn().mockResolvedValue(
        new Map([
          ['sabor', receta(escala(1, 'harina', 0.5))],
          // En gramos: se convierte a la unidad del insumo.
          ['relleno', receta(escala(1, 'dulce', 200, 'g'))],
        ]),
      ),
      deProductos: jest.fn((ids: string[]) =>
        Promise.resolve(
          new Map(
            ids.includes('cubierta')
              ? [['cubierta', receta(escala(1, 'crema', 0.25, 'kg', true))]]
              : [],
          ),
        ),
      ),
    };
    productos = {
      buscarPresentacionPorNombre: jest
        .fn()
        .mockResolvedValue({ producto: { id: 'cubierta' } }),
    };
    reservas = {
      reservar: jest.fn(),
      tieneReservas: jest.fn().mockResolvedValue(true),
      delPedido: jest.fn().mockResolvedValue([]),
      reservadoPorPedido: jest.fn().mockResolvedValue(new Map()),
    };
    insumos = { listarPorIds: jest.fn().mockResolvedValue([]) };
    const transaccion = {
      transaction: (trabajo: (m: unknown) => unknown) => trabajo({}),
    };
    servicio = new InsumosDelPedidoService(
      pedidos as unknown as Repository<Pedido>,
      transaccion as unknown as DataSource,
      recetas as unknown as RecetasService,
      productos as unknown as ProductosService,
      {
        listar: jest.fn().mockResolvedValue([
          { id: 'sabor', tipo: 'Sabor', nombre: 'Vainilla' },
          { id: 'relleno', tipo: 'Relleno', nombre: 'Dulce de leche' },
        ]),
      } as unknown as OpcionesTortaService,
      reservas as unknown as ReservasInsumoService,
      {
        suscribir: (oyente: (insumoId: string) => Promise<void>) => {
          suscripto = oyente;
        },
      } as unknown as AvisosDeLoteNuevo,
      insumos as unknown as InsumosService,
    );
    servicio.onModuleInit();
  });

  const porInsumo = async (datos: object = {}) =>
    Object.fromEntries(
      (await servicio.necesidades(pedido(datos))).map((n) => [
        n.insumoId,
        n.cantidad,
      ]),
    );

  describe('necesidades', () => {
    it('suma sabor y relleno por los kilos de cada piso, y la cubierta por el total', async () => {
      await expect(
        porInsumo({
          pisos: [
            { pesoKg: 2, sabor: 'Vainilla', relleno: 'Dulce de leche' },
            { pesoKg: 1, sabor: 'Vainilla', relleno: 'Otro' },
          ],
        }),
      ).resolves.toEqual({ harina: 1.5, dulce: 0.4, crema: 0.75 });
    });

    it('sin receta de cubierta o sin su producto, no la suma', async () => {
      recetas.deProductos.mockResolvedValue(new Map());
      await expect(porInsumo()).resolves.toEqual({ harina: 1, dulce: 0.4 });

      productos.buscarPresentacionPorNombre.mockResolvedValue(null);
      await expect(porInsumo()).resolves.toEqual({ harina: 1, dulce: 0.4 });

      await expect(porInsumo({ cubierta: null })).resolves.toEqual({
        harina: 1,
        dulce: 0.4,
      });
    });

    it('usa la primera escala de la cubierta si no hay una de referencia, y omite lo no convertible', async () => {
      recetas.deProductos.mockResolvedValue(
        new Map([['cubierta', receta(escala(1, 'crema', 1, 'un'))]]),
      );
      await expect(porInsumo()).resolves.toEqual({ harina: 1, dulce: 0.4 });

      recetas.deProductos.mockResolvedValue(new Map([['cubierta', receta()]]));
      await expect(porInsumo()).resolves.toEqual({ harina: 1, dulce: 0.4 });
    });

    it('en la mesa dulce combina escalas hasta cubrir la cantidad', async () => {
      recetas.deProductos.mockResolvedValue(
        new Map([
          [
            'alfajor',
            receta(escala(6, 'maicena', 1), escala(12, 'maicena', 1.5)),
          ],
          ['vacio', receta()],
        ]),
      );

      await expect(
        porInsumo({
          pisos: [],
          detalles: [
            { producto: { id: 'alfajor' }, cantidad: 18 },
            { producto: { id: 'vacio' }, cantidad: 6 },
            { producto: { id: 'sin-receta' }, cantidad: 6 },
          ],
        }),
      ).resolves.toEqual({ maicena: 2.5 });
    });

    it('si pide menos que la escala más chica, usa esa', async () => {
      recetas.deProductos.mockResolvedValue(
        new Map([['alfajor', receta(escala(6, 'maicena', 1))]]),
      );

      await expect(
        porInsumo({
          pisos: [],
          detalles: [{ producto: { id: 'alfajor' }, cantidad: 3 }],
        }),
      ).resolves.toEqual({ maicena: 1 });
    });
  });

  it('al crear el pedido reserva lo que necesita para el día de retiro', async () => {
    const manager = {
      getRepository: () => ({
        findOneOrFail: jest.fn().mockResolvedValue(pedido()),
      }),
    };

    await servicio.reservarAlCrear(manager as never, 'pe1');

    expect(reservas.reservar).toHaveBeenCalledWith(
      manager,
      'pe1',
      expect.arrayContaining([{ insumoId: 'harina', cantidad: 1 }]),
      '2026-12-01',
      false,
    );
  });

  describe('estado de los insumos', () => {
    const linea = (insumoId: string, datos: object) => ({
      insumoId,
      insumo: insumoId,
      unidad: 'kg',
      estado: 'Activa',
      cantidad: 0,
      venceElLote: null,
      ...datos,
    });

    it('sin reservas no informa nada', async () => {
      reservas.tieneReservas.mockResolvedValue(false);

      await expect(servicio.estado(pedido())).resolves.toBeNull();
    });

    it('avisa lo que falta y lo que vence antes del retiro', async () => {
      reservas.delPedido.mockResolvedValue([
        linea('harina', { cantidad: 0.6, venceElLote: '2026-11-25' }),
        linea('harina', { cantidad: 0.1, venceElLote: '2027-01-01' }),
        linea('dulce', { cantidad: 0.4 }),
        linea('dulce', { estado: 'Consumida', cantidad: 0.2 }),
      ]);
      insumos.listarPorIds.mockResolvedValue([
        { id: 'crema', nombre: 'Crema', unidadMedida: kg },
      ]);

      const estado = await servicio.estado(pedido());

      expect(estado?.insumos).toEqual([
        expect.objectContaining({ insumoId: 'crema', faltante: 0.5 }),
        expect.objectContaining({
          insumoId: 'dulce',
          reservado: 0.4,
          consumido: 0.2,
          faltante: 0,
        }),
        expect.objectContaining({
          insumoId: 'harina',
          reservado: 0.7,
          faltante: 0.3,
          venceAntesDelRetiro: true,
        }),
      ]);
      expect(estado?.avisos).toEqual([
        'Faltan 0.3 kg de harina: se reservan cuando entre un lote.',
        'Faltan 0.5 kg de Crema: se reservan cuando entre un lote.',
        'Parte de harina reservado vence antes del día de retiro.',
      ]);
    });

    it('un pedido ya terminado no tiene faltantes ni avisos', async () => {
      reservas.delPedido.mockResolvedValue([
        linea('harina', { estado: 'Consumida', cantidad: 1 }),
      ]);

      const estado = await servicio.estado(
        pedido({ estado: { nombre: 'Entregado' } }),
      );

      expect(estado?.avisos).toEqual([]);
      expect(estado?.insumos[0].faltante).toBe(0);
    });

    it('lista solo los pedidos en curso que tienen avisos', async () => {
      pedidos.find.mockResolvedValue([pedido(), pedido({ id: 'pe2' })]);
      const estado = jest
        .spyOn(servicio, 'estado')
        .mockResolvedValueOnce({ insumos: [], avisos: ['Falta harina'] })
        .mockResolvedValueOnce(null);

      await expect(servicio.pedidosConAvisos()).resolves.toEqual([
        expect.objectContaining({ pedidoId: 'pe1', numero: 3 }),
      ]);
      expect(estado).toHaveBeenCalledTimes(2);
    });
  });

  describe('cuando entra un lote', () => {
    it('sin pedidos en curso no hace nada', async () => {
      await suscripto('harina');

      expect(reservas.reservadoPorPedido).not.toHaveBeenCalled();
    });

    it('reserva solo lo que falta a quien lo necesita', async () => {
      pedidos.find.mockResolvedValue([
        pedido({ id: 'sin-reservas' }),
        pedido({ id: 'falta' }),
        pedido({ id: 'completo' }),
        pedido({ id: 'no-lo-usa', pisos: [], cubierta: null }),
      ]);
      reservas.tieneReservas.mockImplementation((id: string) =>
        Promise.resolve(id !== 'sin-reservas'),
      );
      reservas.reservadoPorPedido.mockResolvedValue(
        new Map([
          ['falta', new Map([['harina', 0.25]])],
          ['completo', new Map([['harina', 1]])],
        ]),
      );

      await suscripto('harina');

      expect(reservas.reservar).toHaveBeenCalledTimes(1);
      expect(reservas.reservar).toHaveBeenCalledWith(
        expect.anything(),
        'falta',
        [{ insumoId: 'harina', cantidad: 0.75 }],
        '2026-12-01',
        true,
      );
    });

    it('a quien no tenía nada reservado le reserva todo', async () => {
      pedidos.find.mockResolvedValue([pedido()]);

      await servicio.completarFaltantes('harina');

      expect(reservas.reservar).toHaveBeenCalledWith(
        expect.anything(),
        'pe1',
        [{ insumoId: 'harina', cantidad: 1 }],
        '2026-12-01',
        true,
      );
    });
  });
});
