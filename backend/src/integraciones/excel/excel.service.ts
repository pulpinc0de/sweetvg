import { Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';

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
}

const FORMATO_MONEDA = '"$" #,##0.00';
const COLOR_ENCABEZADO = 'FFF6EFE6';

/** Genera las planillas de Excel del sistema. Ningún módulo de negocio usa exceljs directamente. */
@Injectable()
export class ExcelService {
  async generar(hojas: HojaExcel[]): Promise<Buffer> {
    const libro = new ExcelJS.Workbook();
    libro.creator = 'SweetVG';
    libro.created = new Date();
    for (const definicion of hojas) {
      const hoja = libro.addWorksheet(definicion.nombre, {
        views: [{ state: 'frozen', ySplit: 1 }],
      });
      hoja.columns = definicion.columnas.map((columna) => ({
        header: columna.titulo,
        width: columna.ancho,
        style:
          columna.formato === 'moneda' ? { numFmt: FORMATO_MONEDA } : undefined,
      }));
      const encabezado = hoja.getRow(1);
      encabezado.font = { bold: true };
      encabezado.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: COLOR_ENCABEZADO },
      };
      hoja.addRows(definicion.filas);
      if (definicion.conFiltros && definicion.filas.length > 0) {
        hoja.autoFilter = {
          from: { row: 1, column: 1 },
          to: { row: 1, column: definicion.columnas.length },
        };
      }
    }
    return Buffer.from(await libro.xlsx.writeBuffer());
  }
}
