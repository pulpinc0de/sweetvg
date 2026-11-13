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
});
