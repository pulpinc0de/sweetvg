import { registerDecorator, type ValidationOptions } from 'class-validator';

/** El número tiene que ser múltiplo de `base` (por ejemplo, 6, 12, 18…). */
export function EsMultiploDe(base: number, opciones?: ValidationOptions) {
  return (objeto: object, propiedad: string) => {
    registerDecorator({
      name: 'esMultiploDe',
      target: objeto.constructor,
      propertyName: propiedad,
      options: opciones,
      constraints: [base],
      validator: {
        validate: (valor: unknown) =>
          typeof valor === 'number' && Number.isInteger(valor / base),
      },
    });
  };
}
