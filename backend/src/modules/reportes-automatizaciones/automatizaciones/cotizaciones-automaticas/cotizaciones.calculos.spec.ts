import type { Insumo } from '../../../inventario-catalogo/insumos/entities/insumo.entity';
import type { Proveedor } from '../../../inventario-catalogo/proveedores/entities/proveedor.entity';
import { adjudicar, armarReposicion } from './cotizaciones.calculos';
import { promediarCalificaciones } from '../../../inventario-catalogo/proveedores/calificaciones.calculos';

const p1 = { id: 'p1', nombre: 'Proveedor 1', activo: true } as Proveedor;
const p2 = { id: 'p2', nombre: 'Proveedor 2', activo: true } as Proveedor;

function insumo(
  id: string,
  nombre: string,
  minimo: number | null,
  maximo: number | null,
  ...proveedores: Proveedor[]
): Insumo {
  return {
    id,
    nombre,
    stockMinimo: minimo,
    stockMaximo: maximo,
    proveedores,
    unidadMedida: { sigla: 'kg' },
  } as Insumo;
}

const harina = insumo('h', 'Harina', 20, 100, p1);
const azucar = insumo('a', 'Azúcar', 10, 50, p1);
const manteca = insumo('m', 'Manteca', 5, 30, p2);

const resumen = (insumos: Insumo[], stock: [string, number][]) =>
  armarReposicion(insumos, new Map(stock)).pedidos.map((p) => ({
    proveedor: p.proveedor.id,
    items: p.items.map((i) => [i.insumo.nombre, i.cantidad]),
  }));

// Los casos de la prueba CP-07 de la documentación.
describe('armarReposicion (MI-02)', () => {
  it('pide lo que falta para llegar al máximo (caso 1)', () => {
    expect(resumen([harina], [['h', 15]])).toEqual([
      { proveedor: 'p1', items: [['Harina', 85]] },
    ]);
  });

  it('agrupa en una sola solicitud los insumos del mismo proveedor (caso 2)', () => {
    expect(
      resumen(
        [harina, azucar],
        [
          ['h', 15],
          ['a', 8],
        ],
      ),
    ).toEqual([
      {
        proveedor: 'p1',
        items: [
          ['Harina', 85],
          ['Azúcar', 42],
        ],
      },
    ]);
  });

  it('arma una solicitud por proveedor (caso 3)', () => {
    expect(
      resumen(
        [harina, manteca],
        [
          ['h', 15],
          ['m', 4],
        ],
      ),
    ).toEqual([
      { proveedor: 'p1', items: [['Harina', 85]] },
      { proveedor: 'p2', items: [['Manteca', 26]] },
    ]);
  });

  it('no pide nada si el stock ya no está por debajo del mínimo', () => {
    expect(resumen([harina], [['h', 20]])).toEqual([]);
  });

  it('calcula con decimales sin errores de redondeo', () => {
    const esencia = insumo('e', 'Esencia', 0.5, 1.2, p1);
    expect(resumen([esencia], [['e', 0.3]])).toEqual([
      { proveedor: 'p1', items: [['Esencia', 0.9]] },
    ]);
  });

  it('se lo pide a cada proveedor activo del insumo, para comparar', () => {
    const inactivo = { id: 'p3', nombre: 'Viejo', activo: false } as Proveedor;
    const leche = insumo('l', 'Leche', 10, 60, p2, inactivo, p1);
    expect(
      resumen(
        [harina, leche],
        [
          ['h', 15],
          ['l', 5],
        ],
      ),
    ).toEqual([
      {
        proveedor: 'p1',
        items: [
          ['Harina', 85],
          ['Leche', 55],
        ],
      },
      { proveedor: 'p2', items: [['Leche', 55]] },
    ]);
  });

  it('deja aparte los insumos sin proveedores o sin ninguno activo', () => {
    const inactivo = { id: 'p3', nombre: 'Viejo', activo: false } as Proveedor;
    const resultado = armarReposicion(
      [insumo('c', 'Cacao', 10, 60), insumo('l', 'Leche', 10, 60, inactivo)],
      new Map([
        ['c', 5],
        ['l', 5],
      ]),
    );
    expect(resultado.pedidos).toEqual([]);
    expect(resultado.sinPedir).toEqual([
      'Cacao: no tiene proveedores',
      'Leche: ninguno de sus proveedores está activo',
    ]);
  });
});

describe('adjudicar', () => {
  const oferta = (
    detalleId: string,
    precioUnitario: number,
    cantidadOfrecida: number,
    calificacion: number | null = null,
    minuto = 0,
  ) => ({
    detalleId,
    precioUnitario,
    cantidadOfrecida,
    calificacion,
    fechaRespuesta: new Date(Date.UTC(2026, 10, 20, 12, minuto)),
  });
  const reparto = (cantidad: number, ofertas: ReturnType<typeof oferta>[]) =>
    Object.fromEntries(adjudicar(cantidad, ofertas));

  it('todo al de menor precio si alcanza', () => {
    expect(
      reparto(50, [oferta('a', 1200, 100), oferta('b', 1000, 60)]),
    ).toEqual({ b: 50 });
  });

  it('si el más barato no cubre todo, el resto va al siguiente', () => {
    expect(
      reparto(50, [oferta('a', 1200, 100), oferta('b', 1000, 30)]),
    ).toEqual({ b: 30, a: 20 });
  });

  it('con el mismo precio gana el de mejor calificación, y si empatan, el que respondió antes', () => {
    expect(
      reparto(10, [oferta('a', 1000, 10, 2), oferta('b', 1000, 10, 2.67)]),
    ).toEqual({ b: 10 });
    expect(
      reparto(10, [
        oferta('a', 1000, 10, null, 5),
        oferta('b', 1000, 10, null, 1),
      ]),
    ).toEqual({ b: 10 });
  });

  it('si entre todos no alcanzan, se encarga lo que ofrecieron; quien no lo tiene no recibe nada', () => {
    expect(
      reparto(10.5, [oferta('a', 900, 2.25), oferta('b', 1000, 0)]),
    ).toEqual({ a: 2.25 });
  });
});

describe('promediarCalificaciones', () => {
  it('promedia cada criterio y el general, de 1 a 3', () => {
    expect(
      promediarCalificaciones([
        { despacho: 'Alto', precio: 'Medio', calidad: 'Alto' },
        { despacho: 'Medio', precio: 'Bajo', calidad: 'Alto' },
      ]),
    ).toEqual({
      despacho: 2.5,
      precio: 1.5,
      calidad: 3,
      general: 2.33,
      cantidad: 2,
    });
  });

  it('sin calificaciones no hay promedio', () => {
    expect(promediarCalificaciones([])).toBeNull();
  });
});
