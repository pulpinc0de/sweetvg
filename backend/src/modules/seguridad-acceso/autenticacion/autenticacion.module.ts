import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { AutenticacionGuard } from '../../../common/guards/autenticacion.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { AuditoriaModule } from '../../reportes-automatizaciones/auditoria/auditoria.module';
import { ValidadorSesion } from '../../../common/guards/validador-sesion';
import type { Configuracion } from '../../../config/configuracion';
import { GoogleModule } from '../../../integraciones/google/google.module';
import { CorreoModule } from '../../../integraciones/correo/correo.module';
import { ClientesModule } from '../../clientes/clientes.module';
import { EmpleadosModule } from '../empleados/empleados.module';
import { AutenticacionController } from './autenticacion.controller';
import { AutenticacionService } from './autenticacion.service';
import { ContrasenaService } from './contrasena.service';
import { GoogleAuthService } from './google-auth.service';
import { RegistroClienteService } from './registro-cliente.service';
import { SesionesService } from './sesiones.service';
import { ValidadorSesionServidor } from './validador-sesion.servidor';

@Module({
  imports: [
    EmpleadosModule,
    AuditoriaModule,
    ClientesModule,
    CorreoModule,
    GoogleModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<{ app: Configuracion }, true>) => {
        const { secreto, expiracion } = config.get('app', { infer: true }).jwt;
        return {
          secret: secreto,
          signOptions: {
            expiresIn: expiracion as unknown as number,
            algorithm: 'HS256',
          },
          verifyOptions: { algorithms: ['HS256'] },
        };
      },
    }),
  ],
  controllers: [AutenticacionController],
  providers: [
    AutenticacionService,
    ContrasenaService,
    GoogleAuthService,
    RegistroClienteService,
    SesionesService,
    { provide: ValidadorSesion, useClass: ValidadorSesionServidor },
    // Toda ruta exige sesión salvo las marcadas con @Publico(); después se aplican los @Roles.
    { provide: APP_GUARD, useClass: AutenticacionGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AutenticacionModule {}
