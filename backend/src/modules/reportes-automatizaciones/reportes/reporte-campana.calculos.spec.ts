import {
  compararPorcentajes,
  type ContactoConCupon,
  efectividad,
  medirContacto,
} from './reporte-campana.calculos';

const contacto = new Date('2026-11-01T12:00:00Z');
const compra = (fecha: string, monto: number) => ({
  fechaHora: new Date(fecha),
  monto,
});

describe('Efectividad de la campaña', () => {
  it('la compra de reactivación es la primera dentro del plazo', () => {
    const medido = medirContacto(
      { estado: 'Reactivado', fechaContacto: contacto },
      [
        compra('2026-10-20T12:00:00Z', 9999),
        compra('2026-11-10T12:00:00Z', 3000),
        compra('2026-11-05T12:00:00Z', 1500),
        compra('2026-12-20T12:00:00Z', 7000),
      ],
      30,
    );
    expect(medido).toEqual({
      estado: 'Reactivado',
      montoReactivacion: 1500,
      comprasEnPlazo: 4500,
    });
  });

  it('quien no se reactivó no suma ventas', () => {
    expect(
      medirContacto(
        { estado: 'NoRespondio', fechaContacto: contacto },
        [compra('2026-11-05T12:00:00Z', 1500)],
        30,
      ),
    ).toEqual({
      estado: 'NoRespondio',
      montoReactivacion: null,
      comprasEnPlazo: 0,
    });
  });

  it('cuenta los estados, la tasa, las ventas atribuidas y el uso del cupón', () => {
    expect(
      efectividad([
        {
          estado: 'Reactivado',
          montoReactivacion: 1500,
          comprasEnPlazo: 4500,
          usoCupon: {
            monto: 1350,
            descuento: 150,
            costo: 600,
            costoIncompleto: false,
          },
        },
        { estado: 'NoRespondio', montoReactivacion: null, comprasEnPlazo: 0 },
        { estado: 'Contactado', montoReactivacion: null, comprasEnPlazo: 0 },
      ]),
    ).toEqual({
      contactados: 3,
      reactivados: 1,
      noRespondieron: 1,
      enSeguimiento: 1,
      tasaReactivacion: 33.3,
      ventasAtribuidas: 4500,
      usaronCupon: 1,
      ventasConCupon: 1350,
      descuentoOtorgado: 150,
    });
  });

  it('sin contactos no hay tasa', () => {
    expect(efectividad([]).tasaReactivacion).toBeNull();
  });
});

describe('Comparación de los porcentajes del cupón', () => {
  const uso = (monto: number, costo: number) => ({
    monto,
    descuento: 100,
    costo,
    costoIncompleto: false,
  });
  /** `n` contactados del grupo con ese porcentaje; los primeros `usos` compraron con el cupón. */
  const contactos = (
    porcentaje: number,
    n: number,
    usos: { monto: number; costo: number }[],
  ): ContactoConCupon[] =>
    Array.from({ length: n }, (_, i) => ({
      segmento: 'Ocasional',
      porcentaje,
      uso: usos[i] ? uso(usos[i].monto, usos[i].costo) : null,
    }));
  const regla = new Map([
    ['Ocasional' as const, { porcentajePrincipal: 10, porcentajePrueba: 20 }],
  ]);

  it('el ejemplo del 10% y el 20%: gana el que deja más ganancia por contactado', () => {
    // 10%: 4 de 40 compran $20.000 con $12.000 de costo → $8.000 c/u → $800 por contactado.
    // 20%: 10 de 40 compran $20.000 con $14.000 de costo → $6.000 c/u → $1.500 por contactado.
    const [grupo] = compararPorcentajes(
      [
        ...contactos(10, 40, Array(4).fill({ monto: 20000, costo: 12000 })),
        ...contactos(20, 40, Array(10).fill({ monto: 20000, costo: 14000 })),
      ],
      regla,
    );
    expect(
      grupo.porcentajes.map((p) => [
        p.porcentaje,
        p.papel,
        p.tasaUso,
        p.gananciaPorContactado,
      ]),
    ).toEqual([
      [10, 'principal', 10, 800],
      [20, 'de prueba', 25, 1500],
    ]);
    expect(grupo.recomendacion).toMatchObject({
      porcentaje: 20,
      cambiaElPrincipal: true,
    });
    expect(grupo.recomendacion?.mensaje).toMatch(
      /Te recomendamos usar el 20% como principal\.$/,
    );
  });

  it('si el principal deja más, recomienda seguir con él', () => {
    const [grupo] = compararPorcentajes(
      [
        ...contactos(10, 10, Array(5).fill({ monto: 10000, costo: 4000 })),
        ...contactos(20, 10, Array(5).fill({ monto: 10000, costo: 6000 })),
      ],
      regla,
    );
    expect(grupo.recomendacion).toMatchObject({
      porcentaje: 10,
      cambiaElPrincipal: false,
    });
    expect(grupo.recomendacion?.mensaje).toMatch(/Conviene seguir con el 10%/);
  });

  it('sin el mínimo de contactados en cada porcentaje, no recomienda y explica por qué', () => {
    const [grupo] = compararPorcentajes(
      [...contactos(10, 10, []), ...contactos(20, 9, [])],
      regla,
      10,
    );
    expect(grupo.recomendacion).toBeNull();
    expect(grupo.aviso).toMatch(/tiene que llegar a 10 clientes contactados/);
  });

  it('si los dos porcentajes son iguales, no hay nada que comparar', () => {
    const [grupo] = compararPorcentajes(
      contactos(12, 30, []),
      new Map([
        [
          'Ocasional' as const,
          { porcentajePrincipal: 12, porcentajePrueba: 12 },
        ],
      ]),
    );
    expect(grupo.recomendacion).toBeNull();
    expect(grupo.aviso).toMatch(/no se está probando otro porcentaje/);
  });

  it('solo muestra los grupos que tienen contactos', () => {
    expect(compararPorcentajes([], regla)).toEqual([]);
  });
});
