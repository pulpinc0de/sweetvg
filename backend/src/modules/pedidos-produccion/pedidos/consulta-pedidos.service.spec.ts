import type { Repository } from 'typeorm';
import { consultaSimulada } from '../../../../test/dobles/consulta';
import { instanteLocal } from '../../../common/utils/fechas';
import type { AlmacenamientoService } from '../../../integraciones/almacenamiento/almacenamiento.service';
import type { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import { ConsultaPedidosService } from './consulta-pedidos.service';
import type { Pedido } from './entities/pedido.entity';
import type { InsumosDelPedidoService } from './insumos-del-pedido.service';

/** Viernes 20/11/2026: la semana va del lunes 16 al domingo 22. */
const AHORA = instanteLocal('2026-11-20', '10:00');

const persona = {
  nombre: 'María',
  apellido: 'Sosa',
  telefono: '3751 400000',
  email: 'maria@x.test',
};

const pedido = (datos: object = {}) => ({
  id: 'pe1',
  numeroPedido: 7,
  cliente: { persona },
  estado: { nombre: 'Senado' },
  tipoPedido: 'TortaConMesaDulce',
  canalOrigen: 'Online',
  fechaPedido: instanteLocal('2026-11-10', '10:00'),
  fechaEntregaComprometida: instanteLocal('2026-11-21', '09:30'),
  montoTotal: 1000,
  porcentajeSena: 50,
  montoSena: 500,
  plazoCancelacionHoras: 720,
  fechaLimiteSena: null,
  fechaAcreditacionSena: instanteLocal('2026-11-10', '11:00'),
  motivoCancelacion: null,
  notasProduccion: null,
  notaParaCliente: null,
  cubierta: 'Crema',
  tematica: null,
  dedicatoria: null,
  imagenesReferencia: [] as string[],
  pisos: [] as object[],
  detalles: [] as object[],
  pagos: [] as object[],
  cambios: [] as object[],
  estimacion: null as object | null,
  ordenDeProduccion: null as object | null,
  ...datos,
});

const pago = (datos: object = {}) => ({
  fechaHora: AHORA,
  tipo: 'Sena',
  medioPago: { nombre: 'Efectivo' },
  monto: 500,
  estado: 'Completado',
  comprobante: null,
  idOperacionExterno: 'op-1',
  ...datos,
});

const orden = (datos: object = {}) => ({
  id: 'o1',
  estado: 'Pendiente',
  fechaInicioSugerida: '2026-11-19',
  tiempoEstimadoDias: 2,
  ajusteManual: 1,
  ...datos,
});

describe('ConsultaPedidosService', () => {
  let repo: { createQueryBuilder: jest.Mock; findOne: jest.Mock };
  let almacenamiento: { urlFirmada: jest.Mock };
  let configuracion: Record<string, jest.Mock>;
  let servicio: ConsultaPedidosService;

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(AHORA);
    repo = { createQueryBuilder: jest.fn(), findOne: jest.fn() };
    almacenamiento = {
      urlFirmada: jest.fn((ruta: string) =>
        ruta === 'rota'
          ? Promise.reject(new Error('no está'))
          : Promise.resolve(`https://x.test/${ruta}`),
      ),
    };
    configuracion = {
      obtener: jest.fn().mockResolvedValue({
        capacidadMaxSemanal: 10,
        porcentajeAlertaCapacidad: 80,
      }),
      periodosNoLaborablesDesde: jest.fn().mockResolvedValue([
        {
          id: 'x',
          fechaDesde: '2026-12-24',
          fechaHasta: '2026-12-26',
          motivo: 'Fiestas',
        },
      ]),
    };
    servicio = new ConsultaPedidosService(
      repo as unknown as Repository<Pedido>,
      almacenamiento as unknown as AlmacenamientoService,
      configuracion as unknown as ConfiguracionService,
      {
        estado: jest.fn().mockResolvedValue(null),
      } as unknown as InsumosDelPedidoService,
    );
  });

  afterEach(() => jest.useRealTimers());

  const consultar = (...resultados: Record<string, unknown>[]) => {
    const consultas = resultados.map((r) => consultaSimulada(r));
    for (const consulta of consultas) {
      repo.createQueryBuilder.mockReturnValueOnce(consulta.builder);
    }
    return consultas;
  };

  it('avisa lo que cancelaron los clientes, con la seña retenida si la había', async () => {
    const cambios = [{ fechaHora: AHORA }];
    consultar({
      getMany: [
        pedido({
          motivoCancelacion:
            'El cliente canceló el pedido. La seña no se reintegra.',
          pagos: [pago()],
          cambios,
        }),
        pedido({ motivoCancelacion: 'otro', pagos: [pago()], cambios }),
      ],
    });

    const avisos = await servicio.canceladosPorClientes();

    expect(avisos.map((a) => [a.conSena, a.montoRetenido])).toEqual([
      [true, 500],
      [false, 0],
    ]);
    expect(avisos[0]).toMatchObject({
      cliente: 'María Sosa',
      fechaCancelacion: AHORA,
    });
  });

  describe('buscar', () => {
    const buscar = async (filtros: object) => {
      const [consulta] = consultar({ getManyAndCount: [[pedido()], 1] });
      const pagina = await servicio.buscar(filtros);
      return { consulta, pagina };
    };
    const ordenes = (consulta: ReturnType<typeof consultaSimulada>) =>
      consulta.llamadas
        .filter(([metodo]) => /orderby/i.test(metodo))
        .map(([, args]) => args);

    it('sin filtros lista por retiro, lo más reciente primero', async () => {
      const { consulta, pagina } = await buscar({});

      expect(pagina).toMatchObject({ total: 1, pagina: 1 });
      expect(pagina.items[0]).toMatchObject({
        numero: 7,
        cliente: 'María Sosa',
        canalEtiqueta: 'Tienda online',
        estadoEtiqueta: 'Señado',
      });
      expect(ordenes(consulta)).toEqual([
        ['pedido.fechaEntregaComprometida', 'DESC'],
        ['pedido.numeroPedido', 'DESC'],
      ]);
    });

    it('por número pone primero el que coincide', async () => {
      const { consulta } = await buscar({
        busqueda: '3751400',
        estado: 'Senado',
        orden: 'compra',
        sentido: 'antiguo',
        pagina: 2,
        limite: 5,
        desde: '2026-11-01',
        hasta: '2026-11-30',
      });

      expect(ordenes(consulta)[0][0]).toContain('CASE WHEN');
      expect(consulta.textos().join(' ')).toContain('persona.nombre ILIKE');
      expect(consulta.textos().join(' ')).toContain('pedido.numeroPedido = ');
      expect(consulta.textos().join(' ')).toContain('regexp_replace');
    });

    it('por nombre no busca número ni teléfono', async () => {
      const { consulta } = await buscar({ busqueda: 'sosa' });

      expect(consulta.textos().join(' ')).not.toContain('regexp_replace');
    });

    it('rechaza un rango de fechas al revés', async () => {
      await expect(
        buscar({ desde: '2026-12-01', hasta: '2026-11-01' }),
      ).rejects.toMatchObject({ campo: 'hasta' });
    });
  });

  it('la agenda trae el estado de pago, con o sin filtros', async () => {
    const [todos, filtrados] = consultar(
      { getMany: [pedido({ pagos: [pago()] })] },
      { getMany: [] },
    );

    const [fila] = await servicio.agenda({});
    await servicio.agenda({ estado: 'Senado', tipo: 'Torta' });

    expect(fila).toMatchObject({
      saldoPendiente: 500,
      estadoPago: 'SenaPagada',
    });
    expect(todos.textos().join(' ')).not.toContain('pedido.tipoPedido');
    expect(filtrados.textos().join(' ')).toContain('pedido.tipoPedido');
  });

  describe('detalle', () => {
    it('avisa si no existe', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(servicio.detalle('x')).rejects.toMatchObject({
        mensaje: 'No encontramos ese pedido.',
      });
    });

    it('arma la torta, la mesa dulce, el historial y los pagos', async () => {
      const piso = (numeroPiso: number, datos: object) => ({
        numeroPiso,
        pesoKg: 2,
        forma: 'Redonda',
        formaPersonalizada: null,
        sabor: 'Vainilla',
        saborPersonalizado: null,
        relleno: 'Dulce de leche',
        rellenoPersonalizado: null,
        ...datos,
      });
      repo.findOne.mockResolvedValue(
        pedido({
          pisos: [
            piso(1, {}),
            piso(2, {
              forma: 'Otra',
              formaPersonalizada: 'Nube',
              sabor: 'Otro',
              saborPersonalizado: 'Menta',
              relleno: 'Otro',
              rellenoPersonalizado: 'Nutella',
            }),
          ],
          detalles: [
            { producto: { nombre: 'Muffin' }, cantidad: 6, precioUnitario: 10 },
            { producto: { nombre: 'Alfajor' }, cantidad: 6, precioUnitario: 5 },
          ],
          estimacion: {
            precioKiloCubiertaAplicado: 100,
            montoFijoCubiertaAplicado: 50,
            horasManoObraPorKiloAplicadas: 1,
            horasManoObra: 4,
            valorHoraAplicado: 20,
            costoDiseno: null,
            descripcionInsumosEspeciales: null,
            montoInsumosEspeciales: null,
          },
          imagenesReferencia: ['ok', 'rota'],
          pagos: [pago(), pago({ comprobante: 'C-9', tipo: 'Saldo' })],
          cambios: [
            {
              estado: { nombre: 'PendienteDeSena' },
              fechaHora: AHORA,
              usuario: null,
            },
            {
              estado: { nombre: 'Senado' },
              fechaHora: AHORA,
              usuario: { persona },
            },
          ],
          ordenDeProduccion: orden(),
        }),
      );

      const detalle = await servicio.detalle('pe1');

      expect(detalle.torta?.pisos[1]).toMatchObject({
        forma: 'Nube',
        sabor: 'Menta',
        relleno: 'Nutella',
        porciones: 20,
      });
      expect(detalle.torta).toMatchObject({
        cubierta: 'Crema',
        pesoTotalKg: 4,
      });
      expect(detalle.torta?.estimacion?.manoObra).toBe(80);
      expect(detalle.mesaDulce?.items.map((i) => i.nombre)).toEqual([
        'Alfajor',
        'Muffin',
      ]);
      expect(detalle.mesaDulce?.subtotal).toBe(90);
      expect(detalle.diseno.imagenes).toEqual([
        { ruta: 'ok', url: 'https://x.test/ok' },
      ]);
      expect(detalle.control.historial[1]).toMatchObject({
        estadoAnteriorEtiqueta: 'Pendiente de seña',
        usuario: 'María Sosa',
      });
      expect(detalle.control.pagos.map((p) => p.comprobante)).toEqual([
        'op-1',
        'C-9',
      ]);
      expect(detalle.control.cancelacionVigente).toBe(true);
      expect(detalle.control.ordenDeProduccion).toMatchObject({
        tiempoEstimadoDias: 3,
        estado: 'Pendiente',
      });
      expect(detalle.control.retiro).toEqual({
        fecha: '2026-11-21',
        hora: '09:30',
      });
    });

    it('una mesa dulce sola no tiene torta; una torta sola no tiene mesa dulce', async () => {
      repo.findOne.mockResolvedValueOnce(pedido({ tipoPedido: 'MesaDulce' }));
      repo.findOne.mockResolvedValueOnce(
        pedido({
          tipoPedido: 'Torta',
          cubierta: null,
          estado: { nombre: 'PendienteDeSena' },
          fechaAcreditacionSena: null,
          fechaLimiteSena: AHORA,
        }),
      );

      const mesa = await servicio.detalle('pe1');
      const torta = await servicio.detalle('pe1');

      expect(mesa.torta).toBeNull();
      expect(mesa.control.fechaLimiteSena).toBeNull();
      expect(mesa.control.ordenDeProduccion).toBeNull();
      expect(torta.mesaDulce).toBeNull();
      expect(torta.torta).toMatchObject({ cubierta: null, estimacion: null });
      expect(torta.control.fechaLimiteSena).toBe(AHORA);
      expect(torta.control.cancelacionVigente).toBe(false);
    });
  });

  it('la agenda de producción marca el riesgo y la carga de cada semana', async () => {
    const [consulta] = consultar(
      {
        getMany: [
          pedido({ ordenDeProduccion: orden() }),
          pedido({
            id: 'pe2',
            estado: { nombre: 'EnProduccion' },
            ordenDeProduccion: orden({ estado: 'EnProduccion' }),
            fechaEntregaComprometida: instanteLocal('2026-11-25', '09:00'),
          }),
        ],
      },
      { getCount: 8 },
      { getCount: 1 },
    );

    const agenda = await servicio.agendaProduccion();

    expect(consulta.textos().length).toBeGreaterThan(0);
    expect(agenda.ordenes.map((o) => [o.enRiesgo, o.ajustable])).toEqual([
      [true, true],
      [false, false],
    ]);
    expect(agenda.semanas).toEqual([
      expect.objectContaining({ desde: '2026-11-16', alerta: true }),
      expect.objectContaining({ desde: '2026-11-23', alerta: false }),
    ]);
    expect(agenda.periodosNoLaborables).toEqual([
      { fechaDesde: '2026-12-24', fechaHasta: '2026-12-26', motivo: 'Fiestas' },
    ]);
  });

  it('el resumen del inicio cuenta pedidos y producción', async () => {
    configuracion.obtener.mockResolvedValue({
      capacidadMaxSemanal: 0,
      porcentajeAlertaCapacidad: 80,
    });
    consultar(
      {
        getMany: [
          pedido({ ordenDeProduccion: orden() }),
          pedido({
            ordenDeProduccion: null,
            fechaEntregaComprometida: instanteLocal('2026-12-05', '09:00'),
          }),
          pedido({ estado: { nombre: 'EnProduccion' } }),
          pedido({
            estado: { nombre: 'ListoParaEntrega' },
            fechaEntregaComprometida: instanteLocal('2026-11-02', '09:00'),
          }),
        ],
      },
      { getCount: 2 },
    );

    await expect(servicio.resumenDelInicio()).resolves.toEqual({
      pedidos: { enCurso: 4, listosParaEntregar: 1, seRetiranEstaSemana: 2 },
      produccion: {
        porEmpezar: 2,
        enProduccion: 1,
        enRiesgo: 1,
        semana: expect.objectContaining({ pedidos: 2, alerta: false }),
      },
    });
  });
});
