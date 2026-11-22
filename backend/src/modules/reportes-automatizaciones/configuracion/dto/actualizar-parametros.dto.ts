import { applyDecorators } from '@nestjs/common';
import { IsInt, IsNumber, IsOptional, Max, Min } from 'class-validator';
import {
  type ClaveParametro,
  DEFINICION_POR_CLAVE,
} from '../parametros.definicion';

/** Las reglas de un parámetro (entero o con decimales, mínimo y máximo) salen de su definición. */
function Parametro(clave: ClaveParametro) {
  const definicion = DEFINICION_POR_CLAVE.get(clave)!;
  const formato = (n: number) => n.toLocaleString('es-AR');
  const rango = `Ingresá un valor entre ${formato(definicion.minimo)} y ${formato(definicion.maximo)}.`;
  return applyDecorators(
    IsOptional(),
    definicion.entero
      ? IsInt({ message: 'Ingresá un número entero.' })
      : IsNumber(
          { maxDecimalPlaces: 2 },
          { message: 'Ingresá un número, con hasta dos decimales.' },
        ),
    Min(definicion.minimo, { message: rango }),
    Max(definicion.maximo, { message: rango }),
  );
}

/** Los parámetros a cambiar: se puede mandar solo los que cambian. */
export class ActualizarParametrosDto {
  @Parametro('anticipacionMinimaTortaDias')
  anticipacionMinimaTortaDias?: number;

  @Parametro('anticipacionMinimaMesaDulceDias')
  anticipacionMinimaMesaDulceDias?: number;

  @Parametro('anticipacionMinimaTortaMesaDulceDias')
  anticipacionMinimaTortaMesaDulceDias?: number;

  @Parametro('anticipacionMaximaDias')
  anticipacionMaximaDias?: number;

  @Parametro('montoFijoCubiertaCrema')
  montoFijoCubiertaCrema?: number;

  @Parametro('montoFijoCubiertaPastaAzucar')
  montoFijoCubiertaPastaAzucar?: number;

  @Parametro('horasManoObraPorKiloCrema')
  horasManoObraPorKiloCrema?: number;

  @Parametro('horasManoObraPorKiloPastaAzucar')
  horasManoObraPorKiloPastaAzucar?: number;

  @Parametro('plazoRespuestaDias')
  plazoRespuestaDias?: number;

  @Parametro('plazoPagoSenaHoras')
  plazoPagoSenaHoras?: number;

  @Parametro('porcentajeSenaDefecto')
  porcentajeSenaDefecto?: number;

  @Parametro('plazoCancelacionTortaHoras')
  plazoCancelacionTortaHoras?: number;

  @Parametro('plazoCancelacionMesaDulceDias')
  plazoCancelacionMesaDulceDias?: number;

  @Parametro('plazoCancelacionTortaMesaDulceDias')
  plazoCancelacionTortaMesaDulceDias?: number;

  @Parametro('limitePedidosPorCliente')
  limitePedidosPorCliente?: number;

  @Parametro('minutosEsperaPago')
  minutosEsperaPago?: number;

  /** Lo que vale la hora de trabajo, con el que se estima la mano de obra de las tortas. */
  @Parametro('costoManoObraHora')
  costoManoObraHora?: number;

  @Parametro('redondeoPrecios')
  redondeoPrecios?: number;

  @Parametro('horasTrabajoPorDia')
  horasTrabajoPorDia?: number;

  @Parametro('capacidadMaxSemanal')
  capacidadMaxSemanal?: number;

  @Parametro('porcentajeAlertaCapacidad')
  porcentajeAlertaCapacidad?: number;

  @Parametro('diasAlertaVencimiento')
  diasAlertaVencimiento?: number;

  @Parametro('horasValidezCotizacion')
  horasValidezCotizacion?: number;

  @Parametro('porcentajeDescuentoMaximoEmpleado')
  porcentajeDescuentoMaximoEmpleado?: number;
}
