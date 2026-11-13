import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Patch,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Roles } from '../../../common/decorators/roles.decorator';
import { UsuarioActual } from '../../../common/decorators/usuario-actual.decorator';
import type { UsuarioAutenticado } from '../../../common/guards/usuario-autenticado';
import type { ArchivoSubido } from '../../../common/utils/imagenes';
import type { Pagina } from '../../../common/utils/paginacion';
import { ErrorDeNegocio } from '../../../common/errores/excepciones';
import { Cubierta } from '../../pedidos-produccion/solicitudes-negocio/entities/solicitud-pedido-online.entity';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { CubiertasService, type PrecioDeCubierta } from './cubiertas.service';
import {
  ActualizacionPreciosService,
  type VistaPreviaDePrecios,
} from './actualizacion-precios.service';
import { ActualizarPreciosDto } from './dto/actualizar-precios.dto';
import { CambiarPrecioCubiertaDto } from './dto/cambiar-precio-cubierta.dto';
import { QuitarImagenDto } from './dto/quitar-imagen.dto';
import { EstadoProductosService } from './estado-productos.service';
import { ImagenesProductoService } from './imagenes-producto.service';
import { DesactivarProductoDto } from './dto/desactivar-producto.dto';
import { BuscarProductosDto } from './dto/buscar-productos.dto';
import { DefinicionProductoDto } from './dto/definicion-producto.dto';
import type {
  CostosCalculados,
  OpcionesDeProducto,
  ProductoFicha,
  ProductoGuardado,
  ProductoResumen,
} from './dto/respuesta-producto.dto';
import { GestionProductosService } from './gestion-productos.service';

/**
 * El catálogo de productos para el personal. El Empleado busca productos; la ficha técnica con
 * costos, el alta y la modificación son del Administrador.
 */
@Controller('productos')
@Roles(NombreRol.Administrador)
export class GestionProductosController {
  constructor(
    private readonly gestion: GestionProductosService,
    private readonly cubiertas: CubiertasService,
    private readonly estado: EstadoProductosService,
    private readonly imagenes: ImagenesProductoService,
    private readonly actualizacion: ActualizacionPreciosService,
  ) {}

  /** Actualizar Precios por Porcentaje: primero la vista previa, después la confirmación. */
  @HttpCode(200)
  @Post('actualizacion-precios/vista-previa')
  vistaPreviaDePrecios(
    @Body() datos: ActualizarPreciosDto,
  ): Promise<VistaPreviaDePrecios> {
    return this.actualizacion.vistaPrevia(datos);
  }

  @HttpCode(200)
  @Post('actualizacion-precios')
  actualizarPrecios(
    @Body() datos: ActualizarPreciosDto,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<VistaPreviaDePrecios> {
    return this.actualizacion.confirmar(datos, usuario.id);
  }

  /** Precio por kilo de las cubiertas de la torta personalizada. */
  @Get('cubiertas')
  preciosDeCubiertas(): Promise<PrecioDeCubierta[]> {
    return this.cubiertas.listar();
  }

  @Patch('cubiertas/:cubierta')
  cambiarPrecioDeCubierta(
    @Param('cubierta') cubierta: string,
    @Body() datos: CambiarPrecioCubiertaDto,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<PrecioDeCubierta[]> {
    if (!(Object.values(Cubierta) as string[]).includes(cubierta)) {
      throw new ErrorDeNegocio('No existe esa cubierta.', 404, 'NO_ENCONTRADO');
    }
    return this.cubiertas.cambiarPrecio(
      cubierta as Cubierta,
      datos.precioPorKilo,
      usuario.id,
    );
  }

  @Get()
  @Roles(NombreRol.Administrador, NombreRol.Empleado)
  buscar(
    @Query() filtros: BuscarProductosDto,
  ): Promise<Pagina<ProductoResumen>> {
    return this.gestion.buscar(filtros);
  }

  @Get('opciones')
  opciones(): Promise<OpcionesDeProducto> {
    return this.gestion.opciones();
  }

  /** Costos en vivo mientras se carga el formulario. No guarda nada. */
  @HttpCode(200)
  @Post('calcular')
  calcular(
    @Body() definicion: DefinicionProductoDto,
  ): Promise<CostosCalculados> {
    return this.gestion.calcular(definicion);
  }

  @Post()
  registrar(
    @Body() definicion: DefinicionProductoDto,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<ProductoGuardado> {
    return this.gestion.registrar(definicion, usuario.id);
  }

  @Get(':id')
  ficha(@Param('id', ParseUUIDPipe) id: string): Promise<ProductoFicha> {
    return this.gestion.ficha(id);
  }

  @Patch(':id')
  modificar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() definicion: DefinicionProductoDto,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<ProductoGuardado> {
    return this.gestion.modificar(id, definicion, usuario.id);
  }

  @HttpCode(200)
  @Post(':id/desactivar')
  async desactivar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() _confirmacion: DesactivarProductoDto,
  ): Promise<ProductoFicha> {
    await this.estado.desactivar(id);
    return this.gestion.ficha(id);
  }

  @HttpCode(200)
  @Post(':id/reactivar')
  async reactivar(
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<ProductoFicha> {
    await this.estado.reactivar(id, usuario.id);
    return this.gestion.ficha(id);
  }

  /** Agrega una imagen (JPG, PNG o WebP de hasta 5 MB). Se sube de a una. */
  @Post(':id/imagenes')
  @UseInterceptors(
    FileInterceptor('imagen', {
      limits: { fileSize: 10 * 1024 * 1024, files: 1 },
    }),
  )
  async agregarImagen(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() archivo: ArchivoSubido | undefined,
  ): Promise<ProductoFicha> {
    await this.imagenes.agregar(id, archivo);
    return this.gestion.ficha(id);
  }

  @HttpCode(200)
  @Post(':id/imagenes/quitar')
  async quitarImagen(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: QuitarImagenDto,
  ): Promise<ProductoFicha> {
    await this.imagenes.quitar(id, datos.ruta);
    return this.gestion.ficha(id);
  }
}
