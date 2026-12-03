import { Brackets } from 'typeorm';

/**
 * Un doble del constructor de consultas de TypeORM para las pruebas unitarias: cada método
 * encadena, deja anotado con qué se llamó y las lecturas devuelven lo que pida la prueba.
 */
export interface ConsultaSimulada {
  /** Cada llamada: nombre del método y sus argumentos. */
  llamadas: [string, unknown[]][];
  /** Los textos de las condiciones y órdenes pedidos, para comprobar los filtros. */
  textos(): string[];
  builder: never;
}

const LECTURAS = [
  'getOne',
  'getMany',
  'getManyAndCount',
  'getRawOne',
  'getRawMany',
  'getCount',
  'getExists',
  'execute',
];

/** Una entidad pasada a `update(...)` no es una condición que haya que ejecutar. */
const esClase = (funcion: object) => String(funcion).startsWith('class');

export function consultaSimulada(
  resultados: Partial<Record<string, unknown>> = {},
): ConsultaSimulada {
  const llamadas: [string, unknown[]][] = [];
  const builder: unknown = new Proxy(
    {},
    {
      get(_objeto, propiedad) {
        const nombre = String(propiedad);
        // No es una promesa: sin esto, `await` intentaría resolver el propio builder.
        if (nombre === 'then') return undefined;
        return (...args: unknown[]) => {
          llamadas.push([nombre, args]);
          for (const arg of args) {
            // Las condiciones entre paréntesis se arman al ejecutar la consulta real.
            if (arg instanceof Brackets) arg.whereFactory(builder as never);
            else if (typeof arg === 'function' && !esClase(arg)) {
              (arg as (b: unknown) => unknown)(builder);
            }
          }
          if (LECTURAS.includes(nombre)) {
            return Promise.resolve(resultados[nombre]);
          }
          return builder;
        };
      },
    },
  );
  return {
    llamadas,
    textos: () =>
      llamadas
        .map(([, args]) => args[0])
        .filter((arg): arg is string => typeof arg === 'string'),
    builder: builder as never,
  };
}
