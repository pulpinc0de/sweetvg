# SweetVG

Sistema web de gestión integral para una pastelería artesanal unipersonal de Eldorado, Misiones (Argentina), operada por Vanesa Gamón. Reemplaza la gestión manual en cuadernos. Es el trabajo final de una carrera de analista de sistemas, y la documentación es parte de lo que se evalúa.

La especificación completa está en `documentacion/` (solo lectura): requisitos (IRQ), casos de uso extendidos, modelo de dominio, contratos y diseños de pantalla. **Leé la documentación antes de proponer o escribir código.** Si algo de este archivo contradice la documentación, avisame y no decidas por tu cuenta.

## Cómo trabajar conmigo

- Hablame en español. Los textos que ve el usuario final también.
- **No escribas código sin que yo apruebe antes la propuesta.** Primero proponé, esperá mi respuesta y recién después implementá.
- Trabajamos **por módulos, uno por vez**. Cada módulo se construye completo: primero su parte del backend y después su parte del frontend. No pasamos al siguiente hasta que el actual funcione de punta a punta.
- Si algo es ambiguo o no está en la documentación, **preguntá**. No inventes reglas de negocio ni completes huecos con supuestos.
- Si ves una contradicción entre documentos, señalala antes de actuar.
- Cuando termines una tarea, resumí en pocas líneas qué hiciste y qué falta. No expliques cada paso.
- `documentacion/` no se modifica. Si detectás un error en la documentación, avisame.

## Estructura del repositorio

```
sweetvg/
├── CLAUDE.md
├── documentacion/   (solo lectura)
├── backend/         (NestJS + PostgreSQL)
└── frontend/        (Next.js)
```

## Estructura del backend

Cada subsistema del documento es una carpeta dentro de `src/modules/`, y cada subsistema se divide en carpetas por funcionalidad. Dentro de cada funcionalidad van sus archivos. Los nombres de carpetas y archivos van en minúscula con guiones (`punto-venta`, `cierre-caja.service.ts`); las clases y entidades, en PascalCase y con los nombres del modelo de dominio, sin tildes ni eñes.

```
backend/
├── .env.example                 (variables de entorno: base de datos, JWT, Google, MercadoPago, SendGrid, almacenamiento)
├── package.json
├── nest-cli.json
├── tsconfig.json
├── test/                        (pruebas de punta a punta)
└── src/
    ├── main.ts
    ├── app.module.ts
    │
    ├── config/                  (lectura de la configuración y de las variables de entorno)
    │
    ├── common/                  (código compartido, sin lógica de negocio)
    │   ├── errores/             (contrato de errores: formato por campo y general, filtro de excepciones)
    │   ├── guards/              (autenticación y roles)
    │   ├── decorators/          (usuario actual, roles permitidos)
    │   ├── interceptors/        (registro de auditoría)
    │   └── utils/               (fechas, dinero, paginación)
    │
    ├── database/
    │   ├── database.module.ts   (conexión a PostgreSQL)
    │   ├── migrations/          (cambios del esquema, en orden)
    │   └── seeds/               (datos de ejemplo y datos iniciales: roles, medios de pago, unidades de medida)
    │
    ├── integraciones/           (servicios externos, cada uno aislado detrás de su propio servicio)
    │   ├── mercadopago/         (intención de cobro y webhook con firma HMAC)
    │   ├── correo/              (SendGrid y plantillas de correo)
    │   ├── almacenamiento/      (imágenes de referencia, URLs firmadas)
    │   ├── google/              (validación del token de Google)
    │   └── pdf/                 (generación de PDF: cotizaciones y cierre de caja)
    │
    └── modules/
        ├── seguridad-acceso/
        │   ├── autenticacion/   (inicio de sesión, Google, cierre de sesión, recuperar y cambiar contraseña)
        │   └── empleados/       (alta, búsqueda, modificación y baja; entidades Persona, Usuario, Rol, Empleado, Sesion)
        │
        ├── clientes/            (entidad Cliente, alta presencial, búsqueda, ficha, baja, reactivación, historial)
        │
        ├── tienda-online/
        │   ├── catalogo-publico/
        │   ├── carrito/         (CarritoOnline, ItemCarrito)
        │   ├── compras/         (cierre de la compra de productos estándar; historial de compras y pedidos entregados)
        │   ├── solicitudes/     (armar y comprar torta y mesa dulce pagando la seña, Mis pedidos)
        │   └── pagos-online/    (pago con billetera virtual y webhook)
        │
        ├── punto-venta/
        │   ├── ventas/          (Venta, DetalleVenta; registrar, buscar, anular)
        │   ├── pagos/           (Pago, MedioPago; cobro de seña y saldo; cobros de pedidos en Ventas)
        │   └── cierre-caja/     (CierreCaja)
        │
        ├── pedidos-produccion/
        │   ├── pedidos/         (Pedido, DetallePedido, PisoTorta, CambioEstadoPedido, EstimacionCostoTorta; registrar, buscar, modificar, cancelar; resumen del inicio del panel)
        │   ├── solicitudes-negocio/  (cálculos y opciones de la torta y la mesa dulce; SolicitudPedidoOnline e ItemSolicitud quedan hasta la migración final)
        │   └── produccion/      (OrdenDeProduccion, agenda de producción, cambios de estado)
        │
        ├── inventario-catalogo/
        │   ├── productos/       (Producto, ModalidadProducto, CategoriaProducto, ComponenteProducto)
        │   ├── recetas/         (Receta, EscalaReceta, DetalleReceta)
        │   ├── precios/         (HistorialPrecioProducto, HistorialPrecioInsumo, actualización por porcentaje)
        │   ├── insumos/         (Insumo, UnidadMedida, LoteInsumo, MovimientoInsumo, umbrales)
        │   ├── stock-vidriera/  (StockVidriera, ProduccionVidriera, existencias)
        │   └── proveedores/     (Proveedor, SolicitudCotizacion, DetalleSdc, RondaCotizacion; calificación de los encargos)
        │
        └── reportes-automatizaciones/
            ├── reportes/        (ventas, rentabilidad, estado de pedidos y capacidad, stock y cotizaciones)
            ├── configuracion/   (ConfiguracionSistema, PeriodoNoLaborable)
            ├── auditoria/       (Auditoria, DetalleAuditoria, TipoAccionAuditoria)
            └── automatizaciones/
                ├── cotizaciones-automaticas/   (MI-02: rondas de cotización, página del proveedor, comparación, encargo)
                ├── campana-reactivacion/       (MI-03: CampanaReactivacion, EjecucionCampana, ClienteCampana)
                └── tareas-programadas/         (compras sin pagar, señas impagas, lotes vencidos)
```

