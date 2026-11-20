import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { Publico } from '../../../common/decorators/publico.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { UsuarioActual } from '../../../common/decorators/usuario-actual.decorator';
import type { UsuarioAutenticado } from '../../../common/guards/usuario-autenticado';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { PagosOnlineService } from './pagos-online.service';
import { PagosSaldoService, type SaldoIniciado } from './pagos-saldo.service';
import { PagosSenaService, type SenaIniciada } from './pagos-sena.service';

/** Lo que importa del cuerpo de una notificación de MercadoPago. */
interface CuerpoNotificacion {
  type?: string;
  data?: { id?: string | number };
}

@Controller('pagos-online')
export class PagosOnlineController {
  constructor(
    private readonly pagosOnline: PagosOnlineService,
    private readonly pagosSena: PagosSenaService,
    private readonly pagosSaldo: PagosSaldoService,
  ) {}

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

  /** El cliente paga la seña de uno de sus pedidos: devuelve la dirección del checkout. */
  @Roles(NombreRol.Cliente)
  @Post('pedidos/:id/sena')
  @HttpCode(200)
  pagarSena(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<SenaIniciada> {
    return this.pagosSena.iniciar(usuario.id, id);
  }

  /** El cliente paga online el saldo de un pedido listo para retirar: devuelve la dirección del checkout. */
  @Roles(NombreRol.Cliente)
  @Post('pedidos/:id/saldo')
  @HttpCode(200)
  pagarSaldo(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<SaldoIniciado> {
    return this.pagosSaldo.iniciar(usuario.id, id);
  }

  /** Cuando la confirmación no llegó: consulta a MercadoPago cómo quedó el pago (seña o saldo) del pedido. */
  @Roles(NombreRol.Cliente)
  @Post('pedidos/:id/verificar-pago')
  @HttpCode(200)
  verificarPago(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.pagosSena.verificar(usuario.id, id);
  }

  /** Igual que verificar-pago (se conserva por compatibilidad). */
  @Roles(NombreRol.Cliente)
  @Post('pedidos/:id/verificar-sena')
  @HttpCode(200)
  verificarSena(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.pagosSena.verificar(usuario.id, id);
  }
}
