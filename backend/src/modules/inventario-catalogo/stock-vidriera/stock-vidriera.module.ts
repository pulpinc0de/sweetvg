import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InsumosModule } from '../insumos/insumos.module';
import { ProductosModule } from '../productos/productos.module';
import { RecetasModule } from '../recetas/recetas.module';
import { MermaVidriera } from './entities/merma-vidriera.entity';
import { ProduccionVidriera } from './entities/produccion-vidriera.entity';
import { StockVidriera } from './entities/stock-vidriera.entity';
import { ExistenciasVidrieraService } from './existencias-vidriera.service';
import { MermasVidrieraService } from './mermas-vidriera.service';
import { ProduccionVidrieraService } from './produccion-vidriera.service';
import { StockVidrieraController } from './stock-vidriera.controller';
import { StockVidrieraService } from './stock-vidriera.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      StockVidriera,
      ProduccionVidriera,
      MermaVidriera,
    ]),
    ProductosModule,
    RecetasModule,
    InsumosModule,
  ],
  controllers: [StockVidrieraController],
  providers: [
    StockVidrieraService,
    ExistenciasVidrieraService,
    ProduccionVidrieraService,
    MermasVidrieraService,
  ],
  exports: [StockVidrieraService],
})
export class StockVidrieraModule {}
