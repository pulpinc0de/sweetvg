import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';
import {
  CANTIDAD_MAXIMA_INSUMO,
  MENSAJE_DECIMALES_CANTIDAD,
  ReglaCantidad,
} from '../../insumos/dto/registrar-insumo.dto';
import { TipoProducto } from '../../productos/entities/producto.entity';

const PRECIO_MAXIMO = 99_999_999;

export class InsumoDeEscalaDto {
  @IsUUID()
  insumoId!: string;

  @IsNumber(ReglaCantidad, { message: MENSAJE_DECIMALES_CANTIDAD })
  @Min(0.001, { message: 'La cantidad tiene que ser mayor a cero.' })
  @Max(CANTIDAD_MAXIMA_INSUMO)
  cantidad!: number;

  /** La unidad del insumo o su equivalente (gramos para un insumo en kilos, por ejemplo). */
  @IsUUID()
  unidadMedidaId!: string;
}

export class EscalaDto {
  /** Cuántas unidades base rinde. */
  @IsInt()
  @Min(1, { message: 'Tiene que rendir al menos una unidad.' })
  @Max(100_000)
  unidadesRinde!: number;

  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Ingresá las horas con hasta 2 decimales.' },
  )
  @Min(0.01, { message: 'El tiempo tiene que ser mayor a cero.' })
  @Max(9999)
  tiempoElaboracionHoras!: number;

  @IsBoolean()
  esReferencia!: boolean;

  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => InsumoDeEscalaDto)
  insumos!: InsumoDeEscalaDto[];
}

export class PresentacionDto {
  /** Para modificar una presentación que ya existe. Sin id, es nueva. */
  @IsOptional()
  @IsUUID()
  id?: string;

  @Recortar()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  nombre!: string;

  @IsInt({ message: 'Ingresá un número entero.' })
  @Min(1, { message: 'Tiene que equivaler al menos a una unidad base.' })
  @Max(100_000)
  unidadesBase!: number;

  /** Opcional al calcular (se propone el precio base); obligatorio al guardar. */
  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Ingresá un precio con hasta 2 decimales.' },
  )
  @Min(0.01, { message: 'El precio tiene que ser mayor a cero.' })
  @Max(PRECIO_MAXIMO)
  precioVenta?: number;
}

export class ComponenteDto {
  @IsUUID()
  productoId!: string;

  /** En la unidad base del producto que va dentro. */
  @IsInt({ message: 'Ingresá un número entero.' })
  @Min(1, { message: 'La cantidad tiene que ser mayor a cero.' })
  @Max(10_000)
  cantidad!: number;
}

/**
 * Todo lo que define a un producto del catálogo: datos comerciales, presentaciones, receta por
 * escalas (elaborados) o componentes e insumos adicionales (cajas y packs), y estructura de costos.
 * Se usa para calcular los costos en vivo, para registrar y para modificar.
 */
export class DefinicionProductoDto {
  @Recortar()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  nombre!: string;

  @IsOptional()
  @Recortar()
  @IsString()
  @MaxLength(2000)
  descripcion?: string;

  @IsUUID()
  categoriaId!: string;

  @IsIn(Object.values(TipoProducto))
  tipoProducto!: TipoProducto;

  @IsBoolean()
  vendeEnVidriera!: boolean;

  @IsBoolean()
  vendeEnMesaDulce!: boolean;

  /** Por ejemplo "porción" o "unidad". */
  @Recortar()
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  unidadBase!: string;

  /** Hasta qué cantidad llegan las escalas de mesa dulce (de 6 en 6). */
  @IsOptional()
  @IsInt()
  @Min(6)
  @Max(600)
  escalaMaximaMesaDulce?: number;

  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Ingresá un porcentaje con hasta 2 decimales.' },
  )
  @Min(0, { message: 'El porcentaje tiene que estar entre 0 y 100.' })
  @Max(100, { message: 'El porcentaje tiene que estar entre 0 y 100.' })
  porcentajeGastosIndirectos!: number;

  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Ingresá un porcentaje con hasta 2 decimales.' },
  )
  @Min(0, { message: 'El margen no puede ser negativo.' })
  @Max(1000)
  porcentajeMargen!: number;

  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => PresentacionDto)
  presentaciones!: PresentacionDto[];

  /** Solo en productos elaborados. */
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  descripcionElaboracion?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => EscalaDto)
  escalas?: EscalaDto[];

  /** Solo en cajas y packs. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ComponenteDto)
  componentes?: ComponenteDto[];

  /** Solo en cajas y packs: por ejemplo, la caja. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => InsumoDeEscalaDto)
  insumosAdicionales?: InsumoDeEscalaDto[];
}
