import type { Producto } from '../productos/entities/producto.entity';
import { TipoProducto } from '../productos/entities/producto.entity';
import { StockVidrieraService } from './stock-vidriera.service';

function elaborado(id: string, activo = true) {
  return {
    id,
    tipoProducto: TipoProducto.Elaborado,
    activo,
    componentes: [],
  } as unknown as Producto;
}

function compuesto(
  id: string,
  componentes: { producto: Producto; cantidad: number }[],
) {
  return {
    id,
    tipoProducto: TipoProducto.Compuesto,
    componentes: componentes.map((c) => ({
      cantidad: c.cantidad,
      componente: c.producto,
    })),
  } as unknown as Producto;
}

describe('StockVidrieraService', () => {
  let repositorio: { find: jest.Mock };
  let servicio: StockVidrieraService;

  function conStock(cantidades: Record<string, number>) {
    repositorio.find.mockResolvedValue(
      Object.entries(cantidades).map(([productoId, cantidadDisponible]) => ({
        productoId,
        cantidadDisponible,
      })),
    );
  }

  beforeEach(() => {
    repositorio = { find: jest.fn() };
    servicio = new StockVidrieraService(repositorio as never);
  });

  it('un producto elaborado tiene lo que figura en su stock', async () => {
    conStock({ oreo: 5 });

    const unidades = await servicio.unidadesDisponibles([elaborado('oreo')]);

    expect(unidades.get('oreo')).toBe(5);
  });

  it('si nunca se registró stock, cuenta como cero', async () => {
    conStock({});

    const unidades = await servicio.unidadesDisponibles([elaborado('nuevo')]);

    expect(unidades.get('nuevo')).toBe(0);
  });

  it('una caja se arma con el componente que más limita', async () => {
    const alfajores = elaborado('alf');
    const cupcakes = elaborado('cup');
    const caja = compuesto('caja', [
      { producto: alfajores, cantidad: 6 },
      { producto: cupcakes, cantidad: 2 },
    ]);
    conStock({ alf: 60, cup: 5 }); // alfajores: 10 cajas; cupcakes: 2 cajas

    const unidades = await servicio.unidadesDisponibles([caja]);

    expect(unidades.get('caja')).toBe(2);
  });

  it('para una caja lee el stock de los componentes, no el de la caja', async () => {
    const caja = compuesto('caja', [
      { producto: elaborado('alf'), cantidad: 6 },
    ]);
    conStock({ alf: 6 });

    await servicio.unidadesDisponibles([caja]);

    const { where } = repositorio.find.mock.calls[0][0] as {
      where: { productoId: { value: string[] } };
    };
    expect(where.productoId.value).toEqual(['alf']);
  });

  it('un componente inactivo impide armar la caja', async () => {
    const caja = compuesto('caja', [
      { producto: elaborado('viejo', false), cantidad: 1 },
    ]);
    conStock({ viejo: 50 });

    const unidades = await servicio.unidadesDisponibles([caja]);

    expect(unidades.get('caja')).toBe(0);
  });

  it('una caja sin componentes no se puede vender', async () => {
    conStock({});

    const unidades = await servicio.unidadesDisponibles([
      compuesto('caja', []),
    ]);

    expect(unidades.get('caja')).toBe(0);
  });

  it('sin productos no consulta la base', async () => {
    const unidades = await servicio.unidadesDisponibles([]);

    expect(unidades.size).toBe(0);
    expect(repositorio.find).not.toHaveBeenCalled();
  });

  describe('descontar', () => {
    let filas: {
      productoId: string;
      cantidadDisponible: number;
      fechaUltimaActualizacion?: Date;
    }[];
    let guardar: jest.Mock;
    let manager: { getRepository: jest.Mock };

    beforeEach(() => {
      filas = [];
      guardar = jest.fn((fila: unknown) => Promise.resolve(fila));
      manager = {
        getRepository: jest.fn().mockReturnValue({
          find: jest.fn(() => Promise.resolve(filas)),
          save: guardar,
        }),
      };
    });

    const descontar = (
      consumos: Parameters<StockVidrieraService['descontar']>[1],
    ) => servicio.descontar(manager as never, consumos);

    it('resta lo vendido del stock del producto', async () => {
      filas = [{ productoId: 'oreo', cantidadDisponible: 20 }];

      const faltantes = await descontar([
        { producto: elaborado('oreo'), unidades: 8 },
      ]);

      expect(faltantes).toEqual([]);
      expect(filas[0].cantidadDisponible).toBe(12);
      expect(filas[0].fechaUltimaActualizacion).toBeInstanceOf(Date);
      expect(guardar).toHaveBeenCalledTimes(1);
    });

    it('suma lo vendido en varias presentaciones del mismo producto', async () => {
      filas = [{ productoId: 'oreo', cantidadDisponible: 20 }];

      await descontar([
        { producto: elaborado('oreo'), unidades: 8 },
        { producto: elaborado('oreo'), unidades: 3 },
      ]);

      expect(filas[0].cantidadDisponible).toBe(9);
    });

    it('una caja descuenta el stock de sus componentes, no el suyo', async () => {
      const alfajores = elaborado('alf');
      const cupcakes = elaborado('cup');
      const caja = compuesto('caja', [
        { producto: alfajores, cantidad: 6 },
        { producto: cupcakes, cantidad: 2 },
      ]);
      filas = [
        { productoId: 'alf', cantidadDisponible: 60 },
        { productoId: 'cup', cantidadDisponible: 12 },
      ];

      await descontar([{ producto: caja, unidades: 3 }]); // 3 cajas

      expect(
        filas.find((f) => f.productoId === 'alf')?.cantidadDisponible,
      ).toBe(42);
      expect(
        filas.find((f) => f.productoId === 'cup')?.cantidadDisponible,
      ).toBe(6);
    });

    it('no deja el stock en negativo y avisa lo que faltó', async () => {
      filas = [{ productoId: 'rogel', cantidadDisponible: 2 }];

      const faltantes = await descontar([
        { producto: elaborado('rogel'), unidades: 5 },
      ]);

      expect(filas[0].cantidadDisponible).toBe(0);
      expect(faltantes).toEqual([
        { productoId: 'rogel', necesarias: 5, disponibles: 2 },
      ]);
    });

    it('un producto sin stock registrado figura como faltante, sin romper', async () => {
      const faltantes = await descontar([
        { producto: elaborado('nuevo'), unidades: 1 },
      ]);

      expect(faltantes).toEqual([
        { productoId: 'nuevo', necesarias: 1, disponibles: 0 },
      ]);
      expect(guardar).not.toHaveBeenCalled();
    });

    it('sin consumos no consulta nada', async () => {
      expect(await descontar([])).toEqual([]);
      expect(manager.getRepository).not.toHaveBeenCalled();
    });
  });
});
