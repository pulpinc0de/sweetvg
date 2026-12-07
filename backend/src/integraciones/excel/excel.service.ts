import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { DATOS_DEL_NEGOCIO } from '../../config/negocio';

export interface ColumnaExcel {
  titulo: string;
  /** Ancho en caracteres. */
  ancho: number;
  /** Los montos se muestran como pesos y se pueden sumar en la planilla. */
  formato?: 'texto' | 'numero' | 'moneda';
}

export interface HojaExcel {
  nombre: string;
  columnas: ColumnaExcel[];
  filas: (string | number)[][];
  /** Agrega los filtros por columna en el encabezado, para ordenar y filtrar. */
  conFiltros?: boolean;
  /** El título del documento, sobre la tabla (si no se da, el nombre de la hoja). */
  titulo?: string;
  /** Líneas bajo el título: los filtros aplicados, el período, quién lo generó. */
  lineas?: string[];
}

const FORMATO_MONEDA = '"$" #,##0.00';
const FORMATO_ENTERO = '#,##0';
const FORMATO_DECIMAL = '#,##0.00';

/** La paleta de la marca, la misma de los PDF (ARGB). */
const COLORES = {
  verdeOscuro: 'FF103523',
  verdeMusgo: 'FF809658',
  beige: 'FFEBE8C9',
  /** Fondo suave de las filas alternadas. */
  crema: 'FFF7F5E8',
  /** Fondo de los subtotales y totales. */
  grupo: 'FFE3E8D6',
  texto: 'FF4B3D1A',
  suave: 'FF6B6250',
  linea: 'FFDDD9C0',
  blanco: 'FFFFFFFF',
} as const;

const RUTA_LOGO = join(__dirname, '..', 'pdf', 'recursos', 'logo.png');
/** Alto de las filas del logo (3 filas) y proporción del logo (900 x 300). */
const FILAS_DEL_LOGO = 3;
const ALTO_FILA_LOGO = 20;
const ALTO_LOGO_PX = 56;

const BORDE_SUAVE: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: COLORES.linea } },
  bottom: { style: 'thin', color: { argb: COLORES.linea } },
  left: { style: 'thin', color: { argb: COLORES.linea } },
  right: { style: 'thin', color: { argb: COLORES.linea } },
};

const esFilaVacia = (fila: (string | number)[]) =>
  fila.every((celda) => celda === '');

/** Una fila de subtotal o de total: se destaca igual que en los PDF. */
const esFilaDeTotal = (fila: (string | number)[]) =>
  typeof fila[0] === 'string' && /^(sub)?total\b/i.test(fila[0]);