**Qué lleva cada carpeta de funcionalidad:**

```
<funcionalidad>/
├── <funcionalidad>.module.ts
├── <funcionalidad>.controller.ts     (solo recibe la petición y delega; sin lógica de negocio)
├── <funcionalidad>.service.ts        (reglas de negocio, validaciones y cálculos)
├── dto/                              (datos de entrada y salida, con sus validaciones; un archivo por operación, por ejemplo comprar-pedido.dto.ts)
├── entities/                         (entidades de la base de datos: una por concepto del modelo de dominio)
└── <funcionalidad>.service.spec.ts   (pruebas unitarias del servicio)
```

Si una carpeta crece, se divide en más servicios (uno por caso de uso grande), no en más capas.

**Convenciones de la estructura:**
- Un módulo nunca accede a las tablas de otro módulo. Si necesita datos de otro, importa su módulo y usa el servicio que ese módulo exporta.
- Las entidades viven en el módulo dueño del concepto. Por ejemplo, `Pago` vive en `punto-venta/pagos` y `tienda-online/pagos-online` usa su servicio.
- Las integraciones externas se usan solo a través de su servicio en `integraciones/`. Ningún módulo de negocio habla directo con MercadoPago, SendGrid ni el almacenamiento.
- Las validaciones de entrada se definen en los DTO. Las reglas de negocio (plazos, stock, estados) van en los servicios.
- Cada cambio del esquema de la base de datos se hace con una migración en `database/migrations/`. Nunca se modifica la base a mano.
- Los permisos por rol se declaran en el controlador con los decoradores de `common/`.
- La estructura del frontend se propone después, cuando empecemos esa parte.

## Stack

- **Frontend:** Next.js (App Router) con TypeScript.
- **Backend:** NestJS (modular) con TypeScript y PostgreSQL.
- **Autenticación:** contraseñas con hash bcrypt, tokens JWT con expiración y OAuth 2.0 con Google (validando la firma del token).
- **Pagos online:** MercadoPago (intención de cobro y confirmación asincrónica por webhook, con verificación de firma HMAC).
- **Correo transaccional:** SendGrid.
- **Archivos de referencia:** servicio externo de almacenamiento (Supabase Storage o AWS S3) con URLs firmadas con expiración.
- Para todo lo demás (estilos, componentes, ORM, manejo de datos), proponé opciones simples y muy difundidas y justificá cada una en una línea.

## Reglas no negociables

1. **El backend SIEMPRE valida todo** (formato, campos obligatorios, rangos y reglas de negocio) y es la única fuente de verdad. El frontend puede además validar para dar respuesta rápida al usuario, pero esa validación nunca reemplaza a la del backend.
   - El frontend solo hace validaciones simples de comodidad (campo vacío, formato básico de email o número). Nunca implementa reglas de negocio (plazos, stock, estados, precios, permisos).
   - Si el frontend y el backend discrepan, manda el backend. Siempre se muestran, junto al campo correspondiente, los errores que devuelve el servidor.
   - Los botones se pueden deshabilitar mientras una acción está en curso.
   - Los cálculos que se muestran (subtotales, precios, costos, saldos) los calcula y devuelve el servidor.
2. **El backend es el único que decide.** Permisos por rol, reglas de negocio, cálculos y estados se resuelven en el backend. El frontend puede ocultar opciones según el rol o anticipar validaciones simples, pero solo por comodidad visual.
3. **La lógica de negocio va en los servicios,** no en los controladores. Controladores delgados; servicios por módulo; acceso a datos aislado.
4. **Contrato de errores uniforme.** Todo error devuelve el mismo formato: errores por campo (para mostrarlos junto al input) y errores generales, con mensajes en lenguaje natural y sin tecnicismos.
5. **Intuitivo para personas sin conocimientos técnicos.** Cada pantalla tiene estado de carga, estado vacío y estado de error. Confirmación antes de toda acción irreversible. Diseño responsive desde 768 px hasta escritorio.
6. **Nombres del dominio en código: sin tildes ni eñes** (por ejemplo `contrasena`, `tamano`, `montoSena`, `CampanaReactivacion`). Deben coincidir con el modelo de dominio de la documentación. Los textos que ve el usuario sí llevan ortografía normal.
7. **Modelo simple.** Sin atributos derivados persistidos que se puedan calcular (stock actual de insumos, saldos, subtotales): se calculan.
8. **Código mantenible:** principios SOLID, módulos desacoplados, commits semánticos (`feat:`, `fix:`, `docs:`, `refactor:`).
9. **Seguridad y datos personales (Ley 25.326):** los datos de clientes solo los ven usuarios autenticados con el rol adecuado. Nunca guardes contraseñas ni claves en la auditoría.

## Roles

- **Visitante anónimo:** solo ve el catálogo.
- **Cliente:** compra productos y pedidos personalizados desde la tienda online. Debe tener sesión.
- **Empleado:** punto de venta, registro presencial de pedidos, producción, existencias y consultas. Sin acceso a reportes, usuarios ni configuración.
- **Administrador (Vanesa):** acceso total. El sistema nunca puede quedarse sin un Administrador activo.

El panel interno (empleados y administrador) y la tienda online tienen accesos separados. Un cliente no puede ingresar al panel interno.

## Reglas de negocio clave

**Modalidades de venta**
- **Productos de vidriera (compra estándar online):** pago inmediato del 100% con billetera virtual. El cliente elige la hora de retiro dentro del horario comercial (lunes a viernes 08:00 a 12:00 y 16:00 a 20:00; sábados 08:00 a 12:00). Todo se retira en el local: no hay delivery.
- **Pedidos personalizados online (torta, mesa dulce, o torta con mesa dulce):** el cliente **compra directo**, sin solicitud ni respuesta del negocio. Arma el pedido viendo el precio que calcula el servidor, toca **"Confirmar compra"** y ve un resumen (lo elegido, el retiro, el total, la **seña del 50%**, el resto a pagar al retirar, el plazo para cancelar y el aviso de que la seña no se devuelve). Con **"Confirmar y pagar la seña"** va a MercadoPago. Si el precio cambió mientras armaba el pedido, no se cobra y se le pide revisar. Al acreditarse la seña, el pedido nace "Señado", aparece en Mis pedidos y se genera la orden de producción.
- **Pedidos presenciales:** se cargan en el local y solo se guardan si la seña se cobra en el mismo acto.
- **El sistema no procesa dinero en el mostrador:** el operador lo recibe por fuera (efectivo, transferencia o QR) y el sistema **registra** la venta, el medio de pago y, en efectivo, el vuelto. Solo se procesa dinero online, por billetera virtual.

