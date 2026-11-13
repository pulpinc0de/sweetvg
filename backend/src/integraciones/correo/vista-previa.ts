/**
 * Vista previa de los correos: `npm run correos:vista-previa`.
 *
 * Arma cada correo del sistema con datos de ejemplo, dentro del marco común, y lo guarda como
 * HTML en `backend/vista-previa-correos/` para abrirlo en el navegador. No envía nada. Sirve
 * para revisar cómo se ven después de cambiar `plantillas/marco.html` o una plantilla.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { MensajeCorreo } from './correo.service';
import { aplicarMarco } from './marco';
import { plantillaCompraConfirmada } from './plantillas/compra-confirmada.plantilla';
import { plantillaContrasenaProvisoria } from './plantillas/contrasena-provisoria.plantilla';
import { plantillaCuentaReactivada } from './plantillas/cuenta-reactivada.plantilla';
import { plantillaRecuperarContrasena } from './plantillas/recuperar-contrasena.plantilla';
import {
  plantillaClienteSinAviso,
  plantillaSolicitudConfirmada,
  plantillaSolicitudRechazada,
} from './plantillas/respuesta-solicitud.plantilla';
import {
  plantillaPedidoCanceladoPorSenaImpaga,
  plantillaPedidoSenadoParaAdministrador,
  plantillaSenaAcreditada,
  plantillaSenaParaRevisar,
} from './plantillas/sena-pedido.plantilla';
import {
  plantillaCotizacionesParaAdministrador,
  plantillaSolicitudCotizacion,
} from './plantillas/solicitud-cotizacion.plantilla';
import {
  plantillaSolicitudesVencidasParaAdministrador,
  plantillaSolicitudVencida,
} from './plantillas/solicitud-vencida.plantilla';
import { plantillaVerificarCorreo } from './plantillas/verificar-correo.plantilla';

const PARA = 'ejemplo@sweetvg.test';
const ENLACE = 'http://localhost:3000/mis-pedidos';
const EN_UNA_SEMANA = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
const MANANA = new Date(Date.now() + 24 * 60 * 60 * 1000);
const items = [
  { insumo: 'Harina 0000', cantidad: 85, unidad: 'kg' },
  { insumo: 'Esencia de vainilla', cantidad: 0.5, unidad: 'l' },
];

const correos: Record<string, MensajeCorreo> = {
  'compra-confirmada': plantillaCompraConfirmada({
    para: PARA,
    nombre: 'Ana',
    numeroVenta: 42,
    lineas: [
      {
        descripcion: 'Alfajor de maicena',
        cantidad: 6,
        precioUnitario: 900,
        subtotal: 5400,
      },
      {
        descripcion: 'Chocotorta (porción)',
        cantidad: 2,
        precioUnitario: 3500,
        subtotal: 7000,
      },
    ],
    total: 12400,
    retiro: MANANA,
    enlace: ENLACE,
  }),
  'verificar-correo': plantillaVerificarCorreo({
    para: PARA,
    nombre: 'Ana',
    enlace: ENLACE,
    minutosDeValidez: 30,
  }),
  'recuperar-contrasena': plantillaRecuperarContrasena({
    para: PARA,
    nombre: 'Ana',
    enlace: ENLACE,
    minutosDeValidez: 30,
  }),
  'contrasena-provisoria': plantillaContrasenaProvisoria({
    para: PARA,
    nombre: 'Ema',
    contrasena: 'Provisoria2026',
  }),
  'cuenta-reactivada': plantillaCuentaReactivada({
    para: PARA,
    nombre: 'Ema',
    contrasena: 'Provisoria2026',
  }),
  'solicitud-confirmada': plantillaSolicitudConfirmada({
    para: PARA,
    nombre: 'Ana',
    numeroSolicitud: 7,
    numeroPedido: 15,
    total: 48000,
    montoSena: 24000,
    fechaLimiteSena: MANANA,
    retiro: EN_UNA_SEMANA,
    nota: 'La torta lleva flores de pasta de azúcar en tonos lila.',
    enlace: ENLACE,
  }),
  'solicitud-rechazada': plantillaSolicitudRechazada({
    para: PARA,
    nombre: 'Ana',
    numeroSolicitud: 8,
    motivo: 'Sin capacidad para esa fecha',
    mensaje: 'Si podés cambiar la fecha, con gusto la hacemos.',
    enlace: ENLACE,
  }),
  'cliente-sin-aviso': plantillaClienteSinAviso({
    para: PARA,
    nombre: 'Vanesa',
    que: 'la confirmación de la solicitud N° 7',
    cliente: 'Ana Pérez',
    telefono: '3751 400000',
  }),
  'solicitud-vencida': plantillaSolicitudVencida({
    para: PARA,
    nombre: 'Ana',
    numeroSolicitud: 9,
    enlace: ENLACE,
  }),
  'solicitudes-vencidas-administrador':
    plantillaSolicitudesVencidasParaAdministrador({
      para: PARA,
      nombre: 'Vanesa',
      solicitudes: [
        {
          numeroSolicitud: 9,
          cliente: 'Ana Pérez',
          tipo: 'Torta personalizada',
          fechaRetiro: EN_UNA_SEMANA,
        },
      ],
    }),
  'sena-acreditada': plantillaSenaAcreditada({
    para: PARA,
    nombre: 'Ana',
    numeroPedido: 15,
    montoSena: 24000,
    saldoPendiente: 24000,
    retiro: EN_UNA_SEMANA,
    fechaLimiteCancelacion: MANANA,
    enlace: ENLACE,
  }),
  'pedido-senado-administrador': plantillaPedidoSenadoParaAdministrador({
    para: PARA,
    nombre: 'Vanesa',
    numeroPedido: 15,
    cliente: 'Ana Pérez',
    tipo: 'Torta personalizada',
    retiro: EN_UNA_SEMANA,
    montoSena: 24000,
    inicioSugerido: 'lunes 16/11',
  }),
  'sena-para-revisar': plantillaSenaParaRevisar({
    para: PARA,
    nombre: 'Vanesa',
    numeroPedido: 15,
    cliente: 'Ana Pérez',
    telefono: '3751 400000',
    motivo: 'El pago llegó después de que el pedido se canceló.',
  }),
  'pedido-cancelado-sena-impaga': plantillaPedidoCanceladoPorSenaImpaga({
    para: PARA,
    nombre: 'Ana',
    numeroPedido: 15,
    enlace: ENLACE,
  }),
  'solicitud-cotizacion-proveedor': plantillaSolicitudCotizacion({
    para: PARA,
    contacto: 'Carlos',
    numeroSdc: 3,
    items,
  }),
  'cotizaciones-administrador': plantillaCotizacionesParaAdministrador({
    para: PARA,
    nombre: 'Vanesa',
    cotizaciones: [
      {
        numeroSdc: 3,
        proveedor: 'Distribuidora El Molino',
        enviada: true,
        items,
      },
    ],
    sinPedir: ['Cacao amargo: no tiene proveedor principal'],
  }),
};

const carpeta = join(__dirname, '..', '..', '..', 'vista-previa-correos');
mkdirSync(carpeta, { recursive: true });
for (const [nombre, correo] of Object.entries(correos)) {
  writeFileSync(
    join(carpeta, `${nombre}.html`),
    aplicarMarco(correo.asunto, correo.html),
    'utf8',
  );
}
console.log(
  `Se guardaron ${Object.keys(correos).length} correos en ${carpeta}`,
);
