import { DocumentoPdf } from './pdf.plantilla';
import { PdfService, type DatosPdfReporte } from './pdf.service';

jest.mock('node:fs', () => {
  const real = jest.requireActual<typeof import('node:fs')>('node:fs');
  return {
    ...real,
    // Sin el logo, el encabezado se dibuja igual.
    existsSync: (ruta: string) =>
      !ruta.endsWith('logo.png') && real.existsSync(ruta),
  };
});

const esPdf = (pdf: Buffer) =>
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');

const reporte = (cambios: Partial<DatosPdfReporte> = {}): DatosPdfReporte => ({
  titulo: 'Reporte',
  filtros: ['Sin etiqueta', 'Período: este mes'],
  indicadores: [],
  secciones: [],
  columnasDetalle: ['Uno'],
  detalle: [],
  totalGeneral: { texto: 'TOTAL' },
  sinDatos: 'No hay datos.',
  ...cambios,
});

describe('PdfService: variantes', () => {
  const servicio = new PdfService();

  it('un cierre sin movimientos que incluye días anteriores', async () => {
    esPdf(
      await servicio.cierreDeCaja({
        fecha: 'hoy',
        hora: '20:00',
        realizadoPor: 'Vanesa',
        desde: 'lunes',
        totalEfectivo: 0,
        totalTransferencia: 0,
        totalQR: 0,
        totalDescuentos: 0,
        totalGeneral: 0,
        conceptos: [],
        totalOnline: 0,
      }),
    );
  });

  it('una solicitud a un proveedor sin contacto', async () => {
    esPdf(
      await servicio.solicitudCotizacion({
        numeroSdc: 1,
        fechaHora: 'hoy',
        proveedor: { nombre: 'Molino', contacto: null },
        items: [],
      }),
    );
  });

  it('un reporte sin detalle ni resúmenes', async () => {
    esPdf(await servicio.reporte(reporte()));
  });

  it('un reporte sin columna de monto y con secciones', async () => {
    const grupo = {
      titulo: 'Grupo',
      filas: [{ columnas: ['a', '', 'c'] }],
      subtotal: { texto: 'Subtotal' },
    };
    const secciones = [
      { titulo: 'Con filas', filas: [{ etiqueta: 'A', valor: '1' }] },
      { titulo: 'Sin filas', filas: [] },
    ];

    esPdf(
      await servicio.reporte(
        reporte({
          secciones,
          columnasDetalle: ['Uno', 'Dos', 'Tres'],
          proporcionesDetalle: [0.4, 0.3, 0.3],
          conMonto: false,
          detalle: [grupo],
        }),
      ),
    );
    esPdf(
      await servicio.reporte(
        reporte({ columnasDetalle: ['Uno', 'Dos', 'Tres'], detalle: [grupo] }),
      ),
    );
  });

  it('la hoja pasa de página sola y admite datos vacíos', async () => {
    const documento = new DocumentoPdf({ titulo: 'Prueba', datosClave: [] });

    documento.banda([]);
    documento.banda([{ etiqueta: 'Vacío', valor: '' }]);
    documento.espacio(2000);
    documento.asegurarEspacio(10);
    documento.parrafo('Un texto');

    esPdf(await documento.terminar());
  });
});