**Seña y cancelación**
- **La seña NUNCA se reintegra.** El cliente debe ver un aviso en pantalla antes de pagarla y antes de confirmar una cancelación.
- Se puede cancelar mientras el pedido no haya entrado en producción y dentro de un plazo contado **desde la acreditación de la seña**, configurable por tipo: por defecto 24 horas (solo torta), 4 días (solo mesa dulce) o 7 días (torta con mesa dulce). Cada pedido guarda el plazo vigente al crearse (`plazoCancelacionHoras`): un cambio posterior del parámetro no altera los pedidos ya creados. El cliente ve el plazo antes de pagar la seña.
- Mientras el cliente paga la seña, el pedido queda **apartado** ("Pendiente de Seña", con sus insumos reservados) durante la espera de un pago online (15 minutos, se renueva si reintenta el pago). No figura en Mis pedidos ni en el panel y no se cancela: si la seña no se paga, el pedido se borra sin aviso, porque no hubo compra. Si empieza otra compra, la que dejó sin pagar se descarta.

**Descuentos en el mostrador**
- Se aplican solo en una venta del punto de venta, sobre el total de la venta (no por ítem), como un porcentaje. Es opcional. No aplican a pedidos personalizados. El cupón de la campaña de reactivación (MI-03) es otra cosa: no se suma a este descuento (se usa uno u otro).
- Quien lo aplica debe indicar un **motivo** (`motivoDescuento`, por ejemplo "cliente frecuente"). `operadorDescuento` guarda quién lo autorizó.
- El Administrador puede aplicar cualquier porcentaje. El Empleado, hasta el tope `porcentajeDescuentoMaximoEmpleado` (configurable por el Administrador); si lo supera, el servidor lo rechaza.
- El servidor calcula el descuento y el total; el pago se registra por el total ya descontado. Cada descuento aplicado queda en la auditoría.
- El cierre de caja informa el total de descuentos del día (`totalDescuentos`, incluye los cupones usados en el mostrador), sin contar las ventas anuladas. `totalGeneral` es lo efectivamente cobrado.

**Plazos y parámetros** (valores por defecto; todos configurables por el Administrador salvo indicación)

| Concepto | Valor por defecto |
|---|---|
| Anticipación mínima, solo torta | 4 días corridos |
| Anticipación mínima, solo mesa dulce | 15 días corridos |
| Anticipación mínima, torta con mesa dulce | 20 días corridos |
| Anticipación máxima (los tres tipos de pedido personalizado) | 30 días corridos (de 1 a 365; ninguna mínima puede superarla) |
| Espera de confirmación de un pago online (y tiempo que se aparta una compra mientras se paga la seña) | 15 minutos |
| Bloqueo de acceso | 15 minutos tras 5 intentos fallidos |
| Enlace de recuperación de contraseña | 30 minutos, un solo uso |
| Capacidad máxima semanal de pedidos | 10 (informativa: no bloquea la toma de pedidos) |
| Alerta de capacidad | 80% |
| Pedidos personalizados activos por cliente | 1 |
| Alerta de lotes por vencer | 15 días |
| Seña | 50% |
| Plazo de cancelación, solo torta | 24 horas (de 1 a 168) |
| Plazo de cancelación, solo mesa dulce | 4 días (de 1 a 60) |
| Plazo de cancelación, torta con mesa dulce | 7 días (de 1 a 60) |
| Tope de descuento del Empleado | A definir por el Administrador |
| Cotización automática a proveedores (MI-02) | Activa (se puede apagar) |
| Plazo del proveedor para cotizar con su enlace | 48 horas (de 1 a 168) |
| Encargo automático al proveedor que gana | Activo (se puede apagar) |

Fijos (no configurables): el aviso de días no laborables aparece en la tienda 15 días antes del período; el horario de atención se guarda en `HorarioAtencion`.

**Pedidos:** estados PendienteDeSena, Senado, EnProduccion, ListoParaEntrega, Entregado y Cancelado. Los avances son secuenciales. Una compra online cuya seña no se paga a tiempo se descarta (no queda pedido). Al marcarse "Listo para entrega" se le avisa al cliente por correo con el saldo; si tiene cuenta en la tienda, puede pagarlo online (billetera virtual) desde ese momento, o al retirarlo en el local. Mientras un pago online del saldo espera confirmación, no se cobra el saldo en el local. Un pedido entregado sale de Mis pedidos y pasa al historial de compras del cliente, con la seña y el saldo y el medio de cada uno. Los cobros de los pedidos (señas y saldos) se ven en Ventas del panel, aparte de las ventas: siguen siendo pagos del pedido.

**Inicio del panel** (Empleado y Administrador): tarjetas con números que calcula el servidor. Pedidos (en curso, listos para entregar, se retiran esta semana), Producción (por empezar, en producción, en riesgo, carga de la semana frente a la capacidad) y Lotes de insumos (por vencer y vencidos). Debajo, los avisos de cancelaciones, insumos de pedidos y stock bajo, solo cuando hay algo. Usuarios y Parámetros están solo en el menú.

**Mesa dulce:** cantidades siempre en **múltiplos de 6** (mínimo 6). Las recetas tienen escalas de 6 en 6 hasta un máximo por producto (60 por defecto); para cantidades mayores se combinan escalas.

**Torta personalizada:** se arma por pisos (1 a 5; forma, peso de 1 a 5 kg por piso de medio en medio, sabor y relleno), con cubierta de crema o pasta de azúcar. La forma es **una sola para toda la torta** (cada piso la guarda igual) y cada piso pesa **igual o menos** que el de abajo (el piso 1 es la base); el servidor lo avisa mientras se eligen los pesos y lo rechaza al guardar. No se pide tamaño: el precio y las porciones (10 por kilo) salen del peso. El precio lo calcula el sistema: peso total × precio por kg de la cubierta + monto fijo de la cubierta + horas de mano de obra por kilo de la cubierta × peso × valor de la hora + mesa dulce si la hay (los montos y horas por cubierta se configuran en Parámetros). El pedido guarda el desglose aplicado (`EstimacionCostoTorta`). Los sabores del bizcochuelo y los rellenos los administra el Administrador en Parámetros (`OpcionTorta`); **no cambian el precio** y solo se ofrecen los activos con receta. No hay "Otro" en sabor ni relleno. Cada piso guarda el nombre elegido, así renombrar o desactivar una opción no altera los pedidos ya hechos. Al tomar un pedido se **reservan** sus insumos; sin insumos suficientes, no se toma.

