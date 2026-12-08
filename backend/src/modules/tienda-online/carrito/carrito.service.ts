import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Not, Repository } from 'typeorm';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import { multiplicarMonto, sumarMontos } from '../../../common/utils/dinero';
import { ModalidadProducto } from '../../inventario-catalogo/productos/entities/modalidad-producto.entity';
import { ProductosService } from '../../inventario-catalogo/productos/productos.service';
import { StockVidrieraService } from '../../inventario-catalogo/stock-vidriera/stock-vidriera.service';
import { Cliente, EstadoCliente } from '../../clientes/entities/cliente.entity';
import { ClientesService } from '../../clientes/clientes.service';
import { UsuariosService } from '../../seguridad-acceso/empleados/usuarios.service';
import {
  avisoDeStock,
  maximoDePresentacion,
  mensajeAlAgregar,
  mensajeAlModificar,
} from './carrito.calculos';
import type { AgregarAlCarritoDto } from './dto/agregar-al-carrito.dto';
import type { ModificarCantidadDto } from './dto/modificar-cantidad.dto';
import type {
  CarritoVista,
  ItemCarritoVista,
} from './dto/respuesta-carrito.dto';
import { CarritoOnline, EstadoCarrito } from './entities/carrito-online.entity';
import { ItemCarrito } from './entities/item-carrito.entity';

/** Lo que hay que cobrar de un carrito ya revisado. */
export interface CarritoParaComprar {
  cliente: Cliente;
  carrito: CarritoOnline;
  lineas: LineaDelCarrito[];
  total: number;
}

/** Un producto del carrito, tal como se va a cobrar. */
export interface LineaDelCarrito {
  productoId: string;
  modalidadId: string;
  /** La categoría del producto (para el cupón de la campaña). */
  categoriaId: string;
  /** Producto y presentación, para mostrar en el cobro (por ejemplo, "Chocotorta (Porción)"). */
  titulo: string;
  cantidad: number;
  precioUnitario: number;
}

const noDisponible = () =>
  new ErrorDeNegocio('Este producto ya no está disponible.', 409);

const itemYaQuitado = () =>
  new ErrorDeNegocio(
    'Ese producto ya no está en tu carrito.',
    404,
    'NO_ENCONTRADO',
  );

/**
 * Carrito de compras del cliente. No reserva stock: lo verifica al agregar y al cambiar una
 * cantidad, y la compra lo vuelve a verificar al pagar. Todas las operaciones sobre un carrito
 * se serializan con un bloqueo, para que dos pedidos simultáneos (por ejemplo, un doble clic)
 * no se pisen ni dupliquen ítems.
 */
@Injectable()
export class CarritoService {
  constructor(
    @InjectRepository(CarritoOnline)
    private readonly carritos: Repository<CarritoOnline>,
    @InjectRepository(ItemCarrito)
    private readonly items: Repository<ItemCarrito>,
    private readonly dataSource: DataSource,
    private readonly usuarios: UsuariosService,
    private readonly clientes: ClientesService,
    private readonly productos: ProductosService,
    private readonly stockVidriera: StockVidrieraService,
  ) {}

  /** El carrito activo del cliente (vacío si todavía no armó ninguno). */
  async ver(usuarioId: string): Promise<CarritoVista> {
    const cliente = await this.clienteActivo(usuarioId);
    const carrito = await this.carritos.findOne({
      where: { cliente: { id: cliente.id }, estado: EstadoCarrito.Activo },
    });
    return this.armarVista(carrito?.id ?? null);
  }

  /**
   * Suma una presentación al carrito: crea el carrito si no hay, y si la presentación ya estaba
   * suma la cantidad al ítem existente (con el precio que tenía).
   */
  async agregar(
    usuarioId: string,
    datos: AgregarAlCarritoDto,
  ): Promise<CarritoVista> {
    const cliente = await this.clienteActivo(usuarioId);
    const presentacion = await this.productos.buscarPresentacionVendible(
      datos.modalidadId,
    );
    if (!presentacion) throw noDisponible();

    const carritoId = await this.dataSource.transaction(async (manager) => {
      const carrito = await this.carritoActivoBloqueado(
        manager,
        cliente.id,
        true,
      );
      const repositorio = manager.getRepository(ItemCarrito);
      const existente = await repositorio.findOne({
        where: {
          carrito: { id: carrito.id },
          modalidad: { id: presentacion.id },
        },
      });
      const cantidadActual = existente?.cantidad ?? 0;
      const cantidadNueva = cantidadActual + datos.cantidad;
      await this.verificarStock(
        manager,
        carrito.id,
        presentacion,
        cantidadNueva,
        (maximo) => mensajeAlAgregar(maximo, cantidadActual),
      );

      if (existente) {
        await repositorio.update(existente.id, { cantidad: cantidadNueva });
      } else {
        await repositorio.save(
          repositorio.create({
            cantidad: cantidadNueva,
            precioUnitarioVigente: presentacion.precioVenta,
            carrito,
            producto: presentacion.producto,
            modalidad: presentacion,
          }),
        );
      }
      await this.registrarModificacion(manager, carrito.id);
      return carrito.id;
    });
    return this.armarVista(carritoId);
  }

