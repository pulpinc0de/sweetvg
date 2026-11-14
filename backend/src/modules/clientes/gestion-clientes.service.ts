import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { ErrorDeCampo, ErrorDeNegocio } from '../../common/errores/excepciones';
import { multiplicarMonto } from '../../common/utils/dinero';
import { normalizarEmail } from '../../common/utils/email';
import { LIMITE_POR_DEFECTO, type Pagina } from '../../common/utils/paginacion';
import { NombreEstadoPedido } from '../pedidos-produccion/pedidos/entities/estado-pedido.entity';
import { ETIQUETAS_ESTADO_PEDIDO } from '../pedidos-produccion/pedidos/pedidos.opciones';
import { PedidosService } from '../pedidos-produccion/pedidos/pedidos.service';
import { ETIQUETAS_TIPO_PEDIDO } from '../pedidos-produccion/solicitudes-negocio/solicitudes.opciones';
import {
  CanalOrigenVenta,
  EstadoVenta,
} from '../punto-venta/ventas/entities/venta.entity';
import { VentasService } from '../punto-venta/ventas/ventas.service';
import { PersonasService } from '../seguridad-acceso/empleados/personas.service';
import { UsuariosService } from '../seguridad-acceso/empleados/usuarios.service';
import { ClientesService } from './clientes.service';
import type { BuscarClientesDto } from './dto/buscar-clientes.dto';
import type { ModificarClienteDto } from './dto/modificar-cliente.dto';
import type { RegistrarClientePresencialDto } from './dto/registrar-cliente.dto';
import {
  TipoMovimientoCliente,
  type ClienteFicha,
  type ClienteResumen,
  type MovimientoDeCliente,
} from './dto/respuesta-cliente.dto';
import {
  CanalAlta,
  EstadoCliente,
  type Cliente,
} from './entities/cliente.entity';

/** Los pedidos que impiden dar de baja a un cliente: ya están señados y en marcha. */
const ESTADOS_QUE_IMPIDEN_LA_BAJA: NombreEstadoPedido[] = [
  NombreEstadoPedido.Senado,
  NombreEstadoPedido.EnProduccion,
  NombreEstadoPedido.ListoParaEntrega,
];

export const MENSAJE_PEDIDOS_ACTIVOS =
  'El cliente posee pedidos activos. Deben resolverse o cancelarse antes de proceder con la baja.';
const MENSAJE_YA_DADO_DE_BAJA = 'El cliente ya está dado de baja.';
const MENSAJE_YA_ACTIVO = 'El cliente ya está activo.';
const MENSAJE_INACTIVO_NO_SE_MODIFICA =
  'El cliente está dado de baja. Reactivalo para modificar sus datos.';
export const MENSAJE_POSIBLE_DUPLICADO =
  'Ya hay un cliente registrado con ese nombre y apellido. Revisá si es la misma persona antes de registrarlo.';
const MENSAJE_CORREO_DE_LA_CUENTA =
  'Es el correo con el que el cliente entra a la tienda online, así que no se puede cambiar desde acá.';

const ETIQUETAS_TIPO_MOVIMIENTO: Record<TipoMovimientoCliente, string> = {
  [TipoMovimientoCliente.Pedido]: 'Pedido personalizado',
  [TipoMovimientoCliente.CompraOnline]: 'Compra online',
  [TipoMovimientoCliente.VentaMostrador]: 'Compra en el local',
};

const ETIQUETAS_ESTADO_VENTA: Record<EstadoVenta, string> = {
  [EstadoVenta.PendienteDePago]: 'Pendiente de pago',
  [EstadoVenta.PagadoPendienteDeRetiro]: 'Pagada, falta retirar',
  [EstadoVenta.Retirada]: 'Retirada',
  [EstadoVenta.Activa]: 'Registrada',
  [EstadoVenta.Anulada]: 'Anulada',
};

const clienteNoEncontrado = () =>
  new ErrorDeNegocio('No encontramos al cliente.', 404, 'NO_ENCONTRADO');

const telefonoDeOtraPersona = () =>
  new ErrorDeCampo(
    'telefono',
    'Ese número de teléfono ya pertenece a otro cliente.',
    409,
  );

const correoDeOtraPersona = () =>
  new ErrorDeCampo(
    'email',
    'Ese correo electrónico ya pertenece a otra persona registrada en el sistema.',
    409,
  );

/**
 * Lo que hace el personal del negocio con los clientes: registrarlos en el local, buscarlos,
 * ver su ficha y su historial, modificar sus datos, y darlos de baja o reactivarlos.
 */
