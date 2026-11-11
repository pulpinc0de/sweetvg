import {
  plantillaSolicitudesVencidasParaAdministrador,
  plantillaSolicitudVencida,
} from './solicitud-vencida.plantilla';

describe('plantillaSolicitudVencida', () => {
  const datos = {
    para: 'ana@correo.com',
    nombre: 'Ana',
    numeroSolicitud: 12,
    enlace: 'http://localhost:3001/mis-pedidos',
  };

  it('avisa que la solicitud venció, pide disculpas y dice cómo reenviarla', () => {
    const m = plantillaSolicitudVencida(datos);

    expect(m.para).toBe('ana@correo.com');
    expect(m.asunto).toContain('N° 12');
    expect(m.texto).toContain('Hola Ana!');
    expect(m.texto).toContain('venció');
    expect(m.texto).toContain('reenviarla con los mismos datos');
    expect(m.texto).toContain('http://localhost:3001/mis-pedidos');
    expect(m.html).toContain('href="http://localhost:3001/mis-pedidos"');
  });

  it('escapa el nombre para que no se cuele HTML', () => {
    const m = plantillaSolicitudVencida({ ...datos, nombre: '<b>Ana</b>' });

    expect(m.html).not.toContain('<b>Ana</b>');
    expect(m.html).toContain('&lt;b&gt;Ana&lt;/b&gt;');
  });
});

describe('plantillaSolicitudesVencidasParaAdministrador', () => {
  const solicitud = {
    numeroSolicitud: 7,
    cliente: 'Ana Pérez',
    tipo: 'Torta personalizada',
    // 10/12/2026 09:30 hora de Argentina.
    fechaRetiro: new Date('2026-12-10T12:30:00.000Z'),
  };

  it('lista cada solicitud vencida con su número, el cliente, el tipo y el retiro pedido', () => {
    const m = plantillaSolicitudesVencidasParaAdministrador({
      para: 'vane@correo.com',
      nombre: 'Vanesa',
      solicitudes: [
        solicitud,
        { ...solicitud, numeroSolicitud: 8, cliente: 'Beto Gómez' },
      ],
    });

    expect(m.para).toBe('vane@correo.com');
    expect(m.asunto).toBe('2 solicitudes vencieron sin respuesta');
    expect(m.texto).toContain('N° 7 · Ana Pérez · Torta personalizada');
    expect(m.texto).toContain('N° 8 · Beto Gómez');
    expect(m.texto).toContain('9:30');
  });

  it('con una sola solicitud habla en singular', () => {
    const m = plantillaSolicitudesVencidasParaAdministrador({
      para: 'vane@correo.com',
      nombre: 'Vanesa',
      solicitudes: [solicitud],
    });

    expect(m.asunto).toBe('1 solicitud venció sin respuesta');
  });

  it('escapa los datos del cliente en el HTML', () => {
    const m = plantillaSolicitudesVencidasParaAdministrador({
      para: 'vane@correo.com',
      nombre: 'Vanesa',
      solicitudes: [{ ...solicitud, cliente: '<script>x</script>' }],
    });

    expect(m.html).not.toContain('<script>');
  });
});