  /**
   * Revisa el carrito antes de pagar y devuelve lo que hay que cobrar. No deja avanzar si está
   * vacío, si algún producto ya no se puede comprar tal cual (stock o baja del producto) o si
   * algún precio cambió desde que se agregó: en ese caso actualiza los precios del carrito
   * para que el cliente los revise y vuelva a intentar.
   */
  async revisarParaComprar(usuarioId: string): Promise<CarritoParaComprar> {
    const cliente = await this.clienteActivo(usuarioId);
    const carrito = await this.carritos.findOne({
      where: { cliente: { id: cliente.id }, estado: EstadoCarrito.Activo },
    });
    const items = carrito ? await this.itemsDe(carrito.id) : [];
    if (!carrito || items.length === 0) {
      throw new ErrorDeNegocio('Tu carrito está vacío.', 409);
    }

    const vista = await this.armarVista(carrito.id);
    if (vista.items.some((i) => i.aviso)) {
      throw new ErrorDeNegocio(
        'Uno o más productos de tu carrito ya no tienen stock disponible. Revisá tu carrito.',
        409,
      );
    }

    const conPrecioNuevo = items.filter(
      (i) => i.modalidad.precioVenta !== i.precioUnitarioVigente,
    );
    if (conPrecioNuevo.length > 0) {
      await this.items.manager.transaction(async (manager) => {
        for (const item of conPrecioNuevo) {
          await manager.getRepository(ItemCarrito).update(item.id, {
            precioUnitarioVigente: item.modalidad.precioVenta,
          });
        }
      });
      const nombres = conPrecioNuevo
        .map((i) => `${i.producto.nombre} (${i.modalidad.nombre})`)
        .join(', ');
      throw new ErrorDeNegocio(
        `Cambió el precio de: ${nombres}. Revisá tu carrito antes de pagar.`,
        409,
      );
    }

    return {
      cliente,
      carrito,
      lineas: items.map(aLinea),
      total: sumarMontos(
        items.map((i) => multiplicarMonto(i.precioUnitarioVigente, i.cantidad)),
      ),
    };
  }

  /**
   * Lo que hay hoy en el carrito del cliente, sin revisar stock ni precios (para mostrar cuánto
   * descontaría su cupón). Sin carrito, la lista está vacía.
   */
  async lineasActuales(usuarioId: string): Promise<{
    cliente: Cliente;
    carritoId: string | null;
    lineas: LineaDelCarrito[];
  }> {
    const cliente = await this.clienteActivo(usuarioId);
    const carrito = await this.carritos.findOne({
      where: { cliente: { id: cliente.id }, estado: EstadoCarrito.Activo },
    });
    const items = carrito ? await this.itemsDe(carrito.id) : [];
    return {
      cliente,
      carritoId: carrito?.id ?? null,
      lineas: items.map(aLinea),
    };
  }

  private itemsDe(carritoId: string): Promise<ItemCarrito[]> {
    return this.items.find({
      where: { carrito: { id: carritoId } },
      relations: { producto: { categoria: true }, modalidad: true },
      order: {
        producto: { nombre: 'ASC' },
        modalidad: { unidadesBase: 'ASC' },
      },
    });
  }

  /** El carrito pasó a ser una compra paga: deja de ser el activo del cliente. */
  async marcarConvertido(
    manager: EntityManager,
    carritoId: string,
  ): Promise<void> {
    await manager
      .getRepository(CarritoOnline)
      .update(carritoId, { estado: EstadoCarrito.Convertido });
  }

