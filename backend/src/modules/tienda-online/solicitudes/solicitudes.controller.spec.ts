import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AgregarAlCarritoDto } from '../carrito/dto/agregar-al-carrito.dto';
import { ModificarCantidadDto } from '../carrito/dto/modificar-cantidad.dto';
import { ConsultarCatalogoDto } from '../catalogo-publico/dto/consultar-catalogo.dto';
import { IniciarCompraDto } from '../compras/dto/iniciar-compra.dto';
import type { CompraPedidoService } from './compra-pedido.service';
import { CancelarPedidoDto } from './dto/cancelar-pedido.dto';
import { ComprarPedidoDto } from './dto/comprar-pedido.dto';
import { ConsultaHorariosDto } from './dto/consulta-horarios.dto';
import { CrearSolicitudDto } from './dto/crear-solicitud.dto';
import { EstimarSolicitudDto } from './dto/estimar-solicitud.dto';
import { MisPedidosController } from './mis-pedidos.controller';
import type { MisPedidosService } from './mis-pedidos.service';
import { SolicitudesController } from './solicitudes.controller';
import type { SolicitudesService } from './solicitudes.service';

const usuario = { id: 'u1' } as never;

describe('Controladores de solicitudes y Mis pedidos', () => {
  it('el armado de la torta delega en su servicio', async () => {
    const dobles = {
      opciones: jest.fn(),
      horariosDeRetiro: jest.fn(),
      estimar: jest.fn(),
      revisarArmado: jest.fn(),
      subirImagen: jest.fn(),
    };
    const controlador = new SolicitudesController(
      dobles as unknown as SolicitudesService,
    );

    await controlador.opciones();
    await controlador.horariosDeRetiro({ tipo: 'Torta' });
    await controlador.estimar({ tipoPedido: 'Torta' });
    controlador.revisarArmado({ pisos: [] });
    await controlador.subirImagen(usuario, undefined);

    expect(dobles.horariosDeRetiro).toHaveBeenCalledWith('Torta');
    expect(dobles.subirImagen).toHaveBeenCalledWith('u1', undefined);
    for (const doble of Object.values(dobles)) {
      expect(doble).toHaveBeenCalledTimes(1);
    }
  });

  it('Mis pedidos trabaja siempre sobre los de quien pide', async () => {
    const misPedidos = {
      listar: jest.fn(),
      verPedido: jest.fn(),
      cancelarPedido: jest.fn(),
    };
    const compra = { comprar: jest.fn() };
    const controlador = new MisPedidosController(
      misPedidos as unknown as MisPedidosService,
      compra as unknown as CompraPedidoService,
    );

    await controlador.comprar(usuario, {} as ComprarPedidoDto);
    await controlador.listar(usuario, { orden: 'retiro', sentido: 'antiguo' });
    await controlador.verPedido(usuario, 'pe1');
    await controlador.cancelarPedido(usuario, 'pe1', {
      estadoVisto: 'Senado',
    });

    expect(compra.comprar).toHaveBeenCalledWith('u1', {});
    expect(misPedidos.listar).toHaveBeenCalledWith('u1', 'retiro', 'antiguo');
    expect(misPedidos.verPedido).toHaveBeenCalledWith('u1', 'pe1');
    expect(misPedidos.cancelarPedido).toHaveBeenCalledWith(
      'u1',
      'pe1',
      'Senado',
    );
  });
});

describe('Datos de entrada de la tienda', () => {
  const camposConError = async (
    clase: new () => object,
    datos: object,
  ): Promise<string[]> =>
    (await validate(plainToInstance(clase, datos))).map((e) => e.property);

  it.each([
    [AgregarAlCarritoDto, { modalidadId: 'x', cantidad: 0 }, ['cantidad']],
    [ModificarCantidadDto, { cantidad: 1000 }, ['cantidad']],
    [ConsultarCatalogoDto, { categoriaId: 'x' }, ['categoriaId']],
    [IniciarCompraDto, { fecha: 'x', hora: '99:00' }, ['fecha', 'hora']],
    [CancelarPedidoDto, { estadoVisto: 'x' }, ['estadoVisto']],
    [ConsultaHorariosDto, { tipo: 'x' }, ['tipo']],
    [ComprarPedidoDto, { montoSenaInformado: 0 }, ['montoSenaInformado']],
    [CrearSolicitudDto, { fecha: 'x', hora: 'x' }, ['fecha', 'hora']],
    [
      EstimarSolicitudDto,
      { tipoPedido: 'Torta', pisos: [] },
      ['cubierta', 'pisos'],
    ],
  ])('%p rechaza %j', async (clase, datos, campos) => {
    await expect(camposConError(clase, datos)).resolves.toEqual(
      expect.arrayContaining(campos),
    );
  });

  it('acepta una torta bien armada y rechaza cantidades que no van de a 6', async () => {
    const piso = {
      forma: 'Redonda',
      pesoKg: 1.5,
      sabor: 'Vainilla',
      relleno: 'Dulce de leche',
    };
    await expect(
      camposConError(EstimarSolicitudDto, {
        tipoPedido: 'Torta',
        cubierta: 'Crema',
        pisos: [piso],
      }),
    ).resolves.toEqual([]);
    await expect(
      camposConError(EstimarSolicitudDto, {
        tipoPedido: 'MesaDulce',
        items: [{ productoId: 'x', cantidad: 7 }],
      }),
    ).resolves.toEqual(['items']);
  });

  it.each([
    [{ forma: 'Otra', sabor: 'Otro', relleno: 'Otro' }],
    [{ forma: 'x', pesoKg: 0.7, sabor: '', relleno: '' }],
  ])('rechaza el piso %j', async (piso) => {
    await expect(
      camposConError(EstimarSolicitudDto, {
        tipoPedido: 'Torta',
        cubierta: 'Crema',
        pisos: [piso],
      }),
    ).resolves.toEqual(['pisos']);
  });
});
