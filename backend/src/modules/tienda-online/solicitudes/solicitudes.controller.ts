import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Roles } from '../../../common/decorators/roles.decorator';
import { UsuarioActual } from '../../../common/decorators/usuario-actual.decorator';
import type { UsuarioAutenticado } from '../../../common/guards/usuario-autenticado';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { ConsultaHorariosDto } from './dto/consulta-horarios.dto';
import { CrearSolicitudDto } from './dto/crear-solicitud.dto';
import { EstimarSolicitudDto } from './dto/estimar-solicitud.dto';
import {
  RevisarArmadoDto,
  type RevisionDeArmado,
} from '../../pedidos-produccion/solicitudes-negocio/dto/revisar-armado.dto';
import type {
  BorradorDeReenvio,
  EstimacionVista,
  HorariosDeSolicitud,
  ImagenVista,
  OpcionesDeSolicitud,
  SolicitudVista,
} from './dto/respuesta-solicitud.dto';
import type { ArchivoSubido } from '../../../common/utils/imagenes';
import { SolicitudesService } from './solicitudes.service';

/** Solicitudes de torta y mesa dulce: solo el cliente, y siempre las suyas. */
@Controller('solicitudes')
@Roles(NombreRol.Cliente)
export class SolicitudesController {
  constructor(private readonly solicitudes: SolicitudesService) {}

  @Get('opciones')
  opciones(): Promise<OpcionesDeSolicitud> {
    return this.solicitudes.opciones();
  }

  @Get('horarios-retiro')
  horariosDeRetiro(
    @Query() consulta: ConsultaHorariosDto,
  ): Promise<HorariosDeSolicitud> {
    return this.solicitudes.horariosDeRetiro(consulta.tipo);
  }

  /** Calcula el precio estimado sin guardar nada. */
  @Post('estimar')
  @HttpCode(200)
  estimar(@Body() datos: EstimarSolicitudDto): Promise<EstimacionVista> {
    return this.solicitudes.estimar(datos);
  }

  /** Avisa mientras se arma la torta si los pisos no se pueden apilar así (sin guardar nada). */
  @Post('revisar-armado')
  @HttpCode(200)
  revisarArmado(@Body() datos: RevisarArmadoDto): RevisionDeArmado {
    return this.solicitudes.revisarArmado(datos);
  }

  /**
   * Sube una imagen de referencia (campo `imagen`, de a una). El tamaño y el formato los valida el
   * servicio; el límite de acá solo corta archivos enormes antes de leerlos enteros.
   */
  @Post('imagenes')
  @UseInterceptors(
    FileInterceptor('imagen', {
      limits: { fileSize: 10 * 1024 * 1024, files: 1 },
    }),
  )
  subirImagen(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @UploadedFile() archivo: ArchivoSubido | undefined,
  ): Promise<ImagenVista> {
    return this.solicitudes.subirImagen(usuario.id, archivo);
  }

  @Post()
  crear(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() datos: CrearSolicitudDto,
  ): Promise<SolicitudVista> {
    return this.solicitudes.crear(usuario.id, datos);
  }

  @Get()
  listar(
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<SolicitudVista[]> {
    return this.solicitudes.listarPropias(usuario.id);
  }

  /** Los datos de una solicitud vencida, para precargar el formulario de reenvío. */
  @Get(':id/borrador-reenvio')
  borradorDeReenvio(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<BorradorDeReenvio> {
    return this.solicitudes.borradorDeReenvio(usuario.id, id);
  }

  /** Envía de nuevo una solicitud vencida, con los datos que el cliente confirme o corrija. */
  @Post(':id/reenviar')
  reenviar(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: CrearSolicitudDto,
  ): Promise<SolicitudVista> {
    return this.solicitudes.reenviar(usuario.id, id, datos);
  }

  @Get(':id')
  ver(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<SolicitudVista> {
    return this.solicitudes.verPropia(usuario.id, id);
  }
}