@Injectable()
export class GestionClientesService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly clientes: ClientesService,
    private readonly personas: PersonasService,
    private readonly usuarios: UsuariosService,
    private readonly pedidos: PedidosService,
    private readonly ventas: VentasService,
  ) {}

  async registrar(datos: RegistrarClientePresencialDto): Promise<ClienteFicha> {
    const email = datos.email ? normalizarEmail(datos.email) : null;
    await this.exigirTelefonoLibre(datos.telefono);
    if (email) await this.exigirCorreoLibre(email);
    // Dos personas pueden llamarse igual: no se bloquea, pero el operador tiene que confirmarlo.
    if (
      !datos.confirmarHomonimo &&
      (await this.clientes.buscarHomonimos(datos.nombre, datos.apellido))
        .length > 0
    ) {
      throw new ErrorDeNegocio(
        MENSAJE_POSIBLE_DUPLICADO,
        409,
        'POSIBLE_DUPLICADO',
      );
    }

    const id = await this.dataSource.transaction(async (manager) => {
      const persona = await this.personas.crear(
        {
          nombre: datos.nombre,
          apellido: datos.apellido,
          telefono: datos.telefono,
          email,
        },
        manager,
      );
      await this.clientes.crear(
        {
          id: persona.id,
          canalAlta: CanalAlta.Presencial,
          notaInterna: datos.notaInterna || null,
        },
        manager,
      );
      return persona.id;
    });
    return this.ficha(id);
  }

  /**
   * Los clientes que se llaman igual que uno que se va a registrar, con su ficha, para que el
   * operador vea si es la misma persona.
   */
  async coincidencias(
    nombre: string,
    apellido: string,
  ): Promise<ClienteFicha[]> {
    const homonimos = await this.clientes.buscarHomonimos(nombre, apellido);
    return Promise.all(homonimos.map((cliente) => this.ficha(cliente.id)));
  }

  async buscar(filtros: BuscarClientesDto): Promise<Pagina<ClienteResumen>> {
    const pagina = filtros.pagina ?? 1;
    const limite = filtros.limite ?? LIMITE_POR_DEFECTO;
    const { filas, total } = await this.clientes.buscar({
      texto: filtros.busqueda,
      estado: filtros.estado,
      pagina,
      limite,
    });
    return { items: filas.map(aResumen), total, pagina, limite };
  }

  async ficha(id: string): Promise<ClienteFicha> {
    const cliente = await this.cargar(id);
    const cuenta = await this.usuarios.buscarPorPersonaId(id);
    const activo = cliente.estado === EstadoCliente.Activo;
    const conPedidosActivos =
      activo &&
      (await this.pedidos.contarDelClienteEnEstados(
        id,
        ESTADOS_QUE_IMPIDEN_LA_BAJA,
      )) > 0;
    return {
      ...aResumen(cliente),
      notaInterna: cliente.notaInterna,
      fechaRegistro: cliente.fechaRegistro,
      canalAlta: cliente.canalAlta,
      fechaUltimaCompra: cliente.fechaUltimaCompra,
      tieneCuentaOnline: cuenta !== null,
      restricciones: {
        modificar: activo ? null : MENSAJE_INACTIVO_NO_SE_MODIFICA,
        cambiarEmail: cuenta ? MENSAJE_CORREO_DE_LA_CUENTA : null,
        darDeBaja: !activo
          ? MENSAJE_YA_DADO_DE_BAJA
          : conPedidosActivos
            ? MENSAJE_PEDIDOS_ACTIVOS
            : null,
        reactivar: activo ? MENSAJE_YA_ACTIVO : null,
      },
    };
  }

  async modificar(
    id: string,
    datos: ModificarClienteDto,
  ): Promise<ClienteFicha> {
    const cliente = await this.cargar(id);
    if (cliente.estado !== EstadoCliente.Activo) {
      throw new ErrorDeNegocio(MENSAJE_INACTIVO_NO_SE_MODIFICA, 409);
    }
    const persona = cliente.persona;
    const emailNuevo =
      datos.email === undefined
        ? persona.email
        : datos.email
          ? normalizarEmail(datos.email)
          : null;

    if (emailNuevo !== persona.email) {
      if (await this.usuarios.buscarPorPersonaId(id)) {
        throw new ErrorDeCampo('email', MENSAJE_CORREO_DE_LA_CUENTA, 409);
      }
      if (emailNuevo) await this.exigirCorreoLibre(emailNuevo, id);
    }
    if (datos.telefono !== persona.telefono) {
      await this.exigirTelefonoLibre(datos.telefono, id);
    }

    await this.dataSource.transaction(async (manager) => {
      await this.personas.actualizar(
        id,
        {
          nombre: datos.nombre,
          apellido: datos.apellido,
          telefono: datos.telefono,
          email: emailNuevo,
        },
        manager,
      );
      if (datos.notaInterna !== undefined) {
        await this.clientes.actualizarNota(
          id,
          datos.notaInterna || null,
          manager,
        );
      }
    });
    return this.ficha(id);
  }

  /** Baja lógica: el cliente deja de poder usar la tienda y de elegirse en el local. Su historial queda intacto. */
  async darDeBaja(id: string): Promise<ClienteFicha> {
    await this.dataSource.transaction(async (manager) => {
      const cliente = await this.bloquear(manager, id);
      if (cliente.estado !== EstadoCliente.Activo) {
        throw new ErrorDeNegocio(MENSAJE_YA_DADO_DE_BAJA, 409);
      }
      const activos = await this.pedidos.contarDelClienteEnEstados(
        id,
        ESTADOS_QUE_IMPIDEN_LA_BAJA,
      );
      if (activos > 0) throw new ErrorDeNegocio(MENSAJE_PEDIDOS_ACTIVOS, 409);

      await this.clientes.cambiarEstado(id, EstadoCliente.Inactivo, manager);
      await this.usuarios.suspenderCuentaDePersona(id, manager);
    });
    return this.ficha(id);
  }

  async reactivar(id: string): Promise<ClienteFicha> {
    await this.dataSource.transaction(async (manager) => {
      const cliente = await this.bloquear(manager, id);
      if (cliente.estado === EstadoCliente.Activo) {
        throw new ErrorDeNegocio(MENSAJE_YA_ACTIVO, 409);
      }
      await this.clientes.cambiarEstado(id, EstadoCliente.Activo, manager);
      await this.usuarios.reactivarCuentaDePersona(id, manager);
    });
    return this.ficha(id);
  }

  /** Los pedidos personalizados y las compras del cliente, de lo más reciente a lo más antiguo. */
  async historial(id: string): Promise<MovimientoDeCliente[]> {
    await this.cargar(id);
    const [pedidos, ventas] = await Promise.all([
      this.pedidos.listarDelCliente(id),
      this.ventas.historialCompletoDelCliente(id),
    ]);

    const movimientos: MovimientoDeCliente[] = [
      ...pedidos.map((pedido) => ({
        tipo: TipoMovimientoCliente.Pedido,
        tipoEtiqueta: ETIQUETAS_TIPO_MOVIMIENTO[TipoMovimientoCliente.Pedido],
        id: pedido.id,
        numero: pedido.numeroPedido,
        fecha: pedido.fechaPedido,
        descripcion: ETIQUETAS_TIPO_PEDIDO[pedido.tipoPedido],
        montoTotal: pedido.montoTotal,
        estadoEtiqueta: ETIQUETAS_ESTADO_PEDIDO[pedido.estado.nombre],
        productos: [],
      })),
      ...ventas.map((venta) => {
        const tipo =
          venta.canalOrigen === CanalOrigenVenta.Online
            ? TipoMovimientoCliente.CompraOnline
            : TipoMovimientoCliente.VentaMostrador;
        const productos = venta.detalles.map((detalle) => ({
          nombre: `${detalle.producto.nombre} (${detalle.modalidad.nombre})`,
          cantidad: detalle.cantidad,
          subtotal: multiplicarMonto(detalle.precioUnitario, detalle.cantidad),
        }));
        return {
          tipo,
          tipoEtiqueta: ETIQUETAS_TIPO_MOVIMIENTO[tipo],
          id: venta.id,
          numero: venta.numeroVenta,
          fecha: venta.fechaHora,
          descripcion: productos
            .map((p) => `${p.cantidad} × ${p.nombre}`)
            .join(', '),
          montoTotal: venta.montoTotal,
          estadoEtiqueta: ETIQUETAS_ESTADO_VENTA[venta.estado],
          productos,
        };
      }),
    ];
    return movimientos.sort((a, b) => b.fecha.getTime() - a.fecha.getTime());
  }

  private async cargar(id: string): Promise<Cliente> {
    const cliente = await this.clientes.buscarConPersona(id);
    if (!cliente) throw clienteNoEncontrado();
    return cliente;
  }

  private async bloquear(manager: EntityManager, id: string): Promise<Cliente> {
    const cliente = await this.clientes.bloquear(manager, id);
    if (!cliente) throw clienteNoEncontrado();
    return cliente;
  }

  /** El teléfono identifica al cliente: no puede repetirse. */
  private async exigirTelefonoLibre(
    telefono: string,
    personaPropiaId?: string,
  ): Promise<void> {
    const existente = await this.personas.buscarPorTelefono(telefono);
    if (existente && existente.id !== personaPropiaId) {
      throw telefonoDeOtraPersona();
    }
  }

  /** Un correo solo puede pertenecer a una persona del sistema (cliente o empleado). */
  private async exigirCorreoLibre(
    email: string,
    personaPropiaId?: string,
  ): Promise<void> {
    const existente = await this.personas.buscarPorEmail(email);
    if (existente && existente.id !== personaPropiaId) {
      throw correoDeOtraPersona();
    }
  }
}

function aResumen(cliente: Cliente): ClienteResumen {
  return {
    id: cliente.id,
    nombre: cliente.persona.nombre,
    apellido: cliente.persona.apellido,
    telefono: cliente.persona.telefono,
    email: cliente.persona.email,
    estado: cliente.estado,
  };
}