  /** Cambia la cantidad de un ítem por una nueva (no por una diferencia). */
  async modificarCantidad(
    usuarioId: string,
    itemId: string,
    datos: ModificarCantidadDto,
  ): Promise<CarritoVista> {
    const cliente = await this.clienteActivo(usuarioId);

    const carritoId = await this.dataSource.transaction(async (manager) => {
      const { carrito, item } = await this.buscarItemDelCliente(
        manager,
        cliente.id,
        itemId,
      );
      const presentacion = await this.productos.buscarPresentacionVendible(
        item.modalidad.id,
      );
      if (!presentacion) throw noDisponible();

      await this.verificarStock(
        manager,
        carrito.id,
        presentacion,
        datos.cantidad,
        mensajeAlModificar,
      );
      await manager
        .getRepository(ItemCarrito)
        .update(item.id, { cantidad: datos.cantidad });
      await this.registrarModificacion(manager, carrito.id);
      return carrito.id;
    });
    return this.armarVista(carritoId);
  }

  /** Saca un ítem del carrito. Quitar algo que ya no está es un aviso, no un fallo silencioso. */
  async quitar(usuarioId: string, itemId: string): Promise<CarritoVista> {
    const cliente = await this.clienteActivo(usuarioId);

    const carritoId = await this.dataSource.transaction(async (manager) => {
      const { carrito, item } = await this.buscarItemDelCliente(
        manager,
        cliente.id,
        itemId,
      );
      await manager.getRepository(ItemCarrito).delete(item.id);
      await this.registrarModificacion(manager, carrito.id);
      return carrito.id;
    });
    return this.armarVista(carritoId);
  }

  /** El cliente que hace la petición, verificando que su cuenta esté activa. */
  async clienteActivo(usuarioId: string): Promise<Cliente> {
    const usuario = await this.usuarios.buscarPorId(usuarioId);
    const cliente = usuario
      ? await this.clientes.buscarPorPersonaId(usuario.persona.id)
      : null;
    if (!usuario || !cliente) {
      throw new ErrorDeNegocio(
        'Solo los clientes pueden usar el carrito.',
        403,
        'SIN_PERMISO',
      );
    }
    if (cliente.estado !== EstadoCliente.Activo) {
      throw new ErrorDeNegocio('Tu cuenta no está activa.', 403, 'SIN_PERMISO');
    }
    // Quien llama puede necesitar sus datos de contacto (por ejemplo, el correo).
    cliente.persona = usuario.persona;
    return cliente;
  }

  /**
   * Trae el carrito activo del cliente con la fila bloqueada hasta que termine la transacción.
   * Con `crear`, si no tenía carrito se le crea uno (si dos pedidos lo intentan a la vez, el
   * índice único deja pasar solo uno y el otro lo reutiliza).
   */
  private async carritoActivoBloqueado(
    manager: EntityManager,
    clienteId: string,
    crear: boolean,
  ): Promise<CarritoOnline>;
  private async carritoActivoBloqueado(
    manager: EntityManager,
    clienteId: string,
    crear: false,
  ): Promise<CarritoOnline | null>;
  private async carritoActivoBloqueado(
    manager: EntityManager,
    clienteId: string,
    crear: boolean,
  ): Promise<CarritoOnline | null> {
    const repositorio = manager.getRepository(CarritoOnline);
    if (crear) {
      const ahora = new Date();
      await repositorio
        .createQueryBuilder()
        .insert()
        .values({
          cliente: { id: clienteId },
          fechaCreacion: ahora,
          fechaUltimaModificacion: ahora,
          estado: EstadoCarrito.Activo,
        })
        .orIgnore()
        .execute();
    }
    return repositorio
      .createQueryBuilder('carrito')
      .setLock('pessimistic_write')
      .where('carrito."clienteId" = :clienteId', { clienteId })
      .andWhere('carrito.estado = :estado', { estado: EstadoCarrito.Activo })
      .getOne();
  }

  private async buscarItemDelCliente(
    manager: EntityManager,
    clienteId: string,
    itemId: string,
  ): Promise<{ carrito: CarritoOnline; item: ItemCarrito }> {
    const carrito = await this.carritoActivoBloqueado(
      manager,
      clienteId,
      false,
    );
    const item = carrito
      ? await manager.getRepository(ItemCarrito).findOne({
          where: { id: itemId, carrito: { id: carrito.id } },
          relations: { modalidad: true },
        })
      : null;
    if (!carrito || !item) throw itemYaQuitado();
    return { carrito, item };
  }

