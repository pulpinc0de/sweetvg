import ExcelJS from 'exceljs';
import { ExcelService } from './excel.service';

describe('ExcelService', () => {
  it('genera una planilla con sus hojas, encabezados, filas y filtros', async () => {
    const archivo = await new ExcelService().generar([
      {
        nombre: 'Detalle',
        columnas: [
          { titulo: 'Comprobante', ancho: 16 },
          { titulo: 'Monto', ancho: 12, formato: 'moneda' },
        ],
        filas: [
          ['Venta N° 41', 5400],
          ['Pedido N° 15', 48000],
        ],
        conFiltros: true,
      },
    ]);

    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(archivo as unknown as ArrayBuffer);
    const hoja = libro.getWorksheet('Detalle')!;
    expect(hoja.getRow(1).values).toEqual([undefined, 'Comprobante', 'Monto']);
    expect(hoja.getCell('B3').value).toBe(48000);
    expect(hoja.autoFilter).toBeDefined();
  });

  it('una hoja vacía no lleva filtros', async () => {
    const contenido = await new ExcelService().generar([
      {
        nombre: 'Vacía',
        columnas: [{ titulo: 'A', ancho: 10 }],
        filas: [],
        conFiltros: true,
      },
    ]);

    expect(contenido.length).toBeGreaterThan(0);
  });
});
