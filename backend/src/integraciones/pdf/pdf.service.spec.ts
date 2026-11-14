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
});
