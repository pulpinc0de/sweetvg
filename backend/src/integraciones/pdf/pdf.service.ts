import { Injectable } from '@nestjs/common';
import { formatearMonto } from '../../common/utils/dinero';
import {
  type ColumnaTabla,
  type DatoEtiquetado,
  DocumentoPdf,
  type FilaTabla,
} from './pdf.plantilla';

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

/** Ancho de cada columna del detalle, en proporción del ancho útil (lo que sobra es del monto). */
const PROPORCIONES_DETALLE = [0.2, 0.1, 0.3, 0.2];

/** Genera los PDF del sistema con el diseño común. Ningún módulo de negocio usa pdfkit directamente. */
@Injectable()
export class PdfService {
  cierreDeCaja(datos: DatosPdfCierre): Promise<Buffer> {
    const pdf = new DocumentoPdf({
      titulo: 'Cierre de caja',
      datosClave: [
        { etiqueta: 'Fecha', valor: datos.fecha },
        { etiqueta: 'Hora', valor: `${datos.hora} h` },
      ],
    });
    pdf.banda([
      { etiqueta: 'Realizado por', valor: datos.realizadoPor },
      {
        etiqueta: 'Cobros incluidos',
        valor: datos.desde
          ? `Desde el ${datos.desde} (días sin cerrar)`
          : 'Los del día',
      },
      { etiqueta: 'Total cobrado', valor: formatearMonto(datos.totalGeneral) },
    ]);

    pdf.tituloDeSeccion('Resumen por medio de pago');
    pdf.tabla(columnasConceptoMonto('Medio de pago'), [
      filaConMonto('Efectivo', datos.totalEfectivo),
      filaConMonto('Transferencia', datos.totalTransferencia),
      filaConMonto('QR', datos.totalQR),
      filaConMonto('TOTAL COBRADO', datos.totalGeneral, 'total'),
    ]);

    pdf.tituloDeSeccion('Detalle por concepto');
    pdf.tabla(
      [
        { titulo: 'Concepto', proporcion: 0.55 },
        { titulo: 'Cantidad', proporcion: 0.2, alinear: 'right' },
        { titulo: 'Monto', proporcion: 0.25, alinear: 'right' },
      ],
      datos.conceptos.length === 0
        ? [{ celdas: ['No se registraron movimientos.'], combinada: true }]
        : datos.conceptos.map((c) => ({
            celdas: [c.nombre, String(c.cantidad), formatearMonto(c.monto)],
          })),
    );

    pdf.tituloDeSeccion('Otros datos');
    pdf.tabla(columnasConceptoMonto('Concepto'), [
      filaConMonto('Descuentos aplicados en ventas', datos.totalDescuentos),
      filaConMonto('Cobrado online (billetera virtual)', datos.totalOnline),
    ]);
    pdf.vinetas([
      'El total cobrado ya tiene restados los descuentos aplicados en el mostrador.',
      'Lo cobrado online se informa como referencia: no forma parte del cierre de caja.',
    ]);

    pdf.firmas([
      {
        titulo: 'Firma de quien realizó el cierre',
        aclaracion: datos.realizadoPor,
      },
      { titulo: 'Firma del Administrador' },
    ]);
    return pdf.terminar();
  }

  solicitudCotizacion(datos: DatosPdfSolicitudCotizacion): Promise<Buffer> {
    const pdf = new DocumentoPdf({
      titulo: 'Solicitud de cotización',
      datosClave: [
        { etiqueta: 'Número', valor: `N° ${datos.numeroSdc}` },
        { etiqueta: 'Fecha y hora', valor: `${datos.fechaHora} h` },
      ],
    });
    pdf.banda([
      { etiqueta: 'Para', valor: datos.proveedor.nombre },
      { etiqueta: 'Atención', valor: datos.proveedor.contacto ?? '—' },
      { etiqueta: 'Insumos', valor: String(datos.items.length) },
    ]);
    pdf.tituloDeSeccion('Insumos a cotizar');
    pdf.tabla(
      [
        { titulo: 'Insumo', proporcion: 0.7 },
        { titulo: 'Cantidad', proporcion: 0.3, alinear: 'right' },
      ],
      datos.items.map((item) => ({
        celdas: [item.insumo, formatearCantidad(item.cantidad, item.unidad)],
      })),
    );
    pdf.tituloDeSeccion('Qué les pedimos');
    pdf.vinetas([
      'Las cantidades son las que necesitamos para reponer nuestro stock.',
      'Les pedimos el precio unitario de cada insumo y el plazo de entrega.',
      'Quedamos atentos a su respuesta. ¡Muchas gracias!',
    ]);
    return pdf.terminar();
  }

