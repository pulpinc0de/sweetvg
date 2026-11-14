import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, EntityManager, Repository } from 'typeorm';
import { fechaLocalISO } from '../../common/utils/fechas';
import {
  escaparBusqueda,
  registrosASaltear,
} from '../../common/utils/paginacion';
import { AvisosDeCompraCliente } from './avisos-compra-cliente';
import { CanalAlta, Cliente, EstadoCliente } from './entities/cliente.entity';

/** Los datos propios de un cliente nuevo; los de contacto van en su Persona. */
export interface DatosNuevoCliente {
  /** El identificador de su persona, ya creada. */
  id: string;
  canalAlta: CanalAlta;
  notaInterna: string | null;
}

export interface CriterioDeBusqueda {
  texto?: string;
  estado?: EstadoCliente;
  pagina: number;
  limite: number;
}

/** Un texto en minúsculas, sin tildes y sin espacios de más, para comparar nombres. La ñ se respeta. */
const normalizado = (expresion: string) =>
  `translate(lower(regexp_replace(btrim(${expresion}), '\\s+', ' ', 'g')), 'áéíóúü', 'aeiouu')`;

/** Acceso a los datos de Cliente. Los otros módulos lo usan en lugar de tocar la tabla. */
@Injectable()
export class ClientesService {
  constructor(
    @InjectRepository(Cliente) private readonly clientes: Repository<Cliente>,
    private readonly avisos: AvisosDeCompraCliente,
  ) {}

  buscarPorPersonaId(personaId: string): Promise<Cliente | null> {
    return this.clientes.findOneBy({ id: personaId });
  }

  /** El cliente con sus datos de contacto, o null si no existe. */
  buscarConPersona(id: string): Promise<Cliente | null> {
    return this.clientes.findOne({
      where: { id },
      relations: { persona: true },
    });
  }

  /** El cliente con sus datos de contacto, con la fila bloqueada hasta que termine la transacción. */
  bloquear(manager: EntityManager, id: string): Promise<Cliente | null> {
    return manager
      .getRepository(Cliente)
      .createQueryBuilder('cliente')
      .innerJoinAndSelect('cliente.persona', 'persona')
      .setLock('pessimistic_write', undefined, ['cliente'])
      .where('cliente.id = :id', { id })
      .getOne();
  }

  /**
   * Busca por nombre, apellido, nombre y apellido juntos, teléfono o correo, ordenados por
   * apellido y nombre.
   */
  async buscar(
    criterio: CriterioDeBusqueda,
  ): Promise<{ filas: Cliente[]; total: number }> {
    const consulta = this.clientes
      .createQueryBuilder('cliente')
      .innerJoinAndSelect('cliente.persona', 'persona');
    if (criterio.estado) {
      consulta.andWhere('cliente.estado = :estado', {
        estado: criterio.estado,
      });
    }
    if (criterio.texto) {
      consulta.andWhere(
        new Brackets((condiciones) =>
          condiciones
            .where('persona.nombre ILIKE :texto')
            .orWhere('persona.apellido ILIKE :texto')
            .orWhere("(persona.nombre || ' ' || persona.apellido) ILIKE :texto")
            .orWhere('persona.telefono ILIKE :texto')
            .orWhere('persona.email ILIKE :texto'),
        ),
        { texto: `%${escaparBusqueda(criterio.texto)}%` },
      );
    }
    const [filas, total] = await consulta
      .orderBy('persona.apellido', 'ASC')
      .addOrderBy('persona.nombre', 'ASC')
      .skip(registrosASaltear(criterio.pagina, criterio.limite))
      .take(criterio.limite)
      .getManyAndCount();
    return { filas, total };
  }

  /**
   * Los clientes (activos o dados de baja) con el mismo nombre y apellido, sin distinguir
   * mayúsculas, tildes ni espacios de más: "maria  perez" coincide con "María Pérez".
   */
  buscarHomonimos(nombre: string, apellido: string): Promise<Cliente[]> {
    return this.clientes
      .createQueryBuilder('cliente')
      .innerJoinAndSelect('cliente.persona', 'persona')
      .where(`${normalizado('persona.nombre')} = ${normalizado(':nombre')}`, {
        nombre,
      })
      .andWhere(
        `${normalizado('persona.apellido')} = ${normalizado(':apellido')}`,
        { apellido },
      )
      .orderBy('cliente.fechaRegistro', 'ASC')
      .getMany();
  }

  /** Da de alta un cliente activo con fecha de hoy, dentro de la transacción en curso. */
  crear(datos: DatosNuevoCliente, manager: EntityManager): Promise<Cliente> {
    const repositorio = manager.getRepository(Cliente);
    return repositorio.save(
      repositorio.create({
        id: datos.id,
        estado: EstadoCliente.Activo,
        fechaRegistro: fechaLocalISO(),
        canalAlta: datos.canalAlta,
        notaInterna: datos.notaInterna,
      }),
    );
  }

  async actualizarNota(
    id: string,
    notaInterna: string | null,
    manager: EntityManager,
  ): Promise<void> {
    await manager.getRepository(Cliente).update(id, { notaInterna });
  }

  async cambiarEstado(
    id: string,
    estado: EstadoCliente,
    manager: EntityManager,
  ): Promise<void> {
    await manager.getRepository(Cliente).update(id, { estado });
  }

  /**
   * Anota la fecha (`AAAA-MM-DD`) de la última compra, dentro de la transacción en curso. Null
   * cuando ya no le queda ninguna compra válida (por ejemplo, si se anuló la única).
   */
  async registrarUltimaCompra(
    clienteId: string,
    fecha: string | null,
    manager: EntityManager,
  ): Promise<void> {
    await manager
      .getRepository(Cliente)
      .update(clienteId, { fechaUltimaCompra: fecha });
    // Una compra nueva siempre es de hoy. Al anular una venta, la fecha se recalcula con una
    // compra anterior: eso no es una compra nueva y no se avisa.
    if (fecha === fechaLocalISO())
      await this.avisos.notificar(clienteId, manager);
  }

  /** Para la campaña de reactivación: los clientes activos que tienen correo, con su persona. */
  activosConCorreo(): Promise<Cliente[]> {
    return this.clientes
      .createQueryBuilder('cliente')
      .innerJoinAndSelect('cliente.persona', 'persona')
      .where('cliente.estado = :activo', { activo: EstadoCliente.Activo })
      .andWhere('persona.email IS NOT NULL')
      .orderBy('persona.apellido', 'ASC')
      .addOrderBy('persona.nombre', 'ASC')
      .getMany();
  }

  /** Con `manager` participa de una transacción en curso. */
  crearDesdeTiendaOnline(
    personaId: string,
    manager?: EntityManager,
  ): Promise<Cliente> {
    const repositorio = manager?.getRepository(Cliente) ?? this.clientes;
    return repositorio.save(
      repositorio.create({
        id: personaId,
        estado: EstadoCliente.Activo,
        fechaRegistro: fechaLocalISO(),
        canalAlta: CanalAlta.Online,
      }),
    );
  }
}
