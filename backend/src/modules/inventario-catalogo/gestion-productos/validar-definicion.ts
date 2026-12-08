import { TipoProducto } from '../productos/entities/producto.entity';
import { factorDeConversion } from '../recetas/conversiones';
import type {
  DefinicionProductoDto,
  InsumoDeEscalaDto,
} from './dto/definicion-producto.dto';

/** Lo que hace falta saber de los insumos, unidades y productos que menciona la definición. */
export interface ContextoDeValidacion {
  insumos: Map<string, { activo: boolean; sigla: string; nombre: string }>;
  unidades: Map<string, string>;
  productos: Map<string, { activo: boolean; nombre: string }>;
  /** El producto que se está modificando (no puede componerse a sí mismo). */
  productoId?: string;
}

/** La presentación obligatoria de la mesa dulce. */
export const PRESENTACION_MESA_DULCE = { nombre: 'Docena', unidadesBase: 12 };
/** De a cuánto van las escalas de mesa dulce, y cuál es la de referencia. */
export const PASO_MESA_DULCE = 6;
export const REFERENCIA_MESA_DULCE = 12;

type Errores = Record<string, string[]>;

function agregar(errores: Errores, campo: string, mensaje: string): void {
  (errores[campo] ??= []).push(mensaje);
}

/**
 * Verifica las reglas de Registrar y Modificar Producto. Devuelve los errores por campo (la clave
 * es la ruta, por ejemplo `escalas.0.insumos.1.cantidad`); vacío si todo está bien. Si
 * `exigirPrecios` es falso (cálculo en vivo), no exige el precio de venta.
 */
export function validarDefinicion(
  definicion: DefinicionProductoDto,
  contexto: ContextoDeValidacion,
  exigirPrecios: boolean,
): Errores {
  const errores: Errores = {};

  if (!definicion.vendeEnVidriera && !definicion.vendeEnMesaDulce) {
    agregar(
      errores,
      'vendeEnVidriera',
      'Elegí al menos un lugar de venta: vidriera o mesa dulce.',
    );
  }

  validarPresentaciones(definicion, errores, exigirPrecios);

  if (definicion.tipoProducto === TipoProducto.Elaborado) {
    if ((definicion.componentes ?? []).length > 0) {
      agregar(
        errores,
        'componentes',
        'Un producto elaborado no lleva componentes.',
      );
    }
    validarEscalas(definicion, contexto, errores);
  } else {
    if ((definicion.escalas ?? []).length > 0) {
      agregar(
        errores,
        'escalas',
        'Una caja o un pack no tiene receta por escalas: se arma con otros productos.',
      );
    }
    validarComponentes(definicion, contexto, errores);
    validarInsumos(
      definicion.insumosAdicionales ?? [],
      'insumosAdicionales',
      contexto,
      errores,
    );
  }
  return errores;
}

function validarPresentaciones(
  definicion: DefinicionProductoDto,
  errores: Errores,
  exigirPrecios: boolean,
): void {
  if (definicion.presentaciones.length === 0) {
    agregar(errores, 'presentaciones', 'Agregá al menos una presentación.');
  }
  const vistos = new Set<string>();
  definicion.presentaciones.forEach((p, i) => {
    const clave = p.nombre.toLocaleLowerCase('es');
    if (vistos.has(clave)) {
      agregar(
        errores,
        `presentaciones.${i}.nombre`,
        'Ya hay otra presentación con ese nombre.',
      );
    }
    vistos.add(clave);
    if (exigirPrecios && p.precioVenta === undefined) {
      agregar(
        errores,
        `presentaciones.${i}.precioVenta`,
        'Ingresá el precio de venta.',
      );
    }
  });
  if (definicion.vendeEnMesaDulce) {
    const docena = definicion.presentaciones.some(
      (p) =>
        p.nombre.toLocaleLowerCase('es') ===
          PRESENTACION_MESA_DULCE.nombre.toLocaleLowerCase('es') &&
        p.unidadesBase === PRESENTACION_MESA_DULCE.unidadesBase,
    );
    if (!docena) {
      agregar(
        errores,
        'presentaciones',
        'En mesa dulce la presentación es la docena: agregá "Docena" con 12 unidades.',
      );
    }
  }
}

