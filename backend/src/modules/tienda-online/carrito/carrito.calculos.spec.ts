import {
  avisoDeStock,
  maximoDePresentacion,
  mensajeAlAgregar,
  mensajeAlModificar,
} from './carrito.calculos';

describe('cálculos de stock del carrito', () => {
  describe('maximoDePresentacion', () => {
    it('divide lo que queda entre las unidades base de la presentación', () => {
      expect(maximoDePresentacion(20, 0, 8)).toBe(2); // 2 tortas enteras
      expect(maximoDePresentacion(20, 0, 1)).toBe(20); // o 20 porciones
    });

    it('descuenta lo que ya usan las otras presentaciones del mismo producto', () => {
      // 1 entera (8) ya en el carrito: quedan 12 porciones o 1 entera más
      expect(maximoDePresentacion(20, 8, 1)).toBe(12);
      expect(maximoDePresentacion(20, 8, 8)).toBe(1);
    });

    it('nunca da negativo', () => {
      expect(maximoDePresentacion(5, 9, 1)).toBe(0);
      expect(maximoDePresentacion(0, 0, 1)).toBe(0);
    });
  });

  describe('avisoDeStock', () => {
    it('sin aviso si la cantidad alcanza', () => {
      expect(avisoDeStock(5, 5)).toBeNull();
      expect(avisoDeStock(5, 2)).toBeNull();
    });

    it('informa el máximo si no alcanza', () => {
      expect(avisoDeStock(3, 5)).toBe(
        'No hay stock suficiente. Podés llevar hasta 3.',
      );
    });

    it('si no queda nada, dice que no hay stock', () => {
      expect(avisoDeStock(0, 1)).toBe('Sin stock disponible.');
    });
  });

  describe('mensajeAlAgregar', () => {
    it('indica cuántas unidades aún se pueden sumar', () => {
      expect(mensajeAlAgregar(5, 3)).toBe(
        'Sin stock disponible. Todavía podés agregar 2 más.',
      );
    });

    it('si ya tiene todo lo que hay, lo aclara', () => {
      expect(mensajeAlAgregar(5, 5)).toBe(
        'Sin stock disponible. Ya tenés en el carrito todas las unidades que hay.',
      );
    });

    it('si no hay nada y no tiene nada, solo dice sin stock', () => {
      expect(mensajeAlAgregar(0, 0)).toBe('Sin stock disponible.');
    });
  });

  describe('mensajeAlModificar', () => {
    it('indica la cantidad máxima', () => {
      expect(mensajeAlModificar(4)).toBe(
        'Sin stock suficiente. La cantidad máxima es 4.',
      );
      expect(mensajeAlModificar(0)).toBe('Sin stock disponible.');
    });
  });
});
