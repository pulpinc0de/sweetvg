import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CorreoModule } from '../../../integraciones/correo/correo.module';
import { EmpleadosController } from './empleados.controller';
import { EmpleadosService } from './empleados.service';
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
    CorreoModule,
  ],
  controllers: [EmpleadosController],
  providers: [PersonasService, UsuariosService, EmpleadosService],
  exports: [PersonasService, UsuariosService],
})
export class EmpleadosModule {}
