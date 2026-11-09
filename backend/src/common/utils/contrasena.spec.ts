import {
  REGLA_CONTRASENA,
  contrasenaCoincide,
  hashearContrasena,
} from './contrasena';

describe('contraseña', () => {
  it.each(['abcdefg1', 'Clave2026', '12345678a'])('acepta %s', (valor) => {
    expect(REGLA_CONTRASENA.test(valor)).toBe(true);
  });

  it.each([
    ['corta', 'abc1'],
    ['sin número', 'abcdefghi'],
    ['sin letra', '123456789'],
    ['más de 72 caracteres', 'a1' + 'x'.repeat(71)],
  ])('rechaza una contraseña %s', (_motivo, valor) => {
    expect(REGLA_CONTRASENA.test(valor)).toBe(false);
  });

  it('el hash no es la contraseña y solo coincide con la original', async () => {
    const hash = await hashearContrasena('Clave2026');
    expect(hash).not.toContain('Clave2026');
    expect(await contrasenaCoincide('Clave2026', hash)).toBe(true);
    expect(await contrasenaCoincide('Otra2026', hash)).toBe(false);
  });
});
