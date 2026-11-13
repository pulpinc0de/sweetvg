import { Controller, Get, Query } from '@nestjs/common';
import { Publico } from '../../../common/decorators/publico.decorator';
import { UsuarioActual } from '../../../common/decorators/usuario-actual.decorator';
import type { UsuarioAutenticado } from '../../../common/guards/usuario-autenticado';
import { CatalogoPublicoService } from './catalogo-publico.service';
import { ConsultarCatalogoDto } from './dto/consultar-catalogo.dto';
import type { RespuestaCatalogo } from './dto/respuesta-catalogo.dto';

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
}
