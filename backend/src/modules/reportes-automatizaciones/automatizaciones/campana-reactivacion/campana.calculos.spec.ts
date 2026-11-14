import {
  armarCorreo,
  categoriasFavoritas,
  elegirDestinatarios,
  leTocaCorrer,
  proximaEjecucion,
  VARIABLES_SIN_COMPRAS,
  variablesDesconocidas,
} from './campana.calculos';

const HOY = '2026-11-14';
const AHORA = new Date('2026-11-14T15:00:00Z');
const hace = (dias: number) => {
  const fecha = new Date(Date.UTC(2026, 10, 14 - dias));
  return fecha.toISOString().slice(0, 10);
};

describe('Campaña: a quién se le escribe (CP-08)', () => {
  const clientes = [
    { id: 'A', fechaRegistro: hace(200), fechaUltimaCompra: hace(45) },
    { id: 'B', fechaRegistro: hace(200), fechaUltimaCompra: hace(10) },
    { id: 'D', fechaRegistro: HOY, fechaUltimaCompra: null },
    { id: 'E', fechaRegistro: hace(40), fechaUltimaCompra: null },
  ];

  it('inactivos y registrados sin compras que superan el umbral, cada uno con su mensaje', () => {
    const elegidos = elegirDestinatarios(clientes, HOY, 30, new Map(), AHORA);
    expect(elegidos.map((e) => [e.cliente.id, e.tipo])).toEqual([
      ['A', 'Inactivo'],
      ['E', 'SinCompras'],
    ]);
  });

  it('justo en el umbral ya se le escribe', () => {
    const elegidos = elegirDestinatarios(
      [{ id: 'X', fechaRegistro: hace(100), fechaUltimaCompra: hace(30) }],
      HOY,
      30,
      new Map(),
      AHORA,
    );
    expect(elegidos).toHaveLength(1);
  });

  it('a quien ya se le escribió dentro del umbral no se le vuelve a escribir', () => {
    const ultimo = new Map([['A', new Date('2026-11-10T12:00:00Z')]]);
    const elegidos = elegirDestinatarios(clientes, HOY, 30, ultimo, AHORA);
    expect(elegidos.map((e) => e.cliente.id)).toEqual(['E']);
  });

  it('pasado el umbral desde el último contacto, se le vuelve a escribir', () => {
    const ultimo = new Map([['A', new Date('2026-10-01T12:00:00Z')]]);
    const elegidos = elegirDestinatarios(clientes, HOY, 30, ultimo, AHORA);
    expect(elegidos.map((e) => e.cliente.id)).toEqual(['A', 'E']);
  });
});

describe('Campaña: categoría favorita', () => {
  it('suma vidriera y pedidos y elige la de más unidades', () => {
    const favoritas = categoriasFavoritas([
      { clienteId: 'A', categoria: 'Tortas', unidades: 2 },
      { clienteId: 'A', categoria: 'Galletitas', unidades: 3 },
      { clienteId: 'A', categoria: 'Tortas', unidades: 6 },
      { clienteId: 'B', categoria: 'Tartas', unidades: 1 },
    ]);
    expect(favoritas.get('A')).toBe('tortas');
    expect(favoritas.get('B')).toBe('tartas');
    expect(favoritas.get('C')).toBeUndefined();
  });
});

describe('Campaña: plantillas y correo', () => {
  it('detecta variables que no existen', () => {
    expect(
      variablesDesconocidas(
        'Hola {nombre_cliente}, usá {codigo} en {categoria_favorita}',
        VARIABLES_SIN_COMPRAS,
      ),
    ).toEqual(['codigo', 'categoria_favorita']);
  });

  it('reemplaza las variables, arma los párrafos y agrega el enlace a la tienda', () => {
    const correo = armarCorreo({
      plantilla:
        'Hola {nombre_cliente}:\n\nVolvé por {categoria_favorita} <ya>.',
      tipo: 'Inactivo',
      nombre: 'Ana',
      categoriaFavorita: 'tortas',
      urlTienda: 'http://tienda.test',
    });
    expect(correo.asunto).toBe('¡Te extrañamos, Ana!');
    expect(correo.texto).toContain('Volvé por tortas <ya>.');
    expect(correo.html).toContain('<p>Volvé por tortas &lt;ya&gt;.</p>');
    expect(correo.html).toContain('href="http://tienda.test"');
  });

  it('sin categoría favorita usa "nuestros productos" (E4)', () => {
    const correo = armarCorreo({
      plantilla: 'Mirá {categoria_favorita}',
      tipo: 'Inactivo',
      nombre: 'Ana',
      categoriaFavorita: null,
      urlTienda: 'http://tienda.test',
    });
    expect(correo.texto).toContain('Mirá nuestros productos');
  });
});

describe('Campaña: cuándo corre', () => {
  // 16/11/2026 es lunes; 09:00 de Argentina = 12:00 UTC.
  const lunes = '2026-11-16';

  it('el lunes después de las 09:00 le toca, si no corrió en ese turno', () => {
    const despues = new Date('2026-11-16T12:05:00Z');
    expect(leTocaCorrer(despues, lunes, 1, '09:00:00', null)).toBe(true);
    expect(
      leTocaCorrer(
        despues,
        lunes,
        1,
        '09:00:00',
        new Date('2026-11-16T12:01:00Z'),
      ),
    ).toBe(false);
  });

  it('antes de la hora, u otro día, no le toca', () => {
    expect(
      leTocaCorrer(
        new Date('2026-11-16T11:55:00Z'),
        lunes,
        1,
        '09:00:00',
        null,
      ),
    ).toBe(false);
    expect(leTocaCorrer(AHORA, HOY, 1, '09:00:00', null)).toBe(false);
  });

  it('calcula la próxima ejecución en hora de Argentina', () => {
    expect(
      proximaEjecucion(AHORA, HOY, 1, '09:00:00', null).toISOString(),
    ).toBe('2026-11-16T12:00:00.000Z');
  });
});
