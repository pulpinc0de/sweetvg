import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Empleado } from './entities/empleado.entity';
import { Persona } from './entities/persona.entity';
import { Rol } from './entities/rol.entity';
import { Sesion } from './entities/sesion.entity';
import { Usuario } from './entities/usuario.entity';
import { PersonasService } from './personas.service';
import { UsuariosService } from './usuarios.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Persona, Usuario, Rol, Sesion, Empleado]),
  ],
  providers: [PersonasService, UsuariosService],
  exports: [PersonasService, UsuariosService],
})
export class EmpleadosModule {}
