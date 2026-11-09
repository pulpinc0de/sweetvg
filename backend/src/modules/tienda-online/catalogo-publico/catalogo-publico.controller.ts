import { Controller, Get, Query } from '@nestjs/common';
import { Publico } from '../../../common/decorators/publico.decorator';
import { CatalogoPublicoService } from './catalogo-publico.service';
import { ConsultarCatalogoDto } from './dto/consultar-catalogo.dto';
import type { RespuestaCatalogo } from './dto/respuesta-catalogo.dto';

@Controller('catalogo')
export class CatalogoPublicoController {
  constructor(private readonly catalogo: CatalogoPublicoService) {}

  /** Consultar Catálogo Público Web: lo puede ver cualquiera, sin sesión. */
  @Publico()
  @Get()
  consultar(
    @Query() filtros: ConsultarCatalogoDto,
  ): Promise<RespuestaCatalogo> {
    return this.catalogo.consultar(filtros);
  }
}
