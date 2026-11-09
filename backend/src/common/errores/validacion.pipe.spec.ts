import { IsEmail, IsInt, IsNotEmpty, IsString, Min } from 'class-validator';
import { ErrorDeValidacion } from './excepciones';
import { crearPipeDeValidacion } from './validacion.pipe';

class PruebaDto {
  @IsNotEmpty() @IsString() nombre!: string;
  @IsEmail() email!: string;
  @Min(1, { message: 'El mínimo es 1 kg.' }) @IsInt() pesoKg!: number;
}

async function validar(valor: object) {
  try {
    await crearPipeDeValidacion().transform(valor, {
      type: 'body',
      metatype: PruebaDto,
    });
  } catch (error) {
    return (error as ErrorDeValidacion).errores;
  }
  return null;
}

describe('validación global', () => {
  it('acepta datos válidos', async () => {
    expect(
      await validar({ nombre: 'Ana', email: 'a@b.com', pesoKg: 2 }),
    ).toBeNull();
  });

  it('traduce los mensajes y respeta los propios del DTO', async () => {
    const errores = await validar({ nombre: '', email: 'x', pesoKg: 0 });
    expect(errores?.nombre).toEqual(['Este dato es obligatorio.']);
    expect(errores?.email).toEqual(['Ingresá un correo electrónico válido.']);
    expect(errores?.pesoKg).toEqual(['El mínimo es 1 kg.']);
  });

  it('rechaza campos que el DTO no declara', async () => {
    const errores = await validar({
      nombre: 'Ana',
      email: 'a@b.com',
      pesoKg: 2,
      rol: 'admin',
    });
    expect(errores?.rol).toEqual(['Este dato no corresponde.']);
  });
});
