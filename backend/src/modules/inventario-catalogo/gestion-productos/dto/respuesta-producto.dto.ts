import type { TipoProducto } from '../../productos/entities/producto.entity';
import type { DesgloseCosto } from '../costos.calculos';

/** Una presentación con su costo, su precio base (costo más margen) y su margen real. */
export interface PresentacionCosteada {
  id: string | null;
  nombre: string;
  unidadesBase: number;
  costo: number | null;
  precioBase: number | null;
  precioVenta: number | null;
  margenReal: number | null;
  debajoDelCosto: boolean;
}

/**
 * Resultado del cálculo de costos. Si falta algún dato (un insumo sin precio, un componente sin
 * costo), `faltantes` lo explica y los costos quedan en `null`: no se puede guardar.
 */
export interface CostosCalculados {
  costo: DesgloseCosto | null;
  presentaciones: PresentacionCosteada[];
  faltantes: string[];
  advertencias: string[];
}

/** Lo que se muestra de cada producto en el listado del catálogo. */
export interface ProductoResumen {
  id: string;
  nombre: string;
  categoria: { id: string; nombre: string };
  tipoProducto: TipoProducto;
  vendeEnVidriera: boolean;
  vendeEnMesaDulce: boolean;
  presentaciones: { nombre: string; precioVenta: number }[];
  activo: boolean;
}

export interface InsumoDeEscalaFicha {
  insumo: { id: string; nombre: string; activo: boolean };
  cantidad: number;
  unidad: { id: string; sigla: string };
}

/** La ficha técnica completa, con su definición y sus costos actuales. */
export interface ProductoFicha extends ProductoResumen {
  descripcion: string | null;
  imagenes: { ruta: string; url: string }[];
  unidadBase: string;
  escalaMaximaMesaDulce: number;
  porcentajeGastosIndirectos: number;
  porcentajeMargen: number;
  descripcionElaboracion: string | null;
  escalas: {
    unidadesRinde: number;
    tiempoElaboracionHoras: number;
    esReferencia: boolean;
    insumos: InsumoDeEscalaFicha[];
  }[];
  componentes: {
    producto: {
      id: string;
      nombre: string;
      activo: boolean;
      unidadBase: string;
    };
    cantidad: number;
  }[];
  insumosAdicionales: InsumoDeEscalaFicha[];
  costos: CostosCalculados;
  restricciones: {
    modificar: string | null;
    desactivar: string | null;
    reactivar: string | null;
    agregarImagen: string | null;
  };
}

/** La ficha después de guardar, con las advertencias (por ejemplo, un precio debajo del costo). */
export interface ProductoGuardado extends ProductoFicha {
  advertencias: string[];
}

/** Lo que necesita el formulario: categorías, insumos activos con su precio y productos para cajas. */
export interface OpcionesDeProducto {
  categorias: { id: string; nombre: string }[];
  insumos: {
    id: string;
    nombre: string;
    unidad: { id: string; sigla: string };
    /** Las unidades en que se puede cargar en una receta (la suya y su equivalente). */
    unidadesPermitidas: { id: string; sigla: string }[];
    precioVigente: number | null;
  }[];
  productosParaComponer: { id: string; nombre: string; unidadBase: string }[];
  costoManoObraHora: number;
  escalaMaximaMesaDulcePorDefecto: number;
}