**Cliente opcional:** nadie está obligado a registrarse para comprar en el mostrador. Una venta sin cliente es "Consumidor final". El registro presencial pide nombre, apellido y **teléfono (obligatorio y único)**; correo y nota, opcionales (el correo, único si se carga). Si ya hay un cliente con el mismo nombre y apellido (sin distinguir mayúsculas, tildes ni espacios), el sistema avisa y muestra las coincidencias: el operador elige ese cliente o confirma que es otra persona. El registro online pide todos los datos. Si alguien se registra online con un correo que ya existe en un perfil presencial, se vincula previa verificación del correo.

**Catálogo y recetas:**
- Un producto puede tener varias **presentaciones** (por ejemplo, torta entera o por porción). El stock de vidriera se cuenta en una **unidad base** (por ejemplo, porción) y cada presentación descuenta sus unidades base.
- Los productos elaborados tienen receta con **escalas**; las cantidades de insumos no crecen en proporción lineal, así que cada escala tiene su propia lista de insumos.
- Las cajas y los packs se **componen de otros productos** del catálogo.
- El costo se calcula con el precio vigente de los insumos (el del último lote ingresado), la mano de obra (horas de la receta × valor por hora) y los indirectos. El precio base sale del costo más el margen. El precio de venta parte del precio base y **el Administrador puede editarlo**; también puede actualizar todos los precios (o los de una categoría) por un porcentaje, con vista previa y redondeo configurable.
- Todo cambio de costo o de precio queda en el **historial de precios**. Los pedidos y ventas ya registrados conservan el precio con el que se hicieron.

**Inventario:**
- Los insumos se controlan **por lote**, con fecha de vencimiento (obligatoria en perecederos). Las salidas descuentan con criterio **FEFO** (primero vence, primero sale). El stock actual de un insumo es la suma de sus lotes vigentes. Los lotes vencidos no se consumen: se dan de baja.
- Registrar la producción de vidriera suma stock al producto y descuenta los insumos de su receta. Lo que se pierde sin venderse se registra como merma (`MermaVidriera`), con motivo.

**Auditoría:** se registra de forma inmutable quién hizo qué, sobre qué dato, cuándo, desde qué IP (opcional) y qué valores cambiaron (valor anterior y nuevo). Las acciones automáticas no tienen usuario. Nunca se guardan contraseñas ni claves.

## Automatizaciones (módulos inteligentes)

- **MI-01, ingreso con Google (OAuth 2.0):** un cliente nuevo desde la tienda web se da de alta automáticamente. Empleados y administradores solo ingresan por Google si el Administrador ya registró su correo.
- **MI-02, solicitudes de cotización automáticas:** cuando el stock calculado de un insumo cae por debajo de su mínimo, el sistema calcula la cantidad a reponer (máximo menos stock actual) y arma una **ronda de cotización**: una solicitud por cada proveedor activo de esos insumos (un insumo tiene varios proveedores), con su PDF y un **enlace** que vence (48 h, configurable) para que el proveedor cargue, sin usuario, el precio unitario y la cantidad que puede entregar de cada insumo, o que no lo tiene; puede corregir mientras siga abierta. Se dispara de inmediato, solo cuando el stock **cruza** el mínimo hacia abajo, y se puede apagar desde Parámetros.
  - La ronda se cierra cuando responden todos o vence el plazo (proceso automático cada 10 minutos), o antes si lo decide el Administrador. Cada insumo se reparte: primero el **menor precio**; si empatan, la **mejor calificación** del proveedor y después quien respondió antes. Si el elegido no cubre todo, el resto pasa al siguiente. Si nadie respondió, se cierra sin nada para encargar y se avisa.
  - Con el **encargo automático** prendido (lo está por defecto), al cerrarse se les encarga por correo a los que ganaron; si no, el Administrador recibe la comparación y encarga desde el panel. Puede reenviar el enlace a un proveedor (el anterior deja de servir).
  - El Administrador **califica cada encargo**: velocidad de despacho, precio y calidad, de 1 a 5 estrellas cada uno. El promedio del proveedor (por criterio y general) se ve en su ficha y en la comparación, y solo desempata a igual precio.
  - El precio del insumo se actualiza al comprar (el del último lote ingresado), no al cotizar.
- **MI-03, campaña de reactivación con cupón** (corrección aprobada el 25/11/2026): un proceso programado (por defecto, lunes 09:00) detecta clientes inactivos (umbral configurable, mínimo 7 días, por defecto 60) y les envía un correo personalizado **con un cupón pensado para cada uno**. Hay dos mensajes: uno para quienes se registraron y nunca compraron y otro para quienes hace tiempo no compran. Un cliente cuenta como reactivado si compra dentro de los días de seguimiento (`diasSeguimiento`, por defecto 30).
  - **El descuento depende del grupo del cliente** (`ReglaCupon`): nunca compró, ocasional o frecuente (desde `comprasClienteFrecuente` compras, por defecto 3). Por defecto 10% / 10% / 15%, configurables de 1 a 50.
  - **Nunca por debajo del costo:** en cada producto el descuento se recorta hasta su costo vigente; un producto sin costo calculado no tiene descuento.
  - **Vale para lo que le gusta:** su categoría favorita (a quien nunca compró, toda la vidriera). Es personal, de un solo uso, con un código de 8 caracteres, y vence al final del día en que termina el seguimiento (la fecha queda guardada al enviarlo).
  - **Se usa en la tienda online** (el cliente elige "Usar mi cupón" al pagar) **o en el mostrador** (el operador escribe el código y el sistema reconoce al cliente). Solo productos de vidriera, no pedidos personalizados. No se suma al descuento del mostrador. El servidor calcula el descuento (`Venta.montoDescuentoCupon`). Si la venta se anula o la compra online no se paga, el cupón vuelve a estar disponible mientras no venza.
  - **Recordatorio:** si no lo usó, un solo correo `diasRecordatorioCupon` días antes del vencimiento (por defecto 5).
  - **Aprende de los resultados:** en cada grupo alterna un porcentaje principal y uno de prueba. El reporte de efectividad compara la ganancia por cliente contactado de cada uno (lo vendido con el cupón menos su costo del día) y, con al menos 10 contactados por porcentaje, **recomienda** el mejor. El Administrador decide si lo pasa a principal; el sistema no cambia los porcentajes solo.
