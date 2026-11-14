import { existsSync } from 'node:fs';
import { join } from 'node:path';
import PDFDocument from 'pdfkit';
import { fechaLocalISO, horaLocal } from '../../common/utils/fechas';
import { DATOS_DEL_NEGOCIO } from '../../config/negocio';

/**
 * Diseño común de todos los PDF del sistema: encabezado con el logo y los datos del negocio,
 * banda de datos, títulos de sección, tablas, viñetas, firmas y pie con el número de página.
 * Los colores salen de la paleta de la marca y están todos acá.
 */
export const COLORES = {
  verdeOscuro: '#103523',
  verdeMusgo: '#809658',
  beige: '#EBE8C9',
  rosado: '#C89083',
  verdeNoche: '#105260',
  /** Café oscuro de la paleta: el color del texto. */
  texto: '#4B3D1A',
  suave: '#6B6250',
  linea: '#DDD9C0',
  grupo: '#E3E8D6',
  blanco: '#FFFFFF',
} as const;

const MARGEN = 42;
const MARGEN_ARRIBA = 44;
/** Lo que se reserva abajo para el pie de página. */
const MARGEN_ABAJO = 58;
const RUTA_LOGO = join(__dirname, 'recursos', 'logo.png');

export interface DatoEtiquetado {
  etiqueta: string;
  valor: string;
}

export interface ColumnaTabla {
  titulo: string;
  /** Parte del ancho útil que ocupa (las de una tabla suman 1). */
  proporcion: number;
  alinear?: 'left' | 'right' | 'center';
}

export type TipoFila = 'normal' | 'grupo' | 'subgrupo' | 'subtotal' | 'total';

export interface FilaTabla {
  celdas: string[];
  tipo?: TipoFila;
  /**
   * Una fila de grupo o de subtotal: la primera celda ocupa todas las columnas menos la última
   * (si hay una segunda celda) o todas (si no la hay).
   */
  combinada?: boolean;
  /** Corrimiento a la derecha de la primera celda, para los subgrupos. */
  sangria?: number;
}

export interface Encabezado {
  /** Se muestra en mayúsculas, a la derecha. */
  titulo: string;
  /** Los datos clave debajo del título: número, fecha, quién lo emitió. */
  datosClave: DatoEtiquetado[];
}

/** Un documento en construcción, con las piezas del diseño común. */
export class DocumentoPdf {
  readonly doc: PDFKit.PDFDocument;
  private y = MARGEN_ARRIBA;
  private readonly archivo: Promise<Buffer>;

  constructor(private readonly encabezado: Encabezado) {
    this.doc = new PDFDocument({
      size: 'A4',
      bufferPages: true,
      margins: {
        top: MARGEN_ARRIBA,
        bottom: MARGEN_ABAJO,
        left: MARGEN,
        right: MARGEN,
      },
      info: { Title: `${DATOS_DEL_NEGOCIO.nombre} — ${encabezado.titulo}` },
    });
    const partes: Buffer[] = [];
    this.archivo = new Promise<Buffer>((resolve, reject) => {
      this.doc.on('data', (parte: Buffer) => partes.push(parte));
      this.doc.on('end', () => resolve(Buffer.concat(partes)));
      this.doc.on('error', reject);
    });
    this.dibujarEncabezado();
  }

  private get ancho(): number {
    return this.doc.page.width - MARGEN * 2;
  }

  private get limite(): number {
    return this.doc.page.height - MARGEN_ABAJO;
  }

  /** Si lo que sigue no entra en la hoja, pasa a la siguiente. */
  asegurarEspacio(alto: number): void {
    if (this.y + alto > this.limite) this.nuevaPagina();
  }

  nuevaPagina(): void {
    this.doc.addPage();
    this.y = MARGEN_ARRIBA;
  }

  espacio(alto: number): void {
    this.y += alto;
  }

