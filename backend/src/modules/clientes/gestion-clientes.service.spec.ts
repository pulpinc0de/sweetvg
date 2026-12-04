import type { DataSource, EntityManager } from 'typeorm';
import { ErrorDeCampo, ErrorDeNegocio } from '../../common/errores/excepciones';
import type { PedidosService } from '../pedidos-produccion/pedidos/pedidos.service';
import type { VentasService } from '../punto-venta/ventas/ventas.service';
import type { Persona } from '../seguridad-acceso/empleados/entities/persona.entity';
import type { Usuario } from '../seguridad-acceso/empleados/entities/usuario.entity';
import type { PersonasService } from '../seguridad-acceso/empleados/personas.service';
import type { UsuariosService } from '../seguridad-acceso/empleados/usuarios.service';
import type { ClientesService } from './clientes.service';
import {
  CanalAlta,
  EstadoCliente,
  type Cliente,
} from './entities/cliente.entity';
import {
  GestionClientesService,
  MENSAJE_PEDIDOS_ACTIVOS,
  MENSAJE_POSIBLE_DUPLICADO,
} from './gestion-clientes.service';

function crearCliente(
  cambios: Partial<Cliente> = {},
  persona: Partial<Persona> = {},
) {
  return {
    id: 'c1',
    estado: EstadoCliente.Activo,
    fechaRegistro: '2026-01-10',
    canalAlta: CanalAlta.Presencial,
    fechaUltimaCompra: null,
    notaInterna: null,
    persona: {
      id: 'c1',
      nombre: 'Ana',
      apellido: 'Paz',
      telefono: '3751123456',
      email: null,
      ...persona,
    },
    ...cambios,
  } as Cliente;
}

const datosValidos = {
  nombre: 'Ana',
  apellido: 'Paz',
  telefono: '3751123456',
};

