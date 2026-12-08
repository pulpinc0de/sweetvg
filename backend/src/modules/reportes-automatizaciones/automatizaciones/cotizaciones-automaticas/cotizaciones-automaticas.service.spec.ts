import type { AlmacenamientoService } from '../../../../integraciones/almacenamiento/almacenamiento.service';
import type {
  CorreoService,
  MensajeCorreo,
} from '../../../../integraciones/correo/correo.service';
import type { PdfService } from '../../../../integraciones/pdf/pdf.service';
import type { AvisosDeStockBajo } from '../../../inventario-catalogo/insumos/avisos-stock-bajo';
import type { Insumo } from '../../../inventario-catalogo/insumos/entities/insumo.entity';
import type { InsumosService } from '../../../inventario-catalogo/insumos/insumos.service';
import type { LotesService } from '../../../inventario-catalogo/insumos/lotes.service';
import type { ConfigService } from '@nestjs/config';
import type { RondasCotizacionDatosService } from '../../../inventario-catalogo/proveedores/rondas-cotizacion-datos.service';
import type { SolicitudesCotizacionService } from '../../../inventario-catalogo/proveedores/solicitudes-cotizacion.service';
import type { UsuariosService } from '../../../seguridad-acceso/empleados/usuarios.service';
import type { ConfiguracionService } from '../../configuracion/configuracion.service';
import {
  AVISO_DESACTIVADA,
  CotizacionesAutomaticasService,
} from './cotizaciones-automaticas.service';

const molino = {
  id: 'p1',
  nombre: 'El Molino',
  contacto: 'Ana',
  email: 'ventas@molino.test',
  activo: true,
};
const harina = {
  id: 'h',
  nombre: 'Harina',
  stockMinimo: 20,
  stockMaximo: 100,
  proveedores: [molino],
  unidadMedida: { sigla: 'kg' },
} as unknown as Insumo;