  private dibujarEncabezado(): void {
    const { doc } = this;
    const arriba = 36;
    let izquierda = MARGEN;
    if (existsSync(RUTA_LOGO)) {
      doc.image(RUTA_LOGO, MARGEN, arriba, { height: 48 });
      izquierda = MARGEN + 156;
    }
    const anchoNegocio = 190;
    doc
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .fillColor(COLORES.verdeOscuro)
      .text(
        `${DATOS_DEL_NEGOCIO.nombre.toUpperCase()} · ${DATOS_DEL_NEGOCIO.rubro}`,
        izquierda,
        arriba,
        { width: anchoNegocio },
      );
    let yNegocio = doc.y + 2;
    for (const [etiqueta, valor] of [
      ['Dirección', DATOS_DEL_NEGOCIO.direccion],
      ['Teléfono', DATOS_DEL_NEGOCIO.telefono],
      ['Correo', DATOS_DEL_NEGOCIO.email],
    ]) {
      doc
        .font('Helvetica-Bold')
        .fontSize(8)
        .fillColor(COLORES.texto)
        .text(`${etiqueta}: `, izquierda, yNegocio, {
          width: anchoNegocio,
          continued: true,
        })
        .font('Helvetica')
        .fillColor(COLORES.suave)
        .text(valor);
      yNegocio = doc.y + 1;
    }

    const anchoTitulo = 200;
    const xTitulo = this.doc.page.width - MARGEN - anchoTitulo;
    doc
      .font('Helvetica-Bold')
      .fontSize(15)
      .fillColor(COLORES.verdeOscuro)
      .text(this.encabezado.titulo.toUpperCase(), xTitulo, arriba, {
        width: anchoTitulo,
        align: 'right',
      });
    let yTitulo = doc.y + 3;
    for (const dato of this.encabezado.datosClave) {
      doc
        .font('Helvetica')
        .fontSize(7)
        .fillColor(COLORES.suave)
        .text(dato.etiqueta.toUpperCase(), xTitulo, yTitulo, {
          width: anchoTitulo,
          align: 'right',
        });
      doc
        .font('Helvetica-Bold')
        .fontSize(9)
        .fillColor(COLORES.texto)
        .text(dato.valor, xTitulo, doc.y, {
          width: anchoTitulo,
          align: 'right',
        });
      yTitulo = doc.y + 2;
    }

    this.y = Math.max(yNegocio, yTitulo, arriba + 52) + 8;
    doc
      .moveTo(MARGEN, this.y)
      .lineTo(this.doc.page.width - MARGEN, this.y)
      .lineWidth(2)
      .strokeColor(COLORES.verdeOscuro)
      .stroke();
    doc
      .moveTo(MARGEN, this.y + 3)
      .lineTo(this.doc.page.width - MARGEN, this.y + 3)
      .lineWidth(0.8)
      .strokeColor(COLORES.rosado)
      .stroke();
    this.y += 16;
  }

  /** Franja de fondo suave con datos: etiqueta chica arriba y valor en negrita abajo. */
  banda(datos: DatoEtiquetado[], porFila = 3): void {
    if (datos.length === 0) return;
    const { doc } = this;
    const anchoCelda = this.ancho / porFila;
    for (let i = 0; i < datos.length; i += porFila) {
      const fila = datos.slice(i, i + porFila);
      doc.font('Helvetica-Bold').fontSize(9.5);
      const altoValores = Math.max(
        ...fila.map((d) =>
          doc.heightOfString(d.valor || '—', { width: anchoCelda - 16 }),
        ),
      );
      const alto = altoValores + 24;
      this.asegurarEspacio(alto);
      doc.rect(MARGEN, this.y, this.ancho, alto).fill(COLORES.beige);
      fila.forEach((dato, j) => {
        const x = MARGEN + j * anchoCelda + 8;
        doc
          .font('Helvetica')
          .fontSize(7)
          .fillColor(COLORES.suave)
          .text(dato.etiqueta.toUpperCase(), x, this.y + 7, {
            width: anchoCelda - 16,
          });
        doc
          .font('Helvetica-Bold')
          .fontSize(9.5)
          .fillColor(COLORES.texto)
          .text(dato.valor || '—', x, this.y + 17, {
            width: anchoCelda - 16,
          });
      });
      this.y += alto + 4;
    }
    this.y += 8;
  }

