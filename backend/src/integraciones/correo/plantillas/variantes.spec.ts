import {
  plantillaCancelacionConfirmada,
  plantillaNuevaSolicitud,
  plantillaPedidoCanceladoPorCliente,
} from './avisos-pedidos-personalizados.plantilla';
import {
  plantillaPedidoListo,
  plantillaSaldoAcreditado,
  plantillaSaldoParaRevisar,
} from './saldo-pedido.plantilla';
import {
  plantillaCotizacionesParaAdministrador,
  plantillaEncargoAProveedor,
  plantillaRondaCerradaParaAdministrador,
  plantillaSolicitudCotizacion,
} from './solicitud-cotizacion.plantilla';

const base = {
  para: 'a@x.test',
  nombre: 'Vanesa',
  numeroPedido: 3,
  cliente: 'Ana Paz',
  retiro: new Date('2026-12-10T12:00:00Z'),
  enlace: 'https://x.test',
};

describe('Variantes de los correos', () => {
  it.each([
    [true, '3751123456', 'reenvió', '(teléfono 3751123456)'],
    [false, null, 'envió una solicitud nueva', 'Solicitud'],
  ])(
    'solicitud nueva (reenvío: %s)',
    (esReenvio, telefono, frase, contacto) => {
      const correo = plantillaNuevaSolicitud({
        ...base,
        numeroSolicitud: 5,
        esReenvio,
        telefono,
        tipo: 'Torta',
        limiteRespuesta: base.retiro,
      });

      expect(correo.texto).toContain(frase);
      expect(correo.texto).toContain(contacto);
    },
  );

  it.each([
    [true, 'no se reintegra'],
    [false, 'no'],
  ])('cancelación (señado: %s)', (conSena, frase) => {
    const datos = {
      ...base,
      tipo: 'Torta',
      conSena,
      montoRetenido: 1000,
      telefono: conSena ? '3751123456' : null,
    };

    expect(plantillaPedidoCanceladoPorCliente(datos).texto).toContain(
      conSena ? 'queda retenida' : 'sin cargo',
    );
    expect(plantillaCancelacionConfirmada(datos).texto).toContain(frase);
  });

  it.each([
    [0, null, 'Ya está todo pago'],
    [500, null, 'lo abonás al retirarlo'],
    [500, 'https://x.test', 'billetera virtual'],
  ])('pedido listo con saldo %s', (saldoPendiente, enlace, frase) => {
    const correo = plantillaPedidoListo({ ...base, saldoPendiente, enlace });

    expect(correo.texto).toContain(frase);
    expect(correo.html).toContain('<p>');
  });

  it.each(['3751123456', null])('saldo para revisar (%s)', (telefono) => {
    const correo = plantillaSaldoParaRevisar({
      ...base,
      telefono,
      motivo: 'llegó dos veces',
    });

    expect(correo.texto.includes('teléfono')).toBe(telefono !== null);
  });

  it.each([
    ['Ana', 'Estimado/a Ana:'],
    [null, 'De nuestra consideración:'],
  ])('encargo a un proveedor (contacto: %s)', (contacto, saludo) => {
    const correo = plantillaEncargoAProveedor({
      para: 'p@x.test',
      contacto,
      numeroSdc: 2,
      items: [
        { insumo: 'Harina', cantidad: 3, unidad: 'kg', precioUnitario: 10 },
      ],
    });

    expect(correo.texto).toContain(saludo);
  });

  it('saldo acreditado', () => {
    const correo = plantillaSaldoAcreditado({ ...base, monto: 500 });

    expect(correo.texto).toContain('pago por completo');
  });

  const items = [{ insumo: 'Harina', cantidad: 3, unidad: 'kg' }];

  it.each(['Ana', null])('pedido de cotización (contacto: %s)', (contacto) => {
    const correo = plantillaSolicitudCotizacion({
      para: 'p@x.test',
      contacto,
      numeroSdc: 2,
      items,
      enlace: 'https://x.test',
      vence: 'mañana',
    });

    expect(correo.texto.includes('Estimado/a')).toBe(contacto !== null);
  });

  it('aviso al administrador: lo pedido y lo que no se pudo pedir', () => {
    const datos = { para: 'v@x.test', nombre: 'Vanesa' };
    const cotizacion = (enviada: boolean) => ({
      numeroSdc: 1,
      proveedor: 'Molino',
      enviada,
      items,
    });

    const pedido = plantillaCotizacionesParaAdministrador({
      ...datos,
      cotizaciones: [cotizacion(true), cotizacion(false)],
      sinPedir: [],
    });
    const sinProveedor = plantillaCotizacionesParaAdministrador({
      ...datos,
      cotizaciones: [],
      sinPedir: ['Azúcar'],
    });

    expect(pedido.texto).toContain('NO SE PUDO ENVIAR');
    expect(pedido.texto).not.toContain('No se pudo pedir');
    expect(sinProveedor.texto).toContain('- Azúcar');
    expect(sinProveedor.texto).not.toContain('Solicitudes de cotización:');
  });

  it.each([
    [true, [], 'ya se les encargó'],
    [false, ['No salió el correo a Molino'], 'encargá desde el panel'],
  ])('ronda cerrada (encargada: %s)', (encargado, problemas, frase) => {
    const correo = plantillaRondaCerradaParaAdministrador({
      para: 'v@x.test',
      nombre: 'Vanesa',
      numeroRonda: 4,
      lineas: ['Harina: Molino'],
      encargado,
      problemas,
      enlace: 'https://x.test',
    });

    expect(correo.texto).toContain(frase);
  });
});