function momento(fecha: Date): string {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${dos(fecha.getDate())}/${dos(fecha.getMonth() + 1)}/${fecha.getFullYear()} ${dos(fecha.getHours())}:${dos(fecha.getMinutes())}`;
}

/** Genera las planillas de Excel del sistema. Ningún módulo de negocio usa exceljs directamente. */
@Injectable()
export class ExcelService {
  async generar(hojas: HojaExcel[]): Promise<Buffer> {
    const libro = new ExcelJS.Workbook();
    libro.creator = 'SweetVG';
    libro.created = new Date();
    const logo = existsSync(RUTA_LOGO)
      ? libro.addImage({ filename: RUTA_LOGO, extension: 'png' })
      : null;
    for (const definicion of hojas) {
      this.agregarHoja(libro, definicion, logo);
    }
    return Buffer.from(await libro.xlsx.writeBuffer());
  }

  private agregarHoja(
    libro: ExcelJS.Workbook,
    definicion: HojaExcel,
    logo: number | null,
  ): void {
    const ultimaColumna = Math.max(definicion.columnas.length, 1);
    const hoja = libro.addWorksheet(definicion.nombre, {
      properties: { tabColor: { argb: COLORES.verdeMusgo } },
      views: [{ showGridLines: false }],
      pageSetup: {
        paperSize: 9,
        orientation: ultimaColumna > 6 ? 'landscape' : 'portrait',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
        margins: {
          left: 0.5,
          right: 0.5,
          top: 0.6,
          bottom: 0.7,
          header: 0.3,
          footer: 0.3,
        },
      },
      headerFooter: {
        oddFooter: `&L&8${DATOS_DEL_NEGOCIO.nombre}&R&8Página &P de &N`,
      },
    });
    definicion.columnas.forEach((columna, indice) => {
      hoja.getColumn(indice + 1).width = columna.ancho;
    });

    const combinar = (fila: number) => {
      if (ultimaColumna > 1) hoja.mergeCells(fila, 1, fila, ultimaColumna);
    };

    // Encabezado del documento: el logo, el título y las líneas de datos.
    for (let i = 1; i <= FILAS_DEL_LOGO; i++) {
      hoja.getRow(i).height = ALTO_FILA_LOGO;
    }
    if (logo !== null) {
      hoja.addImage(logo, {
        tl: { col: 0.1, row: 0.15 },
        ext: { width: ALTO_LOGO_PX * 3, height: ALTO_LOGO_PX },
      });
    }
    let fila = FILAS_DEL_LOGO + 1;
    const titulo = hoja.getCell(fila, 1);
    titulo.value = (definicion.titulo ?? definicion.nombre).toUpperCase();
    titulo.font = {
      name: 'Calibri',
      size: 16,
      bold: true,
      color: { argb: COLORES.verdeOscuro },
    };
    titulo.alignment = { vertical: 'middle' };
    hoja.getRow(fila).height = 28;
    combinar(fila);
    fila += 1;
    const lineas = [
      ...(definicion.lineas ?? []),
      `Generado el ${momento(new Date())}`,
    ];
    for (const linea of lineas) {
      const celda = hoja.getCell(fila, 1);
      celda.value = linea;
      celda.font = {
        name: 'Calibri',
        size: 10,
        color: { argb: COLORES.suave },
      };
      celda.alignment = { vertical: 'middle', wrapText: true };
      combinar(fila);
      fila += 1;
    }
    // Una línea verde separa el encabezado de la tabla.
    for (let columna = 1; columna <= ultimaColumna; columna++) {
      hoja.getCell(fila, columna).border = {
        top: { style: 'medium', color: { argb: COLORES.verdeMusgo } },
      };
    }
    hoja.getRow(fila).height = 8;
    fila += 1;

    // Encabezado de la tabla.
    const filaEncabezado = fila;
    const encabezado = hoja.getRow(filaEncabezado);
    definicion.columnas.forEach((columna, indice) => {
      const celda = encabezado.getCell(indice + 1);
      celda.value = columna.titulo;
      celda.font = {
        name: 'Calibri',
        size: 11,
        bold: true,
        color: { argb: COLORES.blanco },
      };
      celda.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: COLORES.verdeOscuro },
      };
      celda.alignment = {
        vertical: 'middle',
        horizontal:
          columna.formato && columna.formato !== 'texto' ? 'right' : 'left',
        wrapText: true,
      };
      celda.border = BORDE_SUAVE;
    });
    encabezado.height = 24;

    // Filas de datos.
    let ordenDeDatos = 0;
    for (const datos of definicion.filas) {
      fila += 1;
      const renglon = hoja.getRow(fila);
      if (esFilaVacia(datos)) {
        // Un renglón vacío separa bloques: sin bordes ni fondo.
        renglon.height = 10;
        ordenDeDatos = 0;
        continue;
      }
      const total = esFilaDeTotal(datos);
      ordenDeDatos += 1;
      definicion.columnas.forEach((columna, indice) => {
        const celda = renglon.getCell(indice + 1);
        const valor = datos[indice];
        celda.value = valor === '' || valor === undefined ? null : valor;
        const esNumero = typeof valor === 'number';
        celda.font = {
          name: 'Calibri',
          size: 11,
          bold: total,
          color: { argb: COLORES.texto },
        };
        celda.alignment = {
          vertical: 'middle',
          horizontal:
            esNumero || columna.formato === 'moneda' ? 'right' : 'left',
          wrapText: true,
        };
        if (esNumero) {
          celda.numFmt =
            columna.formato === 'moneda'
              ? FORMATO_MONEDA
              : Number.isInteger(valor)
                ? FORMATO_ENTERO
                : FORMATO_DECIMAL;
        }
        celda.border = BORDE_SUAVE;
        if (total) {
          celda.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: COLORES.grupo },
          };
        } else if (ordenDeDatos % 2 === 0) {
          celda.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: COLORES.crema },
          };
        }
      });
    }

    // La tabla queda a la vista al desplazarse y se repite al imprimir.
    hoja.views = [
      {
        state: 'frozen',
        ySplit: filaEncabezado,
        showGridLines: false,
      },
    ];
    hoja.pageSetup.printTitlesRow = `${filaEncabezado}:${filaEncabezado}`;
    if (definicion.conFiltros && definicion.filas.length > 0) {
      hoja.autoFilter = {
        from: { row: filaEncabezado, column: 1 },
        to: { row: filaEncabezado, column: ultimaColumna },
      };
    }
  }
}