  tituloDeSeccion(texto: string): void {
    this.asegurarEspacio(46);
    this.y += 6;
    this.doc
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .fillColor(COLORES.verdeNoche)
      .text(texto.toUpperCase(), MARGEN, this.y, { width: this.ancho });
    this.y = this.doc.y + 6;
  }

  /** Un texto corriente, por ejemplo cuando una sección no tiene datos. */
  parrafo(texto: string): void {
    this.doc.font('Helvetica').fontSize(9);
    const alto = this.doc.heightOfString(texto, { width: this.ancho });
    this.asegurarEspacio(alto + 6);
    this.doc
      .fillColor(COLORES.suave)
      .text(texto, MARGEN, this.y, { width: this.ancho });
    this.y += alto + 10;
  }

  /** Tabla con encabezado oscuro; si pasa a otra hoja, repite el encabezado. */
  tabla(columnas: ColumnaTabla[], filas: FilaTabla[]): void {
    const anchos = columnas.map((c) => c.proporcion * this.ancho);
    const xs = anchos.map((_, i) =>
      anchos.slice(0, i).reduce((suma, a) => suma + a, MARGEN),
    );
    this.asegurarEspacio(48);
    this.encabezadoDeTabla(columnas, anchos, xs);
    for (const fila of filas) this.filaDeTabla(fila, columnas, anchos, xs);
    this.y += 12;
  }

  private encabezadoDeTabla(
    columnas: ColumnaTabla[],
    anchos: number[],
    xs: number[],
  ): void {
    const alto = 20;
    this.doc.rect(MARGEN, this.y, this.ancho, alto).fill(COLORES.verdeOscuro);
    this.doc.font('Helvetica-Bold').fontSize(8).fillColor(COLORES.blanco);
    columnas.forEach((columna, i) => {
      this.doc.text(columna.titulo.toUpperCase(), xs[i] + 6, this.y + 6.5, {
        width: anchos[i] - 12,
        align: columna.alinear ?? 'left',
        lineBreak: false,
        ellipsis: true,
      });
    });
    this.y += alto;
  }

  private filaDeTabla(
    fila: FilaTabla,
    columnas: ColumnaTabla[],
    anchos: number[],
    xs: number[],
  ): void {
    const { doc } = this;
    const tipo = fila.tipo ?? 'normal';
    const negrita = tipo !== 'normal';
    const tamano = tipo === 'total' ? 9.5 : 8.5;
    // Qué columnas ocupa cada celda: [desde, hasta] (ambas incluidas).
    const tramos: [number, number][] = fila.combinada
      ? fila.celdas.length > 1
        ? [
            [0, columnas.length - 2],
            [columnas.length - 1, columnas.length - 1],
          ]
        : [[0, columnas.length - 1]]
      : fila.celdas.map((_, i) => [i, i]);
    const sangria = fila.sangria ?? 0;
    const anchoDe = ([desde, hasta]: [number, number]) =>
      anchos.slice(desde, hasta + 1).reduce((s, a) => s + a, 0);

    doc.font(negrita ? 'Helvetica-Bold' : 'Helvetica').fontSize(tamano);
    const alto =
      Math.max(
        ...fila.celdas.map((celda, i) =>
          doc.heightOfString(celda || ' ', {
            width: anchoDe(tramos[i]) - 12 - (i === 0 ? sangria : 0),
          }),
        ),
      ) + 10;

    if (this.y + alto > this.limite) {
      this.nuevaPagina();
      this.encabezadoDeTabla(columnas, anchos, xs);
    }
    const fondo: Partial<Record<TipoFila, string>> = {
      grupo: COLORES.grupo,
      subtotal: COLORES.beige,
      total: COLORES.verdeOscuro,
    };
    if (fondo[tipo]) {
      doc.rect(MARGEN, this.y, this.ancho, alto).fill(fondo[tipo]);
    }
    doc
      .font(negrita ? 'Helvetica-Bold' : 'Helvetica')
      .fontSize(tamano)
      .fillColor(
        tipo === 'total'
          ? COLORES.blanco
          : tipo === 'subgrupo'
            ? COLORES.verdeNoche
            : COLORES.texto,
      );
    fila.celdas.forEach((celda, i) => {
      const [desde] = tramos[i];
      const corrimiento = i === 0 ? sangria : 0;
      const alinear =
        fila.combinada && i === 0
          ? 'left'
          : (columnas[desde].alinear ?? 'left');
      doc.text(celda, xs[desde] + 6 + corrimiento, this.y + 5, {
        width: anchoDe(tramos[i]) - 12 - corrimiento,
        align: alinear,
      });
    });
    this.y += alto;
    doc
      .moveTo(MARGEN, this.y)
      .lineTo(MARGEN + this.ancho, this.y)
      .lineWidth(0.5)
      .strokeColor(COLORES.linea)
      .stroke();
  }

