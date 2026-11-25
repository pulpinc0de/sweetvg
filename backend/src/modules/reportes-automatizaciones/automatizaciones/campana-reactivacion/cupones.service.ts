import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, IsNull, MoreThan, Not, Repository } from 'typeorm';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../../common/errores/excepciones';
import { PreciosService } from '../../../inventario-catalogo/precios/precios.service';
import { VentasService } from '../../../punto-venta/ventas/ventas.service';
import {
  normalizarCodigoCupon,
  textoCategoriaCupon,
  textoPorcentaje,
  textoVencimiento,
} from './campana.calculos';
import { descuentoDelCupon } from './cupon.calculos';
import { ClienteCampana } from './entities/cliente-campana.entity';

/** Un cupón que todavía se puede usar. */
export interface CuponVigente {
  /** El id del contacto de la campaña que tiene el cupón. */
  id: string;
  codigo: string;
  porcentaje: number;
  /** La categoría en la que vale; nula = toda la vidriera. */
  categoriaId: string | null;
  categoria: string | null;
  vence: Date;
  clienteId: string;
  /** "Nombre Apellido" del cliente dueño del cupón. */
  cliente: string;
}

/** Un renglón de la venta, para calcular el descuento del cupón. */
export interface LineaConCupon {
  modalidadId: string;
  categoriaId: string;
  cantidad: number;
  precioUnitario: number;
}

/** Lo que se muestra del cupón en una venta (calculada o ya registrada). */
export interface CuponAplicado {
  codigo: string;
  porcentaje: number;
  /** "tortas" o "toda la vidriera". */
  vale: string;
  monto: number;
}

/**
 * El cupón de la campaña de reactivación cuando se usa: buscarlo (por cliente o por código),
 * calcular cuánto descuenta, dejarlo tomado por una venta y liberarlo si esa venta no se concreta.
 * Un cupón está disponible mientras no venza y ninguna venta lo retenga.
 */
@Injectable()
export class CuponesService {
  constructor(
    @InjectRepository(ClienteCampana)
    private readonly contactos: Repository<ClienteCampana>,
    private readonly ventas: VentasService,
    private readonly precios: PreciosService,
  ) {}

  /**
   * El cupón disponible del cliente (si tiene varios, el que vence antes), o null. La venta propia
   * es la compra online que el cliente está reintentando: no cuenta como que el cupón esté usado.
   */
  async delCliente(
    clienteId: string,
    ventaPropia: string | null = null,
    ahora = new Date(),
  ): Promise<CuponVigente | null> {
    const candidatos = await this.contactos.find({
      where: {
        cliente: { id: clienteId },
        codigoCupon: Not(IsNull()),
        fechaVencimientoCodigo: MoreThan(ahora),
      },
      relations: {
        cliente: { persona: true },
        categoriaCupon: true,
        ventaCupon: true,
      },
      order: { fechaVencimientoCodigo: 'ASC' },
    });
    for (const contacto of candidatos) {
      if ((await this.motivoNoDisponible(contacto, ventaPropia)) === null) {
        return vista(contacto);
      }
    }
    return null;
  }

  /**
   * El cupón que escribió el operador del mostrador. Si no se puede usar, explica por qué junto al
   * campo del código.
   */
  async porCodigo(codigo: string, ahora = new Date()): Promise<CuponVigente> {
    const contacto = await this.contactos.findOne({
      where: { codigoCupon: normalizarCodigoCupon(codigo) },
      relations: {
        cliente: { persona: true },
        categoriaCupon: true,
        ventaCupon: true,
      },
    });
    if (!contacto) {
      throw new ErrorDeCampo(
        'codigoCupon',
        'No encontramos ese cupón. Revisá el código.',
      );
    }
    if (contacto.fechaVencimientoCodigo! <= ahora) {
      throw new ErrorDeCampo(
        'codigoCupon',
        `Este cupón venció el ${textoVencimiento(contacto.fechaVencimientoCodigo!)}.`,
      );
    }
    const motivo = await this.motivoNoDisponible(contacto, null);
    if (motivo) throw new ErrorDeCampo('codigoCupon', motivo);
    return vista(contacto);
  }

  /**
   * Cuánto descuenta el cupón en cada renglón y en total. Solo en los productos de su categoría y
   * sin dejar ninguno por debajo de su costo vigente (sin costo calculado, no descuenta).
   */
  async calcular(
    cupon: Pick<CuponVigente, 'porcentaje' | 'categoriaId'>,
    lineas: LineaConCupon[],
  ): Promise<{ porLinea: number[]; total: number }> {
    const costos = await this.precios.vigentesDePresentaciones([
      ...new Set(lineas.map((l) => l.modalidadId)),
    ]);
    return descuentoDelCupon(
      lineas.map((linea) => ({
        categoriaId: linea.categoriaId,
        cantidad: linea.cantidad,
        precioUnitario: linea.precioUnitario,
        costoUnitario: costos.get(linea.modalidadId)?.costoTotal ?? null,
      })),
      { porcentaje: cupon.porcentaje, categoriaId: cupon.categoriaId },
    );
  }

