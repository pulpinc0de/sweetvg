import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Empleado } from './entities/empleado.entity';
import { Persona } from './entities/persona.entity';
import { Rol } from './entities/rol.entity';
import { Sesion } from './entities/sesion.entity';
import { Usuario } from './entities/usuario.entity';
import { UsuariosService } from './usuarios.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Persona, Usuario, Rol, Sesion, Empleado]),
  ],
  providers: [UsuariosService],
  exports: [UsuariosService],
})
export class EmpleadosModule {}
