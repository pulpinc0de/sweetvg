import type { DataSource, Repository } from 'typeorm';
import { formatearFecha } from '../../../common/utils/fechas';
import type { PdfService } from '../../../integraciones/pdf/pdf.service';
import type { Pago } from '../pagos/entities/pago.entity';
import type { PagosService } from '../pagos/pagos.service';
import type { VentasService } from '../ventas/ventas.service';
import { CierreCajaService } from './cierre-caja.service';
import type { CierreCaja } from './entities/cierre-caja.entity';

const AHORA = new Date('2026-11-20T21:00:00-03:00');
const HOY = '2026-11-20';

const cobro = (datos: Record<string, unknown> = {}) =>
  ({
    id: 'p1',
    monto: 1000,
    tipo: 'Total',
    medioPago: { nombre: 'Efectivo' },
    venta: { id: 'v1', estado: 'Completada' },
    fechaHora: new Date('2026-11-20T10:00:00-03:00'),
    ...datos,
  }) as unknown as Pago;

const cierreGuardado = {
  id: 'c1',
  fecha: HOY,
  hora: '21:00:00',
  totalEfectivo: 900,
  totalTransferencia: 0,
  totalQR: 0,
  totalDescuentos: 50,
  totalGeneral: 900,
  usuario: { persona: { nombre: 'Vanesa', apellido: 'Gamón' } },
} as unknown as CierreCaja;