  /**
   * Calcula el descuento y, si el cupón no descuenta nada en esta venta, explica por qué junto al
   * campo indicado.
   */
  async exigirDescuento(
    cupon: CuponVigente,
    lineas: LineaConCupon[],
    campo: string,
  ): Promise<{ porLinea: number[]; total: number }> {
    const descuento = await this.calcular(cupon, lineas);
    if (descuento.total > 0) return descuento;
    const hayDeSuCategoria =
      cupon.categoriaId === null ||
      lineas.some((l) => l.categoriaId === cupon.categoriaId);
    throw new ErrorDeCampo(
      campo,
      hayDeSuCategoria
        ? 'Los productos de esta compra no tienen descuento con el cupón.'
        : `El cupón vale para ${textoCategoriaCupon(cupon.categoria)}: agregá algún producto de esa categoría.`,
    );
  }

  /**
   * Deja el cupón tomado por la venta, dentro de su transacción. Bloquea el cupón y vuelve a
   * comprobar que siga disponible: si otra venta lo tomó un momento antes, no se guarda nada.
   */
  async vincular(
    manager: EntityManager,
    cuponId: string,
    ventaId: string,
    ahora = new Date(),
  ): Promise<void> {
    const repositorio = manager.getRepository(ClienteCampana);
    const [fila] = await manager.query<
      { ventaCuponId: string | null; fechaVencimientoCodigo: Date }[]
    >(
      `SELECT "ventaCuponId", "fechaVencimientoCodigo" FROM "cliente_campana" WHERE "id" = $1 FOR UPDATE`,
      [cuponId],
    );
    if (!fila || new Date(fila.fechaVencimientoCodigo) <= ahora) {
      throw new ErrorDeNegocio(
        'El cupón venció recién. Volvé a calcular sin el cupón.',
        409,
      );
    }
    if (fila.ventaCuponId && fila.ventaCuponId !== ventaId) {
      const situacion = await this.ventas.situacionParaCupon(
        fila.ventaCuponId,
        manager,
      );
      if (situacion?.retieneCupon) {
        throw new ErrorDeNegocio(
          'El cupón se acaba de usar en otra compra. Volvé a calcular sin el cupón.',
          409,
        );
      }
    }
    await repositorio.update(cuponId, { ventaCupon: { id: ventaId } });
  }

  /** La venta deja de usar el cupón (se anuló, o el cliente pagó sin él): vuelve a estar libre. */
  async liberar(manager: EntityManager, ventaId: string): Promise<void> {
    await manager
      .getRepository(ClienteCampana)
      .update({ ventaCupon: { id: ventaId } }, { ventaCupon: null });
  }

  /** El cupón que se usó en una venta, para su comprobante. */
  async deLaVenta(
    ventaId: string,
    montoDescuentoCupon: number | null,
    manager: EntityManager = this.contactos.manager,
  ): Promise<CuponAplicado | null> {
    if (!montoDescuentoCupon) return null;
    const contacto = await manager.getRepository(ClienteCampana).findOne({
      where: { ventaCupon: { id: ventaId } },
      relations: { categoriaCupon: true },
    });
    if (!contacto) return null;
    return aplicado(vistaParcial(contacto), montoDescuentoCupon);
  }

  /** Por qué el cupón no se puede usar ahora, o null si se puede. */
  private async motivoNoDisponible(
    contacto: ClienteCampana,
    ventaPropia: string | null,
  ): Promise<string | null> {
    const venta = contacto.ventaCupon;
    if (!venta || venta.id === ventaPropia) return null;
    const situacion = await this.ventas.situacionParaCupon(venta.id);
    if (!situacion?.retieneCupon) return null;
    return situacion.esperandoPago
      ? 'Este cupón está en una compra online que espera la confirmación del pago.'
      : `Este cupón ya se usó en la venta N° ${situacion.numeroVenta}.`;
  }
}

/** Lo que se muestra de un cupón aplicado a una venta. */
export function aplicado(
  cupon: Pick<CuponVigente, 'codigo' | 'porcentaje' | 'categoria'>,
  monto: number,
): CuponAplicado {
  return {
    codigo: cupon.codigo,
    porcentaje: cupon.porcentaje,
    vale: textoCategoriaCupon(cupon.categoria),
    monto,
  };
}

/** Cómo se describe un cupón, por ejemplo "15% en tortas hasta el lunes, 14 de diciembre". */
export function describirCupon(
  cupon: Pick<CuponVigente, 'porcentaje' | 'categoria' | 'vence'>,
): string {
  return `${textoPorcentaje(cupon.porcentaje)} de descuento en ${textoCategoriaCupon(cupon.categoria)}, hasta el ${textoVencimiento(cupon.vence)}`;
}

function vistaParcial(contacto: ClienteCampana) {
  return {
    codigo: contacto.codigoCupon!,
    porcentaje: contacto.porcentajeCupon!,
    categoria: contacto.categoriaCupon?.nombre ?? null,
  };
}

function vista(contacto: ClienteCampana): CuponVigente {
  return {
    ...vistaParcial(contacto),
    id: contacto.id,
    categoriaId: contacto.categoriaCupon?.id ?? null,
    vence: contacto.fechaVencimientoCodigo!,
    clienteId: contacto.cliente.id,
    cliente: `${contacto.cliente.persona.nombre} ${contacto.cliente.persona.apellido}`,
  };
}
