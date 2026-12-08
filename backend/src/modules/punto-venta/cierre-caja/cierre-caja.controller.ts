import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  StreamableFile,
} from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator';
import { UsuarioActual } from '../../../common/decorators/usuario-actual.decorator';
import type { UsuarioAutenticado } from '../../../common/guards/usuario-autenticado';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { CierreCajaService } from './cierre-caja.service';
import type {
  CierreRegistrado,
  EstadoDeLaCaja,
} from './dto/respuesta-cierre.dto';

/** Generar Cierre de Caja Diario: solo el Administrador. */
@Controller('cierre-caja')
@Roles(NombreRol.Administrador)
export class CierreCajaController {
  constructor(private readonly servicio: CierreCajaService) {}

  @Get('hoy')
  hoy(): Promise<EstadoDeLaCaja> {
    return this.servicio.hoy();
  }

  @Post()
  confirmar(
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<CierreRegistrado> {
    return this.servicio.confirmar(usuario.id);
  }

  @Get(':id/pdf')
  async pdf(@Param('id', ParseUUIDPipe) id: string): Promise<StreamableFile> {
    const { archivo, nombre } = await this.servicio.pdfDelCierre(id);
    return new StreamableFile(archivo, {
      type: 'application/pdf',
      disposition: `attachment; filename="${nombre}"`,
    });
  }
}