- Procesos automáticos que no son módulos inteligentes pero deben existir: descarte de las compras online cuya seña no se pagó dentro de la espera (si el pago llegó y el aviso no, se acredita en lugar de descartar), y paso de lotes a vencidos.

## Orden de construcción

1. Base de ambos proyectos: estructura, base de datos, convenciones y contrato de errores.
2. Seguridad y acceso.
3. Catálogo (con datos de ejemplo, `seed`).
4. Carrito y compra de productos estándar, con pago online.
5. Solicitudes y pedidos personalizados.
6. Paneles internos: clientes, punto de venta, pedidos y producción, inventario y catálogo.
7. Reportes y automatizaciones.

## Modelo de dominio

Es la fuente de verdad de las entidades, atributos y relaciones. Cada concepto es una entidad de la base de datos, con su nombre tal cual figura acá (sin tildes ni eñes). **No agregues, quites ni renombres atributos ni relaciones sin preguntarme.** El modelo es simple a propósito: no tiene tipos de dato. Cuando implementes, proponeme los tipos y esperá mi aprobación. Todo concepto tiene además su identificador propio.

### Conceptos y atributos

**Seguridad y personas**
- **Persona:** nombre, apellido, telefono, email
- **Usuario:** contrasena, activo, ultimoAcceso, intentosFallidos, bloqueadoHasta, origenAuth, tokenRecuperacion, fechaExpiracionToken
- **Rol:** nombre, descripcion
- **Sesion:** token, fechaInicio, fechaCierre, estado
- **Empleado:** estado, fechaAlta, fechaBaja, primerLogin
- **Cliente:** estado, fechaRegistro, canalAlta, fechaUltimaCompra, notaInterna

**Tienda online**
- **CarritoOnline:** fechaCreacion, fechaUltimaModificacion, estado
- **ItemCarrito:** cantidad, precioUnitarioVigente
- **SolicitudPedidoOnline:** numeroSolicitud, fechaSolicitud, tipoPedido, cubierta, tematica, dedicatoria, fechaRetiroSolicitada, imagenesReferencia, estado, fechaLimiteRespuesta, fechaProcesamiento, motivoRechazo, mensajeRechazo
- **ItemSolicitud:** cantidad, precioUnitarioVigente
- *SolicitudPedidoOnline e ItemSolicitud ya no se usan (el cliente compra directo). Quedan en la base, con los pedidos viejos que las referencian, hasta la migración final que las borra, que se hace con un respaldo previo. Lo mismo `plazoRespuestaDias` y `plazoPagoSenaHoras` de ConfiguracionSistema.*

**Ventas y pagos**
- **Venta:** numeroVenta, fechaHora, montoTotal, canalOrigen, estado, fechaHoraRetiro, fechaHoraRetiroEfectivo, porcentajeDescuento, operadorDescuento, motivoDescuento, montoDescuentoCupon
- **DetalleVenta:** cantidad, precioUnitario
- **Pago:** monto, fechaHora, tipo, estado, comprobante, idOperacionExterno, montoRecibido
- **MedioPago:** nombre, descripcion
- **CierreCaja:** fecha, hora, totalEfectivo, totalTransferencia, totalQR, totalDescuentos, totalGeneral

**Pedidos y producción**
- **Pedido:** numeroPedido, fechaPedido, fechaEntregaComprometida, canalOrigen, tipoPedido, cubierta, tematica, dedicatoria, notasProduccion, imagenesReferencia, montoTotal, porcentajeSena, plazoCancelacionHoras, montoSena, fechaLimiteSena, fechaAcreditacionSena, notaParaCliente, motivoCancelacion
- **DetallePedido:** cantidad, precioUnitario
- **EstadoPedido:** nombre, descripcion (valores: PendienteDeSena, Senado, EnProduccion, ListoParaEntrega, Entregado, Cancelado)
- **CambioEstadoPedido:** fechaHora
- **PisoTorta:** numeroPiso, forma, formaPersonalizada, pesoKg, sabor, saborPersonalizado, relleno, rellenoPersonalizado (sabor y relleno guardan el nombre elegido de OpcionTorta; "Otro" solo en pedidos anteriores)
- **EstimacionCostoTorta:** precioKiloCubiertaAplicado, montoFijoCubiertaAplicado, horasManoObraPorKiloAplicadas, horasManoObra, valorHoraAplicado, fechaHora (la genera el sistema con la tarifa vigente; costoDiseno, descripcionInsumosEspeciales y montoInsumosEspeciales solo en pedidos anteriores)
- **OrdenDeProduccion:** fechaCreacion, fechaInicioSugerida, tiempoEstimadoDias, ajusteManual, estado

**Catálogo y recetas**
- **CategoriaProducto:** nombre, descripcion
- **Producto:** nombre, descripcion, imagenes, tipoProducto, vendeEnVidriera, vendeEnMesaDulce, unidadBase, escalaMaximaMesaDulce, porcentajeGastosIndirectos, porcentajeMargen, activo
- **ModalidadProducto:** nombre, unidadesBase, precioVenta, activo
- **ComponenteProducto:** cantidad
- **Receta:** nombre, descripcionElaboracion
- **EscalaReceta:** unidadesRinde, tiempoElaboracionHoras, esReferencia
- **DetalleReceta:** cantidadRequerida
- **HistorialPrecioProducto:** costoTotal, precioVenta, fechaDesde, fechaHasta, motivo
- **StockVidriera:** cantidadDisponible, fechaUltimaActualizacion
- **ProduccionVidriera:** fechaHora, cantidadEscalas
- **MermaVidriera:** fechaHora, cantidad, motivo

