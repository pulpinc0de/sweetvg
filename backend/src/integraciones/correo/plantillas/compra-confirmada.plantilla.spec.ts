import {
  DIRECCION_DEL_LOCAL,
  plantillaCompraConfirmada,
} from './compra-confirmada.plantilla';

const datos = {
  para: 'ana@correo.com',
  nombre: 'Ana',
  numeroVenta: 57,
  lineas: [
    {
      descripcion: 'Torta (Porción)',
      cantidad: 2,
      precioUnitario: 3000,
      subtotal: 6000,
    },
  ],
  total: 6000,
  // 10/11/2026 08:30 hora de Argentina.
  retiro: new Date('2026-11-10T11:30:00.000Z'),
  enlace: 'http://localhost:3001/compra/abc',
};

describe('plantillaCompraConfirmada', () => {
  it('incluye el número de compra, el detalle, el total, el retiro y la dirección del local', () => {
    const m = plantillaCompraConfirmada(datos);
    expect(m.para).toBe('ana@correo.com');
    expect(m.asunto).toContain('57');
    expect(m.texto).toContain('Hola Ana!');
    expect(m.texto).toContain('2 × Torta (Porción)');
    expect(m.texto).toMatch(/Total pagado: \$\s?6\.000,00/);
    expect(m.texto).toContain('martes, 10 de noviembre de 2026');
    expect(m.texto).toContain('08:30');
    expect(m.texto).toContain(DIRECCION_DEL_LOCAL);
    expect(m.texto).toContain('http://localhost:3001/compra/abc');
  });

  it('le dice al cliente qué mostrar al retirar', () => {
    const m = plantillaCompraConfirmada(datos);
    const aviso =
      'Al retirar, mostrá este correo o decí tu número de compra: N° 57.';
    expect(m.texto).toContain(aviso);
    expect(m.html).toContain(aviso);
  });

  it('escapa el HTML de los datos que escribió una persona', () => {
    const m = plantillaCompraConfirmada({
      ...datos,
      nombre: '<b>Ana</b>',
      lineas: [{ ...datos.lineas[0], descripcion: '<i>Torta</i>' }],
    });
    expect(m.html).not.toContain('<b>Ana</b>');
    expect(m.html).not.toContain('<i>Torta</i>');
    expect(m.html).toContain('&lt;b&gt;Ana&lt;/b&gt;');
    expect(m.html).toContain('&lt;i&gt;Torta&lt;/i&gt;');
  });

  it('con cupón, muestra el descuento antes del total pagado', () => {
    const m = plantillaCompraConfirmada({
      ...datos,
      descuentoCupon: 600,
      total: 5400,
    });
    expect(m.texto).toMatch(
      /Descuento de tu cupón: −\$\s?600,00\nTotal pagado: \$\s?5\.400,00/,
    );
    expect(m.html).toContain('Descuento de tu cupón');
  });
});
