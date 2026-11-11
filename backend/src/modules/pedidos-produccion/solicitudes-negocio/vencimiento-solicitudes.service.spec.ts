import type { ConfigService } from '@nestjs/config';
import type { Configuracion } from '../../../config/configuracion';
import type { CorreoService } from '../../../integraciones/correo/correo.service';
import type { UsuariosService } from '../../seguridad-acceso/empleados/usuarios.service';
import type { SolicitudPedidoOnline } from './entities/solicitud-pedido-online.entity';
import type { SolicitudesNegocioService } from './solicitudes-negocio.service';
import { VencimientoDeSolicitudesService } from './vencimiento-solicitudes.service';

const AHORA = new Date('2026-11-10T15:00:00Z');

function solicitud(
  numero: number,
  persona: { nombre: string; apellido: string; email: string | null },
): SolicitudPedidoOnline {
  return {
    id: `s${numero}`,
    numeroSolicitud: numero,
    tipoPedido: 'Torta',
    fechaRetiroSolicitada: new Date('2026-12-10T12:30:00Z'),
    cliente: { persona },
  } as unknown as SolicitudPedidoOnline;
}

const ana = { nombre: 'Ana', apellido: 'Pérez', email: 'ana@correo.com' };
const beto = { nombre: 'Beto', apellido: 'Gómez', email: 'beto@correo.com' };

describe('VencimientoDeSolicitudesService', () => {
  let solicitudes: jest.Mocked<
    Pick<SolicitudesNegocioService, 'marcarVencidas'>
  >;
  let usuarios: jest.Mocked<
    Pick<UsuariosService, 'listarAdministradoresActivos'>
  >;
  let correo: jest.Mocked<Pick<CorreoService, 'enviar'>>;
  let servicio: VencimientoDeSolicitudesService;

  beforeEach(() => {
    solicitudes = { marcarVencidas: jest.fn().mockResolvedValue([]) };
    usuarios = {
      listarAdministradoresActivos: jest
        .fn()
        .mockResolvedValue([{ nombre: 'Vanesa', email: 'vane@correo.com' }]),
    };
    correo = { enviar: jest.fn().mockResolvedValue(undefined) };
    const config = {
      get: () => ({ urlFrontend: 'https://sweetvg.test' }),
    } as unknown as ConfigService<{ app: Configuracion }, true>;
    servicio = new VencimientoDeSolicitudesService(
      config,
      solicitudes as unknown as SolicitudesNegocioService,
      usuarios as unknown as UsuariosService,
      correo as unknown as CorreoService,
    );
  });

  it('si no venció ninguna, no avisa a nadie', async () => {
    await expect(servicio.vencerSolicitudesSinRespuesta(AHORA)).resolves.toBe(
      0,
    );

    expect(solicitudes.marcarVencidas).toHaveBeenCalledWith(AHORA);
    expect(usuarios.listarAdministradoresActivos).not.toHaveBeenCalled();
    expect(correo.enviar).not.toHaveBeenCalled();
  });

  it('avisa a cada cliente por correo, con el enlace a "Mis Pedidos"', async () => {
    solicitudes.marcarVencidas.mockResolvedValue([
      solicitud(7, ana),
      solicitud(8, beto),
    ]);

    await expect(servicio.vencerSolicitudesSinRespuesta(AHORA)).resolves.toBe(
      2,
    );

    const paraAna = correo.enviar.mock.calls.find(
      ([m]) => m.para === 'ana@correo.com',
    )?.[0];
    expect(paraAna?.asunto).toContain('N° 7');
    expect(paraAna?.texto).toContain('https://sweetvg.test/mis-pedidos');
    expect(
      correo.enviar.mock.calls.some(([m]) => m.para === 'beto@correo.com'),
    ).toBe(true);
  });

  it('al Administrador le manda un solo correo con todas las que vencieron', async () => {
    solicitudes.marcarVencidas.mockResolvedValue([
      solicitud(7, ana),
      solicitud(8, beto),
    ]);

    await servicio.vencerSolicitudesSinRespuesta(AHORA);

    const paraElAdministrador = correo.enviar.mock.calls.filter(
      ([m]) => m.para === 'vane@correo.com',
    );
    expect(paraElAdministrador).toHaveLength(1);
    expect(paraElAdministrador[0][0].texto).toContain('N° 7 · Ana Pérez');
    expect(paraElAdministrador[0][0].texto).toContain('N° 8 · Beto Gómez');
  });

  it('con varios Administradores, le avisa a cada uno', async () => {
    usuarios.listarAdministradoresActivos.mockResolvedValue([
      { nombre: 'Vanesa', email: 'vane@correo.com' },
      { nombre: 'Lola', email: 'lola@correo.com' },
    ]);
    solicitudes.marcarVencidas.mockResolvedValue([solicitud(7, ana)]);

    await servicio.vencerSolicitudesSinRespuesta(AHORA);

    const destinos = correo.enviar.mock.calls.map(([m]) => m.para);
    expect(destinos).toEqual(
      expect.arrayContaining(['vane@correo.com', 'lola@correo.com']),
    );
  });

  it('un cliente sin correo no frena los demás avisos', async () => {
    solicitudes.marcarVencidas.mockResolvedValue([
      solicitud(7, { ...ana, email: null }),
      solicitud(8, beto),
    ]);

    await servicio.vencerSolicitudesSinRespuesta(AHORA);

    const destinos = correo.enviar.mock.calls.map(([m]) => m.para);
    expect(destinos).toEqual(
      expect.arrayContaining(['beto@correo.com', 'vane@correo.com']),
    );
    expect(destinos).toHaveLength(2);
  });

  it('si falla el correo de un cliente, igual se avisa a los demás y al Administrador', async () => {
    solicitudes.marcarVencidas.mockResolvedValue([
      solicitud(7, ana),
      solicitud(8, beto),
    ]);
    correo.enviar.mockImplementation((m) =>
      m.para === 'ana@correo.com'
        ? Promise.reject(new Error('SendGrid caído'))
        : Promise.resolve(),
    );

    await expect(servicio.vencerSolicitudesSinRespuesta(AHORA)).resolves.toBe(
      2,
    );

    const destinos = correo.enviar.mock.calls.map(([m]) => m.para);
    expect(destinos).toEqual(
      expect.arrayContaining(['beto@correo.com', 'vane@correo.com']),
    );
  });

  it('si no hay ningún Administrador con correo, no falla: avisa a los clientes igual', async () => {
    usuarios.listarAdministradoresActivos.mockResolvedValue([]);
    solicitudes.marcarVencidas.mockResolvedValue([solicitud(7, ana)]);

    await expect(servicio.vencerSolicitudesSinRespuesta(AHORA)).resolves.toBe(
      1,
    );

    expect(correo.enviar).toHaveBeenCalledTimes(1);
    expect(correo.enviar.mock.calls[0][0].para).toBe('ana@correo.com');
  });
});
