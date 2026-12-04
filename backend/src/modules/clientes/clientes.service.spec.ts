import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { EntityManager, Repository } from 'typeorm';
import { consultaSimulada } from '../../../test/dobles/consulta';
import { fechaLocalISO } from '../../common/utils/fechas';
import { AvisosDeCompraCliente } from './avisos-compra-cliente';
import { ClientesController } from './clientes.controller';
import { ClientesService } from './clientes.service';
import { BuscarClientesDto } from './dto/buscar-clientes.dto';
import { CoincidenciasClienteDto } from './dto/coincidencias-cliente.dto';
import { DarDeBajaClienteDto } from './dto/dar-de-baja-cliente.dto';
import { ModificarClienteDto } from './dto/modificar-cliente.dto';
import { RegistrarClientePresencialDto } from './dto/registrar-cliente.dto';
import {
  CanalAlta,
  EstadoCliente,
  type Cliente,
} from './entities/cliente.entity';
import type { GestionClientesService } from './gestion-clientes.service';

describe('ClientesService', () => {
  let consulta: ReturnType<typeof consultaSimulada>;
  const repo = {
    findOneBy: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    create: jest.fn((d: object) => d),
    save: jest.fn((d: object) => Promise.resolve(d)),
    createQueryBuilder: jest.fn(),
  };
  const manager = { getRepository: () => repo } as unknown as EntityManager;
  const avisos = new AvisosDeCompraCliente();
  const oyente = jest.fn();
  avisos.suscribir(oyente);
  const servicio = new ClientesService(
    repo as unknown as Repository<Cliente>,
    avisos,
  );

  const resultados = (valores: Record<string, unknown>) => {
    consulta = consultaSimulada(valores);
    repo.createQueryBuilder.mockReturnValue(consulta.builder);
  };

  beforeEach(() => jest.clearAllMocks());

  it('busca por id, con la persona y bloqueando la fila', async () => {
    resultados({ getOne: { id: 'c1' } });

    await servicio.buscarPorPersonaId('c1');
    await servicio.buscarConPersona('c1');
    await expect(servicio.bloquear(manager, 'c1')).resolves.toEqual({
      id: 'c1',
    });
    expect(consulta.llamadas.map(([metodo]) => metodo)).toContain('setLock');
  });

  it('filtra por estado y por texto, escapando los comodines', async () => {
    resultados({ getManyAndCount: [[], 0] });

    await servicio.buscar({
      texto: '50%',
      estado: EstadoCliente.Activo,
      pagina: 2,
      limite: 10,
    });

    expect(consulta.textos().join(' ')).toContain('persona.telefono ILIKE');
    expect(
      consulta.llamadas.find(([, args]) => JSON.stringify(args).includes('50')),
    ).toBeDefined();

    resultados({ getManyAndCount: [[], 0] });
    await servicio.buscar({ pagina: 1, limite: 10 });
    expect(consulta.textos().join(' ')).not.toContain('ILIKE');
  });

  it('busca homónimos y clientes activos con correo', async () => {
    resultados({ getMany: [] });

    await servicio.buscarHomonimos('Ana', 'Paz');
    await servicio.activosConCorreo();

    expect(consulta.textos().join(' ')).toContain('translate(lower(');
    expect(consulta.textos()).toContain('persona.email IS NOT NULL');
  });

  it('da de alta un cliente del local y uno de la tienda', async () => {
    await expect(
      servicio.crear(
        { id: 'p1', canalAlta: CanalAlta.Presencial, notaInterna: null },
        manager,
      ),
    ).resolves.toMatchObject({
      estado: EstadoCliente.Activo,
      fechaRegistro: fechaLocalISO(),
    });
    await expect(
      servicio.crearDesdeTiendaOnline('p2', manager),
    ).resolves.toMatchObject({ canalAlta: CanalAlta.Online });
    await servicio.crearDesdeTiendaOnline('p3');

    expect(repo.save).toHaveBeenCalledTimes(3);
  });

  it('actualiza la nota y el estado', async () => {
    await servicio.actualizarNota('c1', 'nota', manager);
    await servicio.cambiarEstado('c1', EstadoCliente.Inactivo, manager);

    expect(repo.update.mock.calls).toEqual([
      ['c1', { notaInterna: 'nota' }],
      ['c1', { estado: EstadoCliente.Inactivo }],
    ]);
  });

  it('avisa a los interesados solo cuando la compra es de hoy', async () => {
    await servicio.registrarUltimaCompra('c1', '2000-01-01', manager);
    await servicio.registrarUltimaCompra('c1', null, manager);
    expect(oyente).not.toHaveBeenCalled();

    await servicio.registrarUltimaCompra('c1', fechaLocalISO(), manager);
    expect(oyente).toHaveBeenCalledWith('c1', manager);
  });
});

describe('Controlador y datos de clientes', () => {
  it('delega cada acción', async () => {
    const gestion = {
      registrar: jest.fn(),
      buscar: jest.fn(),
      coincidencias: jest.fn(),
      ficha: jest.fn(),
      historial: jest.fn(),
      modificar: jest.fn(),
      darDeBaja: jest.fn(),
      reactivar: jest.fn(),
    };
    const controlador = new ClientesController(
      gestion as unknown as GestionClientesService,
    );
    const nada = {} as never;

    await controlador.registrar(nada);
    await controlador.buscar(nada);
    await controlador.coincidencias({ nombre: 'Ana', apellido: 'Paz' });
    await controlador.ficha('c');
    await controlador.historial('c');
    await controlador.modificar('c', nada);
    await controlador.darDeBaja('c', nada);
    await controlador.reactivar('c');

    for (const accion of Object.values(gestion)) {
      expect(accion).toHaveBeenCalled();
    }
    expect(gestion.coincidencias).toHaveBeenCalledWith('Ana', 'Paz');
  });

  it.each([
    [BuscarClientesDto, { pagina: '0', limite: '5' }, 'pagina'],
    [CoincidenciasClienteDto, { nombre: ' ' }, 'nombre'],
    [DarDeBajaClienteDto, { confirmar: false }, 'confirmar'],
    [ModificarClienteDto, { email: 'x', telefono: ' 1 ' }, 'email'],
    [RegistrarClientePresencialDto, { telefono: 'abc' }, 'telefono'],
  ])('valida %p', async (clase, datos, campo) => {
    const errores = await validate(
      plainToInstance(clase as new () => object, datos),
    );

    expect(errores.map((e) => e.property)).toContain(campo);
  });

  it('al modificar se puede borrar el correo', async () => {
    const errores = await validate(
      plainToInstance(ModificarClienteDto, {
        nombre: 'Ana',
        apellido: 'Paz',
        telefono: '3751123456',
        email: ' ',
      }),
    );

    expect(errores).toEqual([]);
  });
});