function validarEscalas(
  definicion: DefinicionProductoDto,
  contexto: ContextoDeValidacion,
  errores: Errores,
): void {
  const escalas = definicion.escalas ?? [];
  if (escalas.length === 0) {
    agregar(errores, 'escalas', 'Cargá al menos una escala de la receta.');
    return;
  }
  const rindes = new Set<number>();
  escalas.forEach((escala, i) => {
    if (rindes.has(escala.unidadesRinde)) {
      agregar(
        errores,
        `escalas.${i}.unidadesRinde`,
        'Ya hay otra escala que rinde lo mismo.',
      );
    }
    rindes.add(escala.unidadesRinde);
    if (escala.insumos.length === 0) {
      agregar(
        errores,
        `escalas.${i}.insumos`,
        'La escala necesita al menos un insumo.',
      );
    }
    validarInsumos(escala.insumos, `escalas.${i}.insumos`, contexto, errores);
  });

  const referencias = escalas.filter((e) => e.esReferencia);
  if (referencias.length !== 1) {
    agregar(
      errores,
      'escalas',
      'Marcá una sola escala de referencia: es la que se usa para calcular el costo.',
    );
  }

  if (definicion.vendeEnMesaDulce) {
    const maxima = definicion.escalaMaximaMesaDulce ?? 60;
    if (maxima % PASO_MESA_DULCE !== 0) {
      agregar(
        errores,
        'escalaMaximaMesaDulce',
        'La escala máxima tiene que ser múltiplo de 6.',
      );
      return;
    }
    const esperadas: number[] = [];
    for (let n = PASO_MESA_DULCE; n <= maxima; n += PASO_MESA_DULCE)
      esperadas.push(n);
    const faltan = esperadas.filter((n) => !rindes.has(n));
    const sobran = [...rindes]
      .filter((n) => !esperadas.includes(n))
      .sort((a, b) => a - b);
    if (faltan.length > 0) {
      agregar(
        errores,
        'escalas',
        `En mesa dulce las escalas van de 6 en 6 hasta ${maxima}. Faltan: ${faltan.join(', ')}.`,
      );
    }
    if (sobran.length > 0) {
      agregar(
        errores,
        'escalas',
        `En mesa dulce las escalas van de 6 en 6 hasta ${maxima}. Sobran: ${sobran.join(', ')}.`,
      );
    }
    if (
      referencias.length === 1 &&
      referencias[0].unidadesRinde !== REFERENCIA_MESA_DULCE
    ) {
      agregar(
        errores,
        'escalas',
        'En mesa dulce la escala de referencia es la de 12 unidades.',
      );
    }
  }
}

function validarInsumos(
  insumos: InsumoDeEscalaDto[],
  ruta: string,
  contexto: ContextoDeValidacion,
  errores: Errores,
): void {
  const vistos = new Set<string>();
  insumos.forEach((linea, j) => {
    const campo = `${ruta}.${j}`;
    const insumo = contexto.insumos.get(linea.insumoId);
    if (!insumo || !insumo.activo) {
      agregar(errores, `${campo}.insumoId`, 'Elegí un insumo activo.');
      return;
    }
    if (vistos.has(linea.insumoId)) {
      agregar(errores, `${campo}.insumoId`, `${insumo.nombre} está repetido.`);
    }
    vistos.add(linea.insumoId);
    const sigla = contexto.unidades.get(linea.unidadMedidaId);
    if (!sigla || factorDeConversion(sigla, insumo.sigla) === null) {
      agregar(
        errores,
        `${campo}.unidadMedidaId`,
        `${insumo.nombre} se mide en ${insumo.sigla}: usá esa unidad o su equivalente.`,
      );
    }
  });
}

function validarComponentes(
  definicion: DefinicionProductoDto,
  contexto: ContextoDeValidacion,
  errores: Errores,
): void {
  const componentes = definicion.componentes ?? [];
  if (componentes.length === 0) {
    agregar(
      errores,
      'componentes',
      'Agregá al menos un producto que integre la caja o el pack.',
    );
  }
  const vistos = new Set<string>();
  componentes.forEach((c, i) => {
    const campo = `componentes.${i}.productoId`;
    const producto = contexto.productos.get(c.productoId);
    if (c.productoId === contexto.productoId) {
      agregar(errores, campo, 'Un producto no puede componerse a sí mismo.');
    } else if (!producto || !producto.activo) {
      agregar(errores, campo, 'Elegí un producto activo.');
    } else if (vistos.has(c.productoId)) {
      agregar(errores, campo, `${producto.nombre} está repetido.`);
    }
    vistos.add(c.productoId);
  });
}
