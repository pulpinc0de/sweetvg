import type { ConfigService } from '@nestjs/config';
import type { DataSource } from 'typeorm';
import type {
  CorreoService,
  MensajeCorreo,
} from '../../../integraciones/correo/correo.service';
import type { UsuariosService } from '../../seguridad-acceso/empleados/usuarios.service';
import { AvisoPedidoListoService } from './aviso-pedido-listo.service';
import type { PedidosService } from './pedidos.service';

describe('AvisoPedidoListoService', () => {
  let correos: MensajeCorreo[];
  let pedidos: { cargarCompleto: jest.Mock; saldoPendiente: jest.Mock };
  let usuarios: { buscarPorPersonaId: jest.Mock };
  let correo: { enviar: jest.Mock };
  let servicio: AvisoPedidoListoService;

  const pedido = (email: string | null) => ({
    id: 'pe1',
    numeroPedido: 9,
    fechaEntregaComprometida: new Date('2026-12-01T09:00:00-03:00'),
    cliente: { persona: { id: 'per', nombre: 'María', email } },
  });

  beforeEach(() => {
    correos = [];
    pedidos = {
      cargarCompleto: jest.fn().mockResolvedValue(pedido('m@x.test')),
      saldoPendiente: jest.fn().mockResolvedValue(500),
    };
    usuarios = {
      buscarPorPersonaId: jest
        .fn()
        .mockResolvedValue({ activo: true, rol: { nombre: 'Cliente' } }),
    };
    correo = {
      enviar: jest.fn((mensaje: MensajeCorreo) => {
        correos.push(mensaje);
        return Promise.resolve();
      }),
    };
    servicio = new AvisoPedidoListoService(
      {
        get: () => ({ urlFrontend: 'https://tienda.test' }),
      } as unknown as ConfigService<never, true>,
      { manager: {} } as unknown as DataSource,
      pedidos as unknown as PedidosService,
      usuarios as unknown as UsuariosService,
      correo as unknown as CorreoService,
    );
  });

  it('con cuenta en la tienda manda el enlace para pagar el saldo', async () => {
    await servicio.avisar('pe1');

    expect(correos[0].para).toBe('m@x.test');
    expect(correos[0].texto).toContain('https://tienda.test/pedido/pe1');
  });

  it('sin cuenta, el correo va sin enlace', async () => {
    usuarios.buscarPorPersonaId.mockResolvedValue(null);

    await servicio.avisar('pe1');

    expect(correos[0].texto).not.toContain('https://tienda.test');
  });

  it('sin correo cargado no envía nada', async () => {
    pedidos.cargarCompleto.mockResolvedValue(pedido(null));

    await servicio.avisar('pe1');

    expect(correo.enviar).not.toHaveBeenCalled();
  });

  it.each([new Error('SendGrid caído'), 'sin detalle'])(
    'si el envío falla (%s), no rompe',
    async (falla) => {
      correo.enviar.mockRejectedValue(falla);

      await expect(servicio.avisar('pe1')).resolves.toBeUndefined();
    },
  );
});
