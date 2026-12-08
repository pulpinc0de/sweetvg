import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { UsuarioAutenticado } from '../../../common/guards/usuario-autenticado';
import { CobroPresencialDto } from '../pagos/dto/cobro-presencial.dto';
import { RegistrarCobroDto } from '../pagos/dto/registrar-cobro.dto';
import { BuscarCobrosDePedidosDto } from './dto/buscar-cobros-de-pedidos.dto';
import { BuscarVentasDto } from './dto/buscar-ventas.dto';
import { CalcularVentaDto } from './dto/calcular-venta.dto';
import { RegistrarVentaDto } from './dto/registrar-venta.dto';
import { VentasMostradorController } from './ventas-mostrador.controller';
import type { VentasMostradorService } from './ventas-mostrador.service';

const ID = '3f1c2b9e-8a4d-4e0b-9c55-1d2e3f4a5b6c';

/** Los campos con error de unos datos de entrada. */
async function errores(
  clase: new () => object,
  datos: object,
): Promise<string[]> {
  const fallas = await validate(plainToInstance(clase, datos));
  return fallas.map((f) => f.property).sort();
}

describe('VentasMostradorController', () => {
  it('delega cada pedido al servicio', async () => {
    const servicio = {
      catalogo: jest.fn(),
      calcular: jest.fn(),
      registrar: jest.fn(),
      buscar: jest.fn(),
      buscarCobrosDePedidos: jest.fn(),
      detalle: jest.fn(),
      marcarRetirada: jest.fn(),
      anular: jest.fn(),
    };
    const controlador = new VentasMostradorController(
      servicio as unknown as VentasMostradorService,
    );
    const usuario = { id: 'u1' } as UsuarioAutenticado;

    await controlador.catalogo();
    await controlador.calcular(usuario, {} as CalcularVentaDto);
    await controlador.registrar(usuario, {} as RegistrarVentaDto);
    await controlador.buscar({});
    await controlador.buscarCobrosDePedidos({});
    await controlador.detalle('v1');
    await controlador.retirar('v1');
    await controlador.anular('v1');

    expect(servicio.calcular).toHaveBeenCalledWith(usuario, {});
    expect(servicio.registrar).toHaveBeenCalledWith(usuario, {});
    expect(servicio.detalle).toHaveBeenCalledWith('v1');
    expect(servicio.marcarRetirada).toHaveBeenCalledWith('v1');
    expect(servicio.anular).toHaveBeenCalledWith('v1');
  });
});

describe('Datos de entrada del punto de venta', () => {
  it('una venta pide productos con cantidad válida', async () => {
    await expect(errores(CalcularVentaDto, {})).resolves.toContain('items');
    await expect(
      errores(CalcularVentaDto, {
        items: [{ modalidadId: ID, cantidad: 0 }],
      }),
    ).resolves.toEqual(['items']);
    await expect(
      errores(CalcularVentaDto, {
        items: [{ modalidadId: ID, cantidad: 1 }],
        montoRecibido: 10,
      }),
    ).resolves.toEqual([]);
  });

  it('el descuento exige un motivo', async () => {
    const items = [{ modalidadId: ID, cantidad: 1 }];

    await expect(
      errores(CalcularVentaDto, { items, porcentajeDescuento: 10 }),
    ).resolves.toEqual(['motivoDescuento']);
    await expect(
      errores(CalcularVentaDto, {
        items,
        porcentajeDescuento: 10,
        motivoDescuento: '  frecuente  ',
        codigoCupon: ' ABC ',
      }),
    ).resolves.toEqual([]);
  });

  it('registrar exige el total y cómo pagó', async () => {
    const items = [{ modalidadId: ID, cantidad: 1 }];

    await expect(errores(RegistrarVentaDto, { items })).resolves.toEqual([
      'cobro',
      'totalInformado',
    ]);
    await expect(
      errores(RegistrarVentaDto, {
        items,
        totalInformado: 100,
        cobro: { medioPago: 'Efectivo', montoRecibido: 100 },
      }),
    ).resolves.toEqual([]);
  });

  it('el efectivo pide cuánto entregó el cliente; los otros medios no', async () => {
    await expect(
      errores(CobroPresencialDto, { medioPago: 'Efectivo' }),
    ).resolves.toEqual(['montoRecibido']);
    await expect(
      errores(CobroPresencialDto, { medioPago: 'QR', comprobante: ' 123 ' }),
    ).resolves.toEqual([]);
    await expect(
      errores(RegistrarCobroDto, { medioPago: 'QR' }),
    ).resolves.toEqual(['montoACobrar']);
  });

  it('los filtros convierten los números que llegan como texto', async () => {
    const filtros = { numero: '3', pagina: '1', limite: '20' };

    await expect(errores(BuscarVentasDto, filtros)).resolves.toEqual([]);
    await expect(errores(BuscarCobrosDePedidosDto, filtros)).resolves.toEqual(
      [],
    );
    expect(plainToInstance(BuscarVentasDto, filtros).numero).toBe(3);
  });
});