**Inventario y proveedores**
- **UnidadMedida:** nombre, sigla
- **Insumo:** nombre, descripcion, stockMinimo, stockMaximo, esPerecedero, activo
- **LoteInsumo:** fechaIngreso, fechaVencimiento, cantidadInicial, cantidadRestante, precioUnitarioCompra, estado
- **MovimientoInsumo:** tipoMovimiento, cantidad, fechaHora, motivo
- **ReservaInsumo:** cantidad, fechaHora, estado (Activa, Consumida o Liberada)
- **HistorialPrecioInsumo:** precioUnitario, fechaDesde, fechaHasta, origen
- **Proveedor:** nombre, contacto, email, telefono, observaciones, activo
- **RondaCotizacion:** numero, fechaCreacion, fechaCierre, estado (Abierta, Cerrada o Encargada)
- **SolicitudCotizacion:** numeroSdc, fechaEnvio, emailDestino, estado (Enviada, Error de envío, Respondida o Vencida), rutaPdf, tokenAcceso (guardado cifrado), fechaVencimiento, fechaRespuesta, fechaEncargo, calificacionDespacho, calificacionPrecio, calificacionCalidad (de 1 a 5 estrellas), fechaCalificacion
- **DetalleSdc:** cantidadSolicitada, precioUnitarioCotizado, cantidadOfrecida, cantidadEncargada

**Configuración, campañas y auditoría**
- **ConfiguracionSistema:** capacidadMaxSemanal, porcentajeAlertaCapacidad, anticipacionMinimaTortaDias, anticipacionMinimaMesaDulceDias, anticipacionMinimaTortaMesaDulceDias, anticipacionMaximaDias, limitePedidosPorCliente, plazoRespuestaDias, plazoPagoSenaHoras, minutosEsperaPago, porcentajeSenaDefecto, plazoCancelacionTortaHoras, plazoCancelacionMesaDulceDias, plazoCancelacionTortaMesaDulceDias, diasAlertaVencimiento, costoManoObraHora, montoFijoCubiertaCrema, montoFijoCubiertaPastaAzucar, horasManoObraPorKiloCrema, horasManoObraPorKiloPastaAzucar, redondeoPrecios, porcentajeDescuentoMaximoEmpleado, horasTrabajoPorDia, cotizacionAutomaticaActiva, horasValidezCotizacion, encargoAutomaticoActivo (plazoRespuestaDias y plazoPagoSenaHoras ya no se usan: se quitan en la migración final)
- **PeriodoNoLaborable:** fechaDesde, fechaHasta, motivo
- **HorarioAtencion:** diaSemana, horaDesde, horaHasta (un registro por tramo; un día con horario cortado tiene dos)
- **OpcionTorta:** nombre, tipo (Sabor o Relleno), activo
- **CampanaReactivacion:** umbralInactividadDias, plantillaCorreo, plantillaCorreoSinCompras, diaEjecucion, horaEjecucion, diasSeguimiento, comprasClienteFrecuente, diasRecordatorioCupon, activa
- **ReglaCupon:** segmento (SinCompras, Ocasional o Frecuente), porcentajePrincipal, porcentajePrueba
- **EjecucionCampana:** fechaEjecucion, umbralAplicadoDias
- **ClienteCampana:** fechaContacto, fechaReactivacion, estado, segmento (SinCompras, Ocasional o Frecuente; reemplaza a tipoMensaje, que sale del segmento), codigoCupon, porcentajeCupon, fechaVencimientoCodigo, fechaRecordatorio (los contactos anteriores al 25/11/2026 no tienen cupón)
- **Auditoria:** fechaHora, entidadAfectada, idRegistroAfectado, direccionIP
- **DetalleAuditoria:** campoModificado, valorAnterior, valorNuevo
- **TipoAccionAuditoria:** nombre

**Valores que se calculan y NO se guardan** (el backend los calcula cuando se piden):
- Stock actual de un Insumo: suma de cantidadRestante de sus lotes vigentes.
- Lo disponible de un LoteInsumo: su cantidadRestante menos sus ReservaInsumo activas.
- Precio unitario vigente de un Insumo: el del último lote ingresado.
- El promedio de calificación de un Proveedor (por criterio y general) y el total encargado de una SolicitudCotizacion.
- Subtotales, total del carrito, saldo pendiente, monto abonado y estado de pago de un Pedido, vuelto de un pago en efectivo.
- Peso total, precio base de la torta y porciones (de cada piso y totales, 10 por kilo) de un pedido o solicitud.
- Costos de un Producto (ingredientes, mano de obra, indirectos, total y por unidad base), costo y precio base de cada ModalidadProducto, y su margen real.
- Estado de un StockVidriera (Disponible o Agotado), y fecha límite de cancelación de un Pedido (acreditación de la seña + `plazoCancelacionHoras`).
- Si una OrdenDeProduccion está en riesgo o atrasada.
- Totales de una EjecucionCampana (contactados y reactivados): se cuentan desde sus ClienteCampana.
- Si un cupón está disponible, usado o vencido; y, en el reporte de efectividad, la ganancia por contactado de cada porcentaje del cupón y la recomendación.

### Relaciones

Multiplicidad: se lee primero el lado de Concepto A y después el de Concepto B. "Composición" significa que la parte no existe sin el todo.

