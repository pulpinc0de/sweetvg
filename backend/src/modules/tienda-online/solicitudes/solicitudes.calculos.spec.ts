import {
  calcularLineaDeMesaDulce,
  calcularSena,
  calcularTorta,
  fechaLimiteDeRespuesta,
  incluyeMesaDulce,
  incluyeTorta,
  porcionesDePeso,
  precioPorUnidad,
  sumarSubtotales,
} from './solicitudes.calculos';

describe('solicitudes.calculos', () => {
  describe('qué incluye cada tipo de pedido', () => {
    it('solo torta no lleva mesa dulce', () => {
      expect(incluyeTorta('Torta')).toBe(true);
      expect(incluyeMesaDulce('Torta')).toBe(false);
    });

    it('solo mesa dulce no lleva torta', () => {
      expect(incluyeTorta('MesaDulce')).toBe(false);
      expect(incluyeMesaDulce('MesaDulce')).toBe(true);
    });

    it('torta con mesa dulce lleva las dos', () => {
      expect(incluyeTorta('TortaConMesaDulce')).toBe(true);
      expect(incluyeMesaDulce('TortaConMesaDulce')).toBe(true);
    });
  });

  describe('porcionesDePeso', () => {
    it('calcula 10 porciones por kilo (100 g por persona)', () => {
      expect(porcionesDePeso(1)).toBe(10);
      expect(porcionesDePeso(4)).toBe(40);
    });

    it('redondea al entero más cercano', () => {
      expect(porcionesDePeso(1.25)).toBe(13);
      expect(porcionesDePeso(1.24)).toBe(12);
    });
  });

  describe('calcularTorta', () => {
    it('suma el peso de los pisos y lo multiplica por el precio del kilo', () => {
      const torta = calcularTorta([2, 1.5, 1], 38000);

      expect(torta.pesoTotalKg).toBe(4.5);
      expect(torta.porcionesTotales).toBe(45);
      expect(torta.precioBase).toBe(171000);
    });

    it('numera los pisos en el orden recibido y calcula las porciones de cada uno', () => {
      const torta = calcularTorta([3, 1], 49000);

      expect(torta.pisos).toEqual([
        { numeroPiso: 1, pesoKg: 3, porciones: 30 },
        { numeroPiso: 2, pesoKg: 1, porciones: 10 },
      ]);
    });

    it('con pesos con decimales no arrastra errores de coma flotante', () => {
      const torta = calcularTorta([1.1, 2.2], 38000);

      expect(torta.pesoTotalKg).toBe(3.3);
      expect(torta.precioBase).toBe(125400);
    });
  });

  describe('mesa dulce', () => {
    it('el precio de una unidad es el de la docena dividido 12', () => {
      expect(precioPorUnidad(14400, 12)).toBe(1200);
    });

    it('redondea al centavo cuando la división no es exacta', () => {
      expect(precioPorUnidad(1000, 12)).toBe(83.33);
    });

    it('media docena sale la mitad que la docena', () => {
      const linea = calcularLineaDeMesaDulce(6, precioPorUnidad(14400, 12));

      expect(linea.subtotal).toBe(7200);
    });

    it('suma los subtotales de las líneas', () => {
      const lineas = [
        calcularLineaDeMesaDulce(6, 800),
        calcularLineaDeMesaDulce(12, 1500),
      ];

      expect(sumarSubtotales(lineas)).toBe(22800);
    });
  });

  describe('calcularSena', () => {
    it('es el porcentaje del total', () => {
      expect(calcularSena(171000, 50)).toBe(85500);
    });

    it('redondea al centavo', () => {
      expect(calcularSena(100.01, 50)).toBe(50.01);
    });
  });

  describe('fechaLimiteDeRespuesta', () => {
    it('suma días corridos desde el envío', () => {
      const limite = fechaLimiteDeRespuesta(
        new Date('2026-11-10T15:30:00Z'),
        2,
      );

      expect(limite).toEqual(new Date('2026-11-12T15:30:00Z'));
    });
  });
});
