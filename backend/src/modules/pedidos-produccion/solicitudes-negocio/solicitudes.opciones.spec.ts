import {
  ETIQUETAS_CUBIERTA,
  aOpciones,
  armarTextos,
  pesosPorPiso,
} from './solicitudes.opciones';

describe('opciones de la torta y la mesa dulce', () => {
  it('el peso de cada piso va de 1 a 5 kg, de medio en medio', () => {
    expect(pesosPorPiso()).toEqual([1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5]);
  });

  it('arma las opciones con su valor interno y su texto', () => {
    expect(aOpciones(ETIQUETAS_CUBIERTA)).toEqual([
      { valor: 'Crema', etiqueta: 'Crema' },
      { valor: 'PastaDeAzucar', etiqueta: 'Pasta de azúcar' },
    ]);
  });

  it('los avisos usan la seña y los plazos vigentes', () => {
    const textos = armarTextos(40, {
      plazoCancelacionTortaHoras: 24,
      plazoCancelacionMesaDulceDias: 4,
      plazoCancelacionTortaMesaDulceDias: 7,
    });

    expect(textos.avisoSena).toContain('seña del 40%');
    expect(textos.plazoCancelacion.Torta).toContain('24 horas');
    expect(textos.plazoCancelacion.MesaDulce).toContain('4 días');
    expect(textos.plazoCancelacion.TortaConMesaDulce).toContain('7 días');
    expect(textos.terminosMesaDulce).toHaveLength(4);
  });
});
