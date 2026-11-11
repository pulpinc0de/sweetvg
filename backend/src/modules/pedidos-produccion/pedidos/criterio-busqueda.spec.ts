import { interpretarCriterio } from './criterio-busqueda';

describe('interpretarCriterio', () => {
  it('un número corto es un número de pedido y no se busca en los teléfonos', () => {
    expect(interpretarCriterio('21')).toEqual({
      texto: '21',
      numero: 21,
      digitos: null,
    });
  });

  it('acepta el número escrito como "N° 21" o "#21"', () => {
    expect(interpretarCriterio('N° 21').numero).toBe(21);
    expect(interpretarCriterio('n 21').numero).toBe(21);
    expect(interpretarCriterio('#21').numero).toBe(21);
  });

  it('desde 4 dígitos se busca como pedido y también como teléfono', () => {
    expect(interpretarCriterio('5555')).toEqual({
      texto: '5555',
      numero: 5555,
      digitos: '5555',
    });
  });

  it('un número demasiado largo para ser un pedido se busca solo como teléfono', () => {
    expect(interpretarCriterio('3751555555')).toEqual({
      texto: '3751555555',
      numero: null,
      digitos: '3751555555',
    });
  });

  it('un teléfono con espacios o guiones se busca por sus dígitos', () => {
    expect(interpretarCriterio('3751 55-5555')).toEqual({
      texto: '3751 55-5555',
      numero: null,
      digitos: '3751555555',
    });
  });

  it('un nombre se busca como texto, sin número ni teléfono', () => {
    expect(interpretarCriterio('  Ana   García ')).toEqual({
      texto: 'Ana García',
      numero: null,
      digitos: null,
    });
  });
});