| Concepto A | Relación | Concepto B | Multiplicidad | Tipo |
|---|---|---|---|---|
| Persona | posee | Usuario | 1 — 0..1 | asociación |
| Cliente | especializa a | Persona | 0..1 — 1 | herencia |
| Empleado | especializa a | Persona | 0..1 — 1 | herencia |
| Usuario | tiene asignado | Rol | 0..* — 1 | asociación |
| Usuario | inicia | Sesion | 1 — 0..* | asociación |
| Cliente | posee | CarritoOnline | 1 — 0..* (a lo sumo uno activo; los demás ya se convirtieron en compra) | asociación |
| CarritoOnline | contiene | ItemCarrito | 1 — 0..* | composición |
| ItemCarrito | referencia | Producto | 0..* — 1 | asociación |
| ItemCarrito | referencia | ModalidadProducto | 0..* — 1 | asociación |
| CarritoOnline | se convierte en | Venta | 0..1 — 0..1 | asociación |
| Cliente | genera | SolicitudPedidoOnline | 1 — 0..* | asociación |
| Usuario | procesa | SolicitudPedidoOnline | 0..1 — 0..* | asociación |
| SolicitudPedidoOnline | es reenviada como | SolicitudPedidoOnline | 0..1 — 0..1 | asociación |
| SolicitudPedidoOnline | contiene | ItemSolicitud | 1 — 0..* | composición |
| SolicitudPedidoOnline | contiene | PisoTorta | 1 — 0..5 | composición |
| ItemSolicitud | referencia | Producto | 0..* — 1 | asociación |
| ItemSolicitud | referencia | ModalidadProducto | 0..* — 1 | asociación |
| SolicitudPedidoOnline | origina | Pedido | 0..1 — 0..1 | asociación |
| Cliente | compra | Venta | 0..1 — 0..* | asociación |
| Empleado | registra | Venta | 0..1 — 0..* | asociación |
| Venta | contiene | DetalleVenta | 1 — 1..* | composición |
| DetalleVenta | referencia | Producto | 0..* — 1 | asociación |
| DetalleVenta | referencia | ModalidadProducto | 0..* — 1 | asociación |
| Venta | se paga con | Pago | 1 — 1 | asociación |
| Pedido | se paga con | Pago | 1 — 0..* | asociación |
| Pago | utiliza | MedioPago | 0..* — 1 | asociación |
| CierreCaja | consolida | Pago | 0..1 — 0..* | asociación |
| Usuario | realiza | CierreCaja | 1 — 0..* | asociación |
| Cliente | realiza | Pedido | 1 — 0..* | asociación |
| Pedido | contiene | PisoTorta | 1 — 0..5 | composición |
| Pedido | contiene | DetallePedido | 1 — 0..* | composición |
| Pedido | contiene | ReservaInsumo | 1 — 0..* | composición |
| ReservaInsumo | toma de | LoteInsumo | 0..* — 1 | asociación |
| DetallePedido | referencia | Producto | 0..* — 1 | asociación |
| DetallePedido | referencia | ModalidadProducto | 0..* — 1 | asociación |
| Pedido | tiene | EstadoPedido | 0..* — 1 | asociación |
| Pedido | registra | CambioEstadoPedido | 1 — 0..* | composición |
| CambioEstadoPedido | pasa a | EstadoPedido | 0..* — 1 | asociación |
| Usuario | realiza | CambioEstadoPedido | 0..1 — 0..* | asociación |
| Pedido | tiene | EstimacionCostoTorta | 1 — 0..1 | composición |
| Usuario | genera | EstimacionCostoTorta | 0..1 — 0..* | asociación |
| Pedido | genera | OrdenDeProduccion | 1 — 0..1 | asociación |
| Producto | se clasifica en | CategoriaProducto | 0..* — 1 | asociación |
| Producto | tiene | ModalidadProducto | 1 — 1..* | asociación |
| Producto | tiene registrado | StockVidriera | 1 — 0..1 | asociación |
| Producto | tiene | Receta | 1 — 0..1 | asociación |
| OpcionTorta | tiene | Receta | 1 — 0..1 | asociación |
| Producto | se compone de | ComponenteProducto | 1 — 0..* | composición |
| ComponenteProducto | referencia | Producto | 0..* — 1 | asociación |
| Receta | contiene | EscalaReceta | 1 — 1..* | composición |
| EscalaReceta | contiene | DetalleReceta | 1 — 1..* | composición |
| DetalleReceta | referencia | Insumo | 0..* — 1 | asociación |
| DetalleReceta | se mide en | UnidadMedida | 0..* — 1 | asociación |
| ModalidadProducto | tiene | HistorialPrecioProducto | 1 — 0..* | composición |
| Usuario | registra | HistorialPrecioProducto | 0..1 — 0..* | asociación |
| Producto | se elabora en | ProduccionVidriera | 1 — 0..* | asociación |
| ProduccionVidriera | usa | EscalaReceta | 0..* — 1 | asociación |
| Usuario | registra | ProduccionVidriera | 1 — 0..* | asociación |
| Producto | registra | MermaVidriera | 1 — 0..* | asociación |
| Usuario | registra | MermaVidriera | 1 — 0..* | asociación |
| ProduccionVidriera | consume | MovimientoInsumo | 0..1 — 0..* | asociación |
| OrdenDeProduccion | consume | MovimientoInsumo | 0..1 — 0..* | asociación |
| Insumo | se mide en | UnidadMedida | 0..* — 1 | asociación |
| Insumo | se almacena en | LoteInsumo | 1 — 0..* | asociación |
| Insumo | es provisto por | Proveedor | 0..* — 0..* | asociación (reemplaza al proveedor principal, que se quita en la migración final) |
| Insumo | tiene | HistorialPrecioInsumo | 1 — 0..* | composición |
| Usuario | registra | HistorialPrecioInsumo | 0..1 — 0..* | asociación |
| LoteInsumo | proviene de | Proveedor | 0..* — 0..1 | asociación |
| MovimientoInsumo | afecta a | LoteInsumo | 0..* — 1 | asociación |
| Usuario | registra | MovimientoInsumo | 1 — 0..* | asociación |
| Proveedor | recibe | SolicitudCotizacion | 1 — 0..* | asociación |
| RondaCotizacion | agrupa | SolicitudCotizacion | 0..1 — 0..* | asociación (las solicitudes anteriores a las rondas no tienen) |
| SolicitudCotizacion | contiene | DetalleSdc | 1 — 1..* | composición |
| DetalleSdc | referencia | Insumo | 0..* — 1 | asociación |
| EjecucionCampana | pertenece a | CampanaReactivacion | 0..* — 1 | asociación |
| ClienteCampana | pertenece a | EjecucionCampana | 0..* — 1 | asociación |
| ClienteCampana | referencia | Cliente | 0..* — 1 | asociación |
| CampanaReactivacion | contiene | ReglaCupon | 1 — 3 | composición (una por grupo de clientes) |
| ClienteCampana | vale para | CategoriaProducto | 0..* — 0..1 | asociación (sin categoría, vale para toda la vidriera) |
| ClienteCampana | se usa en | Venta | 0..1 — 0..1 | asociación (la venta en la que se usó el cupón) |
| Usuario | realiza | Auditoria | 0..1 — 0..* | asociación |
| Auditoria | es de tipo | TipoAccionAuditoria | 0..* — 1 | asociación |
| Auditoria | detalla | DetalleAuditoria | 1 — 0..* | composición |

**Restricción:** un Pago pertenece a una Venta o a un Pedido, nunca a ambos.

**Restricción:** una Receta pertenece a un Producto o a una OpcionTorta (su receta por kilo), nunca a los dos.

`ConfiguracionSistema` (una sola instancia), `PeriodoNoLaborable` y `HorarioAtencion` no se relacionan con otros conceptos. `OpcionTorta` solo se relaciona con su Receta: PisoTorta guarda el nombre de la opción, no una referencia.

## Casos de uso

La numeración es provisoria y se rehace al final. **Referite a los casos de uso por su nombre.**

**Seguridad y Acceso**
- Iniciar Sesión con Credenciales (incluye, como flujo alternativo, el registro de un cliente nuevo desde la tienda online)
- Iniciar Sesión con Google (OAuth 2.0)
- Cerrar Sesión
- Recuperar Contraseña
- Cambiar Contraseña
- Registrar Usuario Empleado
- Buscar Usuario Empleado
- Modificar Datos de Usuario Empleado
- Dar de Baja Usuario Empleado

