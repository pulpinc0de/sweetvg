import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator';
import { Publico } from '../../../common/decorators/publico.decorator';
import { UsuarioActual } from '../../../common/decorators/usuario-actual.decorator';
import type { UsuarioAutenticado } from '../../../common/guards/usuario-autenticado';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { CatalogoPublicoService } from './catalogo-publico.service';
import { ConsultarCatalogoDto } from './dto/consultar-catalogo.dto';
import type {
  RespuestaCatalogo,
  RespuestaFavoritos,
  RespuestaMasVendidos,
} from './dto/respuesta-catalogo.dto';

@Controller('catalogo')
export class CatalogoPublicoController {
  constructor(private readonly catalogo: CatalogoPublicoService) {}

  /**
   * Consultar Catálogo Público Web: lo puede ver cualquiera, sin sesión. Los precios y la
   * disponibilidad solo se informan a quien ingresó con su cuenta.
   */
  @Publico()
  @Get()
  consultar(
    @Query() filtros: ConsultarCatalogoDto,
    @UsuarioActual() usuario: UsuarioAutenticado | undefined,
  ): Promise<RespuestaCatalogo> {
    return this.catalogo.consultar(filtros, usuario !== undefined);
  }

  /**
   * Las tortas que más compra la gente, para la portada y la página "Más vendidos". Lo puede
   * ver cualquiera: sin sesión no se informan precios.
   */
  @Publico()
  @Get('mas-vendidos')
  masVendidos(
    @UsuarioActual() usuario: UsuarioAutenticado | undefined,
  ): Promise<RespuestaMasVendidos> {
    return this.catalogo.masVendidos(usuario !== undefined);
  }

  /** "Tus favoritos": lo que más compró el cliente que ingresó y productos de lo que le gusta. */
  @Roles(NombreRol.Cliente)
  @Get('favoritos')
  favoritos(
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<RespuestaFavoritos> {
    return this.catalogo.favoritos(usuario.id);
  }
}
