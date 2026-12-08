import { desglosarStock } from './existencias-vidriera.service';

describe('desglosarStock', () => {
  const torta = [
    { nombre: 'Porción', unidadesBase: 1 },
    { nombre: 'Entera', unidadesBase: 8 },
  ];

  it('reparte las porciones empezando por la presentación más grande', () => {
    expect(desglosarStock(18, torta)).toEqual([
      { presentacion: 'Entera', cantidad: 2 },
      { presentacion: 'Porción', cantidad: 2 },
    ]);
  });

  it('no muestra las presentaciones que no alcanzan', () => {
    expect(desglosarStock(5, torta)).toEqual([
      { presentacion: 'Porción', cantidad: 5 },
    ]);
  });

  it('sin stock no hay desglose', () => {
    expect(desglosarStock(0, torta)).toEqual([]);
  });
});
