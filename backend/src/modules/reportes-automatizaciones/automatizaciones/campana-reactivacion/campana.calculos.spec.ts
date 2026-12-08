import {
  armarCorreo,
  categoriasFavoritas,
  elegirDestinatarios,
  elegirPorcentaje,
  generarCodigoCupon,
  leTocaCorrer,
  listaEnCastellano,
  normalizarCodigoCupon,
  productosPreferidos,
  proximaEjecucion,
  tipoMensajeDe,
  VARIABLES_SIN_COMPRAS,
  variablesDesconocidas,
  vencimientoDelCupon,
} from './campana.calculos';
import { armarRecordatorio, descuentoDelCupon } from './cupon.calculos';

const HOY = '2026-11-14';
const AHORA = new Date('2026-11-14T15:00:00Z');
const hace = (dias: number) => {
  const fecha = new Date(Date.UTC(2026, 10, 14 - dias));
  return fecha.toISOString().slice(0, 10);
};

describe('Campaña: a quién se le escribe y a qué grupo pertenece (CP-08)', () => {
  const clientes = [
    { id: 'A', fechaRegistro: hace(200), fechaUltimaCompra: hace(45) },
    { id: 'B', fechaRegistro: hace(200), fechaUltimaCompra: hace(10) },
    { id: 'C', fechaRegistro: hace(300), fechaUltimaCompra: hace(90) },
    { id: 'D', fechaRegistro: HOY, fechaUltimaCompra: null },
    { id: 'E', fechaRegistro: hace(40), fechaUltimaCompra: null },
  ];
  const compras = new Map([
    ['A', 1],
    ['B', 5],
    ['C', 3],
  ]);
  const elegir = (ultimo = new Map<string, Date>()) =>
    elegirDestinatarios(clientes, HOY, 30, ultimo, AHORA, compras, 3);

  it('inactivos y registrados sin compras que superan el umbral, cada uno en su grupo', () => {
    expect(elegir().map((e) => [e.cliente.id, e.segmento])).toEqual([
      ['A', 'Ocasional'],
      ['C', 'Frecuente'],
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
      new Map(),
      3,
    );
    expect(elegidos).toHaveLength(1);
  });

  it('a quien ya se le escribió dentro del umbral no se le vuelve a escribir', () => {
    const ultimo = new Map([['A', new Date('2026-11-10T12:00:00Z')]]);
    expect(elegir(ultimo).map((e) => e.cliente.id)).toEqual(['C', 'E']);
  });

  it('pasado el umbral desde el último contacto, se le vuelve a escribir', () => {
    const ultimo = new Map([['A', new Date('2026-10-01T12:00:00Z')]]);
    expect(elegir(ultimo).map((e) => e.cliente.id)).toEqual(['A', 'C', 'E']);
  });

  it('el mensaje sale del grupo', () => {
    expect(tipoMensajeDe('SinCompras')).toBe('SinCompras');
    expect(tipoMensajeDe('Ocasional')).toBe('Inactivo');
    expect(tipoMensajeDe('Frecuente')).toBe('Inactivo');
  });
});

describe('Campaña: categoría favorita', () => {
  it('suma vidriera y pedidos y elige la de más unidades', () => {
    const favoritas = categoriasFavoritas([
      { clienteId: 'A', categoriaId: 't', categoria: 'Tortas', unidades: 2 },
      {
        clienteId: 'A',
        categoriaId: 'g',
        categoria: 'Galletitas',
        unidades: 3,
      },
      { clienteId: 'A', categoriaId: 't', categoria: 'Tortas', unidades: 6 },
      { clienteId: 'B', categoriaId: 'r', categoria: 'Tartas', unidades: 1 },
    ]);
    expect(favoritas.get('A')).toEqual({ id: 't', nombre: 'Tortas' });
    expect(favoritas.get('B')).toEqual({ id: 'r', nombre: 'Tartas' });
    expect(favoritas.get('C')).toBeUndefined();
  });
});

describe('Cupón: código, porcentaje y vencimiento', () => {
  it('el código tiene 8 caracteres sin los que se confunden', () => {
    const codigo = generarCodigoCupon();
    expect(codigo).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    expect(codigo).not.toMatch(/[01ILO]/);
  });

  it('normaliza lo que escribe una persona', () => {
    expect(normalizarCodigoCupon(' k7q2-mx9p ')).toBe('K7Q2MX9P');
  });

  it('alterna el porcentaje principal y el de prueba según cuántos se entregaron', () => {
    const regla = { porcentajePrincipal: 10, porcentajePrueba: 15 };
    expect(elegirPorcentaje(regla, new Map())).toBe(10);
    expect(elegirPorcentaje(regla, new Map([[10, 1]]))).toBe(15);
    expect(
      elegirPorcentaje(
        regla,
        new Map([
          [10, 3],
          [15, 3],
        ]),
      ),
    ).toBe(10);
  });

  it('si los dos porcentajes son iguales, no hay prueba', () => {
    const regla = { porcentajePrincipal: 12, porcentajePrueba: 12 };
    expect(elegirPorcentaje(regla, new Map([[12, 9]]))).toBe(12);
  });

  it('vence al final del día en que termina el seguimiento (hora de Argentina)', () => {
    // 14/11 a las 12:00 de Argentina + 30 días = 14/12, vence a las 23:59:59.999 de Argentina.
    expect(
      vencimientoDelCupon(new Date('2026-11-14T15:00:00Z'), 30).toISOString(),
    ).toBe('2026-12-15T02:59:59.999Z');
  });
});

describe('Cupón: cuánto descuenta', () => {
  const linea = (
    categoriaId: string,
    precioUnitario: number,
    costoUnitario: number | null,
    cantidad = 1,
  ) => ({ categoriaId, precioUnitario, costoUnitario, cantidad });

  it('descuenta el porcentaje solo en los productos de su categoría', () => {
    const { porLinea, total } = descuentoDelCupon(
      [linea('tortas', 10000, 4000, 2), linea('tartas', 8000, 3000)],
      { porcentaje: 15, categoriaId: 'tortas' },
    );
    expect(porLinea).toEqual([3000, 0]);
    expect(total).toBe(3000);
  });

  it('sin categoría, vale para toda la vidriera', () => {
    const { total } = descuentoDelCupon(
      [linea('tortas', 10000, 4000), linea('tartas', 8000, 3000)],
      { porcentaje: 10, categoriaId: null },
    );
    expect(total).toBe(1800);
  });

  it('nunca deja un producto por debajo de su costo', () => {
    const { porLinea } = descuentoDelCupon([linea('tortas', 10000, 9500, 3)], {
      porcentaje: 20,
      categoriaId: null,
    });
    // El 20% serían 2000 por unidad, pero solo hay 500 de margen.
    expect(porLinea).toEqual([1500]);
  });

  it('un producto sin costo calculado, o que ya se vende al costo, no tiene descuento', () => {
    const { total } = descuentoDelCupon(
      [linea('tortas', 10000, null), linea('tortas', 5000, 6000)],
      { porcentaje: 20, categoriaId: null },
    );
    expect(total).toBe(0);
  });

  it('redondea a los centavos para abajo', () => {
    const { total } = descuentoDelCupon([linea('tortas', 999.99, 0)], {
      porcentaje: 15,
      categoriaId: null,
    });
    expect(total).toBe(149.99);
  });
});

describe('Campaña: plantillas y correo', () => {
  const cupon = {
    codigo: 'K7Q2MX9P',
    porcentaje: 15,
    categoria: 'Tortas',
    vence: new Date('2026-12-15T02:59:59.999Z'),
  };

  it('detecta variables que no existen', () => {
    expect(
      variablesDesconocidas(
        'Hola {nombre_cliente}, usá {codigo} en {categoria_favorita} con {codigo_cupon}',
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
      categoriaFavorita: 'Tortas',
      cupon,
      urlTienda: 'http://tienda.test',
    });
    expect(correo.asunto).toBe('¡Te extrañamos, Ana!');
    expect(correo.texto).toContain('Volvé por tortas <ya>.');
    expect(correo.html).toContain('<p>Volvé por tortas &lt;ya&gt;.</p>');
    expect(correo.html).toContain('href="http://tienda.test"');
  });

  it('siempre agrega el cupón, aunque la plantilla no use sus variables', () => {
    const correo = armarCorreo({
      plantilla: 'Hola {nombre_cliente}',
      tipo: 'Inactivo',
      nombre: 'Ana',
      categoriaFavorita: 'Tortas',
      cupon,
      urlTienda: 'http://tienda.test',
    });
    expect(correo.texto).toContain('Tu cupón: K7Q2MX9P');
    expect(correo.texto).toContain('15% de descuento en tortas');
    expect(correo.texto).toContain('14 de diciembre de 2026');
  });

  it('reemplaza las variables del cupón', () => {
    const correo = armarCorreo({
      plantilla:
        '{codigo_cupon} {porcentaje_cupon} {categoria_cupon} {fecha_vencimiento_codigo}',
      tipo: 'SinCompras',
      nombre: 'Ana',
      categoriaFavorita: null,
      cupon: { ...cupon, categoria: null },
      urlTienda: 'http://tienda.test',
    });
    expect(correo.texto).toContain(
      'K7Q2MX9P 15% toda la vidriera lunes, 14 de diciembre de 2026',
    );
  });

  it('sin categoría favorita usa "nuestros productos" (E4)', () => {
    const correo = armarCorreo({
      plantilla: 'Mirá {categoria_favorita}',
      tipo: 'Inactivo',
      nombre: 'Ana',
      categoriaFavorita: null,
      cupon,
      urlTienda: 'http://tienda.test',
    });
    expect(correo.texto).toContain('Mirá nuestros productos');
  });

  it('nombra los productos favoritos del cliente, hasta tres', () => {
    const correo = (productosFavoritos: string[]) =>
      armarCorreo({
        plantilla: 'Te gustan {productos_favoritos}.',
        tipo: 'Inactivo',
        nombre: 'Ana',
        categoriaFavorita: 'Tortas',
        productosFavoritos,
        cupon,
        urlTienda: 'http://tienda.test',
      }).texto;

    expect(correo(['Torta Oreo'])).toContain('Te gustan Torta Oreo.');
    expect(correo(['Torta Oreo', 'Rogel'])).toContain('Torta Oreo y Rogel.');
    expect(correo(['Torta Oreo', 'Rogel', 'Chocotorta', 'Tarta'])).toContain(
      'Torta Oreo, Rogel y Chocotorta.',
    );
  });

  it('sin productos favoritos usa "nuestros productos"', () => {
    const correo = armarCorreo({
      plantilla: 'Te gustan {productos_favoritos}.',
      tipo: 'Inactivo',
      nombre: 'Ana',
      categoriaFavorita: null,
      cupon,
      urlTienda: 'http://tienda.test',
    });
    expect(correo.texto).toContain('Te gustan nuestros productos.');
  });

  it('arma la lista en castellano y se queda con los primeros productos de cada cliente', () => {
    expect(listaEnCastellano([])).toBe('');
    expect(listaEnCastellano(['A', 'B', 'C'])).toBe('A, B y C');
    expect(
      productosPreferidos([
        { clienteId: 'c1', producto: 'A' },
        { clienteId: 'c2', producto: 'X' },
        { clienteId: 'c1', producto: 'B' },
        { clienteId: 'c1', producto: 'C' },
        { clienteId: 'c1', producto: 'D' },
      ]),
    ).toEqual(
      new Map([
        ['c1', ['A', 'B', 'C']],
        ['c2', ['X']],
      ]),
    );
  });

  it('el recordatorio dice el código y hasta cuándo vale', () => {
    const correo = armarRecordatorio({
      nombre: 'Ana',
      cupon,
      urlTienda: 'http://tienda.test',
    });
    expect(correo.asunto).toBe('Ana, tu cupón del 15% vence pronto');
    expect(correo.texto).toContain('K7Q2MX9P');
    expect(correo.texto).toContain('14 de diciembre de 2026');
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
