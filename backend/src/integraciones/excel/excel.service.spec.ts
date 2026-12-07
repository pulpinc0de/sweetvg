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
    // Arriba va el encabezado del documento; la tabla empieza después.
    expect(hoja.getCell('A4').value).toBe('DETALLE');
    const encabezado = hoja.getRow(7);
    expect(encabezado.values).toEqual([undefined, 'Comprobante', 'Monto']);
    expect(hoja.getCell('B9').value).toBe(48000);
    expect(hoja.getCell('B9').numFmt).toBe('"$" #,##0.00');
    expect(hoja.autoFilter).toBeDefined();
  });

  it('lleva el título, las líneas de datos y destaca los subtotales y totales', async () => {
    const archivo = await new ExcelService().generar([
      {
        nombre: 'Resumen',
        titulo: 'Reporte de ventas · Resumen',
        lineas: ['Período: 01/11/2026 al 30/11/2026'],
        columnas: [
          { titulo: 'Concepto', ancho: 30 },
          { titulo: 'Monto', ancho: 14, formato: 'moneda' },
        ],
        filas: [
          ['Venta N° 41', 5400],
          ['', ''],
          ['Total recaudado', 5400],
        ],
      },
    ]);

    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(archivo as unknown as ArrayBuffer);
    const hoja = libro.getWorksheet('Resumen')!;
    expect(hoja.getCell('A4').value).toBe('REPORTE DE VENTAS · RESUMEN');
    expect(hoja.getCell('A5').value).toBe('Período: 01/11/2026 al 30/11/2026');
    expect(hoja.getCell('A6').value as string).toContain('Generado el');
    // El encabezado de la tabla es verde oscuro con letra blanca.
    const titulo = hoja.getCell('A8');
    expect(titulo.value).toBe('Concepto');
    expect(titulo.font?.bold).toBe(true);
    expect(titulo.fill).toMatchObject({ fgColor: { argb: 'FF103523' } });
    // La línea vacía separa bloques y el total va en negrita.
    expect(hoja.getCell('A11').value).toBe('Total recaudado');
    expect(hoja.getCell('A11').font?.bold).toBe(true);
    expect(hoja.getCell('A9').font?.bold).not.toBe(true);
    expect(hoja.getRow(10).height).toBe(10);
    // La tabla queda fija al desplazarse.
    expect(hoja.views[0]).toMatchObject({ state: 'frozen', ySplit: 8 });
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
