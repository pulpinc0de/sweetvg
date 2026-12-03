import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { AlmacenamientoService } from '../../../../integraciones/almacenamiento/almacenamiento.service';
import type { CorreoService } from '../../../../integraciones/correo/correo.service';
import type { PdfService } from '../../../../integraciones/pdf/pdf.service';
import type { AvisosDeStockBajo } from '../../../inventario-catalogo/insumos/avisos-stock-bajo';
import type { InsumosService } from '../../../inventario-catalogo/insumos/insumos.service';
import type { LotesService } from '../../../inventario-catalogo/insumos/lotes.service';
import type { RondasCotizacionDatosService } from '../../../inventario-catalogo/proveedores/rondas-cotizacion-datos.service';
import type { SolicitudesCotizacionService } from '../../../inventario-catalogo/proveedores/solicitudes-cotizacion.service';
import type { UsuariosService } from '../../../seguridad-acceso/empleados/usuarios.service';
import type { ConfiguracionService } from '../../configuracion/configuracion.service';
import { CotizacionesAutomaticasService } from './cotizaciones-automaticas.service';
import { armarReposicion } from './cotizaciones.calculos';

describe('Cotizaciones automáticas: casos sin proveedor y reenvío', () => {
  const correo = { enviar: jest.fn() };
  const insumos = { listarConProveedor: jest.fn() };
  const rondas = {
    crearRonda: jest.fn(),
    renovarEnlace: jest.fn(),
    actualizarEstado: jest.fn(),
  };
  const usuarios = { listarAdministradoresActivos: jest.fn() };
  const servicio = new CotizacionesAutomaticasService(
    {
      get: () => ({ urlFrontend: 'https://tienda.test' }),
    } as unknown as ConfigService<never, true>,
    {} as AvisosDeStockBajo,
    insumos as unknown as InsumosService,
    {
      stockPorInsumo: jest.fn().mockResolvedValue(new Map()),
    } as unknown as LotesService,
    {} as SolicitudesCotizacionService,
    rondas as unknown as RondasCotizacionDatosService,
    {
      obtener: jest
        .fn()
        .mockResolvedValue({ cotizacionAutomaticaActiva: true }),
    } as unknown as ConfiguracionService,
    {} as PdfService,
    correo as unknown as CorreoService,
    {} as AlmacenamientoService,
    usuarios as unknown as UsuariosService,
  );
  const sinProveedor = {
    id: 'h',
    nombre: 'Harina',
    stockMinimo: 5,
    stockMaximo: 10,
    proveedores: [],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    usuarios.listarAdministradoresActivos.mockResolvedValue([
      { email: 'v@x.test', nombre: 'Vanesa' },
    ]);
  });

  afterEach(() => jest.restoreAllMocks());

  it('avisa lo que no se pudo pedir, sin crear una ronda', async () => {
    const aviso = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    insumos.listarConProveedor.mockResolvedValue([sinProveedor]);
    correo.enviar.mockRejectedValue(new Error('caída'));

    await expect(servicio.pedirCotizaciones(['h'])).resolves.toEqual([
      'No se pudo pedir cotización de Harina: no tiene proveedores.',
    ]);
    expect(rondas.crearRonda).not.toHaveBeenCalled();
    expect(aviso).toHaveBeenCalled();
  });

  it('sin nada bajo el mínimo no molesta a nadie', async () => {
    insumos.listarConProveedor.mockResolvedValue([]);

    await expect(servicio.pedirCotizaciones([])).resolves.toEqual([]);
    expect(usuarios.listarAdministradoresActivos).not.toHaveBeenCalled();
  });

  const solicitud = (estado: string) =>
    ({
      id: 's',
      numeroSdc: 4,
      estado,
      proveedor: { nombre: 'Molino', email: 'm@x.test', contacto: null },
      detalles: [
        {
          cantidadSolicitada: 3,
          insumo: { nombre: 'Harina', unidadMedida: { sigla: 'kg' } },
        },
      ],
    }) as never;

  it.each([
    ['Enviada', true, 'Enviada'],
    ['ErrorEnvio', false, 'ErrorEnvio'],
  ])(
    'renueva el enlace de una %s (llega: %s)',
    async (estado, llega, queda) => {
      if (!llega) correo.enviar.mockRejectedValueOnce(new Error('caída'));
      else correo.enviar.mockResolvedValue(undefined);

      await expect(
        servicio.reenviarEnlace(solicitud(estado), new Date()),
      ).resolves.toBe(llega);

      expect(rondas.renovarEnlace).toHaveBeenCalled();
      expect(rondas.actualizarEstado).toHaveBeenCalledWith('s', queda);
      expect(correo.enviar.mock.calls[0][0].adjuntos).toBeUndefined();
    },
  );

  it('una que ya respondió sigue respondida', async () => {
    correo.enviar.mockResolvedValue(undefined);

    await servicio.reenviarEnlace(solicitud('Respondida'), new Date());

    expect(rondas.actualizarEstado).not.toHaveBeenCalled();
  });

  it('un insumo sin lotes se pide hasta el máximo', () => {
    const reposicion = armarReposicion(
      [{ ...sinProveedor, stockMaximo: 8 }] as never,
      new Map(),
    );

    expect(reposicion.sinPedir).toHaveLength(1);
  });
});