describe('GestionClientesService', () => {
  let clientes: jest.Mocked<
    Pick<
      ClientesService,
      | 'buscarConPersona'
      | 'bloquear'
      | 'crear'
      | 'actualizarNota'
      | 'cambiarEstado'
      | 'buscar'
      | 'buscarHomonimos'
    >
  >;
  let personas: jest.Mocked<
    Pick<
      PersonasService,
      'buscarPorTelefono' | 'buscarPorEmail' | 'crear' | 'actualizar'
    >
  >;
  let usuarios: jest.Mocked<
    Pick<
      UsuariosService,
      | 'buscarPorPersonaId'
      | 'suspenderCuentaDePersona'
      | 'reactivarCuentaDePersona'
    >
  >;
  let pedidos: jest.Mocked<
    Pick<PedidosService, 'contarDelClienteEnEstados' | 'listarDelCliente'>
  >;
  let ventas: jest.Mocked<Pick<VentasService, 'historialCompletoDelCliente'>>;
  let servicio: GestionClientesService;
  const manager = {} as EntityManager;

  beforeEach(() => {
    clientes = {
      buscarConPersona: jest.fn().mockResolvedValue(crearCliente()),
      bloquear: jest.fn().mockResolvedValue(crearCliente()),
      crear: jest.fn().mockResolvedValue(undefined),
      actualizarNota: jest.fn().mockResolvedValue(undefined),
      cambiarEstado: jest.fn().mockResolvedValue(undefined),
      buscar: jest.fn(),
      buscarHomonimos: jest.fn().mockResolvedValue([]),
    };
    personas = {
      buscarPorTelefono: jest.fn().mockResolvedValue(null),
      buscarPorEmail: jest.fn().mockResolvedValue(null),
      crear: jest.fn().mockResolvedValue({ id: 'c1' } as Persona),
      actualizar: jest.fn().mockResolvedValue(undefined),
    };
    usuarios = {
      buscarPorPersonaId: jest.fn().mockResolvedValue(null),
      suspenderCuentaDePersona: jest.fn().mockResolvedValue(undefined),
      reactivarCuentaDePersona: jest.fn().mockResolvedValue(undefined),
    };
    pedidos = {
      contarDelClienteEnEstados: jest.fn().mockResolvedValue(0),
      listarDelCliente: jest.fn().mockResolvedValue([]),
    };
    ventas = { historialCompletoDelCliente: jest.fn().mockResolvedValue([]) };
    const dataSource = {
      transaction: jest.fn((trabajo: (m: EntityManager) => unknown) =>
        trabajo(manager),
      ),
    } as unknown as DataSource;
    servicio = new GestionClientesService(
      dataSource,
      clientes as unknown as ClientesService,
      personas as unknown as PersonasService,
      usuarios as unknown as UsuariosService,
      pedidos as unknown as PedidosService,
      ventas as unknown as VentasService,
    );
  });

  describe('registrar', () => {
    it('crea la persona y el cliente presencial, con el correo en minúscula', async () => {
      await servicio.registrar({
        ...datosValidos,
        email: 'Ana@Correo.com',
        notaInterna: 'Cliente frecuente',
      });

      expect(personas.crear).toHaveBeenCalledWith(
        { ...datosValidos, email: 'ana@correo.com' },
        manager,
      );
      expect(clientes.crear).toHaveBeenCalledWith(
        {
          id: 'c1',
          canalAlta: CanalAlta.Presencial,
          notaInterna: 'Cliente frecuente',
        },
        manager,
      );
    });

    it('si ya hay un cliente con el mismo nombre y apellido, pide confirmar que es otra persona', async () => {
      clientes.buscarHomonimos.mockResolvedValue([crearCliente()]);

      await expect(servicio.registrar(datosValidos)).rejects.toMatchObject({
        codigo: 'POSIBLE_DUPLICADO',
        mensaje: MENSAJE_POSIBLE_DUPLICADO,
      });
      expect(clientes.buscarHomonimos).toHaveBeenCalledWith(
        datosValidos.nombre,
        datosValidos.apellido,
      );
      expect(personas.crear).not.toHaveBeenCalled();
    });

    it('con la confirmación, registra al homónimo', async () => {
      clientes.buscarHomonimos.mockResolvedValue([crearCliente()]);

      await servicio.registrar({ ...datosValidos, confirmarHomonimo: true });

      expect(clientes.buscarHomonimos).not.toHaveBeenCalled();
      expect(personas.crear).toHaveBeenCalled();
    });

    it('rechaza un teléfono que ya tiene otra persona', async () => {
      personas.buscarPorTelefono.mockResolvedValue({ id: 'otra' } as Persona);

      await expect(servicio.registrar(datosValidos)).rejects.toMatchObject({
        campo: 'telefono',
      });
      expect(personas.crear).not.toHaveBeenCalled();
    });

    it('rechaza un correo que ya tiene otra persona', async () => {
      personas.buscarPorEmail.mockResolvedValue({ id: 'otra' } as Persona);

      await expect(
        servicio.registrar({ ...datosValidos, email: 'ana@correo.com' }),
      ).rejects.toMatchObject({ campo: 'email' });
    });
  });

  describe('modificar', () => {
    it('no modifica a un cliente dado de baja', async () => {
      clientes.buscarConPersona.mockResolvedValue(
        crearCliente({ estado: EstadoCliente.Inactivo }),
      );

      await expect(
        servicio.modificar('c1', datosValidos),
      ).rejects.toBeInstanceOf(ErrorDeNegocio);
    });

    it('no cambia el correo de un cliente con cuenta en la tienda', async () => {
      clientes.buscarConPersona.mockResolvedValue(
        crearCliente({}, { email: 'ana@correo.com' }),
      );
      usuarios.buscarPorPersonaId.mockResolvedValue({ id: 'u1' } as Usuario);

      await expect(
        servicio.modificar('c1', {
          ...datosValidos,
          email: 'nuevo@correo.com',
        }),
      ).rejects.toBeInstanceOf(ErrorDeCampo);
      expect(personas.actualizar).not.toHaveBeenCalled();
    });

    it('deja guardar el mismo correo aunque tenga cuenta', async () => {
      clientes.buscarConPersona.mockResolvedValue(
        crearCliente({}, { email: 'ana@correo.com' }),
      );
      usuarios.buscarPorPersonaId.mockResolvedValue({ id: 'u1' } as Usuario);

      await servicio.modificar('c1', {
        ...datosValidos,
        nombre: 'Ana María',
        email: 'ANA@correo.com',
      });

      expect(personas.actualizar).toHaveBeenCalledWith(
        'c1',
        { ...datosValidos, nombre: 'Ana María', email: 'ana@correo.com' },
        manager,
      );
    });

    it('rechaza un teléfono nuevo que ya tiene otra persona', async () => {
      personas.buscarPorTelefono.mockResolvedValue({ id: 'otra' } as Persona);

      await expect(
        servicio.modificar('c1', { ...datosValidos, telefono: '3751000000' }),
      ).rejects.toMatchObject({ campo: 'telefono' });
    });

    it('borra el correo y la nota si llegan vacíos', async () => {
      clientes.buscarConPersona.mockResolvedValue(
        crearCliente({ notaInterna: 'vieja' }, { email: 'ana@correo.com' }),
      );

      await servicio.modificar('c1', {
        ...datosValidos,
        email: '',
        notaInterna: '',
      });

      expect(personas.actualizar).toHaveBeenCalledWith(
        'c1',
        { ...datosValidos, email: null },
        manager,
      );
      expect(clientes.actualizarNota).toHaveBeenCalledWith('c1', null, manager);
    });
  });

  describe('darDeBaja', () => {
    it('no da de baja a un cliente con pedidos en marcha', async () => {
      pedidos.contarDelClienteEnEstados.mockResolvedValue(1);

      await expect(servicio.darDeBaja('c1')).rejects.toMatchObject({
        mensaje: MENSAJE_PEDIDOS_ACTIVOS,
      });
      expect(clientes.cambiarEstado).not.toHaveBeenCalled();
    });

    it('lo pasa a inactivo y suspende su cuenta', async () => {
      await servicio.darDeBaja('c1');

      expect(clientes.cambiarEstado).toHaveBeenCalledWith(
        'c1',
        EstadoCliente.Inactivo,
        manager,
      );
      expect(usuarios.suspenderCuentaDePersona).toHaveBeenCalledWith(
        'c1',
        manager,
      );
    });

    it('avisa si ya estaba dado de baja', async () => {
      clientes.bloquear.mockResolvedValue(
        crearCliente({ estado: EstadoCliente.Inactivo }),
      );

      await expect(servicio.darDeBaja('c1')).rejects.toBeInstanceOf(
        ErrorDeNegocio,
      );
    });
  });

  describe('reactivar', () => {
    it('lo pasa a activo y le devuelve el acceso', async () => {
      clientes.bloquear.mockResolvedValue(
        crearCliente({ estado: EstadoCliente.Inactivo }),
      );

      await servicio.reactivar('c1');

      expect(clientes.cambiarEstado).toHaveBeenCalledWith(
        'c1',
        EstadoCliente.Activo,
        manager,
      );
      expect(usuarios.reactivarCuentaDePersona).toHaveBeenCalledWith(
        'c1',
        manager,
      );
    });

    it('avisa si ya estaba activo', async () => {
      await expect(servicio.reactivar('c1')).rejects.toBeInstanceOf(
        ErrorDeNegocio,
      );
    });
  });

  describe('ficha', () => {
    it('explica por qué no se puede dar de baja ni cambiar el correo', async () => {
      pedidos.contarDelClienteEnEstados.mockResolvedValue(2);
      usuarios.buscarPorPersonaId.mockResolvedValue({ id: 'u1' } as Usuario);

      const ficha = await servicio.ficha('c1');

      expect(ficha.tieneCuentaOnline).toBe(true);
      expect(ficha.restricciones.darDeBaja).toBe(MENSAJE_PEDIDOS_ACTIVOS);
      expect(ficha.restricciones.cambiarEmail).not.toBeNull();
      expect(ficha.restricciones.modificar).toBeNull();
    });
  });

  it('el historial mezcla pedidos y compras, de lo más reciente a lo más antiguo', async () => {
    pedidos.listarDelCliente.mockResolvedValue([
      {
        id: 'p1',
        numeroPedido: 7,
        fechaPedido: new Date('2026-03-01T12:00:00Z'),
        tipoPedido: 'Torta',
        montoTotal: 50000,
        estado: { nombre: 'Entregado' },
      },
    ] as never);
    ventas.historialCompletoDelCliente.mockResolvedValue([
      {
        id: 'v1',
        numeroVenta: 3,
        fechaHora: new Date('2026-04-01T12:00:00Z'),
        canalOrigen: 'Online',
        estado: 'Retirada',
        montoTotal: 6400,
        detalles: [
          {
            cantidad: 2,
            precioUnitario: 3200,
            producto: { nombre: 'Chocotorta' },
            modalidad: { nombre: 'Porción' },
          },
        ],
      },
    ] as never);

    const historial = await servicio.historial('c1');

    expect(historial.map((m) => m.id)).toEqual(['v1', 'p1']);
    expect(historial[0]).toMatchObject({
      tipoEtiqueta: 'Compra online',
      descripcion: '2 × Chocotorta (Porción)',
      estadoEtiqueta: 'Retirada',
    });
    expect(historial[1]).toMatchObject({
      tipoEtiqueta: 'Pedido personalizado',
      estadoEtiqueta: 'Entregado',
    });
  });

  it('busca con la página y el límite por defecto o los pedidos', async () => {
    clientes.buscar.mockResolvedValue({ filas: [crearCliente()], total: 1 });

    await expect(servicio.buscar({})).resolves.toMatchObject({
      pagina: 1,
      items: [{ id: 'c1' }],
    });
    await expect(
      servicio.buscar({ pagina: 3, limite: 5 }),
    ).resolves.toMatchObject({ pagina: 3, limite: 5 });
  });

  it('muestra la ficha de cada homónimo', async () => {
    clientes.buscarHomonimos.mockResolvedValue([crearCliente()]);

    await expect(servicio.coincidencias('Ana', 'Paz')).resolves.toMatchObject([
      { id: 'c1', apellido: 'Paz' },
    ]);
  });

  it('de un cliente dado de baja solo permite reactivarlo', async () => {
    clientes.buscarConPersona.mockResolvedValue(
      crearCliente({ estado: EstadoCliente.Inactivo }),
    );

    const ficha = await servicio.ficha('c1');

    expect(ficha.restricciones.reactivar).toBeNull();
    expect(ficha.restricciones.darDeBaja).not.toBeNull();
    expect(ficha.restricciones.modificar).not.toBeNull();
    expect(pedidos.contarDelClienteEnEstados).not.toHaveBeenCalled();
  });

  it('cambia el correo de un cliente sin cuenta, si está libre', async () => {
    await servicio.modificar('c1', { ...datosValidos, email: 'Nuevo@x.com' });

    expect(personas.buscarPorEmail).toHaveBeenCalledWith('nuevo@x.com');
  });

  it('distingue una compra del local en el historial', async () => {
    ventas.historialCompletoDelCliente.mockResolvedValue([
      {
        id: 'v2',
        fechaHora: new Date(),
        canalOrigen: 'Presencial',
        estado: 'Activa',
        detalles: [],
      },
    ] as never);

    await expect(servicio.historial('c1')).resolves.toMatchObject([
      { tipoEtiqueta: 'Compra en el local' },
    ]);
  });

  it('avisa si el cliente no existe', async () => {
    clientes.buscarConPersona.mockResolvedValue(null);
    clientes.bloquear.mockResolvedValue(null);
    const noEncontrado = { mensaje: 'No encontramos al cliente.' };

    await expect(servicio.ficha('x')).rejects.toMatchObject(noEncontrado);
    await expect(servicio.darDeBaja('x')).rejects.toMatchObject(noEncontrado);
  });
});
