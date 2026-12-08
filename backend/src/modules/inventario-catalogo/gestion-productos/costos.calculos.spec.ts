import { costearPresentacion, costoDeLaTanda } from './costos.calculos';

describe('costos de un producto', () => {
  it('suma ingredientes, mano de obra e indirectos sobre el costo directo', () => {
    // 2 kg de harina a $1.000 + 0,5 kg de manteca a $8.000 = $6.000 de ingredientes.
    // 2 horas a $2.000 = $4.000. Indirectos 10 % de $10.000 = $1.000. Total $11.000.
    const costo = costoDeLaTanda({
      insumos: [
        { cantidadEnUnidadDelInsumo: 2, precioUnitario: 1000 },
        { cantidadEnUnidadDelInsumo: 0.5, precioUnitario: 8000 },
      ],
      horas: 2,
      valorHora: 2000,
      porcentajeIndirectos: 10,
      componentes: 0,
      unidadesRinde: 8,
    });
    expect(costo).toEqual({
      ingredientes: 6000,
      manoDeObra: 4000,
      componentes: 0,
      indirectos: 1000,
      total: 11000,
      unidadesRinde: 8,
      porUnidadBase: 1375,
    });
  });

  it('en una caja no vuelve a cargar indirectos sobre sus productos', () => {
    const costo = costoDeLaTanda({
      insumos: [{ cantidadEnUnidadDelInsumo: 1, precioUnitario: 500 }],
      horas: 0,
      valorHora: 2000,
      porcentajeIndirectos: 10,
      componentes: 9000,
      unidadesRinde: 1,
    });
    expect(costo.indirectos).toBe(50);
    expect(costo.total).toBe(9550);
  });

  describe('costearPresentacion', () => {
    it('calcula costo, precio base y margen real', () => {
      expect(
        costearPresentacion({
          porUnidadBase: 1375,
          unidadesBase: 8,
          porcentajeMargen: 50,
          precioVenta: 18000,
        }),
      ).toEqual({
        costo: 11000,
        precioBase: 16500,
        margenReal: 63.64,
        debajoDelCosto: false,
      });
    });

    it('marca el precio por debajo del costo', () => {
      const resultado = costearPresentacion({
        porUnidadBase: 1000,
        unidadesBase: 1,
        porcentajeMargen: 30,
        precioVenta: 900,
      });
      expect(resultado.debajoDelCosto).toBe(true);
      expect(resultado.margenReal).toBe(-10);
    });

    it('sin precio de venta no hay margen real', () => {
      expect(
        costearPresentacion({
          porUnidadBase: 100,
          unidadesBase: 1,
          porcentajeMargen: 0,
          precioVenta: null,
        }).margenReal,
      ).toBeNull();
    });
  });
});
