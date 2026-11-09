import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
} from 'class-validator';

/** El valor debe ser igual al de otra propiedad del mismo DTO (por ejemplo, la confirmación de contraseña). */
export function Coincide(
  otraPropiedad: string,
  opciones?: ValidationOptions,
): PropertyDecorator {
  return (objeto, propiedad) => {
    registerDecorator({
      name: 'coincide',
      target: objeto.constructor,
      propertyName: propiedad as string,
      constraints: [otraPropiedad],
      options: opciones,
      validator: {
        validate(valor: unknown, args: ValidationArguments) {
          const [otra] = args.constraints as [string];
          return valor === (args.object as Record<string, unknown>)[otra];
        },
      },
    });
  };
}
