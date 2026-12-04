/**
 * ts-jest, más un detalle para que la cobertura mida solo el código escrito a mano.
 *
 * Por cada decorador, TypeScript agrega llamadas `__metadata("design:...", ...)` con
 * condiciones que ninguna prueba puede recorrer (por ejemplo,
 * `typeof (_a = typeof Dto !== "undefined" && Dto) === "function" ? _a : Object`).
 * Se marcan para que no cuenten como ramas sin probar.
 */
const tsJest = require('ts-jest').default;

const IGNORAR = '/* istanbul ignore next */';
const METADATOS = /__metadata\("design:/g;
const TIPOS_EN_EJECUCION = /typeof \(_[a-z0-9]+ = typeof /g;

module.exports = {
  createTransformer(configuracion) {
    const base = tsJest.createTransformer(configuracion);
    return {
      process(codigo, ruta, opciones) {
        const salida = base.process(codigo, ruta, opciones);
        return {
          ...salida,
          code: salida.code
            .replace(METADATOS, `${IGNORAR} __metadata("design:`)
            .replace(TIPOS_EN_EJECUCION, `${IGNORAR} $&`),
        };
      },
      getCacheKey(codigo, ruta, opciones) {
        return `${base.getCacheKey(codigo, ruta, opciones)}-sin-metadatos-${TIPOS_EN_EJECUCION.source}`;
      },
    };
  },
};
