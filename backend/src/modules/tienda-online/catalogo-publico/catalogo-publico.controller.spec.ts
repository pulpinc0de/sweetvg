import type { AlmacenamientoService } from '../../../integraciones/almacenamiento/almacenamiento.service';
import type { ProductosService } from '../../inventario-catalogo/productos/productos.service';
import type { StockVidrieraService } from '../../inventario-catalogo/stock-vidriera/stock-vidriera.service';
import type { CarritoService } from '../carrito/carrito.service';
import type { VentasService } from '../../punto-venta/ventas/ventas.service';
import { CatalogoPublicoController } from './catalogo-publico.controller';
import { CatalogoPublicoService } from './catalogo-publico.service';

describe('CatalogoPublicoController', () => {
  it.each([
    [undefined, false],
    [{ id: 'u1' }, true],
  ])('con usuario %j informa precios: %s', async (usuario, conPrecios) => {
    const consultar = jest.fn();
    const controlador = new CatalogoPublicoController({
      consultar,
    } as unknown as CatalogoPublicoService);

    await controlador.consultar({}, usuario as never);

    expect(consultar).toHaveBeenCalledWith({}, conPrecios);
  });

  it.each([
    [undefined, false],
    [{ id: 'u1' }, true],
  ])(
    'los más vendidos, con usuario %j: precios %s',
    async (usuario, conPrecios) => {
      const masVendidos = jest.fn();
      const controlador = new CatalogoPublicoController({
        masVendidos,
      } as unknown as CatalogoPublicoService);

      await controlador.masVendidos(usuario as never);

      expect(masVendidos).toHaveBeenCalledWith(conPrecios);
    },
  );
});

describe('CatalogoPublicoController: favoritos', () => {
  it('trae los favoritos del cliente que ingresó', async () => {
    const favoritos = jest.fn().mockResolvedValue({ productos: [] });
    const controlador = new CatalogoPublicoController({
      favoritos,
    } as unknown as CatalogoPublicoService);

    await controlador.favoritos({ id: 'u1' } as never);

    expect(favoritos).toHaveBeenCalledWith('u1');
  });
});

describe('Imágenes del catálogo', () => {
  it('firma las subidas, deja las del sitio y omite las que fallan', async () => {
    const servicio = new CatalogoPublicoService(
      {
        listarActivosDeVidriera: jest.fn().mockResolvedValue([
          {
            id: 'p1',
            nombre: 'Chocotorta',
            imagenes: ['/propia.jpg', 'subida.jpg', 'rota.jpg'],
            categoria: { id: 'c1', nombre: 'Tortas' },
            modalidades: [],
          },
        ]),
      } as unknown as ProductosService,
      {
        unidadesDisponibles: jest.fn().mockResolvedValue(new Map()),
      } as unknown as StockVidrieraService,
      {
        urlFirmada: (ruta: string) =>
          ruta === 'rota.jpg'
            ? Promise.reject(new Error('no está'))
            : Promise.resolve(`https://x.test/${ruta}`),
      } as unknown as AlmacenamientoService,
      {} as unknown as VentasService,
      {} as unknown as CarritoService,
    );

    const respuesta = await servicio.consultar({});

    expect(respuesta.categorias[0].productos[0].imagenes).toEqual([
      '/propia.jpg',
      'https://x.test/subida.jpg',
    ]);
  });
});
