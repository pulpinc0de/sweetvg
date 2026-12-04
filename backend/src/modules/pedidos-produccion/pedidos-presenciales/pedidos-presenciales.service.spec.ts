import type { DataSource } from 'typeorm';
import type { ClientesService } from '../../clientes/clientes.service';
import type { PagosService } from '../../punto-venta/pagos/pagos.service';
import type { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import type { OpcionesTortaService } from '../../reportes-automatizaciones/configuracion/opciones-torta.service';
import type { SolicitudesService } from '../../tienda-online/solicitudes/solicitudes.service';
import type { PedidosService } from '../pedidos/pedidos.service';
import type { RegistrarPedidoPresencialDto } from './dto/registrar-pedido-presencial.dto';
import { PedidosPresencialesController } from './pedidos-presenciales.controller';
import { PedidosPresencialesService } from './pedidos-presenciales.service';

const config = {
  costoManoObraHora: 20,
  capacidadMaxSemanal: 10,
  porcentajeAlertaCapacidad: 80,
  limitePedidosPorCliente: 1,
  porcentajeSenaDefecto: 50,
  plazoCancelacionTortaHoras: 24,
  plazoCancelacionMesaDulceDias: 4,
};

const piso = (datos: object = {}) => ({
  forma: 'Redonda',
  formaPersonalizada: 'sobra',
  pesoKg: 2,
  sabor: 'Vainilla',
  saborPersonalizado: 'sobra',
  relleno: 'Dulce de leche',
  rellenoPersonalizado: 'sobra',
  ...datos,
});

const datos = (extra: object = {}) =>
  ({
    clienteId: 'c1',
    tipoPedido: 'Torta',
    cubierta: 'Crema',
    pisos: [piso()],
    fecha: '2026-12-01',
    hora: '09:00',
    tematica: '',
    dedicatoria: 'Feliz día',
    montoSenaInformado: 500,
    cobro: { medioPago: 'Efectivo', montoRecibido: 600, comprobante: '' },
    ...extra,
  }) as unknown as RegistrarPedidoPresencialDto;

describe('PedidosPresencialesService', () => {
  let solicitudes: Record<string, jest.Mock>;
  let pedidos: Record<string, jest.Mock>;
  let pagos: { registrarCobroPresencial: jest.Mock };
  let clientes: Record<string, jest.Mock>;
  let servicio: PedidosPresencialesService;

  beforeEach(() => {
    solicitudes = {
      opciones: jest.fn().mockResolvedValue({ formas: [] }),
      horariosDeRetiro: jest.fn().mockResolvedValue({ dias: [] }),
      revisarArmado: jest.fn().mockReturnValue({ errores: {} }),
      validarRetiro: jest.fn().mockResolvedValue(new Date()),
      presupuesto: jest.fn().mockResolvedValue({
        vista: { detalle: 'x' },
        lineas: [
          {
            productoId: 'p',
            modalidadId: 'm',
            cantidad: 6,
            precioUnitario: 10,
            nombre: 'sobra',
          },
        ],
        desglose: { horasManoObra: 2 },
        precios: {
          total: 1000,
          sena: 500,
          saldo: 500,
          manoObra: 40,
          subtotalEstimacion: 40,
        },
      }),
    };
    pedidos = {
      contarConRetiroEntre: jest.fn().mockResolvedValue(0),
      bloquearAlCliente: jest.fn(),
      contarActivosDelCliente: jest.fn().mockResolvedValue(0),
      crearPresencial: jest
        .fn()
        .mockResolvedValue({ pedido: { id: 'pe1', numeroPedido: 4 } }),
    };
    pagos = {
      registrarCobroPresencial: jest.fn().mockResolvedValue({
        monto: 500,
        montoRecibido: 600,
        comprobante: null,
      }),
    };
    clientes = {
      buscarConPersona: jest.fn().mockResolvedValue({
        estado: 'Activo',
        persona: { telefono: '3751' },
      }),
      registrarUltimaCompra: jest.fn(),
    };
    servicio = new PedidosPresencialesService(
      {
        transaction: (trabajo: (m: unknown) => unknown) => trabajo({}),
      } as unknown as DataSource,
      solicitudes as unknown as SolicitudesService,
      pedidos as unknown as PedidosService,
      pagos as unknown as PagosService,
      clientes as unknown as ClientesService,
      {
        obtener: jest.fn().mockResolvedValue(config),
      } as unknown as ConfiguracionService,
      {
        normalizarPisos: jest.fn((pisos: unknown) => Promise.resolve(pisos)),
      } as unknown as OpcionesTortaService,
    );
  });

  it('suma a las opciones el valor de la hora y los medios de pago', async () => {
    const opciones = await servicio.opciones();

    expect(opciones.valorHora).toBe(20);
    expect(opciones.mediosDePago.map((m) => m.etiqueta)).toEqual([
      'Efectivo',
      'Transferencia',
      'QR',
    ]);
  });

  it.each([
    [0, false, null],
    [7, true, 'ya tiene 7 pedidos: con este serían 8'],
  ])('informa la capacidad con %i pedidos', async (cantidad, alerta, texto) => {
    pedidos.contarConRetiroEntre.mockResolvedValue(cantidad);

    const capacidad = await servicio.capacidad('2026-11-20');

    expect(capacidad).toMatchObject({
      desde: '2026-11-16',
      hasta: '2026-11-22',
      alerta,
    });
    if (texto) expect(capacidad.mensaje).toContain(texto);
    else expect(capacidad.mensaje).toBeNull();
  });

  it('con capacidad de 1 el mensaje va en singular', async () => {
    config.capacidadMaxSemanal = 1;
    pedidos.contarConRetiroEntre.mockResolvedValue(1);

    await expect(servicio.capacidad('2026-11-20')).resolves.toMatchObject({
      mensaje: expect.stringContaining('ya tiene 1 pedido:'),
    });
    config.capacidadMaxSemanal = 10;
  });

  it('calcula el presupuesto con la seña y el valor de la hora', async () => {
    await expect(servicio.presupuesto(datos())).resolves.toMatchObject({
      detalle: 'x',
      total: 1000,
      sena: 500,
      porcentajeSena: 50,
      valorHora: 20,
    });
  });

  describe('registrar', () => {
    const guardado = () => pedidos.crearPresencial.mock.calls[0][1];

    it('guarda el pedido señado con el cobro y el vuelto', async () => {
      const registrado = await servicio.registrar('u1', datos());

      expect(registrado).toMatchObject({
        numeroPedido: 4,
        cobro: { vuelto: 100, montoRecibido: 600 },
      });
      expect(guardado()).toMatchObject({
        tematica: null,
        dedicatoria: 'Feliz día',
        cubierta: 'Crema',
        plazoCancelacionHoras: 24,
        usuarioId: 'u1',
      });
      expect(guardado().pisos[0]).toMatchObject({
        formaPersonalizada: null,
        saborPersonalizado: null,
        rellenoPersonalizado: null,
      });
      expect(guardado().lineas[0]).not.toHaveProperty('nombre');
      expect(clientes.registrarUltimaCompra).toHaveBeenCalled();
    });

    it('conserva lo escrito cuando se eligió "Otra" u "Otro"', async () => {
      await servicio.registrar(
        'u1',
        datos({
          pisos: [piso({ forma: 'Otra', sabor: 'Otro', relleno: 'Otro' })],
        }),
      );

      expect(guardado().pisos[0]).toMatchObject({
        formaPersonalizada: 'sobra',
        saborPersonalizado: 'sobra',
        rellenoPersonalizado: 'sobra',
      });
    });

    it('una mesa dulce no lleva torta; por transferencia no hay monto recibido', async () => {
      await servicio.registrar(
        'u1',
        datos({
          tipoPedido: 'MesaDulce',
          pisos: undefined,
          cobro: { medioPago: 'Transferencia', comprobante: 'T-1' },
        }),
      );

      expect(guardado()).toMatchObject({
        cubierta: null,
        dedicatoria: null,
        pisos: [],
      });
      expect(pagos.registrarCobroPresencial.mock.calls[0][1]).toMatchObject({
        montoRecibido: null,
        comprobante: 'T-1',
      });
    });

    it('una torta sin pisos ni cubierta se guarda vacía', async () => {
      await servicio.registrar(
        'u1',
        datos({ pisos: undefined, cubierta: undefined }),
      );

      expect(pedidos.crearPresencial.mock.calls.at(-1)?.[1]).toMatchObject({
        cubierta: null,
        pisos: [],
      });
    });

    it('no guarda si el precio cambió', async () => {
      await expect(
        servicio.registrar('u1', datos({ montoSenaInformado: 400 })),
      ).rejects.toMatchObject({
        mensaje: expect.stringContaining('El precio cambió'),
      });
      expect(pedidos.crearPresencial).not.toHaveBeenCalled();
    });

    it.each([
      [1, '1 pedido personalizado en curso'],
      [2, '2 pedidos personalizados en curso'],
    ])('frena al cliente con %i pedidos activos', async (activos, texto) => {
      pedidos.contarActivosDelCliente.mockResolvedValue(activos);

      await expect(servicio.registrar('u1', datos())).rejects.toMatchObject({
        mensaje: expect.stringContaining(texto),
      });
    });

    it.each([
      [null, 'No encontramos al cliente'],
      [{ estado: 'Inactivo', persona: {} }, 'dado de baja'],
      [{ estado: 'Activo', persona: { telefono: null } }, 'no tiene teléfono'],
    ])('no toma el pedido del cliente %j', async (cliente, mensaje) => {
      clientes.buscarConPersona.mockResolvedValue(cliente);

      await expect(servicio.registrar('u1', datos())).rejects.toMatchObject({
        mensaje: expect.stringContaining(mensaje),
      });
    });
  });

  it('el controlador delega en el servicio', async () => {
    const dobles = {
      opciones: jest.fn(),
      horariosDeRetiro: jest.fn(),
      capacidad: jest.fn(),
      presupuesto: jest.fn(),
      revisarArmado: jest.fn(),
      registrar: jest.fn(),
    };
    const controlador = new PedidosPresencialesController(
      dobles as unknown as PedidosPresencialesService,
    );

    await controlador.opciones();
    await controlador.horariosDeRetiro({ tipo: 'Torta' });
    await controlador.capacidad({ fecha: '2026-12-01' });
    await controlador.presupuesto(datos());
    controlador.revisarArmado({ pisos: [] });
    await controlador.registrar({ id: 'u1' } as never, datos());

    expect(dobles.horariosDeRetiro).toHaveBeenCalledWith('Torta');
    expect(dobles.capacidad).toHaveBeenCalledWith('2026-12-01');
    expect(dobles.registrar).toHaveBeenCalledWith('u1', expect.anything());
    for (const doble of Object.values(dobles)) {
      expect(doble).toHaveBeenCalledTimes(1);
    }

    // Los pasos que el servicio solo pasa a la solicitud online.
    await servicio.horariosDeRetiro('Torta');
    expect(servicio.revisarArmado({ pisos: [] })).toEqual({ errores: {} });
  });
});
