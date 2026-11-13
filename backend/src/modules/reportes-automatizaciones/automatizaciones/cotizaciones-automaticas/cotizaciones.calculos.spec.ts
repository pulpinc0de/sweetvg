import type { Insumo } from '../../../inventario-catalogo/insumos/entities/insumo.entity';
import type { Proveedor } from '../../../inventario-catalogo/proveedores/entities/proveedor.entity';
import { armarReposicion } from './cotizaciones.calculos';

const p1 = { id: 'p1', nombre: 'Proveedor 1', activo: true } as Proveedor;
const p2 = { id: 'p2', nombre: 'Proveedor 2', activo: true } as Proveedor;

function insumo(
  id: string,
  nombre: string,
  minimo: number | null,
  maximo: number | null,
  proveedor: Proveedor | null,
): Insumo {
  return {
    id,
    nombre,
    stockMinimo: minimo,
    stockMaximo: maximo,
    proveedorPrincipal: proveedor,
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

  it('deja aparte los insumos sin proveedor principal o con el proveedor dado de baja', () => {
    const inactivo = { id: 'p3', nombre: 'Viejo', activo: false } as Proveedor;
    const resultado = armarReposicion(
      [
        insumo('c', 'Cacao', 10, 60, null),
        insumo('l', 'Leche', 10, 60, inactivo),
      ],
      new Map([
        ['c', 5],
        ['l', 5],
      ]),
    );
    expect(resultado.pedidos).toEqual([]);
    expect(resultado.sinPedir).toEqual([
      'Cacao: no tiene proveedor principal',
      'Leche: su proveedor principal, Viejo, está dado de baja',
    ]);
  });
});
