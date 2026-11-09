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
});
