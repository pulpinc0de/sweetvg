import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';
import {
  FormaTorta,
  RellenoTorta,
  SaborTorta,
} from '../../../pedidos-produccion/pedidos/entities/piso-torta.entity';
import {
  Cubierta,
  TipoPedido,
} from '../../../pedidos-produccion/solicitudes-negocio/entities/solicitud-pedido-online.entity';
import { MULTIPLO_MESA_DULCE } from '../solicitudes.calculos';
import { EsMultiploDe } from './es-multiplo-de.decorator';

export class PisoTortaDto {
  @IsIn(Object.values(FormaTorta), { message: 'Elegí la forma del piso.' })
  forma!: FormaTorta;

  @ValidateIf((piso: PisoTortaDto) => piso.forma === FormaTorta.Otra)
  @Recortar()
  @IsNotEmpty({ message: 'Contanos qué forma querés.' })
  @MaxLength(60, { message: 'Usá hasta 60 caracteres.' })
  formaPersonalizada?: string;

  /** Texto libre del cliente, por ejemplo "20 cm". */
  @Recortar()
  @IsNotEmpty({ message: 'Indicá el tamaño del piso.' })
  @MaxLength(50, { message: 'Usá hasta 50 caracteres.' })
  tamano!: string;

  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Ingresá el peso en kilos.' })
  @Min(1, { message: 'El peso mínimo por piso es de 1 kg.' })
  @Max(999.99, { message: 'Revisá el peso: es demasiado alto.' })
  pesoKg!: number;

  @IsIn(Object.values(SaborTorta), { message: 'Elegí el sabor de la masa.' })
  sabor!: SaborTorta;

  @ValidateIf((piso: PisoTortaDto) => piso.sabor === SaborTorta.Otro)
  @Recortar()
  @IsNotEmpty({ message: 'Describí el sabor que querés.' })
  @MaxLength(80, { message: 'Usá hasta 80 caracteres.' })
  saborPersonalizado?: string;

  @IsIn(Object.values(RellenoTorta), { message: 'Elegí el relleno.' })
  relleno!: RellenoTorta;

  @ValidateIf((piso: PisoTortaDto) => piso.relleno === RellenoTorta.Otro)
  @Recortar()
  @IsNotEmpty({ message: 'Describí el relleno que querés.' })
  @MaxLength(80, { message: 'Usá hasta 80 caracteres.' })
  rellenoPersonalizado?: string;
}

export class ItemMesaDulceDto {
  @IsUUID('all', { message: 'Elegí un producto de la lista.' })
  productoId!: string;

  /** Unidades: 6, 12, 18… */
  // Se evalúan de abajo hacia arriba: primero el mínimo, así con 3 se avisa "mínimo 6".
  @IsInt({ message: 'Ingresá la cantidad de unidades.' })
  @EsMultiploDe(MULTIPLO_MESA_DULCE, {
    message: 'La cantidad tiene que ser de a 6 unidades (6, 12, 18…).',
  })
  @Min(MULTIPLO_MESA_DULCE, {
    message: 'La cantidad mínima por producto es de 6 unidades.',
  })
  cantidad!: number;
}

/** Lo que hace falta para calcular el precio estimado de una solicitud. */
export class EstimarSolicitudDto {
  @IsIn(Object.values(TipoPedido), {
    message: 'Elegí qué querés pedir: torta, mesa dulce o ambas.',
  })
  tipoPedido!: TipoPedido;

  @ValidateIf((s: EstimarSolicitudDto) => s.tipoPedido !== TipoPedido.MesaDulce)
  @IsIn(Object.values(Cubierta), { message: 'Elegí el tipo de cubierta.' })
  cubierta?: Cubierta;

  @ValidateIf((s: EstimarSolicitudDto) => s.tipoPedido !== TipoPedido.MesaDulce)
  @IsArray({ message: 'Agregá al menos un piso.' })
  @ArrayMinSize(1, { message: 'Agregá al menos un piso.' })
  @ArrayMaxSize(5, { message: 'Una torta puede tener hasta 5 pisos.' })
  @ValidateNested({ each: true })
  @Type(() => PisoTortaDto)
  pisos?: PisoTortaDto[];

  @ValidateIf((s: EstimarSolicitudDto) => s.tipoPedido !== TipoPedido.Torta)
  @IsArray({ message: 'Seleccioná al menos un producto para la mesa dulce.' })
  @ArrayMinSize(1, {
    message:
      'Debe seleccionar al menos un producto para agregar la mesa dulce.',
  })
  @ArrayMaxSize(30, { message: 'Elegiste demasiados productos.' })
  @ValidateNested({ each: true })
  @Type(() => ItemMesaDulceDto)
  items?: ItemMesaDulceDto[];
}
