import { PdfService } from './pdf.service';

describe('PdfService', () => {
  it('genera el PDF del cierre de caja', async () => {
    const pdf = await new PdfService().cierreDeCaja({
      fecha: 'jueves, 12 de noviembre de 2026',
      hora: '20:15',
      realizadoPor: 'Vanesa Gamón',
      desde: null,
      totalEfectivo: 15000,
      totalTransferencia: 5000,
      totalQR: 0,
      totalDescuentos: 1000,
      totalGeneral: 20000,
      conceptos: [{ nombre: 'Ventas de vidriera', cantidad: 3, monto: 20000 }],
      totalOnline: 8000,
    });
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(500);
  });

  it('genera el PDF de una solicitud de cotización', async () => {
    const pdf = await new PdfService().solicitudCotizacion({
      numeroSdc: 7,
      fechaHora: '13/11/2026 10:30',
      direccionDelNegocio: 'SweetVG, Eldorado, Misiones',
      proveedor: { nombre: 'Distribuidora de prueba', contacto: 'Ana' },
      items: [
        { insumo: 'Harina 0000', cantidad: 85, unidad: 'kg' },
        { insumo: 'Esencia de vainilla', cantidad: 0.5, unidad: 'l' },
      ],
    });
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(500);
  });

  it('genera un reporte con corte de control en varias páginas', async () => {
    const filas = Array.from({ length: 80 }, (_, i) => ({
      columnas: [`Venta N° ${i + 1}`, '10:00', 'Consumidor final', 'Efectivo'],
      monto: 1000,
    }));
    const pdf = await new PdfService().reporte({
      titulo: 'Reporte de ventas',
      filtros: ['Período: 01/11/2026 al 30/11/2026'],
      indicadores: [{ etiqueta: 'Total recaudado', valor: '$ 80.000,00' }],
      secciones: [{ titulo: 'Por canal', filas: [] }],
      columnasDetalle: ['Comprobante', 'Hora', 'Cliente', 'Medio de pago'],
      detalle: [
        {
          titulo: 'Canal: Mostrador',
          subgrupos: [
            {
              titulo: 'Día 03/11/2026',
              filas,
              subtotal: { texto: 'Subtotal del día', monto: 80000 },
            },
          ],
          subtotal: { texto: 'Subtotal Mostrador', monto: 80000 },
        },
      ],
      totalGeneral: { texto: 'TOTAL GENERAL', monto: 80000 },
      sinDatos: 'Sin registros para el período seleccionado.',
    });
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    const paginas = /\/Count (\d+)/.exec(pdf.toString('latin1'));
    expect(Number(paginas?.[1])).toBeGreaterThan(2);
  });
});
