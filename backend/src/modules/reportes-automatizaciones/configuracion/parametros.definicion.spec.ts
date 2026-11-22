import { validate } from 'class-validator';
import { getMetadataArgsStorage } from 'typeorm';
import { ActualizarParametrosDto } from './dto/actualizar-parametros.dto';
import { ConfiguracionSistema } from './entities/configuracion-sistema.entity';
import {
  aVistaDeParametros,
  DEFINICIONES_PARAMETROS,
  rangoDeAnticipacion,
} from './parametros.definicion';

describe('Definición de los parámetros del sistema', () => {
  it('describe cada columna numérica de la configuración y ninguna de más', () => {
    const columnas = getMetadataArgsStorage()
      .columns.filter((c) => c.target === ConfiguracionSistema)
      .map((c) => c.propertyName)
      .filter(
        (nombre) =>
          nombre !== 'id' &&
          nombre !== 'cotizacionAutomaticaActiva' &&
          nombre !== 'encargoAutomaticoActivo',
      );

    expect(DEFINICIONES_PARAMETROS.map((d) => d.clave).sort()).toEqual(
      columnas.sort(),
    );
  });

  it('cada parámetro tiene un rango coherente y su explicación', () => {
    for (const d of DEFINICIONES_PARAMETROS) {
      expect(d.minimo).toBeLessThan(d.maximo);
      expect(d.etiqueta).not.toBe('');
      expect(d.descripcion).not.toBe('');
    }
  });

  it('el DTO acepta el mínimo y el máximo de cada parámetro y rechaza lo que se pasa de ellos', async () => {
    for (const d of DEFINICIONES_PARAMETROS) {
      for (const valor of [d.minimo, d.maximo]) {
        const dto = Object.assign(new ActualizarParametrosDto(), {
          [d.clave]: valor,
        });
        expect(await validate(dto)).toHaveLength(0);
      }
      for (const valor of [d.minimo - 1, d.maximo + 1]) {
        const dto = Object.assign(new ActualizarParametrosDto(), {
          [d.clave]: valor,
        });
        const errores = await validate(dto);
        expect(errores.map((e) => e.property)).toEqual([d.clave]);
      }
    }
  });

  it('un parámetro entero no acepta decimales y uno con decimales acepta hasta dos', async () => {
    const entero = Object.assign(new ActualizarParametrosDto(), {
      horasTrabajoPorDia: 7.5,
    });
    const decimales = Object.assign(new ActualizarParametrosDto(), {
      porcentajeSenaDefecto: 33.33,
    });
    const demasiados = Object.assign(new ActualizarParametrosDto(), {
      porcentajeSenaDefecto: 33.333,
    });

    expect(await validate(entero)).toHaveLength(1);
    expect(await validate(decimales)).toHaveLength(0);
    expect(await validate(demasiados)).toHaveLength(1);
  });

  it('informa el rango de días entre la anticipación mínima y la máxima', () => {
    expect(rangoDeAnticipacion(4, 30)).toBe(
      'Se puede pedir con entre 4 y 30 días de anticipación: un rango de 26 días.',
    );
    expect(rangoDeAnticipacion(29, 30)).toMatch(/un rango de 1 día\.$/);
    expect(rangoDeAnticipacion(30, 30)).toBe(
      'Solo se puede pedir con exactamente 30 días de anticipación.',
    );
    expect(rangoDeAnticipacion(40, 30)).toMatch(/no se puede pedir/);
  });

  it('la vista anota el rango en cada anticipación y el resumen en la máxima', () => {
    const config = Object.assign(new ConfiguracionSistema(), {
      anticipacionMinimaTortaDias: 4,
      anticipacionMinimaMesaDulceDias: 15,
      anticipacionMinimaTortaMesaDulceDias: 20,
      anticipacionMaximaDias: 30,
    });
    const nota = (clave: string) =>
      aVistaDeParametros(config).find((p) => p.clave === clave)?.nota;

    expect(nota('anticipacionMinimaTortaDias')).toMatch(/rango de 26 días/);
    expect(nota('anticipacionMinimaMesaDulceDias')).toMatch(/rango de 15 días/);
    expect(nota('anticipacionMaximaDias')).toBe(
      'Rango para pedir: solo torta, 26 días; solo mesa dulce, 15 días; torta con mesa dulce, 10 días.',
    );
    expect(nota('horasTrabajoPorDia')).toBeNull();
  });

  it('la vista trae el valor actual junto a cada definición', () => {
    const config = Object.assign(new ConfiguracionSistema(), {
      horasTrabajoPorDia: 6,
    });

    const vista = aVistaDeParametros(config);

    expect(vista.find((p) => p.clave === 'horasTrabajoPorDia')?.valor).toBe(6);
    expect(vista).toHaveLength(DEFINICIONES_PARAMETROS.length);
  });
});