  private async registrarModificacion(
    manager: EntityManager,
    carritoId: string,
  ): Promise<void> {
    await manager
      .getRepository(CarritoOnline)
      .update(carritoId, { fechaUltimaModificacion: new Date() });
  }

  /**
   * Verifica que la cantidad pedida de una presentación alcance, contando lo que ya llevan las
   * otras presentaciones del mismo producto. Si no alcanza, el error queda junto al campo cantidad.
   */
  private async verificarStock(
    manager: EntityManager,
    carritoId: string,
    presentacion: ModalidadProducto,
    cantidadPedida: number,
    mensaje: (maximo: number) => string,
  ): Promise<void> {
    const deLasOtras = await manager.getRepository(ItemCarrito).find({
      where: {
        carrito: { id: carritoId },
        producto: { id: presentacion.producto.id },
        modalidad: { id: Not(presentacion.id) },
      },
      relations: { modalidad: true },
    });
    const usadasPorOtras = deLasOtras.reduce(
      (total, item) => total + item.cantidad * item.modalidad.unidadesBase,
      0,
    );
    const disponibles =
      (
        await this.stockVidriera.unidadesDisponibles([presentacion.producto])
      ).get(presentacion.producto.id) ?? 0;

    const maximo = maximoDePresentacion(
      disponibles,
      usadasPorOtras,
      presentacion.unidadesBase,
    );
    if (cantidadPedida > maximo)
      throw new ErrorDeCampo('cantidad', mensaje(maximo));
  }

  /** Arma lo que ve el cliente. Los precios, subtotales, total y avisos salen de acá. */
  private async armarVista(carritoId: string | null): Promise<CarritoVista> {
    if (!carritoId) return { items: [], cantidadTotal: 0, total: 0 };

    const items = await this.items.find({
      where: { carrito: { id: carritoId } },
      relations: { producto: true, modalidad: true },
      order: {
        producto: { nombre: 'ASC' },
        modalidad: { unidadesBase: 'ASC' },
      },
    });
    const productos = await this.productos.listarConComponentes([
      ...new Set(items.map((i) => i.producto.id)),
    ]);
    const disponibles = await this.stockVidriera.unidadesDisponibles(productos);

    // Lo que lleva el carrito de cada producto, en su unidad base (todas las presentaciones juntas).
    const usadasPorProducto = new Map<string, number>();
    for (const item of items) {
      usadasPorProducto.set(
        item.producto.id,
        (usadasPorProducto.get(item.producto.id) ?? 0) +
          item.cantidad * item.modalidad.unidadesBase,
      );
    }

    const vistas: ItemCarritoVista[] = items.map((item) => {
      const propias = item.cantidad * item.modalidad.unidadesBase;
      const usadasPorOtras =
        (usadasPorProducto.get(item.producto.id) as number) - propias;
      return {
        id: item.id,
        productoId: item.producto.id,
        nombre: item.producto.nombre,
        imagen: item.producto.imagenes[0] ?? null,
        presentacion: item.modalidad.nombre,
        cantidad: item.cantidad,
        precioUnitario: item.precioUnitarioVigente,
        subtotal: multiplicarMonto(item.precioUnitarioVigente, item.cantidad),
        aviso: this.avisoDelItem(item, disponibles, usadasPorOtras),
      };
    });

    return {
      items: vistas,
      cantidadTotal: vistas.reduce((total, v) => total + v.cantidad, 0),
      total: sumarMontos(vistas.map((v) => v.subtotal)),
    };
  }

  private avisoDelItem(
    item: ItemCarrito,
    disponibles: Map<string, number>,
    usadasPorOtras: number,
  ): string | null {
    const sePuedeVender =
      item.modalidad.activo &&
      item.producto.activo &&
      item.producto.vendeEnVidriera;
    if (!sePuedeVender) return 'Este producto ya no está disponible.';

    const maximo = maximoDePresentacion(
      disponibles.get(item.producto.id) ?? 0,
      usadasPorOtras,
      item.modalidad.unidadesBase,
    );
    return avisoDeStock(maximo, item.cantidad);
  }
}

function aLinea(item: ItemCarrito): LineaDelCarrito {
  return {
    productoId: item.producto.id,
    modalidadId: item.modalidad.id,
    categoriaId: item.producto.categoria.id,
    titulo: `${item.producto.nombre} (${item.modalidad.nombre})`,
    cantidad: item.cantidad,
    precioUnitario: item.precioUnitarioVigente,
  };
}
