import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Persona } from './entities/persona.entity';

export interface DatosPersona {
  nombre: string;
  apellido: string;
  telefono: string | null;
  email: string | null;
}

/** Acceso a los datos de Persona, compartidos por clientes y empleados. */
@Injectable()
export class PersonasService {
  constructor(
    @InjectRepository(Persona) private readonly personas: Repository<Persona>,
  ) {}

  buscarPorEmail(email: string): Promise<Persona | null> {
    return this.personas.findOneBy({ email });
  }

  buscarPorTelefono(telefono: string): Promise<Persona | null> {
    return this.personas.findOneBy({ telefono });
  }

  /** Con `manager` participa de una transacción en curso. */
  crear(datos: DatosPersona, manager?: EntityManager): Promise<Persona> {
    const repositorio = manager?.getRepository(Persona) ?? this.personas;
    return repositorio.save(repositorio.create(datos));
  }

  /** Reemplaza los datos de contacto de la persona. Con `manager` participa de una transacción en curso. */
  async actualizar(
    id: string,
    datos: DatosPersona,
    manager?: EntityManager,
  ): Promise<void> {
    const repositorio = manager?.getRepository(Persona) ?? this.personas;
    await repositorio.update(id, datos);
  }

  async actualizarTelefono(
    id: string,
    telefono: string,
    manager?: EntityManager,
  ): Promise<void> {
    const repositorio = manager?.getRepository(Persona) ?? this.personas;
    await repositorio.update(id, { telefono });
  }
}
