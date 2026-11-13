import { aplicarMarco } from './marco';
import { DIRECCION_DEL_LOCAL } from './plantillas/compra-confirmada.plantilla';

describe('aplicarMarco', () => {
  it('pone el cuerpo dentro del marco común, con el asunto escapado y la dirección del local', () => {
    const html = aplicarMarco(
      'Pedido <N° 5>',
      '<p>Hola Ana!</p> Total $ 1.000',
    );
    expect(html).toContain('<title>Pedido &lt;N° 5&gt;</title>');
    expect(html).toContain('<p>Hola Ana!</p> Total $ 1.000');
    expect(html).toContain(DIRECCION_DEL_LOCAL);
    expect(html).not.toContain('{{');
  });
});
