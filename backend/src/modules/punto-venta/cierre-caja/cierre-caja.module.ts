import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PdfModule } from '../../../integraciones/pdf/pdf.module';
import { PagosModule } from '../pagos/pagos.module';
import { VentasModule } from '../ventas/ventas.module';
import { CierreCajaController } from './cierre-caja.controller';
import { CierreCajaService } from './cierre-caja.service';
import { CierreCaja } from './entities/cierre-caja.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([CierreCaja]),
    PagosModule,
    PdfModule,
    VentasModule,
  ],
  controllers: [CierreCajaController],
  providers: [CierreCajaService],
})
export class CierreCajaModule {}
