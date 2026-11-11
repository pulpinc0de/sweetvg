import {
  AVISO_SENA_NO_REINTEGRABLE,
  plantillaPedidoCanceladoPorSenaImpaga,
  plantillaPedidoSenadoParaAdministrador,
  plantillaSenaAcreditada,
  plantillaSenaParaRevisar,
} from './sena-pedido.plantilla';

describe('plantillaSenaAcreditada', () => {
  const m = plantillaSenaAcreditada({
    para: 'ana@correo.com',
    nombre: 'Ana',
    numeroPedido: 12,
    montoSena: 25000,
    saldoPendiente: 25000,
    // 20/11/2026 10:00 hora de Argentina.
    retiro: new Date('2026-11-20T13:00:00.000Z'),
    fechaLimiteCancelacion: new Date('2026-11-12T13:00:00.000Z'),
    enlace: 'http://localhost:3001/mis-pedidos',
  });

  it('confirma el pedido con el monto de la seña y el saldo', () => {
    expect(m.para).toBe('ana@correo.com');
    expect(m.asunto).toContain('12');
    expect(m.texto).toContain('Hola Ana!');
    expect(m.texto).toContain('25.000');
  });

  it('avisa que la seña no se reintegra, en el texto y en el HTML', () => {
    expect(m.texto).toContain(AVISO_SENA_NO_REINTEGRABLE);
    expect(m.html).toContain(AVISO_SENA_NO_REINTEGRABLE);
  });

  it('incluye hasta cuándo se puede cancelar', () => {
    expect(m.texto).toContain('Podés cancelarlo hasta');
  });
});

describe('plantillaPedidoSenadoParaAdministrador', () => {
  it('lleva el pedido, el cliente y el inicio de producción sugerido', () => {
    const m = plantillaPedidoSenadoParaAdministrador({
      para: 'vane@correo.com',
      nombre: 'Vanesa',
      numeroPedido: 12,
      cliente: 'Ana Pérez',
      tipo: 'Torta personalizada',
      retiro: new Date('2026-11-20T13:00:00.000Z'),
      montoSena: 25000,
      inicioSugerido: '2026-11-18',
    });
    expect(m.asunto).toContain('12');
    expect(m.asunto).toContain('Ana Pérez');
    expect(m.texto).toContain('2026-11-18');
  });
});

describe('plantillaSenaParaRevisar', () => {
  it('explica el motivo y el teléfono del cliente', () => {
    const m = plantillaSenaParaRevisar({
      para: 'vane@correo.com',
      nombre: 'Vanesa',
      numeroPedido: 12,
      cliente: 'Ana Pérez',
      telefono: '3751 555555',
      motivo: 'El monto acreditado no coincide con la seña.',
    });
    expect(m.texto).toContain('El monto acreditado no coincide');
    expect(m.texto).toContain('3751 555555');
  });

  it('sin teléfono lo aclara', () => {
    const m = plantillaSenaParaRevisar({
      para: 'vane@correo.com',
      nombre: 'Vanesa',
      numeroPedido: 12,
      cliente: 'Ana Pérez',
      telefono: null,
      motivo: 'x',
    });
    expect(m.texto).toContain('No tiene un teléfono cargado.');
  });
});

describe('plantillaPedidoCanceladoPorSenaImpaga', () => {
  it('avisa que no se cobró nada y ofrece pedir de nuevo', () => {
    const m = plantillaPedidoCanceladoPorSenaImpaga({
      para: 'ana@correo.com',
      nombre: 'Ana',
      numeroPedido: 12,
      enlace: 'http://localhost:3001/pedir',
    });
    expect(m.asunto).toContain('12');
    expect(m.texto).toContain('No se te cobró nada');
  });

  it('escapa el HTML del nombre', () => {
    const m = plantillaPedidoCanceladoPorSenaImpaga({
      para: 'a@b.com',
      nombre: '<b>Ana</b>',
      numeroPedido: 1,
      enlace: 'http://x',
    });
    expect(m.html).not.toContain('<b>Ana</b>');
    expect(m.html).toContain('&lt;b&gt;Ana&lt;/b&gt;');
  });
});