describe('CotizacionesAutomaticasService', () => {
  let correos: MensajeCorreo[];
  let correo: { enviar: jest.Mock };
  let almacenamiento: { guardar: jest.Mock };
  let solicitudes: { crear: jest.Mock; actualizar: jest.Mock };
  let configuracion: { obtener: jest.Mock };
  let rondas: { crearRonda: jest.Mock };
  let suscripto: ((ids: string[]) => Promise<string[]>) | undefined;
  let servicio: CotizacionesAutomaticasService;

  beforeEach(() => {
    correos = [];
    correo = {
      enviar: jest.fn((mensaje: MensajeCorreo) => {
        correos.push(mensaje);
        return Promise.resolve();
      }),
    };
    almacenamiento = { guardar: jest.fn().mockResolvedValue(undefined) };
    solicitudes = {
      crear: jest.fn().mockResolvedValue({ id: 's1', numeroSdc: 7 }),
      actualizar: jest.fn().mockResolvedValue(undefined),
    };
    configuracion = {
      obtener: jest.fn().mockResolvedValue({
        cotizacionAutomaticaActiva: true,
        horasValidezCotizacion: 48,
      }),
    };
    rondas = { crearRonda: jest.fn().mockResolvedValue({ id: 'r1' }) };
    const avisos = {
      suscribir: (oyente: (ids: string[]) => Promise<string[]>) => {
        suscripto = oyente;
      },
    };
    servicio = new CotizacionesAutomaticasService(
      {
        get: () => ({ urlFrontend: 'https://tienda.test' }),
      } as unknown as ConfigService<never, true>,
      avisos as unknown as AvisosDeStockBajo,
      {
        listarConProveedor: jest.fn().mockResolvedValue([harina]),
      } as unknown as InsumosService,
      {
        stockPorInsumo: jest.fn().mockResolvedValue(new Map([['h', 15]])),
      } as unknown as LotesService,
      solicitudes as unknown as SolicitudesCotizacionService,
      rondas as unknown as RondasCotizacionDatosService,
      configuracion as unknown as ConfiguracionService,
      {
        solicitudCotizacion: jest.fn().mockResolvedValue(Buffer.from('%PDF-')),
      } as unknown as PdfService,
      correo as unknown as CorreoService,
      almacenamiento as unknown as AlmacenamientoService,
      {
        listarAdministradoresActivos: jest
          .fn()
          .mockResolvedValue([
            { nombre: 'Vanesa', email: 'admin@sweetvg.test' },
          ]),
      } as unknown as UsuariosService,
    );
    servicio.onModuleInit();
  });

  it('se suscribe al aviso de stock bajo de los insumos', async () => {
    expect(suscripto).toBeDefined();
    await suscripto!(['h']);
    expect(solicitudes.crear).toHaveBeenCalled();
  });

  it('envía al proveedor el PDF adjunto, guarda la solicitud como enviada y avisa a los administradores', async () => {
    const avisos = await servicio.pedirCotizaciones(['h']);

    expect(rondas.crearRonda).toHaveBeenCalledTimes(1);
    const [creada] = solicitudes.crear.mock.calls[0] as [
      { tokenCifrado: string; fechaVencimiento: Date },
    ];
    expect(creada).toMatchObject({
      emailDestino: 'ventas@molino.test',
      items: [{ insumo: harina, cantidadSolicitada: 85 }],
      ronda: { id: 'r1' },
    });
    // El enlace vence a las 48 horas y se guarda cifrado: el original solo va en el correo.
    expect(creada.fechaVencimiento.getTime() - Date.now()).toBeGreaterThan(
      47.9 * 3_600_000,
    );
    expect(creada.tokenCifrado).toMatch(/^[0-9a-f]{64}$/);
    const [alProveedor, alAdministrador] = correos;
    expect(alProveedor.para).toBe('ventas@molino.test');
    expect(alProveedor.asunto).toContain('N° 7');
    const enlace = /https:\/\/tienda\.test\/cotizacion\/([\w-]+)/.exec(
      alProveedor.texto,
    );
    expect(enlace).not.toBeNull();
    expect(enlace![1]).not.toBe(creada.tokenCifrado);
    expect(alProveedor.adjuntos?.[0].nombre).toBe('solicitud-cotizacion-7.pdf');
    expect(alAdministrador.para).toBe('admin@sweetvg.test');
    expect(alAdministrador.texto).toContain('N° 7 a El Molino: Harina 85 kg');
    expect(solicitudes.actualizar).toHaveBeenCalledWith('s1', {
      estado: 'Enviada',
      rutaPdf: 'cotizaciones/solicitud-7.pdf',
    });
    expect(avisos).toEqual([
      'Se pidió cotización a El Molino (solicitud N° 7): Harina 85 kg.',
    ]);
  });

  it('si el correo al proveedor falla, la solicitud queda con error de envío y se avisa', async () => {
    correo.enviar.mockRejectedValueOnce(new Error('SendGrid caído'));

    const avisos = await servicio.pedirCotizaciones(['h']);

    expect(solicitudes.actualizar).toHaveBeenCalledWith('s1', {
      estado: 'ErrorEnvio',
      rutaPdf: 'cotizaciones/solicitud-7.pdf',
    });
    expect(avisos[0]).toContain('no se pudo enviar el correo');
  });

  it('si el PDF no se puede guardar, igual lo envía y deja la solicitud sin ruta', async () => {
    almacenamiento.guardar.mockRejectedValueOnce(
      new Error('sin almacenamiento'),
    );

    await servicio.pedirCotizaciones(['h']);

    expect(correos[0].adjuntos).toHaveLength(1);
    expect(solicitudes.actualizar).toHaveBeenCalledWith('s1', {
      estado: 'Enviada',
      rutaPdf: null,
    });
  });

  it('desactivada, no genera nada ni envía correos (caso 5 de CP-07)', async () => {
    configuracion.obtener.mockResolvedValue({
      cotizacionAutomaticaActiva: false,
    });

    const avisos = await servicio.pedirCotizaciones(['h']);

    expect(avisos).toEqual([AVISO_DESACTIVADA]);
    expect(solicitudes.crear).not.toHaveBeenCalled();
    expect(correo.enviar).not.toHaveBeenCalled();
  });
});
