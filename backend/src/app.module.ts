import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { FiltroExcepciones } from './common/errores/filtro-excepciones';
import { ContextoAuditoriaInterceptor } from './common/interceptors/contexto-auditoria.interceptor';
import { crearPipeDeValidacion } from './common/errores/validacion.pipe';
import { leerConfiguracion } from './config/configuracion';
import { DatabaseModule } from './database/database.module';
import { GestionProductosModule } from './modules/inventario-catalogo/gestion-productos/gestion-productos.module';
import { HistoricoPreciosModule } from './modules/inventario-catalogo/historico-precios/historico-precios.module';
import { InsumosModule } from './modules/inventario-catalogo/insumos/insumos.module';
import { RecetasTortaModule } from './modules/inventario-catalogo/recetas-torta/recetas-torta.module';
import { ProveedoresModule } from './modules/inventario-catalogo/proveedores/proveedores.module';
import { CierreCajaModule } from './modules/punto-venta/cierre-caja/cierre-caja.module';
import { VentasMostradorModule } from './modules/punto-venta/ventas-mostrador/ventas-mostrador.module';
import { PedidosPresencialesModule } from './modules/pedidos-produccion/pedidos-presenciales/pedidos-presenciales.module';
import { CarritoModule } from './modules/tienda-online/carrito/carrito.module';
import { ComprasModule } from './modules/tienda-online/compras/compras.module';
import { PagosOnlineModule } from './modules/tienda-online/pagos-online/pagos-online.module';
import { SolicitudesModule } from './modules/tienda-online/solicitudes/solicitudes.module';
import { CatalogoPublicoModule } from './modules/tienda-online/catalogo-publico/catalogo-publico.module';
import { ReportesModule } from './modules/reportes-automatizaciones/reportes/reportes.module';
import { PeriodosNoLaborablesModule } from './modules/reportes-automatizaciones/periodos-no-laborables/periodos-no-laborables.module';
import { AuditoriaModule } from './modules/reportes-automatizaciones/auditoria/auditoria.module';
import { CampanaReactivacionModule } from './modules/reportes-automatizaciones/automatizaciones/campana-reactivacion/campana-reactivacion.module';
import { CotizacionesAutomaticasModule } from './modules/reportes-automatizaciones/automatizaciones/cotizaciones-automaticas/cotizaciones-automaticas.module';
import { TareasProgramadasModule } from './modules/reportes-automatizaciones/automatizaciones/tareas-programadas/tareas-programadas.module';
import { AutenticacionModule } from './modules/seguridad-acceso/autenticacion/autenticacion.module';
import { SaludModule } from './salud/salud.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // Si falta una variable o es inválida, `leerConfiguracion` corta el arranque con un mensaje claro.
      load: [() => ({ app: leerConfiguracion() })],
    }),
    // Límite general por dirección; las rutas de ingreso tienen uno propio.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    DatabaseModule,
    AutenticacionModule,
    CarritoModule,
    CatalogoPublicoModule,
    ComprasModule,
    PagosOnlineModule,
    SolicitudesModule,
    PedidosPresencialesModule,
    VentasMostradorModule,
    CierreCajaModule,
    ProveedoresModule,
    InsumosModule,
    RecetasTortaModule,
    HistoricoPreciosModule,
    GestionProductosModule,
    SaludModule,
    // Los procesos automáticos no corren durante las pruebas.
    CotizacionesAutomaticasModule,
    CampanaReactivacionModule,
    AuditoriaModule,
    PeriodosNoLaborablesModule,
    ReportesModule,
    ...(process.env.NODE_ENV === 'test' ? [] : [TareasProgramadasModule]),
  ],
  providers: [
    { provide: APP_FILTER, useClass: FiltroExcepciones },
    { provide: APP_INTERCEPTOR, useClass: ContextoAuditoriaInterceptor },
    { provide: APP_PIPE, useFactory: crearPipeDeValidacion },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
