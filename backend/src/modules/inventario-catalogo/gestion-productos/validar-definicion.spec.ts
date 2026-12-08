import type { DefinicionProductoDto } from './dto/definicion-producto.dto';
import {
  type ContextoDeValidacion,
  validarDefinicion,
} from './validar-definicion';

const contexto: ContextoDeValidacion = {
  insumos: new Map([
    ['harina', { activo: true, sigla: 'kg', nombre: 'Harina' }],
    ['huevos', { activo: true, sigla: 'u', nombre: 'Huevos' }],
    ['viejo', { activo: false, sigla: 'kg', nombre: 'Viejo' }],
  ]),
  unidades: new Map([
    ['u-kg', 'kg'],
    ['u-g', 'g'],
    ['u-u', 'u'],
    ['u-l', 'l'],
  ]),
  productos: new Map([
    ['torta', { activo: true, nombre: 'Torta' }],
    ['inactivo', { activo: false, nombre: 'Viejo' }],
  ]),
};

const harina = { insumoId: 'harina', cantidad: 500, unidadMedidaId: 'u-g' };

function torta(
  cambios: Partial<DefinicionProductoDto> = {},
): DefinicionProductoDto {
  return {
    nombre: 'Torta',
    categoriaId: 'c1',
    tipoProducto: 'Elaborado',
    vendeEnVidriera: true,
    vendeEnMesaDulce: false,
    unidadBase: 'porción',
    porcentajeGastosIndirectos: 10,
    porcentajeMargen: 50,
    presentaciones: [{ nombre: 'Entera', unidadesBase: 8, precioVenta: 20000 }],
    escalas: [
      {
        unidadesRinde: 8,
        tiempoElaboracionHoras: 2,
        esReferencia: true,
        insumos: [harina],
      },
    ],
    ...cambios,
  };
}

/** Escalas de mesa dulce de 6 en 6 hasta `maxima`, con la de 12 como referencia. */
function escalasDeMesaDulce(maxima: number) {
  const escalas = [];
  for (let n = 6; n <= maxima; n += 6) {
    escalas.push({
      unidadesRinde: n,
      tiempoElaboracionHoras: 1,
      esReferencia: n === 12,
      insumos: [harina],
    });
  }
  return escalas;
}

describe('validarDefinicion', () => {
  it('acepta un producto elaborado bien definido', () => {
    expect(validarDefinicion(torta(), contexto, true)).toEqual({});
  });

  it('exige un lugar de venta y presentaciones sin nombres repetidos', () => {
    const errores = validarDefinicion(
      torta({
        vendeEnVidriera: false,
        presentaciones: [
          { nombre: 'Entera', unidadesBase: 8, precioVenta: 1 },
          { nombre: 'ENTERA', unidadesBase: 1, precioVenta: 1 },
        ],
      }),
      contexto,
      true,
    );
    expect(errores.vendeEnVidriera).toBeDefined();
    expect(errores['presentaciones.1.nombre']).toBeDefined();
  });

  it('exige el precio solo al guardar', () => {
    const sinPrecio = torta({
      presentaciones: [{ nombre: 'Entera', unidadesBase: 8 }],
    });
    expect(validarDefinicion(sinPrecio, contexto, true)).toHaveProperty([
      'presentaciones.0.precioVenta',
    ]);
    expect(validarDefinicion(sinPrecio, contexto, false)).toEqual({});
  });

  it('controla los insumos de cada escala: activos, sin repetir y en una unidad compatible', () => {
    const errores = validarDefinicion(
      torta({
        escalas: [
          {
            unidadesRinde: 8,
            tiempoElaboracionHoras: 2,
            esReferencia: true,
            insumos: [
              harina,
              harina,
              { insumoId: 'viejo', cantidad: 1, unidadMedidaId: 'u-kg' },
              { insumoId: 'huevos', cantidad: 1, unidadMedidaId: 'u-l' },
            ],
          },
        ],
      }),
      contexto,
      true,
    );
    expect(errores['escalas.0.insumos.1.insumoId']).toEqual([
      'Harina está repetido.',
    ]);
    expect(errores['escalas.0.insumos.2.insumoId']).toBeDefined();
    expect(errores['escalas.0.insumos.3.unidadMedidaId'][0]).toContain(
      'se mide en u',
    );
  });

  it('exige una sola escala de referencia', () => {
    const errores = validarDefinicion(
      torta({
        escalas: [
          {
            unidadesRinde: 8,
            tiempoElaboracionHoras: 2,
            esReferencia: false,
            insumos: [harina],
          },
          {
            unidadesRinde: 16,
            tiempoElaboracionHoras: 3,
            esReferencia: false,
            insumos: [harina],
          },
        ],
      }),
      contexto,
      true,
    );
    expect(errores.escalas).toBeDefined();
  });

  describe('mesa dulce', () => {
    const mesaDulce = (cambios: Partial<DefinicionProductoDto>) =>
      torta({
        vendeEnVidriera: false,
        vendeEnMesaDulce: true,
        unidadBase: 'unidad',
        escalaMaximaMesaDulce: 24,
        presentaciones: [
          { nombre: 'Docena', unidadesBase: 12, precioVenta: 9000 },
        ],
        escalas: escalasDeMesaDulce(24),
        ...cambios,
      });

    it('acepta escalas de 6 en 6 hasta la máxima con la de 12 como referencia', () => {
      expect(validarDefinicion(mesaDulce({}), contexto, true)).toEqual({});
    });

    it('indica las escalas que faltan', () => {
      const errores = validarDefinicion(
        mesaDulce({
          escalas: escalasDeMesaDulce(24).filter((e) => e.unidadesRinde !== 18),
        }),
        contexto,
        true,
      );
      expect(errores.escalas).toContain(
        'En mesa dulce las escalas van de 6 en 6 hasta 24. Faltan: 18.',
      );
    });

    it('exige la presentación por docena', () => {
      const errores = validarDefinicion(
        mesaDulce({
          presentaciones: [
            { nombre: 'Unidad', unidadesBase: 1, precioVenta: 900 },
          ],
        }),
        contexto,
        true,
      );
      expect(errores.presentaciones).toBeDefined();
    });
  });

  describe('cajas y packs', () => {
    const caja = (cambios: Partial<DefinicionProductoDto>) =>
      torta({
        tipoProducto: 'Compuesto',
        unidadBase: 'caja',
        escalas: [],
        presentaciones: [
          { nombre: 'Caja', unidadesBase: 1, precioVenta: 10000 },
        ],
        componentes: [{ productoId: 'torta', cantidad: 2 }],
        insumosAdicionales: [
          { insumoId: 'huevos', cantidad: 1, unidadMedidaId: 'u-u' },
        ],
        ...cambios,
      });

    it('acepta componentes activos e insumos adicionales', () => {
      expect(validarDefinicion(caja({}), contexto, true)).toEqual({});
    });

    it('no acepta componentes inactivos, repetidos ni el propio producto', () => {
      const errores = validarDefinicion(
        caja({
          componentes: [
            { productoId: 'inactivo', cantidad: 1 },
            { productoId: 'torta', cantidad: 1 },
            { productoId: 'torta', cantidad: 1 },
            { productoId: 'propio', cantidad: 1 },
          ],
        }),
        { ...contexto, productoId: 'propio' },
        true,
      );
      expect(Object.keys(errores)).toEqual([
        'componentes.0.productoId',
        'componentes.2.productoId',
        'componentes.3.productoId',
      ]);
    });

    it('exige al menos un componente', () => {
      expect(
        validarDefinicion(caja({ componentes: [] }), contexto, true)
          .componentes,
      ).toBeDefined();
    });
  });
});
