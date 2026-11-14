import { Module } from '@nestjs/common';
import { PedidosModule } from '../../pedidos-produccion/pedidos/pedidos.module';
import { ConfiguracionModule } from '../configuracion/configuracion.module';
import { PeriodosNoLaborablesController } from './periodos-no-laborables.controller';
import { PeriodosNoLaborablesService } from './periodos-no-laborables.service';

/**
 * Aparte de la configuración porque necesita los pedidos, y los pedidos ya usan la configuración:
 * así no se forma un ciclo entre módulos. La entidad sigue siendo de la configuración.
 */
@Module({
  imports: [ConfiguracionModule, PedidosModule],
  controllers: [PeriodosNoLaborablesController],
  providers: [PeriodosNoLaborablesService],
})
export class PeriodosNoLaborablesModule {}
