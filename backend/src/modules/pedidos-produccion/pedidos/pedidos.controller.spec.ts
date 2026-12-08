import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RegistrarPedidoPresencialDto } from '../pedidos-presenciales/dto/registrar-pedido-presencial.dto';
import { AjustarOrdenDto } from '../produccion/dto/ajustar-orden.dto';
import { RevisarArmadoDto } from '../solicitudes-negocio/dto/revisar-armado.dto';
import type { AgendaInicioService } from './agenda-inicio.service';
import type { ConsultaPedidosService } from './consulta-pedidos.service';
import { AgendaPedidosDto } from './dto/agenda-pedidos.dto';
import { BuscarPedidosDto } from './dto/buscar-pedidos.dto';
import { CancelarPedidoNegocioDto } from './dto/cancelar-pedido-negocio.dto';
import { ModificarPedidoDto } from './dto/modificar-pedido.dto';
import type { GestionPedidosService } from './gestion-pedidos.service';
import type { InsumosDelPedidoService } from './insumos-del-pedido.service';
import { PedidosController } from './pedidos.controller';

describe('PedidosController', () => {
  const consulta = {
    buscar: jest.fn(),
    agenda: jest.fn(),
    agendaProduccion: jest.fn(),
    resumenDelInicio: jest.fn(),
    canceladosPorClientes: jest.fn(),
    detalle: jest.fn().mockResolvedValue({ id: 'pe1' }),
  };
  const gestion = {
    modificar: jest.fn(),
    cancelar: jest.fn(),
    avanzar: jest.fn(),
  };
  const insumos = { pedidosConAvisos: jest.fn() };
  const agendaInicio = { obtener: jest.fn() };
  const controlador = new PedidosController(
    consulta as unknown as ConsultaPedidosService,
    gestion as unknown as GestionPedidosService,
    insumos as unknown as InsumosDelPedidoService,
    agendaInicio as unknown as AgendaInicioService,
  );
  const usuario = { id: 'u1' } as never;
  const visto = { estadoVisto: 'Senado' as const };

  it('delega las consultas', async () => {
    await controlador.buscar({});
    await controlador.agenda({});
    await controlador.agendaProduccion();
    await controlador.resumenDelInicio();
    await controlador.avisosDeInsumos();
    await controlador.canceladosPorClientes();
    await controlador.agendaDelInicio();

    expect(consulta.buscar).toHaveBeenCalled();
    expect(consulta.agenda).toHaveBeenCalled();
    expect(consulta.agendaProduccion).toHaveBeenCalled();
    expect(consulta.resumenDelInicio).toHaveBeenCalled();
    expect(insumos.pedidosConAvisos).toHaveBeenCalled();
    expect(consulta.canceladosPorClientes).toHaveBeenCalled();
    expect(agendaInicio.obtener).toHaveBeenCalled();
  });

  it('cada cambio devuelve el detalle actualizado', async () => {
    await expect(controlador.detalle('pe1')).resolves.toEqual({ id: 'pe1' });
    await controlador.modificar('pe1', visto);
    await controlador.cancelar(usuario, 'pe1', { ...visto, motivo: 'x' });
    await expect(controlador.avanzar(usuario, 'pe1', visto)).resolves.toEqual({
      id: 'pe1',
    });

    expect(gestion.modificar).toHaveBeenCalledWith('pe1', visto);
    expect(gestion.cancelar).toHaveBeenCalledWith('u1', 'pe1', {
      ...visto,
      motivo: 'x',
    });
    expect(gestion.avanzar).toHaveBeenCalledWith('u1', 'pe1', visto);
  });
});

describe('Datos de entrada de pedidos', () => {
  const camposConError = async (
    clase: new () => object,
    datos: object,
  ): Promise<string[]> =>
    (await validate(plainToInstance(clase, datos))).map((e) => e.property);

  it.each([
    [
      BuscarPedidosDto,
      { estado: 'x', orden: 'x', sentido: 'x', pagina: '0', limite: '9999' },
      ['estado', 'orden', 'sentido', 'pagina', 'limite'],
    ],
    [AgendaPedidosDto, { estado: 'Entregado', tipo: 'x' }, ['estado', 'tipo']],
    [
      CancelarPedidoNegocioDto,
      { estadoVisto: 'x', motivo: '   ' },
      ['estadoVisto', 'motivo'],
    ],
    [
      ModificarPedidoDto,
      { estadoVisto: 'Senado', fecha: '2026-12-01' },
      ['hora'],
    ],
    [ModificarPedidoDto, { estadoVisto: 'Senado', hora: '09:00' }, ['fecha']],
    [AjustarOrdenDto, { ajusteManual: 100 }, ['ajusteManual']],
    [RevisarArmadoDto, { pisos: 'x' }, ['pisos']],
  ])('%p rechaza %j', async (clase, datos, campos) => {
    await expect(camposConError(clase, datos)).resolves.toEqual(
      expect.arrayContaining(campos),
    );
  });

  it('acepta una búsqueda y una modificación sin fecha', async () => {
    await expect(
      camposConError(BuscarPedidosDto, { pagina: '2', busqueda: ' ana ' }),
    ).resolves.toEqual([]);
    await expect(
      camposConError(ModificarPedidoDto, { estadoVisto: 'Senado' }),
    ).resolves.toEqual([]);
    await expect(
      camposConError(RevisarArmadoDto, { pisos: [{ pesoKg: 2 }] }),
    ).resolves.toEqual([]);
  });

  it('el pedido presencial exige cliente, retiro, seña y cobro', async () => {
    await expect(
      camposConError(RegistrarPedidoPresencialDto, {
        cobro: {},
        montoSenaInformado: 0,
      }),
    ).resolves.toEqual(
      expect.arrayContaining([
        'clienteId',
        'fecha',
        'hora',
        'montoSenaInformado',
        'cobro',
      ]),
    );
  });
});
