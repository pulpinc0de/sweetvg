import { EstimarSolicitudDto } from '../../../tienda-online/solicitudes/dto/estimar-solicitud.dto';

/**
 * Lo que hace falta para calcular el precio de un pedido que se toma en el local: lo mismo que
 * una solicitud online (tipo, torta y mesa dulce). El precio de la torta lo calcula el sistema
 * con la tarifa de la cubierta, igual que en la tienda.
 */
export class PresupuestoPresencialDto extends EstimarSolicitudDto {}
