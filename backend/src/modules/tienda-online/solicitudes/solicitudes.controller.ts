import {
  Body,
  Controller,
  Get,
  HttpCode,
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
import { EstimarSolicitudDto } from './dto/estimar-solicitud.dto';
import {
  RevisarArmadoDto,
  type RevisionDeArmado,
} from '../../pedidos-produccion/solicitudes-negocio/dto/revisar-armado.dto';
import type {
  EstimacionVista,
  HorariosDeSolicitud,
  ImagenVista,
  OpcionesDeSolicitud,
} from './dto/respuesta-solicitud.dto';
import type { ArchivoSubido } from '../../../common/utils/imagenes';
import { SolicitudesService } from './solicitudes.service';

/**
 * Lo que necesita el formulario para armar una torta o una mesa dulce: opciones, fechas de
 * retiro, precio e imágenes. Solo el cliente. La compra está en "Mis pedidos".
 */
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
}
