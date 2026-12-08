import type { DataSource } from 'typeorm';
import type { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import type { PagosService } from '../../punto-venta/pagos/pagos.service';
import type { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import type { OpcionesTortaService } from '../../reportes-automatizaciones/configuracion/opciones-torta.service';
import type { CarritoService } from '../carrito/carrito.service';
import type { PagosOnlineService } from '../pagos-online/pagos-online.service';
import type { PedidosApartadosService } from '../pagos-online/pedidos-apartados.service';
import { CompraPedidoService } from './compra-pedido.service';
import type { ComprarPedidoDto } from './dto/comprar-pedido.dto';
import type { SolicitudesService } from './solicitudes.service';

const piso = (datos: object = {}) => ({
  forma: 'Redonda',
  formaPersonalizada: 'sobra',
  pesoKg: 2,
  sabor: 'Vainilla',
  relleno: 'Dulce de leche',
  ...datos,
});

const datos = (extra: object = {}) =>
  ({
    tipoPedido: 'Torta',
    cubierta: 'Crema',
    pisos: [piso()],
    tematica: 'flores',
    dedicatoria: '',
    montoSenaInformado: 500,
    ...extra,
  }) as unknown as ComprarPedidoDto;

describe('CompraPedidoService', () => {
  let pedidos: Record<string, jest.Mock>;
  let pagosOnline: { iniciarCobroDeSena: jest.Mock };
  let apartados: { descartar: jest.Mock; descartarLosDelCliente: jest.Mock };
  let carrito: { clienteActivo: jest.Mock };
  let servicio: CompraPedidoService;

  beforeEach(() => {
    pedidos = {
      bloquearAlCliente: jest.fn(),
      contarActivosDelCliente: jest.fn().mockResolvedValue(0),
      crearApartado: jest
        .fn()
        .mockResolvedValue({ id: 'pe1', numeroPedido: 12 }),
    };
    pagosOnline = {
      iniciarCobroDeSena: jest.fn().mockResolvedValue('https://mp.test/c'),
    };
    apartados = {
      descartar: jest.fn().mockResolvedValue(true),
      descartarLosDelCliente: jest.fn(),
    };
    carrito = {
      clienteActivo: jest
        .fn()
        .mockResolvedValue({ id: 'c1', persona: { email: 'm@x.test' } }),
    };
    servicio = new CompraPedidoService(
      {
        transaction: (trabajo: (m: unknown) => unknown) => trabajo({}),
      } as unknown as DataSource,
      {
        validarCoherencia: jest.fn(),
        validarImagenes: jest.fn((imagenes: string[]) => imagenes),
        validarRetiro: jest.fn().mockResolvedValue(new Date()),
        presupuesto: jest.fn().mockResolvedValue({
          lineas: [
            {
              productoId: 'p',
              modalidadId: 'm',
              cantidad: 6,
              precioUnitario: 10,
            },
          ],
          desglose: null,
          precios: { total: 1000, sena: 500 },
        }),
      } as unknown as SolicitudesService,
      pedidos as unknown as PedidosService,
      {
        prepararPagoSena: jest.fn().mockResolvedValue({ monto: 500 }),
      } as unknown as PagosService,
      pagosOnline as unknown as PagosOnlineService,
      apartados as unknown as PedidosApartadosService,
      carrito as unknown as CarritoService,
      {
        obtener: jest.fn().mockResolvedValue({
          limitePedidosPorCliente: 1,
          porcentajeSenaDefecto: 50,
          minutosEsperaPago: 15,
          plazoCancelacionTortaHoras: 24,
          plazoCancelacionMesaDulceDias: 4,
        }),
      } as unknown as ConfiguracionService,
      {
        normalizarPisos: jest.fn((pisos: unknown) => Promise.resolve(pisos)),
      } as unknown as OpcionesTortaService,
    );
  });

  const guardado = () => pedidos.crearApartado.mock.calls[0][1];

  it('aparta el pedido y manda a pagar la seña', async () => {
    await expect(servicio.comprar('u1', datos())).resolves.toEqual({
      pedidoId: 'pe1',
      numeroPedido: 12,
      montoSena: 500,
      urlPago: 'https://mp.test/c',
    });
    expect(apartados.descartarLosDelCliente).toHaveBeenCalled();
    expect(guardado()).toMatchObject({
      cubierta: 'Crema',
      tematica: 'flores',
      dedicatoria: null,
      imagenesReferencia: [],
      pisos: [expect.objectContaining({ formaPersonalizada: null })],
    });
  });

  it('conserva la forma escrita cuando se eligió "Otra"', async () => {
    carrito.clienteActivo.mockResolvedValue({ id: 'c1' });

    await servicio.comprar('u1', datos({ pisos: [piso({ forma: 'Otra' })] }));

    expect(guardado().pisos[0].formaPersonalizada).toBe('sobra');
    expect(pagosOnline.iniciarCobroDeSena.mock.calls[0][2]).toBeNull();
  });

  it('una mesa dulce no lleva torta', async () => {
    await servicio.comprar(
      'u1',
      datos({
        tipoPedido: 'MesaDulce',
        pisos: undefined,
        aceptaTerminos: true,
        imagenes: ['solicitudes/c1/a.png'],
      }),
    );

    expect(guardado()).toMatchObject({
      cubierta: null,
      dedicatoria: null,
      pisos: [],
      imagenesReferencia: ['solicitudes/c1/a.png'],
    });
  });

  it('una torta sin pisos ni cubierta se guarda vacía', async () => {
    await servicio.comprar(
      'u1',
      datos({ pisos: undefined, cubierta: undefined }),
    );

    expect(guardado()).toMatchObject({ cubierta: null, pisos: [] });
  });

  it('la mesa dulce exige aceptar los términos', async () => {
    await expect(
      servicio.comprar(
        'u1',
        datos({ tipoPedido: 'MesaDulce', pisos: undefined }),
      ),
    ).rejects.toMatchObject({ campo: 'aceptaTerminos' });
  });

  it('no cobra si el precio cambió', async () => {
    await expect(
      servicio.comprar('u1', datos({ montoSenaInformado: 400 })),
    ).rejects.toMatchObject({
      mensaje: expect.stringContaining('El precio cambió'),
    });
    expect(pedidos.crearApartado).not.toHaveBeenCalled();
  });

  it('respeta el límite de pedidos por cliente', async () => {
    pedidos.contarActivosDelCliente.mockResolvedValue(1);

    await expect(servicio.comprar('u1', datos())).rejects.toMatchObject({
      mensaje: expect.stringContaining('en curso'),
    });
  });

  it.each([true, false])(
    'si el cobro no se abre, libera lo apartado (aunque falle el descarte: %s)',
    async (fallaElDescarte) => {
      pagosOnline.iniciarCobroDeSena.mockRejectedValue(new Error('sin MP'));
      if (fallaElDescarte) {
        apartados.descartar.mockRejectedValue(new Error('otra falla'));
      }

      await expect(servicio.comprar('u1', datos())).rejects.toThrow('sin MP');
      expect(apartados.descartar).toHaveBeenCalledWith(
        'pe1',
        expect.any(Date),
        true,
      );
    },
  );
});
