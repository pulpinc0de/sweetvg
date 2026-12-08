import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { BuscarInsumosDto } from './dto/buscar-insumos.dto';
import { BuscarLotesPorVencerDto } from './dto/buscar-lotes-por-vencer.dto';
import { ConfigurarUmbralesDto } from './dto/configurar-umbrales.dto';
import { ConsultarExistenciasDto } from './dto/consultar-existencias.dto';
import { DarDeBajaInsumoDto } from './dto/dar-de-baja-insumo.dto';
import { ModificarInsumoDto } from './dto/modificar-insumo.dto';
import { RegistrarEntradaLoteDto } from './dto/registrar-entrada-lote.dto';
import { RegistrarInsumoDto } from './dto/registrar-insumo.dto';
import { RegistrarMovimientoDto } from './dto/registrar-movimiento.dto';
import type { GestionInsumosService } from './gestion-insumos.service';
import { InsumosController } from './insumos.controller';
import type { MovimientosInsumoService } from './movimientos-insumo.service';
import type { VencimientosService } from './vencimientos.service';

describe('InsumosController', () => {
  it('delega cada pedido en el servicio que corresponde', async () => {
    const gestion = {
      unidades: jest.fn(),
      existencias: jest.fn(),
      resumenStockBajo: jest.fn(),
      registrar: jest.fn(),
      buscar: jest.fn(),
      ficha: jest.fn(),
      modificar: jest.fn(),
      configurarUmbrales: jest.fn(),
      darDeBaja: jest.fn(),
      reactivar: jest.fn(),
    };
    const movimientos = {
      registrarEntrada: jest.fn(),
      registrarMovimiento: jest.fn(),
    };
    const vencimientos = { lotesPorVencer: jest.fn(), resumen: jest.fn() };
    const controlador = new InsumosController(
      gestion as unknown as GestionInsumosService,
      movimientos as unknown as MovimientosInsumoService,
      vencimientos as unknown as VencimientosService,
    );
    const nada = {} as never;
    const usuario = { id: 'u1' } as never;

    await controlador.unidades();
    await controlador.existencias(nada);
    await controlador.resumenStockBajo();
    await controlador.lotesPorVencer(nada);
    await controlador.resumenVencimientos();
    await controlador.registrar(nada);
    await controlador.buscar(nada);
    await controlador.ficha('i1');
    await controlador.modificar('i1', nada);
    await controlador.configurarUmbrales('i1', nada);
    await controlador.darDeBaja('i1', { confirmar: true });
    await controlador.registrarEntradaLote('i1', nada, usuario);
    await controlador.registrarMovimiento('i1', nada, usuario);
    await controlador.reactivar('i1');

    for (const doble of Object.values({
      ...gestion,
      ...movimientos,
      ...vencimientos,
    })) {
      expect(doble).toHaveBeenCalledTimes(1);
    }
    expect(movimientos.registrarEntrada).toHaveBeenCalledWith('i1', nada, 'u1');
  });
});

describe('Datos de entrada de insumos', () => {
  it.each([
    [BuscarInsumosDto, { pagina: '0', limite: '1' }, ['pagina']],
    [BuscarLotesPorVencerDto, { estado: 'x' }, ['estado']],
    [
      ConfigurarUmbralesDto,
      { stockMinimo: -1, stockMaximo: 1 },
      ['stockMinimo'],
    ],
    [ConsultarExistenciasDto, { semaforo: 'x' }, ['semaforo']],
    [DarDeBajaInsumoDto, { confirmar: false }, ['confirmar']],
    [
      ModificarInsumoDto,
      { nombre: ' ', unidadMedidaId: 'x', esPerecedero: 1 },
      ['nombre', 'unidadMedidaId', 'esPerecedero'],
    ],
    [RegistrarEntradaLoteDto, { cantidad: 0, precioUnitario: 1 }, ['cantidad']],
    [RegistrarInsumoDto, { nombre: '' }, ['nombre', 'unidadMedidaId']],
    [RegistrarMovimientoDto, { tipoMovimiento: 'x' }, ['tipoMovimiento']],
  ])('%p rechaza %j', async (clase: new () => object, datos, campos) => {
    const errores = await validate(plainToInstance(clase, datos));

    expect(errores.map((e) => e.property)).toEqual(
      expect.arrayContaining(campos),
    );
  });

  it.each([
    ['true', true],
    [true, true],
    ['false', false],
  ])('lee bajoStock=%j', (valor, esperado) => {
    expect(
      plainToInstance(BuscarInsumosDto, { bajoStock: valor }).bajoStock,
    ).toBe(esperado);
  });
});
