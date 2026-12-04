import type { ConfigService } from '@nestjs/config';
import type { EntityManager } from 'typeorm';
import type { CorreoService } from '../../../integraciones/correo/correo.service';
import type { ClientesService } from '../../clientes/clientes.service';
import type { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import type { PagosService } from '../../punto-venta/pagos/pagos.service';
import type { UsuariosService } from '../../seguridad-acceso/empleados/usuarios.service';
import { ConfirmacionDeSaldoService } from './confirmacion-saldo.service';
import { ConfirmacionDeSenaService } from './confirmacion-sena.service';

const config = {
  get: () => ({ urlFrontend: 'https://tienda.test' }),
} as unknown as ConfigService<never, true>;
const manager = {} as EntityManager;
const administrador = { nombre: 'Vanesa', email: 'v@x.test' };
const pago = { id: 'pg1', monto: 500 } as never;
const orden = { id: 'ord-1', montoPagado: 400 } as never;

const pedido = (estado: string, email: string | null = 'm@x.test') => ({
  id: 'pe1',
  numeroPedido: 12,
  tipoPedido: 'Torta',
  estado: { nombre: estado },
  montoTotal: 1000,
  plazoCancelacionHoras: 24,
  fechaEntregaComprometida: new Date('2026-12-01T09:00:00-03:00'),
  cliente: {
    id: 'c1',
    persona: {
      nombre: 'María',
      apellido: 'Sosa',
      telefono: '3751',
      email,
    },
  },
});

describe('ConfirmacionDeSaldoService', () => {
  let pedidos: { cargarCompleto: jest.Mock };
  let pagos: { completar: jest.Mock };
  let servicio: ConfirmacionDeSaldoService;

  beforeEach(() => {
    pedidos = {
      cargarCompleto: jest.fn().mockResolvedValue(pedido('ListoParaEntrega')),
    };
    pagos = { completar: jest.fn() };
    servicio = new ConfirmacionDeSaldoService(
      config,
      pedidos as unknown as PedidosService,
      pagos as unknown as PagosService,
    );
  });

  it('completa el pago y le confirma al cliente', async () => {
    const avisos = await servicio.confirmar(manager, pago, 'pe1', 'ord-1');

    expect(pagos.completar).toHaveBeenCalledWith(manager, pago, 'ord-1');
    expect(avisos.alCliente?.para).toBe('m@x.test');
    expect(avisos.alCliente?.texto).toContain('https://tienda.test/pedido/pe1');
    expect(avisos.alAdministrador).toBeNull();
  });

  it('sin correo no hay aviso', async () => {
    pedidos.cargarCompleto.mockResolvedValue(pedido('ListoParaEntrega', null));

    const avisos = await servicio.confirmar(manager, pago, 'pe1', 'ord-1');

    expect(avisos.alCliente).toBeNull();
  });

  it('si el pedido está cancelado, alerta al Administrador', async () => {
    pedidos.cargarCompleto.mockResolvedValue(pedido('Cancelado'));

    const avisos = await servicio.confirmar(manager, pago, 'pe1', 'ord-1');

    expect(avisos.alCliente).toBeNull();
    expect(avisos.alAdministrador?.(administrador).texto).toContain(
      'está cancelado',
    );
  });

  it('con otro monto no confirma y alerta', async () => {
    const avisos = await servicio.montoDistinto(manager, pago, 'pe1', orden);

    expect(pagos.completar).not.toHaveBeenCalled();
    expect(avisos.alAdministrador?.(administrador).texto).toContain('ord-1');
  });
});

describe('ConfirmacionDeSenaService', () => {
  let pedidos: { acreditarSena: jest.Mock; cargarCompleto: jest.Mock };
  let usuarios: { listarAdministradoresActivos: jest.Mock };
  let correo: { enviar: jest.Mock };
  let clientes: { registrarUltimaCompra: jest.Mock };
  let servicio: ConfirmacionDeSenaService;

  const acreditacion = (datos: object = {}) => ({
    acreditada: true,
    pedido: pedido('Senado'),
    orden: { fechaInicioSugerida: '2026-11-28' },
    ...datos,
  });

  beforeEach(() => {
    pedidos = {
      acreditarSena: jest.fn().mockResolvedValue(acreditacion()),
      cargarCompleto: jest.fn().mockResolvedValue(pedido('PendienteDeSena')),
    };
    usuarios = {
      listarAdministradoresActivos: jest
        .fn()
        .mockResolvedValue([administrador]),
    };
    correo = { enviar: jest.fn() };
    clientes = { registrarUltimaCompra: jest.fn() };
    servicio = new ConfirmacionDeSenaService(
      config,
      pedidos as unknown as PedidosService,
      { completar: jest.fn() } as unknown as PagosService,
      usuarios as unknown as UsuariosService,
      correo as unknown as CorreoService,
      clientes as unknown as ClientesService,
    );
  });

  it('acredita, registra la compra y arma los dos avisos', async () => {
    const avisos = await servicio.confirmar(manager, pago, 'pe1', 'ord-1');

    expect(clientes.registrarUltimaCompra).toHaveBeenCalled();
    expect(avisos.alCliente?.para).toBe('m@x.test');
    expect(avisos.alAdministrador?.(administrador).para).toBe('v@x.test');
  });

  it('sin correo del cliente solo avisa al negocio', async () => {
    pedidos.acreditarSena.mockResolvedValue(
      acreditacion({ pedido: pedido('Senado', null) }),
    );

    const avisos = await servicio.confirmar(manager, pago, 'pe1', 'ord-1');

    expect(avisos.alCliente).toBeNull();
    expect(avisos.alAdministrador).not.toBeNull();
  });

  it.each([
    ['Cancelado', 'ya se había cancelado', { acreditada: false }],
    ['Senado', 'ya no esperaba el pago', { orden: null }],
  ])(
    'si el pedido ya estaba %s, lo deja y alerta',
    async (estado, texto, datos) => {
      pedidos.acreditarSena.mockResolvedValue(
        acreditacion({ ...datos, pedido: pedido(estado) }),
      );

      const avisos = await servicio.confirmar(manager, pago, 'pe1', 'ord-1');

      expect(clientes.registrarUltimaCompra).not.toHaveBeenCalled();
      expect(avisos.alAdministrador?.(administrador).texto).toContain(texto);
    },
  );

  it('con otro monto no acredita y alerta', async () => {
    const avisos = await servicio.montoDistinto(manager, pago, 'pe1', orden);

    expect(pedidos.acreditarSena).not.toHaveBeenCalled();
    expect(avisos.alAdministrador?.(administrador).texto).toContain('ord-1');
  });

  describe('avisar', () => {
    const mensaje = { para: 'm@x.test' } as never;

    it('envía al cliente y a cada Administrador', async () => {
      await servicio.avisar({
        alCliente: mensaje,
        alAdministrador: () => mensaje,
      });

      expect(correo.enviar).toHaveBeenCalledTimes(2);
    });

    it('sin aviso para el negocio no busca Administradores', async () => {
      await servicio.avisar({ alCliente: null, alAdministrador: null });

      expect(usuarios.listarAdministradoresActivos).not.toHaveBeenCalled();
    });

    it('sin Administradores no envía nada', async () => {
      usuarios.listarAdministradoresActivos.mockResolvedValue([]);

      await servicio.avisar({
        alCliente: null,
        alAdministrador: () => mensaje,
      });

      expect(correo.enviar).not.toHaveBeenCalled();
    });

    it('un correo que falla no rompe', async () => {
      correo.enviar.mockRejectedValue(new Error('caído'));

      await expect(
        servicio.avisar({ alCliente: mensaje, alAdministrador: null }),
      ).resolves.toBeUndefined();
    });
  });
});
