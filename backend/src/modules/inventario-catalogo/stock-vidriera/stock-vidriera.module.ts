import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductosModule } from '../productos/productos.module';
import { StockVidriera } from './entities/stock-vidriera.entity';
import { ExistenciasVidrieraService } from './existencias-vidriera.service';
import { StockVidrieraController } from './stock-vidriera.controller';
import { StockVidrieraService } from './stock-vidriera.service';

@Module({
  imports: [TypeOrmModule.forFeature([StockVidriera]), ProductosModule],
  controllers: [StockVidrieraController],
  providers: [StockVidrieraService, ExistenciasVidrieraService],
  exports: [StockVidrieraService],
})
export class StockVidrieraModule {}
