import { efectividad, medirContacto } from './reporte-campana.calculos';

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

  it('cuenta los estados, la tasa y las ventas atribuidas', () => {
    expect(
      efectividad([
        { estado: 'Reactivado', montoReactivacion: 1500, comprasEnPlazo: 4500 },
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
    });
  });

  it('sin contactos no hay tasa', () => {
    expect(efectividad([]).tasaReactivacion).toBeNull();
  });
});
