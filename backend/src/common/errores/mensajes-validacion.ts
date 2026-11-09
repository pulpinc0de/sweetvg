/**
 * Mensajes en español para las reglas de class-validator, por nombre de regla.
 * No llevan el nombre del campo porque se muestran junto al input.
 * Un DTO puede sobrescribirlos con su propio `message` (útil cuando el mensaje
 * incluye un valor, como "El peso mínimo por piso es 1 kg.").
 */
export const MENSAJES_VALIDACION: Record<string, string> = {
  isNotEmpty: 'Este dato es obligatorio.',
  isDefined: 'Este dato es obligatorio.',
  isString: 'Ingresá un texto válido.',
  isEmail: 'Ingresá un correo electrónico válido.',
  isInt: 'Ingresá un número entero.',
  isNumber: 'Ingresá un número válido.',
  isPositive: 'Ingresá un número mayor a cero.',
  isBoolean: 'El valor indicado no es válido.',
  isDate: 'Ingresá una fecha válida.',
  isDateString: 'Ingresá una fecha válida.',
  isEnum: 'Elegí una de las opciones disponibles.',
  isIn: 'Elegí una de las opciones disponibles.',
  isArray: 'El valor indicado no es válido.',
  isUUID: 'El valor indicado no es válido.',
  min: 'El valor es menor al permitido.',
  max: 'El valor es mayor al permitido.',
  minLength: 'El texto es demasiado corto.',
  maxLength: 'El texto es demasiado largo.',
  arrayMinSize: 'Faltan elementos.',
  arrayMaxSize: 'Hay más elementos de los permitidos.',
  matches: 'El formato ingresado no es válido.',
  whitelistValidation: 'Este dato no corresponde.',
};

export const MENSAJE_VALIDACION_GENERICO = 'El valor ingresado no es válido.';
