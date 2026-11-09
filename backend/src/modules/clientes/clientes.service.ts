import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { fechaLocalISO } from '../../common/utils/fechas';
import { CanalAlta, Cliente, EstadoCliente } from './entities/cliente.entity';

/**
 * Acceso a los datos de Cliente. Por ahora solo lo necesario para el registro online;
 * el resto del módulo (alta presencial, búsqueda, ficha, baja) se completa más adelante.
 */
@Injectable()
export class ClientesService {
  constructor(
    @InjectRepository(Cliente) private readonly clientes: Repository<Cliente>,
  ) {}

  buscarPorPersonaId(personaId: string): Promise<Cliente | null> {
    return this.clientes.findOneBy({ id: personaId });
  }

  /** Anota la fecha (`AAAA-MM-DD`) de la última compra, dentro de la transacción en curso. */
  async registrarUltimaCompra(
    clienteId: string,
    fecha: string,
    manager: EntityManager,
  ): Promise<void> {
    await manager
      .getRepository(Cliente)
      .update(clienteId, { fechaUltimaCompra: fecha });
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
