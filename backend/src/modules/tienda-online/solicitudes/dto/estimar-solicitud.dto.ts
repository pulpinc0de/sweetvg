import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsString,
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
  TamanoTorta,
} from '../../../pedidos-produccion/pedidos/entities/piso-torta.entity';
import {
  Cubierta,
  TipoPedido,
} from '../../../pedidos-produccion/solicitudes-negocio/entities/solicitud-pedido-online.entity';
import { MULTIPLO_MESA_DULCE } from '../../../pedidos-produccion/solicitudes-negocio/solicitudes.calculos';
import {
  PASO_DE_PESO_KG,
  PESO_MAXIMO_POR_PISO_KG,
  PESO_MINIMO_POR_PISO_KG,
} from '../../../pedidos-produccion/solicitudes-negocio/solicitudes.opciones';
import { EsMultiploDe } from './es-multiplo-de.decorator';
import { OPCION_OTRA } from '../../../reportes-automatizaciones/configuracion/entities/opcion-torta.entity';

export class PisoTortaDto {
  @IsIn(Object.values(FormaTorta), { message: 'Elegí la forma del piso.' })
  forma!: FormaTorta;

  @ValidateIf((piso: PisoTortaDto) => piso.forma === FormaTorta.Otra)
  @Recortar()
  @IsNotEmpty({ message: 'Contanos qué forma querés.' })
  @MaxLength(60, { message: 'Usá hasta 60 caracteres.' })
  formaPersonalizada?: string;

  @IsIn(Object.values(TamanoTorta), { message: 'Elegí el tamaño del piso.' })
  tamano!: TamanoTorta;

  // Se evalúan de abajo hacia arriba: primero el mínimo, así con 0,5 se avisa "mínimo 1 kg".
  @IsNumber({}, { message: 'Elegí el peso del piso.' })
  @EsMultiploDe(PASO_DE_PESO_KG, { message: 'Elegí un peso de la lista.' })
  @Max(PESO_MAXIMO_POR_PISO_KG, { message: 'Elegí un peso de la lista.' })
  @Min(PESO_MINIMO_POR_PISO_KG, {
    message: 'El peso mínimo por piso es de 1 kg.',
  })
  pesoKg!: number;

  // Que sea un sabor de la lista lo valida el servicio: la lista la administra el negocio.
  @IsString({ message: 'Elegí el sabor de la masa.' })
  @IsNotEmpty({ message: 'Elegí el sabor de la masa.' })
  @MaxLength(60, { message: 'Elegí el sabor de la masa.' })
  sabor!: string;

  @ValidateIf((piso: PisoTortaDto) => piso.sabor === OPCION_OTRA)
  @Recortar()
  @IsNotEmpty({ message: 'Describí el sabor que querés.' })
  @MaxLength(80, { message: 'Usá hasta 80 caracteres.' })
  saborPersonalizado?: string;

  @IsString({ message: 'Elegí el relleno.' })
  @IsNotEmpty({ message: 'Elegí el relleno.' })
  @MaxLength(60, { message: 'Elegí el relleno.' })
  relleno!: string;

  @ValidateIf((piso: PisoTortaDto) => piso.relleno === OPCION_OTRA)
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
