import {
  anticipacionMinimaDias,
  calcularLineaDeMesaDulce,
  calcularPrecioTorta,
  calcularPresupuesto,
  costosDeEstimacion,
  desgloseDeTorta,
  tarifaDeCubierta,
  calcularSena,
  calcularTorta,
  fechaLimiteDeRespuesta,
  incluyeMesaDulce,
  incluyeTorta,
  porcionesDePeso,
  precioPorUnidad,
  sumarSubtotales,
  erroresDeArmado,
  validarAnticipacionMaxima,
  validarArmadoDeTorta,
} from './solicitudes.calculos';
import { ErrorDeCampos } from '../../../common/errores/excepciones';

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

  describe('precio automático de la torta', () => {
    const parametros = {
      montoFijoCubiertaCrema: 5000,
      montoFijoCubiertaPastaAzucar: 12000,
      horasManoObraPorKiloCrema: 0.5,
      horasManoObraPorKiloPastaAzucar: 1.25,
      costoManoObraHora: 4000,
    };

    it('cada cubierta tiene su monto fijo y sus horas de trabajo por kilo', () => {
      expect(tarifaDeCubierta('Crema', 38000, parametros)).toEqual({
        precioPorKilo: 38000,
        montoFijo: 5000,
        horasManoObraPorKilo: 0.5,
        valorHora: 4000,
      });
      expect(
        tarifaDeCubierta('PastaDeAzucar', 49000, parametros),
      ).toMatchObject({ montoFijo: 12000, horasManoObraPorKilo: 1.25 });
    });

    it('peso × kilo + monto fijo + peso × horas por kilo × valor de la hora', () => {
      const tarifa = tarifaDeCubierta('PastaDeAzucar', 49000, parametros);

      expect(calcularPrecioTorta(3.5, tarifa)).toEqual({
        precioBase: 171500,
        montoFijoCubierta: 12000,
        horasManoObra: 4.38,
        manoObra: 17520,
        total: 201020,
      });
    });

    it('el desglose guarda los valores aplicados, para que un cambio posterior no altere el pedido', () => {
      const tarifa = tarifaDeCubierta('Crema', 38000, parametros);

      expect(desgloseDeTorta(2, tarifa)).toEqual({
        precioKiloCubiertaAplicado: 38000,
        montoFijoCubiertaAplicado: 5000,
        horasManoObraPorKiloAplicadas: 0.5,
        horasManoObra: 1,
        valorHoraAplicado: 4000,
      });
    });

    it('un pedido anterior al precio automático suma su diseño y sus insumos especiales', () => {
      expect(
        costosDeEstimacion({
          costoDiseno: 8000,
          montoInsumosEspeciales: 5000,
          montoFijoCubiertaAplicado: null,
          horasManoObra: 3,
        }),
      ).toEqual({ montoFijo: 13000, horasManoObra: 3 });
    });
  });

  describe('calcularPresupuesto', () => {
    it('una torta suma al precio base el monto fijo y la mano de obra', () => {
      const presupuesto = calcularPresupuesto({
        precioBaseTorta: 152000,
        costos: { montoFijo: 13000, horasManoObra: 3 },
        valorHora: 4000,
        subtotalMesaDulce: null,
        porcentajeSena: 50,
      });

      expect(presupuesto).toEqual({
        manoObra: 12000,
        subtotalEstimacion: 25000,
        totalTorta: 177000,
        totalMesaDulce: 0,
        total: 177000,
        sena: 88500,
        saldo: 88500,
      });
    });

    it('las horas pueden tener decimales y la mano de obra se redondea al centavo', () => {
      const presupuesto = calcularPresupuesto({
        precioBaseTorta: 38000,
        costos: { montoFijo: 0, horasManoObra: 1.5 },
        valorHora: 3333.33,
        subtotalMesaDulce: null,
        porcentajeSena: 50,
      });

      expect(presupuesto.manoObra).toBe(5000);
      expect(presupuesto.total).toBe(43000);
    });

    it('una mesa dulce sola no tiene estimación: el total sale de los productos', () => {
      const presupuesto = calcularPresupuesto({
        precioBaseTorta: null,
        costos: null,
        valorHora: 4000,
        subtotalMesaDulce: 21600,
        porcentajeSena: 50,
      });

      expect(presupuesto).toMatchObject({
        manoObra: 0,
        subtotalEstimacion: 0,
        totalTorta: 0,
        total: 21600,
        sena: 10800,
        saldo: 10800,
      });
    });

    it('una torta con mesa dulce suma las dos partes', () => {
      const presupuesto = calcularPresupuesto({
        precioBaseTorta: 76000,
        costos: { montoFijo: 4000, horasManoObra: 2 },
        valorHora: 4000,
        subtotalMesaDulce: 10800,
        porcentajeSena: 50,
      });

      expect(presupuesto.totalTorta).toBe(88000);
      expect(presupuesto.total).toBe(98800);
      expect(presupuesto.sena).toBe(49400);
    });

    it('la seña y el saldo siempre suman el total, aunque haya que redondear', () => {
      const presupuesto = calcularPresupuesto({
        precioBaseTorta: 100.01,
        costos: null,
        valorHora: 0,
        subtotalMesaDulce: null,
        porcentajeSena: 50,
      });

      expect(presupuesto.sena + presupuesto.saldo).toBeCloseTo(
        presupuesto.total,
        2,
      );
    });
  });

  describe('anticipación máxima', () => {
    it('acepta hasta el último día permitido y rechaza el siguiente, junto a la fecha', () => {
      expect(() =>
        validarAnticipacionMaxima('2026-12-19', '2026-11-19', 30),
      ).not.toThrow();
      expect(() =>
        validarAnticipacionMaxima('2026-12-20', '2026-11-19', 30),
      ).toThrow(
        'Se puede encargar con hasta 30 días de anticipación: elegí una fecha hasta el sábado, 19 de diciembre de 2026.',
      );
    });
  });

  describe('armado de la torta', () => {
    const piso = (
      pesoKg: number,
      forma = 'Redonda',
      formaPersonalizada?: string,
    ) => ({
      forma,
      formaPersonalizada,
      pesoKg,
    });
    const erroresDe = (pisos: ReturnType<typeof piso>[]) => {
      try {
        validarArmadoDeTorta(pisos);
        return null;
      } catch (error) {
        expect(error).toBeInstanceOf(ErrorDeCampos);
        return (error as ErrorDeCampos).errores;
      }
    };

    it('mientras se arma, avisa lo que ya se puede saber y saltea los pisos sin peso ni forma', () => {
      expect(
        erroresDeArmado([
          { forma: 'Redonda', pesoKg: 2 },
          { forma: '', pesoKg: null },
          { forma: 'Redonda', pesoKg: 3 },
        ]),
      ).toEqual({});
      expect(
        erroresDeArmado([
          { forma: 'Redonda', pesoKg: 1 },
          { forma: 'Redonda', pesoKg: 1.5 },
        ]),
      ).toEqual({
        'pisos.1.pesoKg': [
          'El piso 2 no puede pesar más que el piso 1, que va abajo (1 kg).',
        ],
      });
    });

    it('acepta pisos que pesan menos o lo mismo que el de abajo, con la misma forma', () => {
      expect(erroresDe([piso(3), piso(2), piso(2), piso(1)])).toBeNull();
      expect(erroresDe([piso(2)])).toBeNull();
    });

    it('rechaza un piso más pesado que el de abajo, marcando ese piso', () => {
      expect(erroresDe([piso(2), piso(1), piso(1.5)])).toEqual({
        'pisos.2.pesoKg': [
          'El piso 3 no puede pesar más que el piso 2, que va abajo (1 kg).',
        ],
      });
    });

    it('rechaza pisos con formas distintas, también si la forma es "Otra" con distinto texto', () => {
      expect(erroresDe([piso(2), piso(1, 'Cuadrada')])).toEqual({
        'pisos.1.forma': [
          'Todos los pisos de la torta tienen que tener la misma forma.',
        ],
      });
      expect(
        erroresDe([piso(2, 'Otra', 'Castillo'), piso(1, 'Otra', ' castillo ')]),
      ).toBeNull();
      expect(
        erroresDe([piso(2, 'Otra', 'Castillo'), piso(1, 'Otra', 'Nube')]),
      ).not.toBeNull();
    });
  });
});

describe('anticipacionMinimaDias', () => {
  const config = {
    anticipacionMinimaTortaDias: 4,
    anticipacionMinimaMesaDulceDias: 15,
    anticipacionMinimaTortaMesaDulceDias: 20,
  };

  it.each([
    ['Torta', 4],
    ['MesaDulce', 15],
    ['TortaConMesaDulce', 20],
  ] as const)('para %s son %i días', (tipo, dias) => {
    expect(anticipacionMinimaDias(tipo, config)).toBe(dias);
  });
});
