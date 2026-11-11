import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MedioPago } from './entities/medio-pago.entity';
import { Pago } from './entities/pago.entity';
import { PagosService } from './pagos.service';

@Module({
  imports: [TypeOrmModule.forFeature([Pago, MedioPago])],
  providers: [PagosService],
  exports: [PagosService],
})
export class PagosModule {}