  /**
   * Un reporte con corte de control: cada grupo lista sus filas (o sus subgrupos) y cierra con
   * su subtotal; al final va el total general.
   */
  reporte(datos: DatosPdfReporte): Promise<Buffer> {
    const pdf = new DocumentoPdf({ titulo: datos.titulo, datosClave: [] });
    const porFila = (cantidad: number) => Math.min(4, Math.max(1, cantidad));
    pdf.banda(
      datos.filtros.map(aDatoEtiquetado),
      porFila(datos.filtros.length),
    );

    pdf.tituloDeSeccion('Resumen');
    pdf.banda(datos.indicadores, porFila(datos.indicadores.length));
    for (const seccion of datos.secciones) {
      pdf.tituloDeSeccion(seccion.titulo);
      pdf.tabla(
        [
          { titulo: 'Concepto', proporcion: 0.65 },
          { titulo: 'Valor', proporcion: 0.35, alinear: 'right' },
        ],
        seccion.filas.length === 0
          ? [{ celdas: ['Sin datos.'], combinada: true }]
          : seccion.filas.map((f) => ({ celdas: [f.etiqueta, f.valor] })),
      );
    }

    // El detalle empieza en una hoja nueva solo si antes hubo tablas de resumen.
    if (datos.secciones.length > 0) pdf.nuevaPagina();
    pdf.tituloDeSeccion('Detalle');
    if (datos.detalle.length === 0) {
      pdf.parrafo(datos.sinDatos);
      return pdf.terminar();
    }
    const conMonto = datos.conMonto ?? true;
    const proporciones = datos.proporcionesDetalle ?? PROPORCIONES_DETALLE;
    const columnas: ColumnaTabla[] = datos.columnasDetalle.map((titulo, i) => ({
      titulo,
      proporcion: proporciones[i] ?? 0,
    }));
    if (conMonto) {
      const usado = proporciones.reduce((suma, p) => suma + p, 0);
      columnas.push({
        titulo: 'Monto',
        proporcion: 1 - usado,
        alinear: 'right',
      });
    }
    const filas = datos.detalle.flatMap((grupo) =>
      filasDelGrupo(grupo, 0, conMonto),
    );
    filas.push(filaDeCierre(datos.totalGeneral, 'total', 0));
    pdf.tabla(columnas, filas);
    return pdf.terminar();
  }
}

function columnasConceptoMonto(titulo: string): ColumnaTabla[] {
  return [
    { titulo, proporcion: 0.7 },
    { titulo: 'Monto', proporcion: 0.3, alinear: 'right' },
  ];
}

function filaConMonto(
  texto: string,
  monto: number,
  tipo: FilaTabla['tipo'] = 'normal',
): FilaTabla {
  return { celdas: [texto, formatearMonto(monto)], tipo };
}

/** "Período: 01/11/2026 al 30/11/2026" → etiqueta "Período" y valor "01/11/2026 al 30/11/2026". */
function aDatoEtiquetado(linea: string): DatoEtiquetado {
  const [etiqueta, ...resto] = linea.split(': ');
  return resto.length === 0
    ? { etiqueta: '', valor: linea }
    : { etiqueta, valor: resto.join(': ') };
}

/** Subtotal o total: el texto ocupa las columnas de datos y el monto (si hay) va a la derecha. */
function filaDeCierre(
  cierre: { texto: string; monto?: number },
  tipo: 'subtotal' | 'total',
  sangria: number,
): FilaTabla {
  return {
    celdas:
      cierre.monto === undefined
        ? [cierre.texto]
        : [cierre.texto, formatearMonto(cierre.monto)],
    tipo,
    combinada: true,
    sangria,
  };
}

function filasDelGrupo(
  grupo: GrupoPdf,
  nivel: number,
  conMonto: boolean,
): FilaTabla[] {
  const sangria = nivel * 10;
  return [
    {
      celdas: [grupo.titulo],
      tipo: nivel === 0 ? 'grupo' : 'subgrupo',
      combinada: true,
      sangria,
    },
    ...(grupo.filas ?? []).map((f) => ({
      celdas:
        conMonto && f.monto !== undefined
          ? [...f.columnas, formatearMonto(f.monto)]
          : f.columnas,
    })),
    ...(grupo.subgrupos ?? []).flatMap((sub) =>
      filasDelGrupo(sub, nivel + 1, conMonto),
    ),
    filaDeCierre(grupo.subtotal, 'subtotal', sangria),
  ];
}

/** Cantidad con coma decimal y hasta tres decimales: "12,5 kg". */
function formatearCantidad(cantidad: number, unidad: string): string {
  return `${cantidad.toLocaleString('es-AR', { maximumFractionDigits: 3 })} ${unidad}`;
}
