import { readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { getMetadataArgsStorage } from 'typeorm';

const SRC = resolve(__dirname, '..');

/** Todos los archivos de entidades del sistema. */
const archivos = (readdirSync(SRC, { recursive: true }) as string[]).filter(
  (ruta) => ruta.endsWith('.entity.ts'),
);

describe('Entidades de la base de datos', () => {
  let entidades: unknown[];

  beforeAll(() => {
    archivos.forEach((ruta) => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require(join(SRC, ruta));
    });
    entidades = getMetadataArgsStorage().tables.map((t) => t.target);
  });

  it('cada archivo de entidad registra su tabla', () => {
    expect(archivos.length).toBeGreaterThan(0);
    expect(entidades.length).toBeGreaterThanOrEqual(archivos.length);
  });

  it('cada relación apunta a otra entidad registrada', () => {
    const sueltas = getMetadataArgsStorage().relations.filter((relacion) => {
      const destino = (relacion.type as () => unknown)();
      return !entidades.includes(destino);
    });

    expect(sueltas).toEqual([]);
  });

  it('las columnas de listas arrancan vacías en la base', () => {
    const listas = getMetadataArgsStorage().columns.filter(
      (columna) => columna.options.array,
    );

    for (const { options } of listas) {
      if (typeof options.default === 'function') {
        expect((options.default as () => string)()).toBe("'{}'");
      }
    }
    expect(listas.length).toBeGreaterThan(0);
  });

  it('cada lado inverso nombra una relación que existe en el destino', () => {
    const { relations } = getMetadataArgsStorage();
    const rotas = relations.filter((relacion) => {
      const lado = relacion.inverseSideProperty;
      if (typeof lado !== 'function') return false;
      // La función recibe el destino y devuelve la propiedad: acá devuelve su nombre.
      const nombres = new Proxy(
        {},
        { get: (_objeto, propiedad) => String(propiedad) },
      );
      const propiedad = (lado as (destino: unknown) => string)(nombres);
      const destino = (relacion.type as () => unknown)();
      return !relations.some(
        (otra) => otra.target === destino && otra.propertyName === propiedad,
      );
    });

    expect(rotas).toEqual([]);
  });
});
