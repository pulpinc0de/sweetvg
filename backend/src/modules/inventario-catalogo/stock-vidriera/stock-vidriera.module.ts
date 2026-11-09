import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StockVidriera } from './entities/stock-vidriera.entity';
import { StockVidrieraService } from './stock-vidriera.service';

@Module({
  imports: [TypeOrmModule.forFeature([StockVidriera])],
  providers: [StockVidrieraService],
  exports: [StockVidrieraService],
})
export class StockVidrieraModule {}
