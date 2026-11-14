import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { formatearMonto } from '../../common/utils/dinero';

/** Lo que muestra el comprobante del cierre de caja. Los montos ya vienen calculados. */
export interface DatosPdfCierre {
  /** Por ejemplo, "jueves, 12 de noviembre de 2026". */
  fecha: string;
  /** `HH:mm`. */
  hora: string;
  realizadoPor: string;
  /** Desde qué día abarca, si incluye cobros de días anteriores sin cerrar. */
  desde: string | null;
  totalEfectivo: number;
  totalTransferencia: number;
  totalQR: number;
  totalDescuentos: number;
  totalGeneral: number;
  conceptos: { nombre: string; cantidad: number; monto: number }[];
  /** Lo cobrado online en el mismo período: se informa, no integra el cierre. */
  totalOnline: number;
}

/** Lo que muestra el PDF de una solicitud de cotización (MI-02). */
export interface DatosPdfSolicitudCotizacion {
  numeroSdc: number;
  /** Por ejemplo, "13/11/2026 10:30". */
  fechaHora: string;
  /** Los datos del negocio que pide la cotización. */
  direccionDelNegocio: string;
  proveedor: { nombre: string; contacto: string | null };
  items: { insumo: string; cantidad: number; unidad: string }[];
}

const MARGEN = 56;
const COLOR_TEXTO = '#2b2420';
const COLOR_SUAVE = '#6b5f57';

/** Genera los PDF del sistema. Ningún módulo de negocio usa pdfkit directamente. */
@Injectable()
export class PdfService {
  cierreDeCaja(datos: DatosPdfCierre): Promise<Buffer> {
    return generar((doc) => {
      doc
        .fillColor(COLOR_TEXTO)
        .font('Helvetica-Bold')
        .fontSize(20)
        .text('SweetVG — Cierre de caja');
      doc
        .moveDown(0.3)
        .font('Helvetica')
        .fontSize(11)
        .fillColor(COLOR_SUAVE)
        .text(`${datos.fecha}, ${datos.hora} h`)
        .text(`Realizado por: ${datos.realizadoPor}`);
      if (datos.desde) {
        doc.text(`Incluye cobros sin cerrar desde el ${datos.desde}.`);
      }

      titulo(doc, 'Por medio de pago');
      fila(doc, 'Efectivo', datos.totalEfectivo);
      fila(doc, 'Transferencia', datos.totalTransferencia);
      fila(doc, 'QR', datos.totalQR);
      linea(doc);
      fila(doc, 'Total cobrado', datos.totalGeneral, true);

      titulo(doc, 'Por concepto');
      if (datos.conceptos.length === 0) {
        doc
          .font('Helvetica')
          .fontSize(11)
          .fillColor(COLOR_SUAVE)
          .text('No se registraron movimientos.');
      }
      for (const concepto of datos.conceptos) {
        fila(doc, `${concepto.nombre} (${concepto.cantidad})`, concepto.monto);
      }

      titulo(doc, 'Otros datos');
      fila(doc, 'Descuentos aplicados en ventas', datos.totalDescuentos);
      fila(doc, 'Cobrado online (billetera virtual)', datos.totalOnline);
      doc
        .moveDown(0.5)
        .font('Helvetica')
        .fontSize(9)
        .fillColor(COLOR_SUAVE)
        .text(
          'Lo cobrado online se informa como referencia: no forma parte del cierre de caja.',
        );
    });
  }

  solicitudCotizacion(datos: DatosPdfSolicitudCotizacion): Promise<Buffer> {
    return generar((doc) => {
      doc
        .fillColor(COLOR_TEXTO)
        .font('Helvetica-Bold')
        .fontSize(20)
        .text('SweetVG — Solicitud de cotización');
      doc
        .moveDown(0.3)
        .font('Helvetica')
        .fontSize(11)
        .fillColor(COLOR_SUAVE)
        .text(`N° ${datos.numeroSdc} · ${datos.fechaHora} h`)
        .text(datos.direccionDelNegocio);

      titulo(doc, 'Para');
      doc
        .font('Helvetica')
        .fontSize(11)
        .fillColor(COLOR_TEXTO)
        .text(datos.proveedor.nombre);
      if (datos.proveedor.contacto) {
        doc
          .fillColor(COLOR_SUAVE)
          .text(`Atención: ${datos.proveedor.contacto}`);
      }

      titulo(doc, 'Insumos a cotizar');
      const ancho = doc.page.width - MARGEN * 2;
      for (const item of datos.items) {
        const y = doc.y;
        doc
          .font('Helvetica')
          .fontSize(11)
          .fillColor(COLOR_TEXTO)
          .text(item.insumo, MARGEN, y, { width: ancho * 0.65 })
          .text(formatearCantidad(item.cantidad, item.unidad), MARGEN, y, {
            width: ancho,
            align: 'right',
          })
          .moveDown(0.2);
      }
      linea(doc);
      doc
        .moveDown(0.5)
        .font('Helvetica')
        .fontSize(10)
        .fillColor(COLOR_SUAVE)
        .text(
          'Las cantidades son las que necesitamos para reponer nuestro stock. Les pedimos que nos ' +
            'envíen el precio unitario de cada insumo y el plazo de entrega. Quedamos atentos a su respuesta.',
          MARGEN,
          doc.y,
          { width: ancho },
        );
    });
  }
}

/** Cantidad con coma decimal y hasta tres decimales: "12,5 kg". */
function formatearCantidad(cantidad: number, unidad: string): string {
  return `${cantidad.toLocaleString('es-AR', { maximumFractionDigits: 3 })} ${unidad}`;
}

function generar(dibujar: (doc: PDFKit.PDFDocument) => void): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: MARGEN });
    const partes: Buffer[] = [];
    doc.on('data', (parte: Buffer) => partes.push(parte));
    doc.on('end', () => resolve(Buffer.concat(partes)));
    doc.on('error', reject);
    dibujar(doc);
    doc.end();
  });
}

function titulo(doc: PDFKit.PDFDocument, texto: string): void {
  doc
    .moveDown(1.2)
    .font('Helvetica-Bold')
    .fontSize(13)
    .fillColor(COLOR_TEXTO)
    .text(texto)
    .moveDown(0.3);
}

function fila(
  doc: PDFKit.PDFDocument,
  etiqueta: string,
  monto: number,
  destacada = false,
): void {
  const y = doc.y;
  const ancho = doc.page.width - MARGEN * 2;
  doc
    .font(destacada ? 'Helvetica-Bold' : 'Helvetica')
    .fontSize(destacada ? 12 : 11)
    .fillColor(COLOR_TEXTO)
    .text(etiqueta, MARGEN, y, { width: ancho * 0.65 })
    .text(formatearMonto(monto), MARGEN, y, { width: ancho, align: 'right' })
    .moveDown(0.2);
}

function linea(doc: PDFKit.PDFDocument): void {
  doc
    .moveTo(MARGEN, doc.y)
    .lineTo(doc.page.width - MARGEN, doc.y)
    .strokeColor('#d9cfc7')
    .stroke()
    .moveDown(0.3);
}