  /** Aclaraciones con viñeta. */
  vinetas(textos: string[]): void {
    const { doc } = this;
    for (const texto of textos) {
      doc.font('Helvetica').fontSize(8.5);
      const alto = doc.heightOfString(texto, { width: this.ancho - 14 });
      this.asegurarEspacio(alto + 4);
      doc
        .circle(MARGEN + 3, this.y + 4.5, 1.8)
        .fill(COLORES.rosado)
        .fillColor(COLORES.suave)
        .text(texto, MARGEN + 12, this.y, { width: this.ancho - 14 });
      this.y += alto + 4;
    }
    this.y += 6;
  }

  /** Líneas de firma, una al lado de la otra, con su aclaración debajo. */
  firmas(firmas: { titulo: string; aclaracion?: string }[]): void {
    const { doc } = this;
    this.asegurarEspacio(110);
    this.y += 60;
    const anchoCelda = this.ancho / firmas.length;
    firmas.forEach((firma, i) => {
      const x = MARGEN + i * anchoCelda + 20;
      const ancho = anchoCelda - 40;
      doc
        .moveTo(x, this.y)
        .lineTo(x + ancho, this.y)
        .lineWidth(0.8)
        .strokeColor(COLORES.texto)
        .stroke();
      doc
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .fillColor(COLORES.texto)
        .text(firma.titulo, x, this.y + 6, { width: ancho, align: 'center' });
      if (firma.aclaracion) {
        doc
          .font('Helvetica')
          .fillColor(COLORES.suave)
          .text(firma.aclaracion, x, doc.y + 1, {
            width: ancho,
            align: 'center',
          });
      }
    });
    this.y += 40;
  }

  /** Pone el pie (y el título chico en las hojas siguientes) y devuelve el archivo. */
  terminar(): Promise<Buffer> {
    const { doc } = this;
    const emitido = `Emitido el ${fechaLocalISO().split('-').reverse().join('/')} a las ${horaLocal().slice(0, 5)}`;
    const { start, count } = doc.bufferedPageRange();
    for (let i = start; i < start + count; i++) {
      doc.switchToPage(i);
      // Sin margen inferior mientras se dibuja el pie, para que pdfkit no agregue una hoja.
      doc.page.margins.bottom = 0;
      const yPie = doc.page.height - 40;
      doc
        .moveTo(MARGEN, yPie - 8)
        .lineTo(doc.page.width - MARGEN, yPie - 8)
        .lineWidth(0.5)
        .strokeColor(COLORES.verdeMusgo)
        .stroke();
      doc.font('Helvetica').fontSize(7.5).fillColor(COLORES.suave);
      doc.text(emitido, MARGEN, yPie, { width: this.ancho, lineBreak: false });
      doc.text(
        `${DATOS_DEL_NEGOCIO.nombre} · Sistema de gestión`,
        MARGEN,
        yPie,
        { width: this.ancho, align: 'center', lineBreak: false },
      );
      doc.text(`Página ${i - start + 1} de ${count}`, MARGEN, yPie, {
        width: this.ancho,
        align: 'right',
        lineBreak: false,
      });
      if (i > start) {
        doc
          .font('Helvetica-Bold')
          .fontSize(7.5)
          .fillColor(COLORES.verdeNoche)
          .text(
            `${DATOS_DEL_NEGOCIO.nombre.toUpperCase()} · ${this.encabezado.titulo.toUpperCase()}`,
            MARGEN,
            24,
            { width: this.ancho, lineBreak: false },
          );
      }
    }
    doc.end();
    return this.archivo;
  }
}
