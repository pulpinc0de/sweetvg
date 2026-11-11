import { direccionBase } from './configuracion';

describe('direccionBase', () => {
  it('deja la dirección base tal cual', () => {
    expect(direccionBase('https://abc.supabase.co')).toBe(
      'https://abc.supabase.co',
    );
  });

  it('saca la barra final', () => {
    expect(direccionBase('https://abc.supabase.co/')).toBe(
      'https://abc.supabase.co',
    );
  });

  it('si se pegó la dirección de la API de datos (/rest/v1/), se queda solo con el sitio', () => {
    expect(direccionBase('https://abc.supabase.co/rest/v1/')).toBe(
      'https://abc.supabase.co',
    );
  });

  it('ignora los espacios alrededor', () => {
    expect(direccionBase('  https://abc.supabase.co/storage/v1  ')).toBe(
      'https://abc.supabase.co',
    );
  });

  it('sin dirección, no hay almacenamiento configurado', () => {
    expect(direccionBase(undefined)).toBeUndefined();
    expect(direccionBase('')).toBeUndefined();
    expect(direccionBase('   ')).toBeUndefined();
  });

  it('un texto que no es una dirección se conserva, sin barras finales', () => {
    expect(direccionBase('localhost:54321/')).toBe('localhost:54321');
  });
});
