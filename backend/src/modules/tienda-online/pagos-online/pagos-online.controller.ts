import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Post,
  Query,
} from '@nestjs/common';
import { Publico } from '../../../common/decorators/publico.decorator';
import { PagosOnlineService } from './pagos-online.service';

/** Lo que importa del cuerpo de una notificación de MercadoPago. */
interface CuerpoNotificacion {
  type?: string;
  data?: { id?: string | number };
}

@Controller('pagos-online')
export class PagosOnlineController {
  constructor(private readonly pagosOnline: PagosOnlineService) {}

  /**
   * Notificaciones de MercadoPago. No tiene sesión: la autenticidad la da la firma que el
   * servicio verifica. Si el servicio responde con error, MercadoPago vuelve a intentar.
   */
  @Publico()
  @Post('webhook')
  @HttpCode(200)
  async recibirNotificacion(
    @Headers('x-signature') firma: string | undefined,
    @Headers('x-request-id') idPedido: string | undefined,
    @Query() consulta: Record<string, string | undefined>,
    @Body() cuerpo: CuerpoNotificacion | undefined,
  ): Promise<void> {
    const idDato = consulta['data.id'] ?? cuerpo?.data?.id;
    await this.pagosOnline.recibirNotificacion({
      firma,
      idPedido,
      idDato: idDato === undefined ? undefined : String(idDato),
      tipo: consulta.type ?? consulta.topic ?? cuerpo?.type,
    });
  }
}
