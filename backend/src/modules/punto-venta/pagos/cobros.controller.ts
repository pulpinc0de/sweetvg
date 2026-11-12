import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator';
import { UsuarioActual } from '../../../common/decorators/usuario-actual.decorator';
import type { UsuarioAutenticado } from '../../../common/guards/usuario-autenticado';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import {
  CobrosPresencialesService,
  type EstadoDeCobro,
  type ReciboDeCobro,
} from './cobros-presenciales.service';
import { RegistrarCobroDto } from './dto/registrar-cobro.dto';

/** El cobro en el mostrador de la seña o del saldo de un pedido personalizado. */
@Controller('pedidos/:id/cobro')
@Roles(NombreRol.Administrador, NombreRol.Empleado)
export class CobrosController {
  constructor(private readonly cobros: CobrosPresencialesService) {}

  /** Qué corresponde cobrar ahora (seña o saldo) y cuánto. */
  @Get()
  consultar(@Param('id', ParseUUIDPipe) id: string): Promise<EstadoDeCobro> {
    return this.cobros.consultar(id);
  }

  @Post()
  registrar(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: RegistrarCobroDto,
  ): Promise<ReciboDeCobro> {
    return this.cobros.registrar(usuario.id, id, datos);
  }
}
