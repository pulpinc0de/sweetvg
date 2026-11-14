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

/** Un renglón del detalle de un reporte con corte de control. */
export interface FilaPdfDetalle {
  columnas: string[];
  /** Sin monto en los reportes que no manejan importes (por ejemplo, el de stock). */
  monto?: number;
}

/** Un nivel de corte: su título, sus filas o subgrupos, y el subtotal que lo cierra. */
export interface GrupoPdf {
  titulo: string;
  filas?: FilaPdfDetalle[];
  subgrupos?: GrupoPdf[];
  /** Por ejemplo, "Subtotal del día: 2 ventas". */
  subtotal: { texto: string; monto?: number };
}

/** Un reporte con encabezado, indicadores, secciones y detalle con corte de control. */
export interface DatosPdfReporte {
  titulo: string;
  /** Los filtros aplicados, uno por línea: "Período: 01/11/2026 al 30/11/2026". */
  filtros: string[];
  indicadores: { etiqueta: string; valor: string }[];
  /** Tablas cortas (por ejemplo, los más vendidos): cada fila con su texto y su valor. */
  secciones: { titulo: string; filas: { etiqueta: string; valor: string }[] }[];
  /** Títulos de las columnas del detalle (sin la del monto, que va siempre a la derecha). */
  columnasDetalle: string[];
  /**
   * Ancho de cada columna del detalle, en proporción del ancho útil. Por defecto, cuatro columnas
   * que dejan lugar al monto.
   */
  proporcionesDetalle?: number[];
  /** Si el detalle lleva la columna del monto. Por defecto, sí. */
  conMonto?: boolean;
  detalle: GrupoPdf[];
  totalGeneral: { texto: string; monto?: number };
  /** Se muestra si no hay detalle. */
  sinDatos: string;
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
  /**
   * Un reporte con corte de control: cada grupo lista sus filas (o sus subgrupos) y cierra con
   * su subtotal; al final va el total general.
   */
  reporte(datos: DatosPdfReporte): Promise<Buffer> {
    return generar((doc) => {
      doc
        .fillColor(COLOR_TEXTO)
        .font('Helvetica-Bold')
        .fontSize(18)
        .text(`SweetVG — ${datos.titulo}`);
      doc.moveDown(0.3).font('Helvetica').fontSize(10).fillColor(COLOR_SUAVE);
      for (const filtro of datos.filtros) doc.text(filtro);

      titulo(doc, 'Resumen');
      for (const indicador of datos.indicadores) {
        filaDeTexto(doc, indicador.etiqueta, indicador.valor);
      }
      for (const seccion of datos.secciones) {
        titulo(doc, seccion.titulo);
        if (seccion.filas.length === 0) filaDeTexto(doc, 'Sin datos', '');
        for (const f of seccion.filas) filaDeTexto(doc, f.etiqueta, f.valor);
      }

      // El detalle empieza en una hoja nueva solo si antes hubo tablas de resumen.
      if (datos.secciones.length > 0) doc.addPage();
      titulo(doc, 'Detalle');
      if (datos.detalle.length === 0) {
        doc
          .font('Helvetica')
          .fontSize(11)
          .fillColor(COLOR_SUAVE)
          .text(datos.sinDatos);
        return;
      }
      const tabla: TablaDetalle = {
        proporciones: datos.proporcionesDetalle ?? PROPORCIONES_DETALLE,
        conMonto: datos.conMonto ?? true,
      };
      encabezadoDetalle(doc, datos.columnasDetalle, tabla);
      for (const grupo of datos.detalle) dibujarGrupo(doc, grupo, 0, tabla);
      asegurarEspacio(doc, 40);
      linea(doc);
      fila(doc, datos.totalGeneral.texto, datos.totalGeneral.monto, true);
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
  monto: number | undefined,
  destacada = false,
): void {
  const y = doc.y;
  const ancho = doc.page.width - MARGEN * 2;
  doc
    .font(destacada ? 'Helvetica-Bold' : 'Helvetica')
    .fontSize(destacada ? 12 : 11)
    .fillColor(COLOR_TEXTO)
    .text(etiqueta, MARGEN, y, {
      width: monto === undefined ? ancho : ancho * 0.65,
    });
  if (monto !== undefined) {
    doc.text(formatearMonto(monto), MARGEN, y, {
      width: ancho,
      align: 'right',
    });
  }
  doc.moveDown(0.2);
}

function linea(doc: PDFKit.PDFDocument): void {
  doc
    .moveTo(MARGEN, doc.y)
    .lineTo(doc.page.width - MARGEN, doc.y)
    .strokeColor('#d9cfc7')
    .stroke()
    .moveDown(0.3);
}

/** Ancho de cada columna del detalle, en proporción del ancho útil (lo que sobra es del monto). */
const PROPORCIONES_DETALLE = [0.2, 0.1, 0.3, 0.2];

/** Cómo se reparten las columnas del detalle de un reporte. */
interface TablaDetalle {
  proporciones: number[];
  conMonto: boolean;
}

function asegurarEspacio(doc: PDFKit.PDFDocument, alto: number): void {
  if (doc.y + alto > doc.page.height - MARGEN) doc.addPage();
}

function filaDeTexto(
  doc: PDFKit.PDFDocument,
  etiqueta: string,
  valor: string,
): void {
  asegurarEspacio(doc, 18);
  const y = doc.y;
  const ancho = doc.page.width - MARGEN * 2;
  doc
    .font('Helvetica')
    .fontSize(10)
    .fillColor(COLOR_TEXTO)
    .text(etiqueta, MARGEN, y, { width: ancho * 0.7 })
    .text(valor, MARGEN, y, { width: ancho, align: 'right' })
    .moveDown(0.2);
}

function columnasDelDetalle(doc: PDFKit.PDFDocument, tabla: TablaDetalle) {
  const ancho = doc.page.width - MARGEN * 2;
  let x = MARGEN;
  return tabla.proporciones.map((proporcion) => {
    const columna = { x, ancho: ancho * proporcion };
    x += columna.ancho;
    return columna;
  });
}

function encabezadoDetalle(
  doc: PDFKit.PDFDocument,
  titulos: string[],
  tabla: TablaDetalle,
): void {
  const y = doc.y;
  const ancho = doc.page.width - MARGEN * 2;
  doc.font('Helvetica-Bold').fontSize(9).fillColor(COLOR_SUAVE);
  columnasDelDetalle(doc, tabla).forEach((columna, i) => {
    doc.text(titulos[i] ?? '', columna.x, y, { width: columna.ancho - 4 });
  });
  if (tabla.conMonto) {
    doc.text('Monto', MARGEN, y, { width: ancho, align: 'right' });
  }
  doc.moveDown(0.4);
}

function dibujarGrupo(
  doc: PDFKit.PDFDocument,
  grupo: GrupoPdf,
  nivel: number,
  tabla: TablaDetalle,
): void {
  asegurarEspacio(doc, 40);
  doc
    .moveDown(nivel === 0 ? 0.8 : 0.4)
    .font('Helvetica-Bold')
    .fontSize(nivel === 0 ? 12 : 10)
    .fillColor(COLOR_TEXTO)
    .text(grupo.titulo, MARGEN + nivel * 12, doc.y)
    .moveDown(0.2);

  const ancho = doc.page.width - MARGEN * 2;
  for (const f of grupo.filas ?? []) {
    asegurarEspacio(doc, 16);
    const y = doc.y;
    doc.font('Helvetica').fontSize(9).fillColor(COLOR_TEXTO);
    columnasDelDetalle(doc, tabla).forEach((columna, i) => {
      doc.text(f.columnas[i] ?? '', columna.x, y, {
        width: columna.ancho - 4,
        lineBreak: false,
        ellipsis: true,
      });
    });
    if (f.monto !== undefined) {
      doc.text(formatearMonto(f.monto), MARGEN, y, {
        width: ancho,
        align: 'right',
      });
    }
    doc.moveDown(0.15);
  }
  for (const subgrupo of grupo.subgrupos ?? []) {
    dibujarGrupo(doc, subgrupo, nivel + 1, tabla);
  }

  asegurarEspacio(doc, 18);
  const y = doc.y;
  const { texto, monto } = grupo.subtotal;
  doc
    .font('Helvetica-Bold')
    .fontSize(nivel === 0 ? 10 : 9)
    .fillColor(nivel === 0 ? COLOR_TEXTO : COLOR_SUAVE)
    .text(texto, MARGEN + nivel * 12, y, {
      width: monto === undefined ? ancho : ancho * 0.7,
    });
  if (monto !== undefined) {
    doc.text(formatearMonto(monto), MARGEN, y, {
      width: ancho,
      align: 'right',
    });
  }
  doc.moveDown(0.3);
}
