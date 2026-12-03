import type { DetallePedido } from './entities/detalle-pedido.entity';
import { FormaTorta, type PisoTorta } from './entities/piso-torta.entity';
import { describirPedido } from './descripcion-pedido';

const piso = (cambios: Partial<PisoTorta> = {}): PisoTorta =>
  ({
    numeroPiso: 1,
    forma: FormaTorta.Redonda,
    formaPersonalizada: null,
    pesoKg: 2.5,
    sabor: 'Vainilla',
    saborPersonalizado: null,
    relleno: 'Frutos rojos',
    rellenoPersonalizado: null,
    ...cambios,
  }) as PisoTorta;

const detalle = (cantidad: number, nombre: string) =>
  ({ cantidad, producto: { nombre } }) as DetallePedido;

describe('describirPedido', () => {
  it('una torta de un piso: cubierta, peso, sabor y relleno, y que no lleva mesa dulce', () => {
    expect(
      describirPedido({ cubierta: 'Crema', pisos: [piso()], detalles: [] }),
    ).toBe(
      'Torta de crema, 2,5 kg, vainilla con frutos rojos · sin mesa dulce',
    );
  });

  it('una torta de varios pisos los nombra de abajo hacia arriba, con su peso', () => {
    expect(
      describirPedido({
        cubierta: 'PastaDeAzucar',
        pisos: [
          piso({
            numeroPiso: 2,
            pesoKg: 1,
            sabor: 'Chocolate',
            relleno: 'Dulce de leche',
          }),
          piso({ numeroPiso: 1, pesoKg: 2 }),
        ],
        detalles: [],
      }),
    ).toBe(
      'Torta de pasta de azúcar de 2 pisos, 3 kg: piso 1 vainilla con frutos rojos (2 kg), piso 2 chocolate con dulce de leche (1 kg) · sin mesa dulce',
    );
  });

  it('una torta con mesa dulce suma los productos, y una mesa dulce sola los lista', () => {
    const mesa = [detalle(12, 'Brigadeiros'), detalle(6, 'Cupcakes')];

    expect(
      describirPedido({ cubierta: 'Crema', pisos: [piso()], detalles: mesa }),
    ).toBe(
      'Torta de crema, 2,5 kg, vainilla con frutos rojos · mesa dulce: 12 × Brigadeiros, 6 × Cupcakes',
    );
    expect(describirPedido({ cubierta: null, pisos: [], detalles: mesa })).toBe(
      'Mesa dulce: 12 × Brigadeiros, 6 × Cupcakes',
    );
  });

  it('en un pedido anterior con "Otro", muestra lo que escribió el cliente', () => {
    expect(
      describirPedido({
        cubierta: 'Crema',
        pisos: [piso({ sabor: 'Otro', saborPersonalizado: 'Coco' })],
        detalles: [],
      }),
    ).toContain('coco con frutos rojos');
  });
});

describe('describirPedido sin cubierta o sin torta', () => {
  it('una torta sin cubierta no la nombra', () => {
    expect(
      describirPedido({ cubierta: null, pisos: [piso()], detalles: [] }),
    ).toMatch(/^Torta, 2,5 kg/);
  });

  it('sin torta ni mesa dulce queda vacío', () => {
    expect(describirPedido({ cubierta: null, pisos: [], detalles: [] })).toBe(
      '',
    );
  });
});