describe('CierreCajaService', () => {
  let delDia: jest.Mock;
  let guardar: jest.Mock;
  let anterior: jest.Mock;
  let porId: jest.Mock;
  let pagos: {
    tomarCobrosSinCierre: jest.Mock;
    asignarCierre: jest.Mock;
    delCierre: jest.Mock;
    onlineEntre: jest.Mock;
  };
  let ventas: { conDetalles: jest.Mock };
  let pdf: { cierreDeCaja: jest.Mock };
  let servicio: CierreCajaService;

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(AHORA);
    delDia = jest.fn().mockResolvedValue(null);
    guardar = jest.fn((c: object) => Promise.resolve({ id: 'c1', ...c }));
    anterior = jest.fn().mockResolvedValue(null);
    porId = jest.fn().mockResolvedValue(null);
    const repositorio = {
      findOne: delDia,
      create: (c: object) => c,
      save: guardar,
    };
    const manager = { getRepository: () => repositorio };
    pagos = {
      tomarCobrosSinCierre: jest.fn().mockResolvedValue([]),
      asignarCierre: jest.fn().mockResolvedValue(undefined),
      delCierre: jest.fn().mockResolvedValue([]),
      onlineEntre: jest.fn().mockResolvedValue([]),
    };
    ventas = { conDetalles: jest.fn().mockResolvedValue([]) };
    pdf = { cierreDeCaja: jest.fn().mockResolvedValue(Buffer.from('%PDF-')) };
    servicio = new CierreCajaService(
      {
        transaction: (trabajo: (m: unknown) => unknown) => trabajo(manager),
      } as unknown as DataSource,
      {
        manager,
        // El mismo método sirve para "por id" y para "el cierre anterior".
        findOne: (opciones: { where: { id?: string } }) =>
          opciones.where.id ? porId() : anterior(),
      } as unknown as Repository<CierreCaja>,
      pagos as unknown as PagosService,
      ventas as unknown as VentasService,
      pdf as unknown as PdfService,
    );
  });

  afterEach(() => jest.useRealTimers());

  describe('hoy', () => {
    it('sin cobros muestra la caja abierta en cero', async () => {
      const estado = await servicio.hoy();

      expect(estado).toMatchObject({
        cerrado: false,
        resumen: { desde: null, cantidadCobros: 0, totalGeneral: 0 },
      });
      expect(pagos.onlineEntre).toHaveBeenCalledWith(null, AHORA);
    });

    it('no cuenta las ventas anuladas y avisa desde qué día quedó sin cerrar', async () => {
      pagos.tomarCobrosSinCierre.mockResolvedValue([
        cobro({
          id: 'viejo',
          fechaHora: new Date('2026-11-18T10:00:00-03:00'),
        }),
        cobro({ id: 'anulada', venta: { id: 'v2', estado: 'Anulada' } }),
        cobro({
          id: 'sena',
          monto: 500,
          tipo: 'Seña',
          venta: null,
          medioPago: { nombre: 'QR' },
        }),
      ]);
      anterior.mockResolvedValue({ fecha: '2026-11-17', hora: '20:30:00' });
      pagos.onlineEntre.mockResolvedValue([{ monto: 300 }, { monto: 200 }]);

      const estado = await servicio.hoy();

      expect(estado).toMatchObject({
        cerrado: false,
        resumen: {
          desde: '2026-11-18',
          cantidadCobros: 2,
          totalEfectivo: 1000,
          totalQR: 500,
          totalOnline: 500,
        },
      });
      expect(ventas.conDetalles).toHaveBeenCalledWith(
        ['v1'],
        expect.anything(),
      );
      expect(pagos.onlineEntre).toHaveBeenCalledWith(
        new Date('2026-11-17T20:30:00-03:00'),
        AHORA,
      );
    });

    it('si ya se cerró, muestra el cierre registrado con sus totales', async () => {
      delDia.mockResolvedValue(cierreGuardado);

      await expect(servicio.hoy()).resolves.toMatchObject({
        cerrado: true,
        cierre: {
          id: 'c1',
          hora: '21:00',
          realizadoPor: 'Vanesa Gamón',
          totalEfectivo: 900,
          totalDescuentos: 50,
        },
      });
    });
  });

  describe('confirmar', () => {
    it('guarda los totales y marca los cobros con el cierre', async () => {
      pagos.tomarCobrosSinCierre.mockResolvedValue([cobro()]);
      delDia.mockResolvedValueOnce(null).mockResolvedValueOnce(cierreGuardado);

      const cierre = await servicio.confirmar('u1');

      expect(guardar).toHaveBeenCalledWith(
        expect.objectContaining({
          fecha: HOY,
          totalEfectivo: 1000,
          usuario: { id: 'u1' },
        }),
      );
      expect(pagos.asignarCierre).toHaveBeenCalledWith(
        expect.anything(),
        ['p1'],
        'c1',
      );
      expect(cierre.id).toBe('c1');
    });

    it('no deja cerrar dos veces el mismo día', async () => {
      delDia.mockResolvedValue(cierreGuardado);

      await expect(servicio.confirmar('u1')).rejects.toMatchObject({
        mensaje: 'El cierre de caja de hoy ya fue registrado.',
      });
      expect(guardar).not.toHaveBeenCalled();
    });
  });

  describe('pdfDelCierre', () => {
    it('avisa si el cierre no existe', async () => {
      await expect(servicio.pdfDelCierre('x')).rejects.toMatchObject({
        mensaje: 'No encontramos ese cierre de caja.',
      });
    });

    it('arma el PDF con la fecha escrita en castellano', async () => {
      porId.mockResolvedValue(cierreGuardado);

      const { nombre } = await servicio.pdfDelCierre('c1');

      expect(nombre).toBe('cierre-de-caja-2026-11-20.pdf');
      expect(pdf.cierreDeCaja).toHaveBeenCalledWith(
        expect.objectContaining({ fecha: formatearFecha(HOY), desde: null }),
      );
    });

    it('indica desde qué día incluye cobros', async () => {
      porId.mockResolvedValue(cierreGuardado);
      pagos.delCierre.mockResolvedValue([
        cobro({ fechaHora: new Date('2026-11-18T10:00:00-03:00') }),
      ]);

      await servicio.pdfDelCierre('c1');

      expect(pdf.cierreDeCaja).toHaveBeenCalledWith(
        expect.objectContaining({ desde: formatearFecha('2026-11-18') }),
      );
    });
  });
});