**Tienda Online**
- Consultar Catálogo Público Web
- Comprar Torta Personalizada Online
- Agregar Mesa Dulce al Pedido
- Comprar Mesa Dulce Online
- Agregar Producto al Carrito
- Quitar Producto del Carrito
- Modificar Cantidad del Carrito
- Comprar Productos Estándar Online (cierre de la compra del carrito)
- Pagar mediante Billetera Virtual (seña del 50%, saldo de un pedido listo o compra estándar al 100%)
- Consultar Estado de Pedido Propio
- Consultar Historial de Compras Propio (incluye los pedidos personalizados entregados)
- Cancelar Pedido Personalizado Online

**Clientes**
- Registrar Cliente
- Buscar Cliente
- Consultar Ficha de Cliente
- Modificar Datos de Cliente
- Dar de Baja Cliente
- Reactivar Cliente
- Consultar Historial de Cliente

**Punto de Venta**
- Registrar Venta en Vidriera (POS)
- Buscar Venta Histórica
- Anular Venta
- Registrar Cobro de Seña o Saldo Final Presencial
- Generar Cierre de Caja Diario

**Pedidos y Producción**
- Registrar Pedido Personalizado Presencial
- Buscar Pedido
- Consultar Agenda de Pedidos
- Consultar Detalle de Pedido
- Modificar Pedido
- Cancelar Pedido Presencial
- Consultar Agenda de Producción
- Gestionar Estado de Producción del Pedido

**Inventario y Catálogo**
- Registrar Producto en Catálogo de Recetas
- Buscar Producto en Catálogo
- Modificar Producto y Estructura de Costos
- Actualizar Precios por Porcentaje
- Desactivar Producto del Catálogo
- Reactivar Producto del Catálogo
- Registrar Producción de Vidriera
- Registrar Merma de Vidriera
- Registrar Insumo
- Modificar Insumo
- Dar de Baja Insumo
- Reactivar Insumo
- Registrar Entrada de Lote de Insumo
- Registrar Movimiento de Inventario de Materia Prima
- Buscar Insumo de Materia Prima
- Consultar Existencias Actuales (Vidriera e Insumos)
- Configurar Umbrales de Stock Min-Max por Insumo
- Consultar Lotes Próximos a Vencer
- Consultar Histórico de Precios
- Registrar Proveedor
- Buscar Proveedor
- Modificar Proveedor
- Dar de Baja Proveedor
- Reactivar Proveedor
- Responder Solicitud de Cotización (el proveedor, con su enlace)
- Comparar y Encargar Cotización
- Calificar Encargo a Proveedor

**Reportes y Automatizaciones**
- Reporte de Ventas por Período
- Registrar Período No Laborable
- Reporte de Rentabilidad por Producto/Categoría
- Reporte de Estado de Pedidos y Capacidad
- Configurar Parámetros de Alerta y Capacidad Semanal
- Administrar Sabores y Rellenos de Torta
- Configurar Campaña de Reactivación de Clientes
- Reporte de Efectividad de Campaña de Reactivación
- Reporte de Stock de Insumos e Historial de Solicitudes de Cotización
- Consultar Auditoría

## Decisiones abiertas

No implementes nada de esto sin preguntarme primero:

- **Baja de los correos de la campaña:** falta definir cómo un cliente deja de recibir los correos de reactivación.

Resuelta el 19/11/2026: **retiro de compras online**, que el Empleado o el Administrador marcan como retirada desde el detalle de la venta, en el panel (Ventas muestra también las compras online pagadas); el sistema guarda cuándo se retiró (`fechaHoraRetiroEfectivo`). Al retirar, el cliente muestra el correo de la compra o dice su número. Los pedidos y compras del cliente y Buscar Pedido se ordenan por fecha de compra o de retiro, lo más reciente primero.

Resueltas el 12, 13 y 14/11/2026 (detalle en `documentacion-sistema/cambios-documentacion.md`): alta, modificación y baja de insumos; opciones de torta (sabores y rellenos administrables, sin precio); estimación de costo en pedidos presenciales (igual que la online); descuento por código de la campaña (no había código; **reabierta el 25/11/2026** por la corrección de MI-03: ahora hay cupón); duplicados de clientes (teléfono obligatorio y único, aviso de homónimos); plazos de cancelación configurables.

**Mejoras futuras** (fuera de la entrega): receta por kilo de sabores, rellenos y cubiertas (costo completo de las tortas); unificar dos fichas de la misma persona; roles de base de datos de mínimo privilegio.

## Fuera de alcance

Facturación electrónica (AFIP), envíos y delivery, aplicación móvil nativa, múltiples sucursales y editores de diseño gráfico.

## Flujo de trabajo con Git

- Hay solo dos ramas permanentes: `main` (versión estable, lista para entregar o desplegar) y `develop` (integración de los módulos terminados).
- **Nunca commitees directo en `main` ni en `develop`.** Todo cambio se hace en una rama temporal creada a partir de `develop`.
- Antes de empezar cada módulo, creá la rama `feature/<modulo>` desde `develop` (por ejemplo `feature/auth`, `feature/catalogo`, `feature/carrito`). Una rama por módulo, no por caso de uso.
- Prefijos de ramas temporales:
  - `feature/` para un módulo o funcionalidad nueva.
  - `fix/` para corregir un error encontrado en `develop`.
  - `hotfix/` para un error urgente en `main`; sale de `main` y se mergea a `main` y a `develop`.
- Nombres de rama en minúsculas, con guiones y sin tildes ni eñes (por ejemplo `fix/validacion-sena`).
- Una rama `feature/*` se mergea a `develop` solo cuando el módulo funciona de punta a punta (backend y frontend). Después se borra.
- `develop` se mergea a `main` solo cuando hay una versión estable, y solo cuando yo lo pida.
- Los commits siguen la convención semántica (`feat:`, `fix:`, `docs:`, `refactor:`) y son pequeños, con un mensaje que explique el porqué del cambio.
- Antes de cualquier merge, `git push`, borrado de ramas o reescritura de historial (`rebase`, `reset --hard`, `push --force`), mostrame el plan y esperá mi autorización. Nunca uses `push --force` sobre `main` ni `develop`.
- Nunca commitees `.env`, `node_modules/`, `dist/` ni claves de ningún tipo.
