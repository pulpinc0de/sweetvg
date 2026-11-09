# SweetVG

## Proyecto de Software

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯

MATERIA Trabajo Final ALUMNA Maribel Pereyra CUERPO DE CÁTEDRA / DOCENTES

- Mgter. Sergio Caballero
- Prof. Juan José Bolano

AÑO 2026

## Índice

Índice.......................................................................................................................................2 1.Panificación......................................................................................................................... 3

1.1 Planificación de Actividades.........................................................................................3

2. Requisitos...........................................................................................................................4

2.1 Descripción del Escenario............................................................................................4 2.2. Objetivos del Sistema..................................................................................................6

## 2.3 Alcance y Limitaciones del Sistema............................................................................. 7

2.4 Limitaciones del Sistema..............................................................................................8 2.5 Requisitos funcionales................................................................................................. 9 2.6 Actores del sistema................................................................................................... 14 2.7 Listado de Casos de Uso........................................................................................... 15

## 2.8 Diagramas de Casos de Uso del Sistema..................................................................18

## 2.9 Casos de Uso Expandidos......................................................................................... 23

Gestión Seguridad y Acceso................................................................................ 23 Gestión de Tienda Online..................................................................................... 30 Gestión de Clientes.............................................................................................. 40 Gestión de Punto de Venta...................................................................................44 Gestión de Pedidos y Producción........................................................................ 49 Gestión de Inventario y Catálogo......................................................................... 56 Gestión de Reportes y Automatizaciones............................................................ 65 2.10 Subsistemas.............................................................................................................72

## 2.11 Diagrama de Subsistemas....................................................................................... 75

## 2.12 Requisitos no Funcionales....................................................................................... 76

## 2.13 Procesos Automatizados - Módulos Inteligentes..................................................... 78

3. Análisis............................................................................................................................. 80

3.1 Modelo Conceptual.................................................................................................... 80

## 3.1.1 Lista de Conceptos Idóneo................................................................................80

## 3.1.2 Descripción del Concepto................................................................................. 80

## 3.1.3 Relaciones entre los atributos........................................................................... 87

## 3.1.4 Descripción de los Atributos..............................................................................89

## 3.1.5 Diagrama Conceptual........................................................................................94

## 3.2 Comportamiento Del Sistema.................................................................................... 95

## 3.2.1 Diagrama de Secuencia de Sistemas a Nivel Sistema y Contratos..................95

Gestión de Seguridad y Acceso........................................................................... 95 Gestión de Tienda Online................................................................................... 105 Gestión de Clientes............................................................................................ 116 Gestión de Punto de Venta.................................................................................120 Gestión de Pedidos y Producción...................................................................... 127 Gestión de Inventario y Catálogo....................................................................... 136 Gestión de Reportes y Automatizaciones.......................................................... 148

4. Diseño............................................................................................................................. 154

## 4.1 Diagramas De Secuencia de Diseño....................................................................... 154

S. Seguridad y Acceso....................................................................................... 154 S. Gestión de Tienda Online.............................................................................. 160 S. Gestión de Clientes........................................................................................160 S. Gestión de Punto de Venta............................................................................ 160 S. Gestión de Pedidos y Producción.................................................................. 160 S. Gestión de Inventario y Catálogo...................................................................161 S. Gestión de Reportes y Automatizaciones...................................................... 161 4.2 Diagrama de Clases.................................................................................................161

5. Pruebas........................................................................................................................... 162

5.1 Introducción..............................................................................................................162 5.2 Casos de Prueba......................................................................................................163

12. Glosario de Términos.................................................................................................. 164

## 1.Panificación

## 1.1 Planificación de Actividades.

Tarea

Descripción

1

Relevamiento

2

Análisis de Requerimientos

3 Analisis y Especificacion de Requisitos

4

Diagrama de Casos de Uso

5

Casos de Uso Extendido

6

Modelo de Dominio

7 Diagramas de Secuencia del Sistema

8

Contratos

9

Casos de Uso Reales

10

Diseño de Entradas

11

Diseño de Salidas

12 Diagrama de Secuencias de Diseño

13

Diagrama de Clases

14

Diagrama de Base de datos

15

Prueba y depuración

16

Manuales de Usuario

Total

Duración

Predecesores (días)

5

-

5

1

7

2

4

3

10 4

7

5

7 5, 6

7

7

5

8

5

9

5

9

7 10, 11

5 12

5 12

10 13, 14

5 15

99 89

## 2. Requisitos

## 2.1 Descripción del Escenario

SweetVG es un emprendimiento de pastelería artesanal unipersonal operado por Vanesa Gamón en Eldorado, Misiones. Opera bajo un modelo comercial mixto: venta directa en vidriera (stock diario) y elaboración de pedidos personalizados anticipados. El catálogo incluye porciones individuales, productos por peso, packs surtidos, boxes dulces, tortas personalizadas y pedidos para eventos.

Actualmente la dueña trabaja sola y gestiona la totalidad del negocio de manera manual, usando cuadernos y agendas de papel.

Problemática Detectada

- P-01 — Sobrecarga operativa: la dueña interrumpe la producción para

atender, cobrar y registrar pedidos, fragmentando su jornada y afectando la calidad del producto.

- P-02 — Ausencia de control de stock automatizado: no hay alertas de

agotamiento de productos en vidriera ni predicción de demanda.

- P-03 — Rentabilidad imprecisa: el registro manual imposibilita calcular

correctamente márgenes de ganancia reales frente a la variación de costos de ingredientes y mano de obra.

Solución Propuesta Se propone desarrollar SweetVG: un sistema web integral que digitaliza toda la operación del negocio. Centraliza la gestión operativa, financiera y de producción del negocio. El sistema integra clientes, catálogo, inventario, punto de venta, pedidos personalizados (tortas y mesas dulces), producción planificada, pagos, reportes y automatizaciones en una única plataforma web responsive accesible desde cualquier dispositivo.

Participantes del Proyecto

Rol

Nombre Cliente / Usuario Final Vanesa Gamón

Alumna

Pereyra Maribel Tutor Académico Sergio Caballero Tutor Académico Juan Jose Bolano

Responsabilidad Propietaria de SweetVG. Fuente primaria de requisitos. Estudiante de analista de sistemas. Evaluación y orientación del proyecto. Evaluación y orientación del proyecto.

## 2.2. Objetivos del Sistema

Objetivos del sistema SweetVG identificados a partir del análisis de la problemática del negocio.

ID

Objetivo

OBJ-01 Digitalizar el registro de pedidos personalizados,

eliminando cuadernos de papel.

OBJ-02 Gestionar el ciclo de vida de pedidos desde la

recepción hasta su finalización.

OBJ-03 Registrar y controlar señas y pagos de saldo de

forma segura y trazable.

OBJ-04 Controlar de forma centralizada el stock e

inventario de productos terminados en vidriera y de materias primas/insumos, emitiendo alertas automáticas ante niveles críticos.

OBJ-05 Administrar un catálogo unificado de productos

con sus costos e ingredientes (recetas), permitiendo un cálculo preciso de márgenes de ganancia frente a la variación de precios.

OBJ-06 Registrar ventas inmediatas en vidriera (POS)

de forma ágil, con soporte para cobros en efectivo (con cálculo de vuelto) y billetera virtual.

OBJ-07 Ofrecer un canal digital (tienda web público) que

permita a los clientes solicitar pedidos personalizados con pago de seña online, o reservar productos estándar sin seña para retiro presencial.

OBJ-08 Generar reportes analíticos de ventas, estados

de pedidos y rentabilidad por producto/categoría para asistir la toma de decisiones financieras de la dirección.

OBJ-09 Gestionar clientes con historial de compras para

acciones de marketing.

OBJ-10 Implementar automatizaciones inteligentes

parametrizables que mitiguen la sobrecarga operativa, agilicen el reabastecimiento de insumos críticos ante quiebres de stock y ejecuten campañas para incrementar la retención de clientes.

Estabilidad Prioridad

Alta Crítica

Alta Crítica

Alta Crítica

Alta Alta

Alta Alta

Alta Crítica

Alta Alta

Alta Alta

Media Media

Media Alta

## 2.3 Alcance y Limitaciones del Sistema

Gestión de clientes: Alta, búsqueda, modificación y baja lógica de perfiles de clientes, acompañados de su historial unificado de compras y pedidos. El registro se realiza mediante autorregistro en la tienda web o de forma presencial por el empleado en el Punto de Venta (POS). Inventario y Gestión de Materia Prima: Control de existencias físicas e insumos en depósito. Permite registrar entradas, configurar umbrales de stock mínimo y máximo por insumo, y asociar las recetas básicas de los productos para estimar costos detallados. Catálogo Web Público y Modalidades de Venta: Catálogo accesible de forma pública para cualquier visitante anónimo en la web, reflejando la disponibilidad de stock en tiempo real. Se dividen los flujos comerciales en dos modalidades:

● Pedidos Personalizados Online: Exclusivo para usuarios registrados. Permite solicitar

tortas personalizadas, mesas dulces o la combinación de ambas. El cliente configura cada piso de la torta (cubierta, forma, tamaño, sabor y relleno), selecciona los ítems de mesa dulce del catálogo y adjunta imágenes de referencia. El sistema valida automáticamente los umbrales mínimos de anticipación según el tipo de pedido: 2 días corridos para tortas simples, 30 días corridos para mesas dulces sin torta y 60 días corridos para torta con mesa dulce. Requiere el pago obligatorio de una seña del 50% mediante billetera virtual para confirmar la orden. El cliente puede cancelar dentro de las 24 horas posteriores a la solicitud siempre que el pedido no haya ingresado a producción; pasado ese plazo la seña no se devuelve.

● Reservas de Productos Estándar Online: Compras Estándar Online: Exclusivo para

usuarios registrados. Permite comprar productos de vidriera disponibles en stock con pago inmediato del 100% mediante billetera virtual. El cliente selecciona la hora de retiro dentro del horario comercial del local (Lunes a Viernes de 08:00 a 12:00 y de 16:00 a 20:00, Sábados de 08:00 a 12:00). No requiere anticipación mínima: el cliente compra según el stock disponible en el momento

Punto de Venta (POS) para Vidriera: Interfaz ágil para la atención en mostrador operada por el Empleado o Administrador. Permite la venta directa de productos con descuento automático de stock de vidriera y exige la asociación obligatoria de un cliente al comprobante. Panel de Producción y Cronograma Cohesivo: Interfaz interna con tres vistas complementarias (lista priorizada por urgencia, calendario de entregas y cronograma de inicio de elaboración). Muestra los pedidos pendientes y las reservas estándar de forma unificada. Los cambios de estado son automáticos en base a los pagos, manteniendo como única acción manual del pastelero el botón "Marcar como Listo".

Gestión de Roles y Permisos: Tres perfiles de acceso claramente diferenciados en el backend y frontend: Administrador (Vanesa, acceso total), Empleado (atención operativa, POS y producción) y Cliente (navegación y compras en la tienda web). Reportes de Gestión: Tableros estadísticos para el Administrador que consolidan datos de ventas en mostrador, estado de pedidos y análisis analítico de rentabilidad de productos terminados.

## 2.4 Limitaciones del Sistema

LIM-01 — Facturación electrónica AFIP: No se integrará la emisión ni validación de comprobantes fiscales electrónicos ante entes reguladores en esta versión. LIM-02 — Envíos y delivery: El sistema carece de módulos logísticos de reparto. El 100% de los pedidos online se retiran físicamente en el local comercial por parte del cliente. LIM-03 — Aplicación móvil nativa: El sistema se consolidará como una aplicación web responsive. No se desarrollarán ejecutables para tiendas de aplicaciones como iOS (App Store) ni Android (Google Play). LIM-04 — Soporte multiempresa: El software está diseñado y acoplado a la infraestructura de un único punto de venta y producción (SweetVG). La gestión de múltiples sucursales o franquicias con inventarios independientes queda relegada para versiones futuras.

LIM-05 — Herramientas de diseño gráfico: El sistema carece de editores o canvas de diseño integrados. Las imágenes de referencia adjuntadas por los clientes actúan como una guía visual orientativa no vinculante para el Panel de Producción

## 2.5 Requisitos funcionales

IRQ-01 Información sobre Clientes

Objetivos asociados OBJ-02, OBJ-09. Requisitos asociados UC-11,14,15,16,17,18,19,20,21,22,23,24,31 Descripción

El sistema almacena la información de identificación, contacto y acceso de todos los clientes de la pastelería de forma obligatoria para realizar operaciones Datos específicos ● Código identificador exclusivo del usuario.

● Nombre y apellido (campos requeridos).

● Teléfono celular de contacto. Se requiere e-mail o teléfono

para agendar pedidos especiales.

● Dirección de correo electrónico (facultativo en mostrador,

indispensable en la web).

● Anotación o nota interna confidencial (exclusiva para uso del

personal).

● Medio de registro (Plataforma online / Atención presencial).

● Credenciales de ingreso a la tienda web: contraseña cifrada o

autenticación vía Google Identity. Los perfiles presenciales pueden carecer de usuario web.

● Fecha de incorporación y estado operativo de la cuenta

(activo/inactivo).

Estabilidad

Alta

IRQ-02 Información sobre Productos

Objetivos asociados OBJ-05, OBJ-06 Requisitos asociados UC-10,11,13,14,25,31,40,41,42,43 Descripción

El sistema almacena el catálogo comercial de productos a la venta, distinguiendo categorías, modalidades de venta, precios al público y la estructura de costos asociada a las recetas básicas por escala (rendimiento de masa y relleno por kg o unidad base) para un cálculo preciso de márgenes de ganancia. Datos específicos ● Identificador del producto.

● Nombre, descripción e imágenes informativas.

● Categoría comercial (vidriera, pedido personalizado, mesa

dulce o mixto).

● Tipo de unidad de venta (por unidad, por docena, por pack o

por kilogramo).

● Opciones de cubierta (crema / pasta de azúcar) y precio

diferencial por kg según tipo.

● Para productos de mesa dulce: precio por docena y cantidad

mínima de venta (mínimo 6 unidades por ítem).

● Precio de venta vigente al público.

● Estructura de costos de receta por escala: insumos

requeridos, proporciones y rendimiento estimado de preparación.

● Desglose de costos de producción (costo total de ingredientes

según recetas vigentes y estimación de mano de obra).

● Estado del producto (activo/inactivo).

Estabilidad

Alta

IRQ-03 Información sobre Insumos de Materia Prima

Objetivos asociados OBJ-04, OBJ-05, OBJ-10.

Requisitos asociados UC-45, 46, 47, 48, 49, 50, MI-02

Descripción

El sistema lleva el control físico de las existencias de ingredientes y materiales almacenados en el depósito, discriminadas por lote y con fecha de vencimiento, para disparar las alertas de reabastecimiento y de vencimiento próximo.

Datos específicos ● Identificador del insumo o ingrediente.

● Nombre y descripción del material.

● Unidad de medida física (kilogramos, litros, unidades).

● Stock actual (campo calculado: suma de la cantidad restante

de los lotes vigentes, no vencidos y con saldo).

● Umbral mínimo de stock (disparador de alerta de escasez).

● Cantidad máxima de stock óptimo (para el cálculo de

reposición).

● Proveedor principal asignado para su compra.

● Por cada lote de insumo: identificador del lote, fecha de

ingreso, fecha de vencimiento (obligatoria para insumos perecederos), cantidad inicial, cantidad restante, precio unitario de compra, proveedor de origen y estado (Vigente / Agotado / Vencido).

● Por cada movimiento de inventario: lote afectado, tipo (Ingreso

/ Egreso / Ajuste / Baja por vencimiento), cantidad, fecha y hora, motivo y usuario que lo registró.

● Indicador de si el insumo es perecedero (exige fecha de

vencimiento al ingresar un lote).

Estabilidad

Alta

IRQ-04 Información sobre Solicitudes y Pedidos Personalizados

Objetivos asociados OBJ-01, OBJ-02, OBJ-03, OBJ-07.

Requisitos asociados UC-11, 12, 13, 14, 15, 16, 17, 18, 31, 32, 33, 34, 35, 36, 61

Descripción

El sistema centraliza los datos de las solicitudes online de pedidos personalizados, de los pedidos personalizados confirmados (que

requieren seña) y de las compras estándar de la tienda online (que se pagan en su totalidad). Datos específicos

● Identificador de la solicitud y cliente que la realiza.

● Fecha y hora de la solicitud.

● Tipo de pedido solicitado (solo torta / solo mesa dulce / torta

con mesa dulce).

● Descripción libre del pedido y fecha estimada de retiro.

● Imágenes de referencia cargadas por el cliente (hasta 5).

● Para mesa dulce: ítems del catálogo y cantidades (mínimo 6

unidades por ítem, múltiplos de 6).

● Estado de la solicitud (Pendiente / Confirmada / Rechazada).

● Si fue rechazada: motivo del rechazo, fecha y usuario que la

rechazó.

● Costo de diseño, insumos especiales y horas de mano de

obra.

● Monto estimado resultante y usuario que la generó.

● Identificador único de la orden y solicitud de origen (si entró

por la tienda web).

● Cliente asociado que realiza el pedido.

● Canal de origen (si entró por la tienda web o se cargó de

forma presencial).

● Fecha de registro y fecha/hora acordada para el retiro

presencial.

● Especificaciones de diseño libre (colores, temática,

dedicatoria, anotaciones del cliente).

● Cubierta de la torta (crema / pasta de azúcar).

● Detalle de pisos: por cada piso, forma, tamaño, peso estimado

en kg, sabor de la masa y relleno seleccionado.

● Detalle de ítems de mesa dulce: producto, cantidad y precio

unitario vigente.

● Precio total acordado: precio base de la torta (peso total ×

precio por kg según cubierta), más la estimación de costo, más el subtotal de mesa dulce.

● Monto de la seña del 50% (obligatoria para personalizados) y

saldo restante pendiente.

● Fecha y hora de acreditación de la seña (inicio del plazo de

cancelación).

● Indicador de cancelación disponible: activo si el pedido no

ingresó a producción y el tiempo transcurrido desde la acreditación de la seña no superó el plazo según tipo (24 horas para solo torta, 4 días para solo mesa dulce, 7 días para torta con mesa dulce). La seña no se reintegra en ningún caso.

● Imágenes de referencia cargadas por el cliente o el empleado.

● Estado actual de la orden (Pendiente de Seña / Señado / En

Producción / Listo para Entrega / Entregado / Cancelado).

● Estado del pago (Pendiente / Señado / Pagado completo).

● Tiempo estimado de production en días (calculado por el

sistema, ajustable manualmente).

● Fecha de inicio de producción sugerida (calculada

automáticamente).

● Indicador de ajuste manual.

● Estado de la solicitud (Pendiente / Confirmada / Rechazada /

Vencida).

● Fecha y hora límite de respuesta del negocio (fecha de envío

más el plazo configurado, en días corridos).

● Si fue reenviada: vínculo entre la solicitud vencida y la solicitud

nueva.

Estabilidad

Alta

IRQ-05 Información sobre Ventas en Vidriera

Objetivos asociados OBJ-06, OBJ-08.

Requisitos asociados UC-25,26,27,28,29,30

Descripción

El sistema registra de forma inmutable cada transacción comercial inmediata realizada en el mostrador para el balance de caja diaria

Datos específicos ● Identificador único del comprobante de venta.

● Fecha y hora exacta del cobro.

● Cliente asociado a la venta (opcional: si no se identifica, la

venta se registra como consumidor final).

● Medio de pago utilizado (efectivo o transferencia bancaria) y, si

corresponde, número de operación o referencia del comprobante.

● Lista de productos de vidriera despachados y sus cantidades.

● Precios unitarios aplicados y monto total final de la venta.

● Medio de pago utilizado (efectivo o billetera virtual).

● Monto de efectivo recibido y vuelto calculado (si aplica).

● Usuario empleado que procesó y cobró la venta.

● Estado de la venta.

Estabilidad

Alta

IRQ-06 Información sobre Transacciones de Pago Digital

Objetivos asociados OBJ-03, OBJ-06.

Requisitos asociados UC-14,15,28,29

Descripción

El sistema almacena los registros de validación de los movimientos de dinero electrónico que ingresan por transferencias o billeteras virtuales.

Datos específicos ● Identificador de la transacción monetaria.

● Venta POS, seña o saldo de pedido al que se asocia el pago.

● Monto exacto de dinero acreditado.

● Fecha y hora del procesamiento de pago.

● Código de referencia único enviado por la plataforma

financiera externa (ID de operación).

● Estado de la acreditación (pendiente de validación,

confirmado, rechazado).

Estabilidad

Alta

IRQ-07 Información de la Agenda de Producción

Objetivos asociados OBJ-02, OBJ-07.

Requisitos asociados UC-37,38,39

Descripción

El sistema registra las asignaciones temporales y estados de elaboración de las tareas visibles en la pantalla de la cocina

Datos específicos ● Pedido personalizado o reserva estándar asociada.

● Estado interno de preparación (Señado / En Producción / Listo

para Entrega).

● Fecha y hora del último cambio de estado registrado en la

cocina.

● Tiempo estimado de producción por pedido ● Fecha de inicio sugerida por el sistema ● Ajuste manual de tiempo por el Administrador ● Días no laborables que afectan el período de producción ● Indicador de pedido en riesgo ● Escala de receta aplicada y cantidad a producir (sugerida por

el sistema, ajustable manualmente).

● Consumo de insumos generado al iniciar la producción,

descontado de los lotes según criterio FEFO (primero vence, primero sale).

Estabilidad

Media

IRQ-08 Información sobre Proveedores

Objetivos asociados OBJ-08, OBJ-10

Requisitos asociados UC-49,50,51,52,MI-02

Descripción

El sistema almacena el directorio de contacto de los proveedores comerciales del negocio y los insumos críticos que cada uno suministra

Datos específicos ● Identificador del proveedor.

● Nombre de la empresa o razón social.

● Número de teléfono y dirección de correo electrónico para

notificaciones.

● Lista de insumos de materia prima asignados como proveedor

principal.

Estabilidad

Media

IRQ-09 Información sobre Campañas de Reactivación

Objetivos asociados OBJ-10

Requisitos asociados UC-57,58,MI-03

Descripción

El sistema almacena los registros históricos de las campañas semanales automáticas de marketing enviadas a clientes inactivos.

Datos específicos ● Identificador único de la campaña ejecutada.

● Fecha y hora del disparo del proceso automático.

● Parámetros aplicados (días de inactividad evaluados).

● Listado de clientes contactados por correo electrónico.

● Estado final del cliente en la campaña (Contactado,

Reactivado con compra o No respondió)

Estabilidad

Media

IRQ-10 Información sobre Solicitudes de Cotización (SdC)

Objetivos asociados OBJ-10

Requisitos asociados UC-37, MI-02.

Descripción

El sistema guarda el historial de los documentos digitales de presupuestos que el sistema genera y despacha a los proveedores de forma automática por bajo stock

Datos específicos ● Número identificador de la solicitud (SdC).

● Fecha y hora del envío automatizado.

● Proveedor destinatario del correo electrónico.

● Lista de ingredientes faltantes y cantidades calculadas para

reponer.

● Ruta o enlace de descarga del archivo PDF generado de la

solicitud.

Estabilidad

Media

IRQ-11 Información sobre Cuentas de Usuarios Empleados

Objetivos asociados OBJ-10

Requisitos asociados UC-04, UC-05, UC-06, UC-07.

Descripción

El sistema almacena de forma persistente las credenciales y perfiles de acceso de los colaboradores autorizados a operar el sistema en el local.

Datos específicos ● Identificador del usuario interno.

● Nombre y apellido del empleado.

● Contraseña de ingreso.

● Rol operativo asignado en la plataforma (Administrador /

Empleado).

● Estado del acceso (Activo / Dado de baja lógica).

Estabilidad

Media

IRQ-12 Información sobre el Carrito de Compras Online

Objetivos asociados OBJ-06, OBJ-07 Requisitos asociados UC-15, UC-65, UC-66, UC-67 Descripción

El sistema almacena de forma temporal la selección de productos estándar que un cliente registrado arma en la tienda online antes de pagar. Datos específicos ● Identificador del carrito y cliente propietario (un único carrito

activo por cliente).

● Fecha de creación y fecha de la última modificación.

● Por cada ítem: producto, modalidad, cantidad y precio unitario

vigente al momento de agregarlo.

● Subtotal por ítem y total del carrito (campos calculados).

● Estado del carrito (Activo / Convertido en compra /

Abandonado).

Estabilidad

Media

IRQ-13 Información sobre el Historial de Precios

Objetivos asociados OBJ-05, OBJ-08 Requisitos asociados UC-42, UC-62, UC-64, MI-02 Descripción

El sistema conserva el registro histórico de la evolución de los precios de los insumos y de los costos y precios de los productos, para garantizar la trazabilidad y calcular márgenes reales a lo largo del tiempo. Datos específicos Historial de precios de insumos:

● Insumo, precio unitario, fecha desde y fecha hasta.

● Origen del precio (compra de lote / cotización de proveedor).

● Usuario que lo registró.

Historial de precios de productos:

● Producto o modalidad, costo total calculado y precio de venta.

● Fecha desde y fecha hasta de vigencia.

● Motivo del cambio (cambio en el costo de insumos / cambio de

margen / ajuste manual).

● Usuario que lo registró.

Los registros históricos no se modifican ni se eliminan. El precio vigente es el registro sin fecha de fin.

Estabilidad

Alta

## 2.6 Actores del sistema

Los actores representan roles externos que inician o participan en casos de uso del sistema.

ID Actor

ACT-00 Visitante anónimo

ACT-01 Dueña /

Administrador

ACT-02 Empleado

ACT-03 Cliente

ACT-04 Sistema externo de

billetera virtual

.

Descripción

Usuario no autenticado que accede a la tienda web pública. Generalización de ACT-03.

Vanesa Gamón. Posee acceso completo y restrictivo a la totalidad del sistema: gestiona la configuración de inventarios de materia prima, catálogo de recetas, visualiza reportes financieros de rentabilidad, administra cuentas de usuarios y parametriza los módulos de automatización inteligente. Es el actor con mayor jerarquía y cantidad de casos de uso.

Colaborador operativo del negocio. Interactúa con el sistema en el salón de ventas y el sector de elaboración. Accede a las funciones del Punto de Venta (POS), registro presencial de pedidos, control de existencias en vidriera y al Panel de Producción. Tiene restringido el acceso a reportes analíticos, gestión de usuarios y configuración del sistema

Usuario final externo del sistema. Interactúa de forma directa únicamente a través de la interfaz de la tienda online. Debe registrarse e iniciar sesión de forma obligatoria para poder efectuar solicitudes de pedidos personalizados con pago de seña, agendar reservas estándar o consultar el estado de sus órdenes activas e historial.

Proveedor externo de servicios de pago y cobro digital. Actúa como actor secundario al recibir peticiones del sistema para generar intenciones de cobro o procesar pagos online.

## 2.7 Listado de Casos de Uso

Gestión Seguridad y Acceso

● UC-01 — Iniciar Sesión con Credenciales.

● UC-02 — Iniciar Sesión con Google (OAuth 2.0).

● UC-03 — Cerrar Sesión.

● UC-04 — Recuperar Contraseña.

● UC-05 — Cambiar contraseña..

● UC-06 — Registrar Usuario Empleado.

● UC-07 — Buscar Usuario Empleado.

● UC-08 — Modificar Datos de Usuario Empleado.

● UC-09 — Dar de Baja Usuario Empleado.

Gestión de Tienda Online

● UC-10 Consultar Catálogo Público Web ● UC-11 Solicitar Torta Personalizada Online ● UC-12 Agregar Mesa Dulce al Pedido ● UC-13 Solicitar Mesa Dulce Online ● UC-14 Agregar Producto al Carrito ● UC-15 Quitar Producto del Carrito ● UC-16 Modificar Cantidad del Carrito ● UC-17 Comprar Productos Estándar Online ● UC-18 Pagar mediante Billetera Virtual ● UC-19 Consultar Estado de Pedido Propio ● UC-20 Consultar Historial de Compras Propio ● UC-21 Cancelar Pedido Personalizado Online ● UC-22 Reenviar Solicitud de Pedido Online

Gestión de Clientes

● UC-23 Registrar Cliente ● UC-24 Buscar Cliente ● UC-25 Consultar Ficha de Cliente ● UC-26 Modificar Datos de Cliente ● UC-27 Dar de Baja Cliente ● UC-28 Consultar Historial de Cliente

Gestión de Punto de Venta

● UC-29 Registrar Venta en Vidriera (POS) ● UC-30 Buscar Venta Histórica ● UC-31 Anular Venta ● UC-32 Confirmar Pago Digital ● UC-33 Registrar Cobro de Seña o Saldo Final Presencial ● UC-34 Generar Cierre de Caja Diario

Gestión de Pedidos y Producción

● UC-35 Registrar Pedido Personalizado Presencial ● UC-36 Confirmar Solicitud de Pedido Online ● UC-37 Rechazar Solicitud de Pedido Online

● UC-38 Buscar Pedido ● UC-39 Consultar Agenda de Pedidos ● UC-40 Consultar Detalle de Pedido ● UC-41 Modificar Pedido ● UC-42 Cancelar Pedido Presencial ● UC-43 Consultar Agenda de Producción ● UC-44 Gestionar Estado de Producción del Pedido

Gestión de Inventario y Catálogo

● UC-45 Registrar Producto en Catálogo de Recetas ● UC-46 Buscar Producto en Catálogo ● UC-47 Modificar Producto y Estructura de Costos ● UC-48 Desactivar Producto del Catálogo ● UC-49 Reactivar Producto del Catálogo ● UC-49 Registrar Producción de Vidriera ● UC-50 Registrar Entrada de Lote de Insumo ● UC-51 Registrar Movimiento de Inventario de Materia Prima ● UC-52 Buscar Insumo de Materia Prima ● UC-53 Consultar Existencias Actuales (Vidriera e Insumos) (modificado) ● UC-54 Configurar Umbrales de Stock Min-Max por Insumo ● UC-55 Consultar Lotes Próximos a Vencer ● UC-56 Consultar Histórico de Precios ● UC-57 Registrar Proveedores ● UC-58 Buscar Proveedores ● UC-59 Modificar Proveedores ● UC-60 Dar de Baja Proveedores

Gestión de Reportes y Automatizaciones

● UC-61 Reporte de Ventas por Período ● UC-62 Registrar Período No Laborable ● UC-63 Reporte de Rentabilidad por Producto/Categoría ● UC-64 Reporte de Estado de Pedidos y Capacidad ● UC-65 Configurar Parámetros de Alerta y Capacidad Semanal ● UC-66 Configurar Campaña de Reactivación de Clientes ● UC-67 Reporte de Efectividad de Campaña de Reactivación ● UC-68 Reporte de Stock de Insumos e Historial de SdC ● Consultar Auditoria

## 2.8 Diagramas de Casos de Uso del Sistema

## 2.9 Casos de Uso Expandidos

Se desarrollan en forma expandida los casos de uso.

Gestión Seguridad y Acceso

ID / Nombre UC-01 — Iniciar Sesión con Credenciales

Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado), ACT-03 (Cliente). En el

flujo alternativo A interviene ACT-00 (Visitante anónimo).

Objetivos asociados OBJ-01, OBJ-02, OBJ-04, OBJ-06, OBJ-07, OBJ-08, OBJ-09.

Requisitos asociados IRQ-01, IRQ-11.

Descripción El sistema validará la identidad de los usuarios mediante la comprobación de un

correo electrónico y una contraseña encriptada previamente registrados, otorgando acceso a la interfaz correspondiente según el rol asignado. Desde la pantalla de acceso de la tienda online, un visitante que aún no tiene cuenta puede crear su perfil de cliente por sí mismo (flujo alternativo A), sin intervención del personal del negocio. El acceso con cuenta de Google se describe en UC-02.

Precondición El usuario no tiene sesión activa. Para el flujo principal, posee un perfil registrado

en el sistema con estado activo. Para el flujo alternativo A, el visitante no posee cuenta y accede a la tienda online.

Secuencia normal 1. El usuario accede a la pantalla de inicio de sesión de la plataforma.

## 2. Ingresa su correo electrónico y su contraseña.

## 3. El sistema valida la existencia del correo y comprueba la contraseña

utilizando el algoritmo de encriptación del servidor.

## 4. El sistema genera un token de sesión seguro con el rol del usuario y la fecha

de caducidad.

## 5. Si el usuario es un Empleado que ingresa por primera vez con su contraseña

provisoria, el sistema lo redirige de forma obligatoria a UC-06 (Cambiar Contraseña) antes de habilitar el panel.

## 6. El sistema redirige al usuario de forma automática hacia el panel

correspondiente a su jerarquía (Administrador, Empleado o Cliente).

Flujo alternativo A: Registro de cliente nuevo (solo en la tienda online) A1. En el paso 1, el visitante presiona "Crear cuenta" en la pantalla de acceso de la tienda online. Esta opción no existe en el acceso del panel interno.

A2. El sistema despliega el formulario de registro de datos personales.

A3. El visitante completa los campos obligatorios: nombre, apellido, número de teléfono, correo electrónico, contraseña y confirmación de contraseña.

A4. El visitante acepta los términos de uso y la política de privacidad de sus datos personales.

A5. El visitante presiona "Confirmar Registro".

A6. El sistema valida los datos ingresados.

A7. El sistema verifica que el correo electrónico no esté asignado a una cuenta con acceso web. Si el correo coincide con un perfil de cliente registrado presencialmente que aún no tiene acceso web, el sistema envía un enlace de verificación de un solo uso (vence a los 30 minutos) a ese correo y espera que el visitante lo abra.

A8. El sistema encripta la contraseña y, según el caso, inserta un nuevo perfil de cliente con estado activo o vincula la cuenta nueva al perfil existente, que conserva su historial de compras y pedidos.

A9. El sistema inicia de forma automática la sesión del cliente (en el caso de vinculación, una vez verificado el correo) y lo redirige al catálogo web (continúa en el paso 4 de la secuencia normal).

Validaciones Datos (acceso):

- El correo electrónico y la contraseña son obligatorios.
- El correo electrónico debe tener un formato válido.

Datos (registro, flujo alternativo A):

- Nombre, apellido, teléfono, correo y contraseña son obligatorios.
- El teléfono debe contener solo dígitos, entre 8 y 15, e incluir el código de área.
- La contraseña debe tener al menos 8 caracteres, con al menos una letra y un

número.

- La confirmación de contraseña debe coincidir con la contraseña.

Negocio:

- El correo debe corresponder a una cuenta existente y la contraseña debe

coincidir con la almacenada.

- Si el usuario falla 5 intentos consecutivos, la cuenta se bloquea durante 15

minutos.

- El acceso desde la dirección del panel interno solo se permite a usuarios con rol

Administrador o Empleado.

- En el registro, el correo no puede pertenecer a otra cuenta con acceso web. Si

pertenece a un perfil presencial sin acceso web, se vincula previa verificación del correo.

- En el registro, el teléfono no puede pertenecer a un perfil distinto del que se

vincula.

Postcondición El usuario quedó autenticado en la plataforma y se inició una sesión de trabajo

activa en el navegador. Si se ejecutó el flujo alternativo A, además quedó almacenado de forma persistente un nuevo perfil de cliente con estado activo.

Excepciones Paso 3: Si el correo electrónico no existe o la contraseña es incorrecta, el sistema

muestra un mensaje de error genérico ("Correo o contraseña incorrectos") sin dar detalles específicos por seguridad.

Paso 3: Si la contraseña es correcta pero la cuenta se encuentra en estado inactivo, el sistema bloquea el ingreso e informa que el acceso está suspended.

Si la contraseña es incorrecta, se muestra siempre el mensaje genérico, para no revelar si la cuenta existe.

Paso 3: Si la cuenta superó los 5 intentos fallidos, el sistema informa que el acceso está bloqueado temporalmente e indica cuántos minutos faltan para volver a intentar.

Paso 6: Si un Cliente intenta ingresar desde la dirección del panel interno, el sistema rechaza el acceso con el mensaje genérico.

Paso A6: Si algún dato obligatorio está vacío o tiene formato inválido, el sistema bloquea el registro e indica en cada campo qué debe corregir.

Paso A6: Si la contraseña no cumple los criterios mínimos o no coincide con su confirmación, el sistema bloquea el registro e informa los requisitos.

Paso A5: Si el visitante no acepta los términos y la política de privacidad, el sistema no habilita el botón "Confirmar Registro".

Paso A7: Si el correo electrónico ya está asignado a una cuenta con acceso web, el sistema bloquea el alta e informa: "El correo electrónico ingresado ya pertenece a una cuenta existente." Paso A7: Si el número de teléfono ya pertenece a otro perfil de cliente, el sistema bloquea el alta e informa: "El número de teléfono ingresado ya pertenece a otro cliente. Si ya sos cliente del local, comunicate con la pastelería." Paso A7: Si el enlace de verificación venció o ya fue utilizado, el sistema informa que expiró y ofrece reenviarlo.

Frecuencia Alta

Estabilidad Alta

ID / Nombre UC-02 — Iniciar Sesión con Google (OAuth 2.0)

Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado), ACT-03 (Cliente).

Objetivos asociados OBJ-10.

Requisitos asociados IRQ-01, IRQ-11.

Descripción El sistema autenticará a los usuarios conectándose de forma externa con la API

de Google Identity, permitiendo el ingreso rápido sin necesidad de rellenar contraseñas locales en la aplicación.

Es la segunda vía de acceso de los clientes, junto con UC-01 (credenciales).

Cuando el correo no existe y la petición proviene de la tienda web, el sistema crea el perfil de cliente de forma automática.

Precondición El usuario tiene una cuenta de Google activa en su dispositivo de navegación.

Secuencia normal 1. El usuario presiona el botón "Iniciar sesión con Google" en la pantalla de

acceso.

## 2. El sistema redirige temporalmente el navegador hacia el servidor de

autenticación externo de Google.

## 3. El usuario autoriza el intercambio seguro de sus datos básicos de identidad.

## 4. El sistema recibe un token digital firmado por Google con el nombre y correo

del usuario.

## 5. El sistema valida la autenticidad del token contra los servidores externos.

## 6. El sistema busca el correo electrónico en la base de datos de SweetVG:

a. Flujo Cliente Nuevo: Si el correo no existe y la petición viene desde la

tienda web, el sistema ejecuta de forma automática el alta de un nuevo perfil en el IRQ-01 y continúa en el paso 7.

b. Flujo Usuario Existente: Si el correo existe en la base de datos (sea

cliente, empleado o administrador), el sistema recupera su rol y continúa en el paso 7.

## 7. El sistema inicia la sesión de trabajo y redirige al usuario hacia su panel

correspondiente.

Validaciones Datos:

- El token recibido de Google debe estar firmado por Google y no haber expirado.

Negocio:

- El correo informado por Google debe figurar como verificado por Google.
- Si el correo ya existe en el sistema, la cuenta asociada debe estar activa.
- El alta automática de un cliente nuevo solo se permite si la petición proviene de

la tienda web.

- Los usuarios con rol Administrador o Empleado solo pueden ingresar por

Google si su correo ya fue registrado previamente por el Administrador (UC-06).

Postcondición El usuario inició sesión de forma exitosa mediante el proveedor externo de

identidad y quedó redirigido a su interfaz de trabajo.

Excepciones Paso 3: Si el usuario cancela los permisos en la ventana de Google, el sistema

interrumpe el flujo y lo regresa a la pantalla de login local sin provocar fallas.

Paso 5: Si la validación del token falla debido a un error de respuesta del servidor de Google o a un tiempo de espera agotado (timeout), el sistema interrumpe el acceso, muestra un mensaje informando el fallo de autenticación y permite al usuario reintentar.

Paso 6: Si el correo electrónico no se encuentra registrado en el sistema y la petición de ingreso proviene desde la URL interna de administración (empleados/dueña), el sistema rechaza el acceso de forma estricta.

Paso 5: Si el correo informado por Google no está verificado, el sistema interrumpe el acceso e informa que debe usar una cuenta de Google con correo verificado.

Paso 6: Si el correo existe pero la cuenta se encuentra en estado inactivo, el sistema bloquea el ingreso e informa que el acceso está suspendido.

Frecuencia Alta Estabilidad Alta

ID / Nombre UC-03 — Cerrar Sesión Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado), ACT-03 (Cliente) Objetivos asociados OBJ-01, OBJ-02, OBJ-06, OBJ-08 Requisitos asociados IRQ-01, IRQ-11 Descripción El sistema invalidará la sesión activa del usuario autenticado, eliminando el token

JWT del cliente y redirigiendo a la pantalla de inicio de sesión correspondiente. Precondición El usuario posee una sesión activa en la plataforma. Secuencia normal 1. El usuario presiona la opción "Cerrar Sesión" disponible en el menú de su perfil.

## 2. El sistema elimina el token JWT almacenado en el cliente.

## 3. El sistema invalida la sesión en el servidor.

## 4. El sistema redirige al usuario a la pantalla de inicio de sesión correspondiente

a su interfaz de origen (panel interno o tienda online). Postcondición La sesión del usuario quedó cerrada de forma segura y el token JWT fue invalidado. El acceso a rutas protegidas queda bloqueado hasta una nueva autenticación. Excepciones Paso 2: Si el token ya había expirado por inactividad, el sistema registra el cierre igualmente y redirige sin emitir error visible al usuario. Frecuencia Alta Estabilidad Alta

ID / Nombre UC-04 — Recuperar Contraseña Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado), ACT-03 (Cliente) Objetivos asociados OBJ-01, OBJ-06, OBJ-08 Requisitos asociados IRQ-01, IRQ-11 Descripción El sistema permitirá a un usuario que olvidó su contraseña restablecer su acceso

mediante un enlace de recuperación de un solo uso enviado a su correo electrónico registrado. Precondición El usuario posee un perfil registrado en estado activo en el sistema y no tiene sesión iniciada. Secuencia normal 1. El usuario presiona el enlace "¿Olvidaste tu contraseña?" en la pantalla de inicio de sesión.

## 2. El sistema despliega un formulario solicitando el correo electrónico asociado a

la cuenta.

## 3. El usuario ingresa su dirección de correo y presiona "Enviar enlace de

recuperación".

## 4. El sistema verifica que el correo exista en la base de datos con estado activo.

## 5. El sistema genera un token de recuperación de un solo uso con expiración de

30 minutos y lo almacena de forma temporal.

## 6. El sistema envía un correo electrónico al usuario con el enlace de recuperación

que contiene el token.

## 7. El usuario accede al enlace recibido, el sistema valida el token y habilita el

formulario de nueva contraseña.

## 8. El usuario ingresa y confirma su nueva contraseña.

## 9. El sistema encripta la nueva contraseña, la almacena de forma persistente e

invalida el token de recuperación utilizado.

## 10. El sistema redirige al usuario a la pantalla de inicio de sesión con un mensaje

de confirmación Validaciones Datos:

- El correo electrónico es obligatorio y debe tener un formato válido.
- La nueva contraseña debe tener al menos 8 caracteres, con al menos una letra

y un número, y coincidir con su confirmación.

Negocio:

- El enlace de recuperación es de un solo uso y vence a los 30 minutos de

generado.

- La respuesta del sistema al solicitar el enlace es siempre la misma, exista o no

la cuenta.

Postcondición La contraseña del usuario fue actualizada. La contraseña anterior quedó

invalidada.

Excepciones Paso 4: Si el correo ingresado no existe en la base de datos o la cuenta se

encuentra inactiva, el sistema muestra un mensaje genérico: "Si el correo está registrado, recibirás un enlace en breve", sin confirmar ni negar la existencia de la cuenta por razones de seguridad.

Paso 7: Si el token de recuperación ya fue utilizado o superó su tiempo de expiración de 30 minutos, el sistema bloquea el acceso al formulario e informa al usuario que el enlace expiró, ofreciendo la opción de solicitar uno nuevo.

Frecuencia Baja

Estabilidad Alta

ID / Nombre UC-05 — Cambiar Contraseña

Actores ACT-01, ACT-02, ACT-03

Objetivos asociados OBJ-01, OBJ-06, OBJ-08

Requisitos asociados IRQ-01, IRQ-11

Descripción El sistema permitirá a un usuario autenticado actualizar su contraseña de acceso

ingresando su clave vigente y una nueva contraseña segura, aplicando encriptación y actualizando de forma persistente las credenciales para proteger la cuenta frente a accesos no autorizados.

Precondición El usuario tiene sesión activa en el sistema

Secuencia normal 1. El usuario ingresa a la sección de su perfil y selecciona la opción para cambiar

la contraseña.

## 2. El sistema le solicita que ingrese su contraseña actual y la nueva contraseña

por duplicado para confirmar.

## 3. El sistema verifica que la contraseña actual ingresada sea correcta.

## 4. El sistema encripta la nueva contraseña con bcrypt y la almacena de forma

persistente

## 5. El sistema muestra un mensaje indicando que el cambio se realizó con éxito.

Validaciones Datos:

- La contraseña actual, la nueva contraseña y su confirmación son obligatorias.
- La nueva contraseña debe tener al menos 8 caracteres, con al menos una letra

y un número.

- La confirmación debe coincidir con la nueva contraseña.

Negocio:

- La contraseña actual debe coincidir con la almacenada.
- La nueva contraseña debe ser distinta de la actual.

Postcondición La contraseña del usuario fue actualizada. La contraseña anterior quedó

invalidada.

Excepciones Paso 2: Si la nueva contraseña no cumple los criterios mínimos de seguridad, o

no coincide con su confirmación, el sistema informa los requisitos y no guarda el cambio.

Paso 2: Si la nueva contraseña es igual a la actual, el sistema bloquea el cambio e informa que debe ser distinta.

Paso 3: Si la contraseña actual es incorrecta, el sistema bloquea el cambio.

Frecuencia Baja

Estabilidad Alta

ID / Nombre UC-06 — Registrar Usuario Empleado

Actores ACT-01 (Dueña / Administrador).

Objetivos asociados OBJ-10.

Requisitos asociados IRQ-11.

Descripción El sistema guardará las credenciales y perfiles de acceso de los nuevos

colaboradores de la pastelería, asignándoles un rol operativo limitado dentro de la plataforma.

Precondición El administrador está autenticado en el panel de control exclusivo del sistema

Secuencia normal 1. El administrador ingresa a la sección "Gestión de Usuarios Internos" y

selecciona la opción "Nuevo Empleado".

## 2. El sistema muestra en pantalla el formulario para registrar los datos del nuevo

empleado.

## 3. 3. El administrador completa los datos requeridos: nombre, apellido, correo

electrónico personal del empleado, rol (Administrador o Empleado) y una contraseña inicial provisoria.

## 4. El administrador presiona el botón "Guardar Cuenta".

## 5. El sistema verifica que el correo electrónico ingresado no haya sido registrado

previamente por otro usuario.

## 6. El sistema guarda la nueva cuenta en estado activo y requiere que el usuario

cambie su contraseña en el primer ingreso por razones de seguridad.

## 7. El administrador comunica las credenciales de acceso iniciales al empleado

por el medio que considere conveniente.

Validaciones Datos:

- Nombre, apellido, correo, rol y contraseña provisoria son obligatorios.
- El correo debe tener un formato válido.
- La contraseña provisoria debe cumplir los mismos criterios mínimos que UC-05.

Negocio:

- El correo no puede pertenecer a otro usuario del sistema.

Permisos:

- Solo el Administrador puede ejecutar este caso de uso.

Postcondición La cuenta de usuario del empleado quedó registrada de forma correcta en el

almacenamiento interno en estado habilitado

Excepciones Paso 5: Si el correo ya pertenece a otro usuario del sistema, el sistema bloquea

la inserción y muestra una advertencia.

Frecuencia Muy Baja.

Estabilidad Alta

ID / Nombre UC-07 — Buscar Usuario Empleado

Actores ACT-01 (Dueña / Administrador).

Objetivos asociados OBJ-08.

Requisitos asociados IRQ-11.

Descripción El sistema filtrará la base de datos de usuarios internos para localizar de forma

rápida la cuenta de un colaborador mediante su nombre o correo electrónico.

Precondición El administrador está autenticado y se encuentra dentro de la interfaz de control

de usuarios

Secuencia normal 1. El administrador se posiciona sobre la barra de búsqueda del módulo de

empleados.

## 2. Escribe el nombre o la dirección de correo electrónico del colaborador que

desea localizar.

## 3. El sistema realiza una consulta en tiempo real sobre el listado de usuarios

internos.

## 4. El sistema renderiza en pantalla las coincidencias encontradas mostrando el

nombre, correo, rol y estado actual de cada perfil.

## 5. El administrador selecciona al empleado deseado de la lista para abrir su

ficha de opciones.

Postcondición El perfil del empleado quedó localizado y seleccionado en pantalla para la

ejecución de acciones posteriores

Excepciones Paso 3: Si el criterio introducido no coincide con ningún registro, el sistema

muestra en pantalla el texto informativo "No se encontraron empleados que coincidan con la búsqueda"

Frecuencia Baja

Estabilidad Alta

ID / Nombre UC-08 — Modificar Datos de Usuario Empleado

Actores ACT-01 (Dueña / Administrador).

Objetivos asociados OBJ-10.

Requisitos asociados IRQ-11.

Descripción El sistema actualizará las propiedades de contacto, los permisos de rol o

reestablecerá las claves de acceso de una cuenta de usuario de personal interno previamente seleccionada

Precondición El administrador localiza y selecciona la cuenta del empleado mediante la

ejecución previa del UC-08 Buscar Usuario Empleado.

Secuencia normal 1. El administrador abre la ficha del empleado y selecciona la opción "Editar

Datos".

## 2. El sistema habilita los campos modificables del perfil del colaborador.

## 3. El administrador altera las propiedades necesarias (nombre, apellido, correo

electrónico y rol).

## 4. (Opcional) El administrador marca la opción "Restablecer contraseña"; el

sistema genera automáticamente una clave provisoria y envía una notificación por correo electrónico al empleado con la nueva credencial e indicación de cambiarla en su próximo ingreso.

## 5. El administrador presiona el botón "Guardar Cambios".

## 6. El sistema valida la unicidad del correo electrónico modificado.

## 7. El sistema actualiza los datos en el almacenamiento interno de manera

persistente.

Validaciones Datos:

- Nombre, apellido y correo no pueden quedar vacíos.
- El correo debe tener un formato válido.

Negocio:

- El correo modificado no puede pertenecer a otro usuario.
- Si la cuenta es la única con rol Administrador activo, no se puede cambiar su

rol.

Permisos:

- Solo el Administrador puede ejecutar este caso de uso.

Postcondición Las propiedades y credenciales de la cuenta del colaborador quedaron

actualizadas en el sistema de forma permanente

Excepciones Paso 6: Si el nuevo correo electrónico ingresado ya pertenece a otro usuario del

sistema, el sistema bloquea la actualización e informa del conflicto al operador.

Paso 6: Si el cambio de rol dejaría al sistema sin ningún Administrador activo, el sistema bloquea la actualización e informa: "No es posible cambiar el rol de la única cuenta Administrador. Asigne ese rol a otro usuario antes de continuar."

Frecuencia Muy Baja.

Estabilidad Alta

ID / Nombre UC-09 — Dar de Baja Usuario Empleado

Actores ACT-01 (Dueña / Administrador).

Objetivos asociados OBJ-10

Requisitos asociados IRQ-11.

Descripción El sistema revocará de forma lógica los permisos de acceso de un colaborador

que deje de prestar servicios en la pastelería, impidiendo su inicio de sesión pero preservando sus datos históricos de transacciones.

Precondición El administrador localizó y seleccionó la cuenta del empleado mediante UC-08

(Buscar Usuario Empleado). La cuenta se encuentra en estado activo.

Secuencia normal 1. El administrador presiona el botón "Desactivar Cuenta" en el perfil del

colaborador seleccionado.

## 2. El sistema valida que la cuenta seleccionada no sea la única con rol

"Administrador" activo en el sistema.

## 3. El sistema despliega un cuadro de diálogo requiriendo confirmación: "¿Deseas

desactivar la cuenta de [nombre]? Su acceso al sistema será revocado de forma inmediata."

## 4. El administrador presiona "Confirmar Desactivación".

## 5. El sistema cambia el atributo de estado de la cuenta a "Inactivo" de forma

permanente en la base de datos.

## 6. El sistema invalida de forma inmediata cualquier sesión activa del empleado,

forzando el cierre de sesión si se encontraba conectado en ese momento.

Validaciones Negocio:

- La cuenta a desactivar debe estar en estado activo.
- La cuenta no puede ser la única con rol Administrador activo.
- El administrador debe confirmar expresamente la desactivación.

Permisos:

- Solo el Administrador puede ejecutar este caso de uso.

Postcondición El estado de la cuenta del colaborador cambió a "Inactivo". Sus credenciales de

login quedaron revocadas. Toda sesión activa vigente fue invalidada en el servidor de forma inmediata. Los datos históricos del empleado se preservan intactos.

Excepciones Paso 2: Si la cuenta seleccionada es la única con rol "Administrador" activo en el

sistema, el sistema bloquea la operación antes de mostrar el diálogo de confirmación e informa: "No es posible desactivar la única cuenta con rol Administrador. Asigne ese rol a otro usuario antes de continuar."

Frecuencia Muy baja.

Estabilidad Alta

Gestión de Tienda Online

ID / Nombre UC-10 — Consultar Catálogo Público Web

Actores Visitante anónimo (sin autenticación), ACT-03 (Cliente registrado).

Objetivos asociados OBJ-07

Requisitos asociados IRQ-02, IRQ-04.

Descripción El sistema mostrará la lista unificada de productos de la pastelería organizados

por categorías, leyendo de forma directa el catálogo comercial y las existencias en tiempo real para indicar su disponibilidad.

Precondición El visitante o cliente accede a la URL pública de la tienda web de SweetVG

Secuencia normal 1. El usuario ingresa a la página principal de la tienda web.

## 2. El sistema consulta la base de datos de productos activos y recupera las

existencias actuales en mostrador.

## 3. El sistema presenta el catálogo organizado por categorías (tortas,

porciones, cajas dulces, packs), mostrando para cada producto su nombre, descripción, imágenes ilustrativas, precio vigente y etiqueta de disponibilidad de stock.

## 4. El usuario navega por el catálogo utilizando la barra de búsqueda o los

filtros rápidos por categoría para encontrar los productos de su interés

## 5. Si el usuario se encuentra autenticado como Cliente (ACT-03), el sistema

habilita "Agregar al Carrito" en las presentaciones de productos con stock disponible y muestra los accesos "Solicitar Torta Personalizada" y "Solicitar Mesa Dulce", tanto en el menú como en la parte superior del catálogo. Si el usuario es un visitante anónimo, los botones de compra y de solicitud no se muestran y se ofrece iniciar sesión.

Postcondición El usuario visualizó el catálogo comercial actualizado en la pantalla de su

dispositivo sin alterar datos de las existencias.

Excepciones Paso 2: Si el catálogo no posee ningún producto activo cargado, el sistema

muestra el mensaje: "No hay productos disponibles para mostrar en este momento." Paso 3: Si el stock de un producto es 0, el sistema lo muestra igualmente en el catálogo con la etiqueta visual "Sin stock" en lugar de ocultarlo.

Paso 5: Si la presentación de un producto tiene stock 0, el botón "Agregar al Carrito" se muestra deshabilitado. Los accesos para solicitar una torta personalizada o una mesa dulce permanecen habilitados, porque no dependen del stock de vidriera.

Frecuencia Alta

Estabilidad Alta

ID / Nombre UC-11 — Solicitar Torta Personalizada Online

Actores ACT-03 (Cliente)

Objetivos asociados OBJ-01, OBJ-02, OBJ-07

Requisitos asociados IRQ-01, IRQ-02, IRQ-04.

Descripción El sistema registrará la solicitud de una torta personalizada enviada por un cliente

registrado. El cliente configura la cubierta y cada piso de la torta (forma, tamaño, peso, sabor y relleno), y el sistema calcula un precio base estimado según el peso total y el precio por kg vigente de la cubierta elegida. La solicitud queda en estado "Pendiente" y todavía no es un pedido: el negocio la revisa y la confirma

(UC-35), calculando el costo final, o la rechaza (UC-36). Si se confirma, el cliente debe abonar la seña del 50% (UC-18) para que el pedido quede confirmado.

Precondición El cliente se encuentra autenticado con una sesión válida dentro de la tienda

online y su cuenta está activa.

Secuencia normal 1. El cliente accede al formulario de solicitud de torta personalizada desde el

catálogo.

## 2. El cliente selecciona el tipo de cubierta: Crema o Pasta de Azúcar. El sistema

recupera el precio por kg vigente para la cubierta seleccionada desde el catálogo de productos (IRQ-02) y lo establece para el cálculo del pedido

## 3. El cliente selecciona la forma de la torta: Redonda, Cuadrada, Ovalada,

Corazón, Mariposa, Estrella u Otra. Si elige "Otra" completa un campo de texto libre con la forma deseada.

## 4. El cliente define la cantidad de pisos (1, 2, 3, 4, 5).

## 5. Para cada piso el cliente completa:

a. Tamaño según la forma seleccionada. El sistema calcula y muestra de forma inmediata las porciones estimadas para ese piso.

b. Peso estimado en kg (mínimo 1 kg por piso).

c. Sabor de la masa: Marmolado, Chocolate, Café, Vainilla, Limón u Otro. Si elige "Otro" completa un campo de texto libre.

d. Relleno: Dulce de leche, Hojaldre y dulce de leche, Crema de frutos rojos, Crema con frutilla, Nutella, Crema Oreo u Otro. Si elige "Otro" completa un campo de texto libre aclaratorio sin impacto en el costeo.

## 6. El sistema calcula en tiempo real el peso total (suma de kg por piso), las

porciones totales estimadas y el precio base estimado de la torta (peso total × precio por kg según cubierta). Este valor es referencial: el monto final lo define el negocio al revisar la solicitud

## 7. (Opcional) El sistema ofrece al cliente la opción "¿Desea agregar una mesa

dulce?". Si el cliente confirma, se ejecuta “Agregar Mesa Dulce al Pedido”. 8. El cliente completa los campos de temática y decoración (texto libre) y dedicatoria (texto libre).

## 9. (Opcional) El cliente adjunta hasta 5 imágenes de referencia en formato JPG,

PNG.

## 10. El cliente selecciona la fecha y hora de retiro presencial desde el calendario

interactivo.

## 11. El sistema valida que la fecha seleccionada cumpla con el umbral mínimo de

anticipación: a. Si el pedido no incluye mesa dulce: mínimo 4 días corridos desde la fecha actual.

b. Si el pedido incluye mesa dulce: mínimo 60 días corridos desde la fecha actual.

## 12. El sistema muestra el resumen completo de la solicitud: cubierta, detalle de

pisos, peso total, porciones estimadas, precio base estimado de la torta y subtotal de mesa dulce (si aplica), junto con este aviso: "Este es un precio estimado. El negocio revisará tu solicitud, calculará el monto final (diseño, insumos especiales y mano de obra) y te responderá en aproximadamente [plazo] días. Si no recibís respuesta en ese tiempo, podrás reenviarla desde Mis Pedidos. Recién entonces podrás abonar la seña del 50% para confirmar tu pedido. La seña no se reintegra en caso de cancelación."

## 13. El cliente presiona "Enviar Solicitud".

## 14. El sistema registra la solicitud en estado "Pendiente", guarda la fecha y hora

del envío, calcula la fecha límite de respuesta (fecha de envío más el plazo configurado, en días corridos) y avisa internamente al negocio.

## 15. El sistema muestra la confirmación de recepción con el número de

seguimiento. El cliente puede seguir el estado de su solicitud en (Consultar Estado de Pedido Propio).

Validaciones Datos:

- Si la forma elegida es "Otra", el campo de texto libre es obligatorio.
- La cantidad de pisos debe estar entre 1 y 5.
- El peso de cada piso debe ser de al menos 1 kg.
- Si el sabor o el relleno elegido es "Otro", el campo de texto libre es obligatorio.
- La fecha y hora de retiro son obligatorias y deben estar dentro del horario

comercial del local.

- Las imágenes deben ser JPG, PNG, de hasta 5 MB cada una, y no más de 5

por solicitud.

Negocio:

- La fecha debe respetar la anticipación mínima: 4 días corridos para solo torta,

60 días corridos para torta con mesa dulce.

- La fecha no puede caer en un período no laborable.
- El cliente no puede superar el límite de pedidos personalizados activos

configurado por el Administrador Permisos:

- Solo un Cliente autenticado con cuenta activa puede ejecutar este caso de uso.

Postcondición La solicitud quedó registrada en estado "Pendiente", con su fecha y hora de

envío y su fecha límite de respuesta. No se generó ningún pedido, no se bloqueó la fecha en el calendario ni se generó orden de producción.

Excepciones Paso 3: Si el cliente elige "Otra" forma y deja el campo de texto libre vacío, el

sistema bloquea el avance e indica que debe especificar la forma.

Paso 5b: Si el cliente ingresa un peso menor a 1 kg en algún piso, el sistema emite la alerta: "El peso mínimo por piso es de 1 kg." Paso 5c: Si el cliente elige "Otro" sabor y deja el campo de texto libre vacío, el sistema bloquea el avance e indica que debe describir el sabor deseado.

Paso 5d: Si el cliente elige "Otro" relleno y deja el campo de texto libre vacío, el sistema bloquea el avance e indica que debe describir el relleno deseado.

Paso 9: Si un archivo adjunto tiene formato incompatible o supera los 5 MB, el sistema rechaza ese archivo individualmente sin interrumpir el resto del formulario. Si el cliente intenta adjuntar más de 5 imágenes, el sistema rechaza las excedentes.

Paso 11: Si la fecha no cumple el umbral mínimo requerido, el sistema bloquea esas fechas en el calendario y muestra el mensaje "La fecha seleccionada no cumple con el tiempo mínimo de anticipación requerido", sugiriendo las próximas fechas disponibles.

Paso 11: Si la fecha mínima calculada cae dentro de un período no laborable, el sistema avanza automáticamente al primer día hábil disponible posterior y lo presenta como fecha mínima sugerida.

Paso 13: Si el cliente alcanzó el límite de pedidos personalizados activos, el sistema bloquea el envío e informa que debe esperar a que se resuelva alguno de sus pedidos o solicitudes vigentes.

Frecuencia Media

Estabilidad Alta

ID / Nombre UC-13 — Agregar Mesa Dulce al Pedido

Actores ACT-03 (Cliente)

Objetivos asociados OBJ-01, OBJ-02, OBJ-07

Requisitos asociados IRQ-01, IRQ-02, IRQ-04

Descripción Extensión de UC-11. El cliente agrega una mesa dulce a su pedido de torta

personalizada seleccionando ítems del catálogo con sus respectivas cantidades.

El sistema calcula el subtotal de la mesa dulce, lo incorpora al monto total del pedido y ajusta el umbral mínimo de anticipación a 60 días corridos. El plazo de cancelación del pedido combinado es de 7 días corridos desde la solicitud.

Precondición El cliente se encuentra en el paso 7 del UC-11 y confirmó que desea agregar una

mesa dulce.

Secuencia normal 1. El sistema despliega el formulario de mesa dulce con el listado de productos

del catálogo disponibles (cupcakes, galletitas, pop cake, bocaditos, shots, brigadeiros) junto a su precio por docena vigente y la indicación de unidad mínima de 6 unidades por producto.

## 2. El cliente selecciona los ítems deseados y define la cantidad de cada uno. El

sistema actualiza el subtotal de la mesa dulce en tiempo real.

## 3. El cliente completa el campo de temática unificada de la mesa dulce (texto

libre).

## 4. El cliente presiona "Confirmar Mesa Dulce".

## 5. El sistema incorpora los ítems y el subtotal de la mesa dulce al resumen del

pedido, ajusta el umbral mínimo de anticipación a 60 días corridos y actualiza el monto total y la seña correspondiente.

## 6. El sistema regresa al flujo de UC-11 en el paso 8, actualizando el calendario

para reflejar el nuevo umbral mínimo.

Postcondición Los ítems de la mesa dulce quedaron incorporados al pedido en curso, el subtotal

fue calculado automáticamente y el umbral mínimo de anticipación fue ajustado a 60 días corridos.

Excepciones Paso 2: Si el cliente no selecciona ningún ítem y presiona "Confirmar Mesa

Dulce", el sistema emite la alerta: "Debe seleccionar al menos un producto para agregar la mesa dulce." Paso 2: Si la cantidad ingresada para algún producto es menor a 6 unidades, el sistema emite la alerta: "La cantidad mínima por producto es de 6 unidades."

Frecuencia Media

Estabilidad Alta

ID / Nombre UC-13 — Solicitar Mesa Dulce Online

Actores ACT-03 (Cliente)

Objetivos asociados OBJ-01, OBJ-02, OBJ-07

Requisitos asociados IRQ-01, IRQ-02, IRQ-04

Descripción El sistema procesará la solicitud de una mesa dulce sin torta ingresada por un

cliente registrado. El cliente selecciona los ítems del catálogo con sus cantidades, completa la descripción de la temática y adjunta imágenes de referencia. El sistema valida el umbral mínimo de 30 días corridos de anticipación, presenta los términos y condiciones y redirige al pago de la seña. El plazo de cancelación es de 4 días corridos desde la solicitud.

Precondición El cliente se encuentra autenticado con una sesión válida dentro de la tienda

online.

Secuencia normal 1. El cliente accede al formulario de solicitud de mesa dulce desde el catálogo.

## 2. El sistema despliega el listado de productos disponibles (cupcakes, galletitas,

pop cake, bocaditos, shots, brigadeiros) con precio por docena y unidad mínima de 6 unidades por producto.

## 3. El cliente selecciona los ítems deseados y define la cantidad de cada uno. El

sistema actualiza el subtotal en tiempo real.

## 4. El cliente completa el campo de temática y decoración (texto libre).

## 5. (Opcional) El cliente adjunta hasta 5 imágenes de referencia en formato JPG,

PNG con tamaño máximo de 5 MB por archivo.

## 6. El cliente selecciona la fecha y hora de retiro presencial desde el calendario

interactivo. El sistema bloquea fechas con menos de 30 días corridos de anticipación desde la fecha actual.

## 7. El sistema muestra el resumen de la solicitud: ítems, cantidades, subtotal por

ítem, monto total y seña a abonar (50% del total), junto con este aviso: "El negocio revisará tu solicitud y te responderá en aproximadamente [plazo] días. Si no recibís respuesta en ese tiempo, podrás reenviarla desde Mis Pedidos. Si la acepta, deberás abonar una seña del 50% para confirmarla. La seña no se reintegra en caso de cancelación."

## 8. El sistema despliega el modal de términos y condiciones con el texto: "Al

confirmar este pedido: (1) Abonás el 50% como seña para reservar tu fecha. (2) Podés cancelar dentro de los 4 días desde este momento, siempre que el pedido no haya entrado en producción. (3) La seña NO se reintegra en ningún caso, ni siquiera si cancelás dentro del plazo. (4) Una vez que tu pedido entre en producción no puede cancelarse bajo ningún concepto."

## 9. El sistema registra la solicitud en estado "Pendiente", guarda la fecha y hora

del envío, calcula la fecha límite de respuesta (fecha de envío más el plazo configurado, en días corridos) y avisa internamente al negocio.

## 10. El sistema registra la solicitud en estado "Pendiente de Seña", guarda la

fecha y hora exacta del registro y redirige al UC-16 (Pagar mediante Billetera Virtual).

Postcondición El sistema registró la solicitud de mesa dulce en estado "Pendiente de Seña" con

la fecha y hora de registro almacenada para el cálculo del plazo de cancelación de 4 días corridos.

Excepciones Paso 3: Si la cantidad ingresada para algún producto es menor a 6 unidades, el

sistema emite la alerta: "La cantidad mínima por producto es de 6 unidades." Paso 5: Si un archivo adjunto tiene formato incompatible o supera los 5 MB, el sistema rechaza ese archivo individualmente sin interrumpir el resto del formulario.

Paso 6: Si la fecha seleccionada no cumple el umbral mínimo de 30 días corridos, el sistema bloquea esa fecha en el calendario y muestra el mensaje "La fecha seleccionada no cumple con el tiempo mínimo de anticipación requerido para una mesa dulce" sugiriendo las próximas fechas disponibles.

Paso 6: Si la fecha mínima calculada según el umbral cae dentro de un período registrado como no laborable (UC-54), el sistema avanza automáticamente al primer día hábil disponible posterior.

Paso 9: Si el cliente no acepta los términos y condiciones, el sistema no habilita el botón de confirmación y el pedido no se registra.

Frecuencia Media

Estabilidad Alta

ID / Nombre UC-14 — Agregar Producto al Carrito

Actores ACT-03 (Cliente)

Objetivos asociados OBJ-06, OBJ-07

Requisitos asociados IRQ-01, IRQ-02, IRQ-12

Descripción El sistema agregará un producto estándar de vidriera al carrito de compras del

cliente autenticado, con la cantidad indicada y el precio unitario vigente al momento de agregarlo. El carrito no reserva stock: la disponibilidad se verifica al agregar y se revalida al momento de pagar (UC-17).

Precondición El cliente se encuentra autenticado en la tienda online y su cuenta está activa. El

producto está activo y tiene stock disponible en vidriera.

Secuencia normal 1. El cliente selecciona un producto estándar del catálogo e indica la cantidad

deseada (por defecto, 1).

## 2. El cliente presiona "Agregar al Carrito".

## 3. El sistema valida los datos ingresados.

## 4. Si el cliente no tiene un carrito activo, el sistema crea uno.

## 5. Si el producto ya está en el carrito, el sistema suma la cantidad al ítem

existente. Si no está, crea un ítem nuevo con el precio unitario vigente.

## 6. El sistema recalcula el subtotal del ítem y el total del carrito, y actualiza el

contador de ítems.

## 7. El sistema muestra el mensaje de confirmación "Producto agregado al carrito"

con acceso directo al carrito.

Validaciones Datos:

- La cantidad debe ser un número entero mayor a cero.

Negocio:

- El producto debe estar activo y pertenecer a la categoría vidriera.
- La cantidad total del producto en el carrito (la ya agregada más la nueva) no

puede superar el stock disponible en vidriera.

Permisos:

- Solo un Cliente autenticado con cuenta activa puede ejecutar este caso de uso.

Postcondición El producto quedó incorporado al carrito activo del cliente con su cantidad y su

precio unitario vigente, y el total del carrito fue recalculado. El stock de vidriera no se modificó.

Excepciones Paso 3: Si la cantidad es menor o igual a cero o no es un número entero, el

sistema bloquea la acción e indica que debe ingresar una cantidad válida.

Paso 3: Si el producto no tiene stock suficiente para la cantidad solicitada, el sistema bloquea la adición y muestra la alerta "Sin stock disponible", indicando las unidades que aún pueden agregarse.

Paso 3: Si el producto fue desactivado mientras el cliente navegaba, el sistema bloquea la acción e informa que el producto ya no está disponible.

Frecuencia Alta

Estabilidad Alta

ID / Nombre UC-15 — Quitar Producto del Carrito

Actores ACT-03 (Cliente)

Objetivos asociados OBJ-06, OBJ-07

Requisitos asociados IRQ-01, IRQ-02, IRQ-12

Descripción El sistema eliminará un producto previamente seleccionado del carrito de

compras del cliente autenticado y recalculará el total del carrito.

Precondición El cliente se encuentra autenticado en la tienda online, tiene un carrito activo y el

producto a eliminar pertenece al carrito.

Secuencia normal 1. El cliente accede al carrito de compras.

## 2. El cliente presiona la opción "Eliminar" junto al ítem que desea quitar.

## 3. El sistema elimina el ítem del carrito.

## 4. El sistema recalcula el total del carrito y actualiza el contador de ítems.

## 5. El sistema muestra la vista actualizada del carrito.

Validaciones Negocio:

- El ítem a quitar debe pertenecer al carrito activo del cliente.

Permisos:

- Solo el Cliente titular del carrito puede quitar productos.

Postcondición El producto fue eliminado del carrito activo y el total fue recalculado. Si el carrito

quedó vacío, cambia a estado sin ítems.

Excepciones Paso 3: Si el ítem ya no existe en el carrito (por ejemplo, por una acción previa en

otra pestaña), el sistema actualiza la vista del carrito e informa que el producto ya había sido quitado.

Frecuencia Media

Estabilidad Alta

ID / Nombre UC-16 — Modificar Cantidad del Carrito

Actores ACT-03 (Cliente)

Objetivos asociados OBJ-06, OBJ-07

Requisitos asociados IRQ-01, IRQ-02, IRQ-12

Descripción El sistema actualizará la cantidad de un producto presente en el carrito de

compras del cliente autenticado, recalculando el subtotal del ítem y el total del carrito.

Precondición El cliente se encuentra autenticado en la tienda online, tiene un carrito activo y el

producto a modificar pertenece al carrito.

Secuencia normal 1. El cliente accede al carrito de compras.

## 2. El cliente modifica la cantidad de unidades de un ítem mediante el campo de

número o los botones +/-.

## 3. El sistema valida la nueva cantidad seleccionada.

## 4. El sistema actualiza la cantidad del ítem en el carrito.

## 5. El sistema recalcula el subtotal del ítem y el total del carrito.

## 6. El sistema muestra los valores actualizados en pantalla.

Validaciones Datos:

- La cantidad debe ser un número entero mayor a cero.

Negocio:

- La nueva cantidad no puede superar el stock disponible en vidriera.

Permisos:

- Solo el Cliente titular del carrito puede modificar cantidades.

Postcondición La cantidad del producto en el carrito activo fue actualizada y el total del carrito

fue recalculado. El stock de vidriera no se modificó.

Excepciones Paso 3: Si la cantidad ingresada es igual a cero, el sistema ejecuta UC-15 (Quitar

Producto del Carrito) previa confirmación del cliente.

Paso 3: Si la cantidad seleccionada supera el stock disponible en vidriera, el sistema bloquea el cambio y muestra la alerta "Sin stock suficiente", indicando la cantidad máxima disponible.

Frecuencia Alta

Estabilidad Alta

ID / Nombre UC-15 — Comprar Productos Estándar Online

Actores ACT-03 (Cliente), ACT-04 (Sistema externo de billetera virtual)

Objetivos asociados OBJ-04, OBJ-06, OBJ-07

Requisitos asociados IRQ-01, IRQ-02, IRQ-05

Descripción El sistema procesa la compra de productos estándar de vidriera seleccionados

por el cliente, gestionando el carrito de compras, el pago inmediato del 100% mediante billetera virtual

Precondición El cliente se encuentra autenticado en la tienda online y los productos

seleccionados tienen stock disponible en vidriera.

Secuencia normal 1. El cliente selecciona un producto estándar del catálogo y presiona "Agregar al

carrito".

## 2. El sistema agrega el producto al carrito y actualiza el subtotal en tiempo real.

## 3. El cliente repite los pasos 1 y 2 hasta completar su selección.

El cliente puede modificar la cantidad o eliminar un ítem del carrito; el

sistema recalcula el subtotal en tiempo real

## 4. El cliente accede al carrito y revisa el resumen: productos, cantidades, precios

unitarios y total.

## 5. El cliente selecciona la hora de retiro presencial dentro del horario comercial

del local: Lunes a Viernes de 08:00 a 12:00 y de 16:00 a 20:00, Sábados de 08:00 a 12:00. 6. El cliente presiona "Proceder al Pago".

## 7. El sistema realiza una llamada externa a la API de la billetera virtual generando

la intención de cobro por el total.

## 8. El sistema redirige al cliente al checkout de la billetera virtual.

## 9. El cliente confirma el pago en la plataforma externa.

## 10. El sistema recibe la confirmación del pago a través de un webhook.

## 11. El sistema registra la compra en estado "Pagado - Pendiente de Retiro",

descuenta las unidades del stock de vidriera y muestra el comprobante digital con la hora de retiro seleccionada.

## 2. El sistema agrega el producto al carrito y actualiza el subtotal en tiempo real.

## 3. El cliente repite los pasos 1 y 2 hasta completar su selección.

a. El cliente puede modificar la cantidad o eliminar un ítem del carrito; el

sistema recalcula el subtotal en tiempo real

## 4. El cliente accede al carrito y revisa el resumen: productos, cantidades, precios

unitarios y total.

## 5. El cliente selecciona la hora de retiro presencial dentro del horario comercial

del local: Lunes a Viernes de 08:00 a 12:00 y de 16:00 a 20:00, Sábados de 08:00 a 12:00. 6. El cliente presiona "Proceder al Pago".

## 7. El sistema realiza una llamada externa a la API de la billetera virtual generando

la intención de cobro por el total.

## 8. El sistema redirige al cliente al checkout de la billetera virtual.

## 9. El cliente confirma el pago en la plataforma externa.

## 10. El sistema recibe la confirmación del pago a través de un webhook

## 11. El sistema registra la compra en estado "Pagado - Pendiente de Retiro",

descuenta las unidades del stock de vidriera y muestra el comprobante digital con la hora de retiro seleccionada.

Postcondición La compra quedó registrada en estado "Pagado - Pendiente de Retiro" y el stock

de vidriera fue decrementado automáticamente.

Excepciones Paso 1: Si el producto no tiene stock suficiente para la cantidad solicitada, el

sistema bloquea la adición y muestra la alerta "Sin stock disponible" junto al producto.

Paso 4: Si entre que el cliente armó el carrito y fue a pagar otro cliente compró las últimas unidades en el mostrador, el sistema alerta "Uno o más productos de tu carrito ya no tienen stock disponible" y bloquea el avance.

Paso 5: Si el cliente selecciona una hora fuera del horario comercial, el sistema bloquea la selección y muestra el horario disponible.

Paso 10: Si el webhook no se recibe en un tiempo razonable, el sistema mantiene la compra en estado pendiente de confirmación y permite reintentar o verificar el estado de la transacción.

Paso 10: Si el pago es rechazado por la billetera virtual, el sistema mantiene el stock intacto y regresa al cliente al carrito con la descripción del error.

Paso 4: Si entre que el cliente armó el carrito y fue a pagar otro cliente compró las últimas unidades en el mostrador, el sistema alerta "Uno o más productos de tu carrito ya no tienen stock disponible" y bloquea el avance.

Paso 5: Si el cliente selecciona una hora fuera del horario comercial, el sistema bloquea la selección y muestra el horario disponible.

Paso 10: Si el pago es rechazado por la billetera virtual, el sistema mantiene el stock intacto y regresa al cliente al carrito con la descripción del error.

Frecuencia Media

Estabilidad Alta

ID / Nombre UC-16 — Pagar mediante Billetera Virtual

Actores ACT-03 (Cliente), ACT-04 (Sistema externo de billetera virtual)

Objetivos asociados OBJ-03, OBJ-07

Requisitos asociados IRQ-04, IRQ-06.

Descripción El sistema conectará la interfaz de SweetVG con los servicios de pago

electrónico externos para procesar el cobro del 50% correspondiente a la seña obligatoria de un pedido personalizado, confirmando automáticamente el pedido al acreditarse el pago.

Precondición El cliente posee una orden activa en estado "Pendiente de Seña" generada por

UC-12 o UC-14.

Secuencia normal 1. El sistema recupera el número de pedido y el monto exacto correspondiente al

50% de la seña calculada previamente.

## 2. El sistema realiza una llamada externa a la API de la billetera virtual para

construir una intención de cobro estructurada.

## 3. El sistema redirige al cliente al checkout electrónico de la billetera virtual.

## 4. El cliente selecciona su método de acreditación y confirma el pago en la

plataforma externa.

## 5. El proveedor financiero externo procesa la transacción y retorna al cliente

hacia la URL de SweetVG.

## 6. El sistema queda a la espera de la confirmación asincrónica del webhook.

## 7. Al confirmarse el pago, el sistema cambia el estado del pedido a 'Señado' y

genera la Orden de Producción incorporándola a la Agenda de Producción (UC-38).

## 8. El sistema notifica internamente al negocio (panel del Administrador) que

ingresó un nuevo pedido en estado 'Señado'.

## 9. El sistema muestra al cliente una pantalla de confirmación con el resumen del

pedido, el monto abonado, la fecha de retiro y el plazo disponible para cancelar según el tipo de pedido, junto con el aviso: "Si cancelás este pedido, la seña abonada no será reintegrada."

## 2. El sistema realiza una llamada externa a la API de la billetera virtual para

construir una intención de cobro estructurada.

## 3. El sistema redirige al cliente al checkout electrónico de la billetera virtual.

## 4. El cliente selecciona su método de acreditación y confirma el pago en la

plataforma externa.

## 5. El proveedor financiero externo procesa la transacción y retorna al cliente

hacia la URL de SweetVG.

## 6. El sistema queda a la espera de la confirmación asincrónica del webhook.

## 7. Al confirmarse el pago, el sistema cambia el estado del pedido a 'Señado',

genera automáticamente la Orden de Producción y la incorpora a la Agenda de Producción

## 8. El sistema notifica internamente al negocio (panel del Administrador) que

ingresó un nuevo pedido en estado 'Señado'.

## 9. El sistema muestra al cliente una pantalla de confirmación con el resumen del

pedido, el monto abonado, la fecha de retiro y el plazo disponible para cancelar según el tipo de pedido.

Postcondición La seña fue acreditada, el pedido cambió al estado 'Señado' y la Orden de

Producción fue generada automáticamente en la Agenda de Producción

Excepciones Paso 4: Si el pago es declinado o cancelado por el cliente, el sistema lo redirige

de regreso a SweetVG manteniendo la orden en estado "Pendiente de Seña" e informando de la falla.

Paso 6: Si el webhook no se recibe en un tiempo razonable, el sistema mantiene el pedido en estado "Pendiente de Seña" y permite al cliente reintentar el pago.

Paso 6: Si el webhook reporta un monto acreditado distinto al monto de seña esperado, el sistema mantiene el pedido en estado 'Pendiente de Seña', no genera Orden de Producción, y genera una alerta interna para revisión manual del Administrador.

Frecuencia Media.

Estabilidad Alta

ID / Nombre UC-17 — Consultar Estado de Pedido Propio

Actores ACT-03 (Cliente).

Objetivos asociados OBJ-02, OBJ-07

Requisitos asociados IRQ-01, IRQ-04.

Descripción El sistema filtrará las órdenes del almacenamiento persistente para mostrar en

pantalla un desglose exclusivo de la evolución de las solicitudes activas de un usuario autenticado.

Precondición El cliente se encuentra autenticado dentro del portal web de la tienda online.

Secuencia normal 1. El cliente accede a la sección "Mis Pedidos" desde el menú de su perfil.

## 2. El sistema consulta la base de datos recuperando todos los pedidos

personalizados y compras estándar vinculados al ID del cliente.

## 3. El sistema renderiza una lista ordenada cronológicamente por fecha de retiro.

## 4. Para cada elemento el sistema detalla: número identificador, tipo (solicitud de

torta, de mesa dulce o de torta con mesa dulce, pedido personalizado o compra estándar), fecha y hora de retiro, monto total (o "A confirmar" mientras la solicitud esté pendiente), monto abonado y estado actual. Según el caso, agrega: a.

Solicitud "Pendiente": "En revisión por el negocio. Respuesta estimada antes del [fecha límite]". b. Solicitud "Vencida": "No pudimos responderla a tiempo" y el botón "Reenviar Solicitud". c. Solicitud "Rechazada": el motivo informado por el negocio. d. Pedido "Pendiente de Seña": el monto de la seña, el tiempo restante para abonarla y el botón "Pagar Seña". e. Pedido "Señado": el plazo de cancelación restante, si corresponde.

## 5. El cliente presiona sobre una tarjeta para expandirla y visualizar el detalle

completo: descripción, ítems solicitados e imágenes de referencia adjuntas.

Postcondición El cliente visualizó el estado actual de sus pedidos y compras vigentes sin

modificar datos del sistema.

Excepciones Paso 2: Si el cliente no registra ninguna orden activa, el sistema muestra el

mensaje: "No tenés pedidos ni compras activas en este momento."

Frecuencia Media

Estabilidad Alta

ID / Nombre UC-18 — Consultar Historial de Compras Propio

Actores ACT-03 (Cliente).

Objetivos asociados OBJ-07, OBJ-09.

Requisitos asociados IRQ-01, IRQ-04, IRQ-05

Descripción El sistema recuperará el registro histórico de todas las transacciones finalizadas

del cliente autenticado, incluyendo pedidos personalizados entregados y compras estándar retiradas.

Precondición El cliente se encuentra autenticado dentro de la plataforma web de la tienda

online.

Secuencia normal 1. El cliente accede a la sección "Historial de Compras" desde su panel web.

## 2. El sistema consulta las bases de datos transaccionales filtrando todas las

compras estándar retiradas y pedidos personalizados con estado "Entregado" vinculados al cliente.

## 3. El sistema despliega un listado ordenado de forma descendente detallando:

fecha, tipo de transacción, resumen de productos y monto total abonado.

## 4. El cliente selecciona una transacción para consultar el desglose completo del

comprobante digital emitido originalmente.

Postcondición El cliente visualizó el detalle de su historial de consumos sin modificar datos del

sistema.

Excepciones Paso 2: Si no existen transacciones finalizadas vinculadas a la cuenta, el sistema

muestra el mensaje: "Todavía no registrás compras finalizadas en tu cuenta."

Frecuencia Baja

Estabilidad Alta

ID / Nombre UC-19 — Cancelar Pedido Personalizado Online

Actores ACT-03 (Cliente)

Objetivos asociados OBJ-02, OBJ-07

Requisitos asociados IRQ-01, IRQ-04

Descripción El sistema permite al cliente cancelar su pedido personalizado dentro del plazo

establecido según el tipo de pedido, siempre que no haya ingresado a producción. El plazo es de 24 horas para tortas, 4 días para mesas dulces y 7 días para pedidos de torta con mesa dulce. La seña abonada no se reintegra en ningún caso: el sistema informa esta condición al cliente antes de confirmar la cancelación. Pasado el plazo o iniciada la producción, la cancelación no está disponible.

Precondición El cliente se encuentra autenticado en la tienda online y posee un pedido en

estado "Señado" que no ha ingresado a producción.

Secuencia normal 1. El cliente accede a la sección "Mis Pedidos" desde su perfil y selecciona

el pedido que desea cancelar.

## 2. El sistema verifica que el pedido esté en estado "Señado", que no haya

ingresado a producción y que el plazo de cancelación sin cargo aún esté vigente según el tipo de pedido: 24 horas para tortas, 4 días para mesas dulces y 7 días para pedidos combinados de torta con mesa dulce.

## 3. El sistema muestra el botón "Cancelar Pedido" junto con el tiempo

restante dentro del plazo de cancelación y el aviso destacado: "Atención: la seña abonada NO será reintegrada si cancelás este pedido."

## 4. El cliente presiona "Cancelar Pedido". El sistema solicita confirmación:

"¿Estás seguro de que querés cancelar este pedido? La seña abonada no será reintegrada. Esta acción no puede deshacerse."

## 5. El cliente confirma la cancelación.

## 6. El sistema cambia el estado del pedido a "Cancelado", retiene la seña

abonada, libera la fecha en la agenda de producción, notifica internamente al negocio y envía al cliente un correo electrónico de confirmación de la cancelación indicando que la seña no fue reintegrada.

Validaciones Datos: - El pedido a cancelar debe existir. Negocio: - El pedido debe pertenecer al cliente que inició sesión. - El pedido debe estar en estado "Señado". Si está "En Producción" o posterior, no se puede cancelar. - El plazo de cancelación no debe haber vencido: 24 horas para solo torta, 4 días para solo mesa dulce, 7 días para torta con mesa dulce, contados desde el registro del pedido. - El cliente debe confirmar expresamente después de ver el aviso de que la seña no se reintegra. Permisos: - Solo el Cliente titular del pedido puede ejecutar este caso de uso.

Postcondición El pedido cambió al estado "Cancelado" de forma permanente, la seña quedó

retenida por el negocio, la fecha quedó liberada en la agenda y se generó una notificación interna para el negocio.

Excepciones Paso 2: Si el plazo de cancelación sin cargo ya venció, el sistema oculta el botón

de cancelación y muestra el mensaje: "El plazo para cancelar este pedido sin cargo ha vencido. Para consultas comunicate directamente con el local." Paso 2: Si el pedido ya se encuentra en estado "En Producción" o posterior, el sistema oculta el botón de cancelación y muestra el mensaje: "Este pedido ya se encuentra en producción y no puede cancelarse."

Frecuencia Baja

Estabilidad Alta

ID / Nombre UC-XX — Reenviar Solicitud de Pedido Online

Actores ACT-03 (Cliente)

Objetivos asociados OBJ-02, OBJ-07

Requisitos asociados IRQ-01, IRQ-04

Descripción Cuando una solicitud pendiente supera el plazo de respuesta configurado, el

sistema la marca como "Vencida", avisa al cliente por correo electrónico y en "Mis

Pedidos", y genera una alerta interna para el Administrador. El cliente puede entonces reenviarla con los mismos datos, sin volver a completar el formulario.

Precondición El cliente está autenticado, su cuenta está activa y tiene una solicitud en estado

"Vencida" que todavía no fue reenviada.

Secuencia normal 1. El cliente accede a "Mis Pedidos" y selecciona la solicitud vencida. El sistema

muestra sus datos y el aviso de que no pudo ser respondida a tiempo.

## 2. El cliente presiona "Reenviar Solicitud".

## 3. El sistema carga los mismos datos en el formulario correspondiente (torta,

mesa dulce o ambas). Verifica que la fecha de retiro siga respetando la anticipación mínima desde hoy y que no caiga en un período no laborable; si ya no sirve, pide al cliente elegir una nueva fecha. Verifica también que los productos de mesa dulce sigan activos y, si alguno fue desactivado, lo quita e informa cuáles.

## 4. (Opcional) El cliente modifica los datos que desee. El sistema aplica las

mismas verificaciones que al enviar la solicitud por primera vez.

## 5. El cliente presiona "Enviar Solicitud".

## 6. El sistema verifica que el cliente no supere el límite de pedidos personalizados

activos configurado.

## 7. El sistema registra una nueva solicitud en estado "Pendiente", con la fecha y

hora de envío y una nueva fecha límite de respuesta, y la vincula con la solicitud vencida, que queda cerrada. Avisa internamente al negocio.

## 8. El sistema muestra la confirmación con el número de seguimiento y el tiempo

aproximado de respuesta.

Postcondición Existe una nueva solicitud "Pendiente" vinculada a la vencida, que ya no puede

reenviarse otra vez. La nueva solicitud entra en la bandeja de solicitudes pendientes del negocio.

Excepciones Paso 1: Si la solicitud ya fue reenviada, el sistema no muestra el botón e informa

que ya existe una nueva solicitud, con acceso a ella.

Paso 3: Si no hay ninguna fecha disponible que cumpla la anticipación mínima, el sistema no permite continuar hasta que el cliente elija una fecha válida.

Paso 3: Si las imágenes de referencia ya no están disponibles, el sistema avisa y permite volver a adjuntarlas.

Paso 4: Si algún dato modificado no pasa las verificaciones del formulario, el sistema bloquea el envío e indica el campo a corregir.

Paso 6: Si el cliente alcanzó el límite de pedidos personalizados activos, el sistema bloquea el envío e informa que debe esperar a que se resuelva alguno de sus pedidos o solicitudes vigentes.

Paso 6: Si, al quitar productos desactivados, la solicitud quedó sin ningún producto, el sistema bloquea el envío e informa que debe agregar al menos uno.

Frecuencia Baja

Estabilidad Alta

Gestión de Clientes

ID / Nombre UC-22 — Registrar Cliente

Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado).

Objetivos asociados OBJ-09

Requisitos asociados IRQ-01.

Descripción El sistema almacenará un nuevo perfil de cliente en la base de datos de forma

presencial, operado por el personal del negocio. Este UC es exclusivo del registro interno y no aplica al autorregistro online (UC-03) ni al registro automático por Google (UC-02).

Precondición El operador se encuentra autenticado en el sistema y el cliente no posee un

registro previo en la base de datos.

Secuencia normal 1. El operador accede al módulo de clientes y selecciona la opción "Registrar

Nuevo Cliente".

## 2. El sistema despliega el formulario de captura de datos en pantalla.

## 3. El operador completa los campos requeridos: nombre, apellido y número de

teléfono celular.

## 4. (Opcional) El operador ingresa la dirección de correo electrónico provista por el

cliente.

## 5. (Opcional) El operador ingresa una nota interna sobre el cliente (por ejemplo:

"alérgico a nueces", "cliente VIP").

## 6. El operador presiona el botón "Confirmar Registro".

## 7. El sistema valida que el número de teléfono (y el correo electrónico si fue

cargado) no existan previamente en la base de datos.

## 8. El sistema guarda el registro de forma persistente en estado activo y asigna la

fecha del día como fecha de alta.

Postcondición El perfil del cliente quedó almacenado de manera persistente con estado activo y

disponible para ser asociado a transacciones comerciales.

Excepciones Paso 7: Si el número de teléfono o el correo electrónico ya se encuentran

asignados a otra cuenta existente, el sistema interrumpe la inserción y emite una alerta indicando la duplicidad de los datos.

Frecuencia Alta

Estabilidad Alta

ID / Nombre UC-21 — Buscar Cliente

Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado).

Objetivos asociados OBJ-02, OBJ-06, OBJ-09.

Requisitos asociados IRQ-01.

Descripción El sistema filtra de forma dinámica la base de datos de clientes registrados para

localizar un perfil específico a partir del número de teléfono o nombre ingresado por el operador. Actúa como precondición obligatoria para consultar, modificar, dar de baja o revisar el historial de un cliente.

Precondición El operador se encuentra autenticado en el sistema y posicionado en un módulo

que requiera la localización de un cliente.

Secuencia normal 1. El operador se posiciona sobre el campo de búsqueda de clientes.

## 2. Escribe el número de teléfono o el nombre del cliente que desea localizar.

## 3. El sistema realiza una consulta en tiempo real sobre la base de datos de

clientes activos e inactivos.

## 4. El sistema despliega en pantalla un listado con las coincidencias encontradas

detallando nombre, teléfono, correo electrónico y estado de la cuenta.

## 5. El operador selecciona al cliente correcto de la lista.

## 6. El sistema asocia el perfil seleccionado a la operación en curso y despliega un

resumen rápido de sus datos en pantalla.

Postcondición El cliente buscado quedó localizado y vinculado exitosamente a la operación en

curso. Excepciones Paso 3: Si el criterio introducido no arroja coincidencias, el sistema muestra el botón "Registrar Cliente Nuevo" para habilitar de forma directa la ejecución de UC-19. Frecuencia Alta Estabilidad Alta

ID / Nombre UC-22 — Consultar Ficha de Cliente Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado). Objetivos asociados OBJ-09 Requisitos asociados IRQ-01 Descripción El sistema desplegará de forma organizada la ficha completa de perfil de un

cliente previamente seleccionado, presentando sus datos de contacto, estado de cuenta, fecha de alta y notas internas. Precondición El operador localizó y seleccionó al cliente en la interfaz interna del sistema mediante la ejecución previa del UC-21 (Buscar Cliente). Secuencia normal 1. El operador presiona la opción "Ver Ficha" sobre el cliente seleccionado.

## 2. El sistema recupera de la base de datos la totalidad de la información del

perfil del cliente.

## 3. El sistema renderiza en pantalla la ficha desglosada: nombre, apellido,

teléfono celular, correo electrónico, fecha de alta, estado de la cuenta (Activo/Inactivo) y notas internas guardadas.

## 4. El sistema habilita los botones de acción para la ejecución de casos de uso

derivados: "Editar Datos" (UC-23), "Dar de Baja" (UC-24) y "Ver Historial Completo" (UC-25). Postcondición El operador visualizó la ficha completa del cliente sin alterar los datos del sistema. Excepciones - Frecuencia Media Estabilidad Alta

ID / Nombre UC-23 — Modificar Datos de Cliente Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado) Objetivos asociados OBJ-09. Requisitos asociados IRQ-01. Descripción El sistema actualizará los datos de contacto y las notas internas de un cliente

previamente seleccionado, garantizando la unicidad de teléfono y correo electrónico en la base de datos.

Precondición El operador localizó y seleccionó al cliente mediante UC-21 y se encuentra

visualizando su ficha (UC-22).

Secuencia normal 1. El operador presiona la opción "Editar Datos" desde la ficha del cliente.

## 2. El sistema habilita los campos modificables del perfil.

## 3. El operador actualiza los datos necesarios: nombre, apellido, teléfono, correo

electrónico o notas internas.

## 4. El operador presiona el botón "Guardar Cambios".

## 5. El sistema valida que el teléfono y el correo electrónico modificados no

pertenezcan a otro cliente registrado.

## 6. El sistema actualiza los datos de forma persistente en la base de datos.

Postcondición Los datos del cliente quedaron actualizados de forma permanente en el sistema.

Excepciones Paso 5: Si el teléfono o correo electrónico modificados ya pertenecen a otro

cliente registrado, el sistema bloquea la actualización y emite un mensaje de error explicativo.

Frecuencia Muy Baja

Estabilidad Alta

ID / Nombre UC-24 — Dar de Baja Cliente

Actores ACT-01 (Dueña / Administrador)

Objetivos asociados OBJ-09.

Requisitos asociados IRQ-01

Descripción El sistema modificará el estado operativo de un cliente a inactivo, bloqueando su

acceso a la tienda online y su selección en el POS, conservando de manera inmutable sus registros históricos por razones de integridad financiera.

Precondición El administrador localizó y seleccionó al cliente mediante UC-21 (Buscar Cliente)

y se encuentra visualizando su ficha mediante UC-22 (Consultar Ficha de Cliente). El cliente se encuentra en estado activo.

Secuencia normal 1. El administrador presiona el botón "Dar de Baja" desde la ficha del cliente.

## 2. El sistema comprueba que el cliente no posea pedidos personalizados activos

en estado "Señado", "En Producción" o "Listo para Entrega".

## 3. El sistema despliega una ventana emergente solicitando confirmación de la

baja lógica.

## 4. El administrador presiona "Confirmar Baja".

## 5. El sistema cambia el estado del cliente a "Inactivo" de forma permanente en la

base de datos.

Postcondición El estado del cliente cambió a inactivo, bloqueando su acceso web y su selección

en el POS. Sus registros históricos permanecen intactos.

Excepciones Paso 2: Si el cliente posee pedidos activos pendientes, el sistema bloquea la baja

e informa: "El cliente posee pedidos activos. Deben resolverse o cancelarse antes de proceder con la baja."

Frecuencia Muy Baja

Estabilidad Alta

ID / Nombre UC-25 — Consultar Historial de Cliente

Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado)

Objetivos asociados OBJ-09

Requisitos asociados IRQ-01, IRQ-04, IRQ-05

Descripción El sistema compilará la totalidad de las operaciones comerciales asociadas a un

cliente específico, desplegando una vista cronológica de sus compras de vidriera, pedidos personalizados y compras estándar online. Este UC es la vista interna del operador; la vista equivalente del cliente desde la tienda online es UC-17.

Precondición El operador localizó y seleccionó al cliente mediante UC-21 y se encuentra

visualizando su ficha (UC-22).

Secuencia normal 1. El operador selecciona la opción "Ver Historial Completo" desde la ficha del

cliente.

## 2. El sistema realiza una consulta cruzada en las bases de datos de ventas de

vidriera, compras estándar online y pedidos personalizados vinculados al cliente.

## 3. El sistema ordena la información de manera cronológica descendente y la

renderiza en pantalla.

## 4. Para cada elemento del historial el sistema expone: fecha, tipo de transacción

(venta en vidriera / compra estándar online / pedido personalizado), descripción de productos y monto final.

## 5. El operador puede seleccionar una transacción para ver su desglose completo.

Postcondición El operador visualizó el resumen comercial histórico del cliente en pantalla sin

modificar datos del sistema.

Excepciones Paso 2: Si el cliente no registra transacciones previas, el sistema muestra el

mensaje: "El cliente seleccionado no registra transacciones en el historial.

Frecuencia Baja

Estabilidad Alta

Gestión de Punto de Venta

ID / Nombre UC-26 — Registrar Venta en Vidriera (POS)

Actores ACT-01 (Administrador) / ACT-02 (Empleado)

Objetivos asociados OBJ-06.

Requisitos asociados IRQ-01, IRQ-02, IRQ-04, IRQ-05.

Descripción El sistema registrará de forma inmediata las ventas directas de mostrador,

calculando subtotales, registrando el medio de pago utilizado y, de forma opcional, el cliente que realizó la compra, antes de actualizar las existencias físicas. El sistema no procesa el pago: el operador recibe el dinero por fuera del sistema (efectivo o transferencia) y el sistema deja asentada la venta. Si el cliente no está registrado o no desea registrarse, la venta se registra como "Consumidor final".

Precondición El operador se encuentra autenticado en el módulo POS. Los productos

seleccionados cuentan con existencias en el stock de vidriera.

Secuencia normal 1. El operador selecciona desde la pantalla del POS los productos de vidriera y

las cantidades que el cliente desea llevar.

## 2. El sistema calcula y muestra el subtotal de la venta en tiempo real.

## 3. (Opcional) Si el cliente está registrado y quiere que la compra quede en su

historial, el operador ejecuta UC- Buscar Cliente y lo selecciona. Si el cliente no está registrado, el operador puede registrarlo en ese momento con Registrar Cliente. Si el cliente no desea registrarse, el operador omite este paso y la venta queda como "Consumidor final".

## 4. El operador indica el medio de pago con el que el cliente abonó:

a. Efectivo: el operador ingresa el monto recibido. El sistema calcula y muestra el vuelto en pantalla.

b. Transferencia bancaria o QR: el operador verifica por sus propios medios que el pago fue recibido e ingresa, de forma opcional, el número de operación o referencia del comprobante.

## 5. El operador presiona "Confirmar y Finalizar Venta".

## 6. El sistema valida los datos de la venta.

## 7. El sistema registra la venta de forma inmutable en la base de datos, con el

medio de pago, el cliente (si fue indicado) y el usuario que la procesó, decrementa automáticamente las unidades del stock de vidriera y emite el comprobante digital en pantalla.

Validaciones Datos:

- Debe haber al menos un producto en la venta.
- La cantidad de cada producto debe ser un número entero mayor a cero.
- El medio de pago es obligatorio.
- Si el medio de pago es efectivo, el monto recibido es obligatorio y debe ser un

número mayor a cero.

Negocio:

- La cantidad de cada producto no puede superar el stock disponible en vidriera
- Solo pueden venderse productos activos de la categoría vidriera.
- En efectivo, el monto recibido debe ser igual o mayor al total de la venta.
- Si se asocia un cliente, debe estar en estado activo.

Postcondición La venta quedó asentada de forma permanente, asociada al cliente indicado o

como "Consumidor final", el stock de vidriera fue decrementado y el importe ingresó al balance de caja del día discriminado por medio de pago.

Excepciones Paso 1: Si la cantidad solicitada supera las existencias reales en vidriera, el

sistema bloquea la adición del ítem y emite una alerta visual de falta de stock.

Paso 1: Si el producto seleccionado está inactivo, el sistema bloquea la adición e informa que ya no está disponible para la venta.

Paso 3: Si el cliente seleccionado está en estado inactivo, el sistema no permite asociarlo e informa que debe elegir otro cliente o continuar como consumidor final.

Paso 4a: Si el monto recibido es menor al total de la venta, el sistema bloquea la confirmación y muestra el importe que falta Paso 6: Si no se indicó el medio de pago, el sistema bloquea la confirmación e indica que debe seleccionarlo.

Paso 6: Si entre la selección y la confirmación el stock de algún producto cambió (por ejemplo, por una compra online reciente) y ya no alcanza, el sistema informa cuáles productos quedaron sin stock suficiente y bloquea la confirmación hasta que se ajusten las cantidades.

Frecuencia Alta

Estabilidad Alta

ID / Nombre UC-27 — Buscar Venta Histórica Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado). Objetivos asociados OBJ-06, OBJ-08. Requisitos asociados IRQ-05. Descripción El sistema filtra el registro consolidado de facturación del mostrador para localizar

una transacción específica en base a la fecha de emisión o al cliente asociado.

Actúa como precondición obligatoria de UC-27 (Anular Venta). Precondición El operador se encuentra autenticado en el sistema y posicionado dentro del módulo de arqueo o historial del POS.

Secuencia normal 1. El operador abre el detalle de la venta localizada mediante UC-26 y presiona

el botón "Anular Transacción".

## 2. El sistema despliega un cuadro de diálogo solicitando confirmación de la

anulación.

## 3. El operador confirma presionando "Aceptar Anulación".

## 4. El sistema cambia el estado de la venta a "Anulada".

## 5. El sistema lee el desglose de productos de esa venta y reincorpora

automáticamente las cantidades al stock de vidriera.

## 6. El sistema descuenta el valor de la venta del total acumulado de ingresos del

día.

Postcondición La venta histórica buscada quedó localizada y expuesta en pantalla para su

revisión o anulación. Excepciones Paso 1: Si la venta seleccionada ya se encuentra en estado "Anulada", el sistema deshabilita el botón de acción para impedir duplicaciones.

Paso 1: Si la venta seleccionada pertenece a un día cuyo cierre de caja ya fue registrado, el sistema bloquea la operación e informa: "Esta transacción pertenece a un cierre de caja ya realizado. Para reversarla, comuníquese con el administrador." Frecuencia Media Estabilidad Alta

ID / Nombre UC-28 — Anular Venta Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado). Objetivos asociados OBJ-04, OBJ-06. Requisitos asociados IRQ-05. Descripción El sistema cancelará una transacción de mostrador errónea de forma lógica,

restituyendo automáticamente los productos al stock de vidriera y modificando el estado del comprobante para desvincularlo de los ingresos reales del día. Precondición El operador localizó y seleccionó la venta a revertir mediante UC-27 y la misma se encuentra en estado vigente. Secuencia normal 1. El operador abre el detalle de la venta localizada y presiona el botón "Anular Transacción".

## 2. El sistema despliega un cuadro de diálogo requiriendo confirmación de la

baja.

## 3. El operador confirma presionando "Aceptar Anulación".

## 4. El sistema cambia el estado de la venta a "Anulada".

## 5. El sistema lee el desglose de productos de esa venta y reincorpora

automáticamente las cantidades al stock de vidriera.

## 6. El sistema descuenta el valor de la venta del total acumulado de ingresos del

día.

Postcondición La venta cambió al estado "Anulada" y las existencias físicas de vidriera

quedaron restablecidas automáticamente.

Excepciones Paso 1: Si la venta seleccionada ya se encuentra en estado "Anulada", el sistema

deshabilita el botón de acción para impedir duplicaciones.

Frecuencia Baja

Estabilidad Alta

ID / Nombre UC-29 — Registrar Cobro de Seña o Saldo Final Presencial

Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado)

Objetivos asociados OBJ-03, OBJ-06

Requisitos asociados IRQ-04, IRQ-05, IRQ-06

Descripción El sistema asentará los flujos de dinero físico o electrónico recibidos en el

mostrador vinculados a un pedido personalizado, actualizando el saldo de la orden y automatizando los cambios de estado correspondientes.

Precondición El operador localizó el pedido mediante (Buscar Pedido) y este registra saldos

pendientes de pago.

Secuencia normal 1. El operador abre la orden y selecciona la opción "Registrar Cobro".

## 2. El sistema muestra el estado actual del pago de la orden: precio total, monto

ya abonado y saldo remanente pendiente.

## 3. El operador selecciona el método de cobro:

a. Efectivo: El operador ingresa el monto recibido y presiona "Confirmar".

b. Transferencia bancaria o QR estático: El cliente presenta el comprobante. El operador ejecuta UC - Confirmar Pago Digital. Al confirmarse, avanza al paso 4.

## 4. El sistema calcula el nuevo saldo de la orden y actualiza su estado de pago:

a. Si se cobró la seña del 50%: el estado de pago pasa a "Señado".

b. Si se cobró el 100% del saldo final: el estado de pago pasa a "Pagado Completo". El estado de la orden permanece en su estado operativo actual hasta que el operador confirme la entrega física.

## 5. El sistema actualiza el historial financiero de la orden y emite el recibo digital

en pantalla.

Postcondición El ingreso de dinero quedó asentado en el historial de pagos y el estado

financiero del pedido fue actualizado automáticamente

Excepciones Paso 3: Si el monto ingresado supera el saldo total remanente, el sistema

bloquea el registro y muestra la alerta: "El monto ingresado supera el saldo pendiente del pedido." Paso 3: Si el monto ingresado es inferior al saldo total remanente, el sistema bloquea el registro y muestra la alerta: "El monto ingresado no cubre el saldo pendiente del pedido."

Paso 3: Si el comprobante presentado no coincide con el monto requerido, el sistema no avanza y mantiene la orden en estado pendiente de cobro hasta que el cliente regularice el pago.

Frecuencia Media

Estabilidad Alta

ID / Nombre UC-30 — Generar Cierre de Caja Diario

Actores ACT-01 (Dueña / Administrador)

Objetivos asociados OBJ-06, OBJ-08

Requisitos asociados IRQ-05, IRQ-06

Descripción El sistema compilará y presentará el resumen financiero completo del día,

consolidando las ventas de vidriera, cobros de señas y saldos de pedidos personalizados, discriminados por medio de pago, para que el Administrador valide y cierre la caja.

Precondición El administrador se encuentra autenticado en el sistema. Existen transacciones

registradas en el día en curso.

Secuencia normal 1. El administrador accede a la sección "Cierre de Caja" desde el panel de

administración.

## 2. El sistema consolida automáticamente todas las transacciones registradas

en el día: ventas de vidriera, cobros de señas presenciales y cobros de saldos finales de pedidos.

## 3. El sistema presenta el resumen discriminado por medio de pago: total

cobrado en efectivo, total por transferencia bancaria, total por QR y billetera virtual, total de descuentos aplicados y total general del día.

## 4. El administrador revisa los totales y presiona "Confirmar Cierre de Caja".

## 5. El sistema registra el cierre de caja del día de forma inmutable con fecha,

hora y nombre del administrador que lo ejecutó.

## 6. El sistema genera el comprobante digital del cierre, disponible para exportar

en PDF.

Postcondición El cierre de caja del día quedó registrado de forma inmutable en el sistema y el

comprobante digital fue generado.

Excepciones Paso 1: Si ya existe un cierre de caja registrado para el día en curso, el sistema

muestra el resumen del cierre existente en modo solo lectura e informa: "El cierre de caja de hoy ya fue registrado." Paso 2: Si no existen transacciones registradas en el día, el sistema informa: "No se registraron movimientos en el día de hoy" y permite generar igualmente un cierre en cero.

Paso 5: Las transacciones registradas con posterioridad a la confirmación del cierre quedan asignadas automáticamente al día siguiente y no se incorporan al cierre ya cerrado.

Frecuencia Alta

Estabilidad Alta

Gestión de Pedidos y Producción

ID / Nombre UC-31 — Registrar Pedido Personalizado Presencial

Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado)

Objetivos asociados OBJ-01, OBJ-02, OBJ-03

Requisitos asociados IRQ-01, IRQ-02, IRQ-04

Descripción El sistema registrará un pedido personalizado tomado de forma presencial en el

local, abarcando los tres tipos posibles: solo torta, solo mesa dulce o torta con mesa dulce. El empleado completa el formulario estructurado junto al cliente, el sistema valida el umbral mínimo de anticipación según el tipo de pedido, calcula el monto total y la seña obligatoria. El pedido solo se guarda si la seña es cobrada en el mismo acto mediante UC-29 (Registrar Cobro de Seña o Saldo Final Presencial). Si el cliente no paga, el formulario se descarta y el pedido no se registra.

Precondición El operador se encuentra autenticado en el sistema y localizó al cliente mediante

UC-21 (Buscar Cliente).

Secuencia normal 1. El operador accede al módulo de pedidos y selecciona "Nuevo Pedido

Presencial".

## 2. El sistema vincula automáticamente el perfil del cliente localizado en la

precondición.

## 3. El operador selecciona el tipo de pedido: Solo torta, Solo mesa dulce o Torta

con mesa dulce.

## 4. Si el pedido incluye torta, el operador completa:

a. Cubierta: Crema o Pasta de Azúcar. El sistema recupera el precio por kg vigente desde el catálogo de productos (IRQ-02).

b. Forma: Redonda, Cuadrada, Ovalada, Corazón, Mariposa, Estrella u Otra. Si elige "Otra" completa el campo de texto libre.

c. Cantidad de pisos: entre 1 y 5.

d. Por cada piso: tamaño según la forma (el sistema calcula y muestra las porciones estimadas), peso en kg (mínimo 1 kg por piso), sabor de la masa (Marmolado, Chocolate, Café, Vainilla, Limón u Otro → texto libre) y relleno (del catálogo u Otro → texto libre sin impacto en costeo).

## 5. Si el pedido incluye mesa dulce, el operador completa:

a. Selección de ítems del catálogo (cupcakes, galletitas, pop cake, bocaditos, shots, brigadeiros) con sus cantidades (mínimo 6 unidades por ítem).

b. El sistema actualiza el subtotal de mesa dulce en tiempo real.

## 6. El operador completa los campos comunes: temática y decoración (texto libre),

dedicatoria (texto libre).

## 7. El operador selecciona la fecha y hora de retiro acordada con el cliente.

## 8. El sistema valida el umbral mínimo de anticipación según el tipo de pedido:

a. Solo torta: mínimo 4 días corridos desde la fecha actual.

b. Solo mesa dulce: mínimo 30 días corridos desde la fecha actual.

c. Torta con mesa dulce: mínimo 60 días corridos desde la fecha actual.

## 9. El sistema calcula el peso total (suma de kg por piso si incluye torta), el

subtotal de mesa dulce (si aplica), el monto total del pedido y la seña obligatoria (50% del total).

## 10. El sistema muestra el resumen completo del pedido al operador: tipo de

pedido, detalle de ítems, monto total y monto de seña a cobrar.

## 11. El operador informa al cliente el monto de la seña y que la seña no se

reintegra en caso de cancelación, y consulta el método de pago.

## 12. Al confirmarse el cobro de la seña mediante UC - Registrar Cobro de Seña o

Saldo Final Presencial), el sistema guarda el pedido de forma persistente en estado "Señado" y genera automáticamente la Orden de Producción incorporándola a la Agenda de Producción.

Postcondición El pedido personalizado quedó registrado de forma persistente en estado

"Señado", la seña fue asentada en el historial de pagos y la Orden de Producción fue generada automáticamente en la Agenda de Producción.

Excepciones Paso 4b: Si el operador elige "Otra" forma y deja el campo de texto libre vacío, el

sistema bloquea el avance e indica que debe especificar la forma.

Paso 4d: Si el peso ingresado para algún piso es menor a 1 kg, el sistema emite la alerta: "El peso mínimo por piso es de 1 kg." Paso 4d: Si el operador elige "Otro" relleno y deja el campo de texto libre vacío, el sistema bloquea el avance e indica que debe describir el relleno deseado.

Paso 5a: Si la cantidad ingresada para algún ítem de mesa dulce es menor a 6 unidades, el sistema emite la alerta: "La cantidad mínima por producto es de 6 unidades." Paso 9: Si la fecha seleccionada no cumple el umbral mínimo de anticipación, el sistema bloquea el avance y muestra el mensaje: "La fecha seleccionada no cumple con el tiempo mínimo de anticipación requerido para este tipo de pedido" indicando la próxima fecha disponible.

Paso 9: Si la fecha mínima calculada según el umbral cae dentro de un período registrado como no laborable (UC Registrar Período No Laborable)), el sistema bloquea esa fecha y sugiere el primer día hábil disponible posterior.

Paso 12: Si el cliente decide no pagar la seña en el momento, el operador descarta el formulario presionando "Cancelar". El sistema no guarda ningún dato del pedido.

Frecuencia Media

Estabilidad Alta

ID / Nombre UC-33 — Confirmar Solicitud de Pedido Online

Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado)

Objetivos asociados OBJ-01, OBJ-02, OBJ-03, OBJ-07

Requisitos asociados IRQ-01, IRQ-04, IRQ-07

Descripción El personal del negocio revisa una solicitud de pedido personalizado enviada

desde la tienda online y la confirma. Si incluye torta, estima el costo (diseño, insumos especiales y horas de mano de obra) y el sistema calcula el precio total.

Al confirmar, se crea el pedido pendiente de seña y se informa al cliente el monto y el plazo para abonarla. Si la solicitud no puede aceptarse, se rechaza con el caso de uso Rechazar Solicitud de Pedido Online.

Precondición El operador está autenticado. Existe una solicitud en estado "Pendiente", dentro

del plazo de respuesta, y la cuenta del cliente está activa.

Secuencia normal 1. El operador accede a "Solicitudes Pendientes". El sistema lista las solicitudes

pendientes y vigentes, ordenadas por fecha de envío, con el cliente, el tipo de pedido, la fecha de retiro solicitada y el tiempo que queda para responder.

## 2. El operador selecciona una solicitud. El sistema verifica que siga pendiente, es

decir, que ningún otro operador la haya procesado, y muestra el detalle completo:

cliente, tipo de pedido, cubierta, pisos (forma, tamaño, peso, sabor y relleno), mesa dulce, temática, dedicatoria, imágenes de referencia, fecha y hora de retiro y precio base estimado.

## 3. El operador revisa si puede realizar el pedido tal como fue solicitado y presiona

"Confirmar Solicitud".

## 4. El sistema verifica que la fecha de retiro respete la anticipación mínima

contada desde hoy (4 días corridos para solo torta, 30 para solo mesa dulce y 60 para torta con mesa dulce), que no caiga en un período no laborable y que los productos de mesa dulce sigan activos.

## 5. Si el pedido incluye torta, el operador completa la estimación: costo de diseño,

insumos especiales (con descripción y monto) y horas de mano de obra. El sistema verifica que los montos no sean negativos, que haya descripción cuando se informa un monto de insumos y que las horas sean mayores a cero. Luego calcula la mano de obra multiplicando las horas por el valor por hora configurado.

## 6. El sistema calcula y muestra el subtotal de la estimación, el precio total, la

seña (50%) y el saldo. Si el pedido es solo mesa dulce, no hay estimación y el total surge del catálogo.

## 7. (Opcional) El operador escribe una nota para el cliente, de hasta 500

caracteres.

## 8. El operador presiona "Confirmar y Avisar al Cliente".

## 9. El sistema crea el pedido en estado "Pendiente de Seña" con los datos de la

solicitud sin cambios, la estimación, el precio total y la seña. Marca la solicitud como "Confirmada" con el usuario y la fecha y hora, y fija 48 horas para abonar la seña.

## 10. El sistema avisa al cliente por correo electrónico y en "Mis Pedidos": precio

total, monto de la seña, fecha límite de pago, la nota del negocio (si la hubo) y el aviso "La seña no se reintegra en caso de cancelación". Habilita el botón "Pagar Seña".

Postcondición La solicitud quedó "Confirmada" y se creó el pedido "Pendiente de Seña" con su

estimación, precio total y fecha límite de pago. El cliente fue avisado. La Orden de Producción se genera recién cuando se acredita la seña.

Excepciones Paso 2: Si otro operador ya procesó la solicitud, el sistema actualiza la bandeja e

informa que ya fue procesada.

Paso 2: Si venció el plazo de respuesta, el sistema no permite confirmarla. El cliente ya fue informado y puede reenviarla.

Paso 4: Si la fecha no respeta la anticipación mínima o cae en un período no laborable, el sistema bloquea la confirmación e informa el motivo. El operador debe rechazar la solicitud para que el cliente envíe una nueva con otra fecha.

Paso 4: Si algún producto de mesa dulce fue desactivado, el sistema bloquea la confirmación e informa cuál es. El operador debe rechazar la solicitud.

Paso 5: Si algún dato de la estimación está vacío, es negativo o es inválido, el sistema bloquea la confirmación e indica el campo a corregir.

Paso 10: Si falla el envío del correo, el pedido queda confirmado y visible para el cliente en "Mis Pedidos", y el sistema genera una alerta interna para que el operador lo contacte por teléfono.

Frecuencia Media

Estabilidad Alta

ID / Nombre UC-37 — Rechazar Solicitud de Pedido Online

Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado).

Objetivos asociados OBJ-02, OBJ-07.

Requisitos asociados IRQ-04.

Descripción El personal del negocio rechaza una solicitud de pedido enviada desde la tienda

online, indicando el motivo, y el sistema se lo informa al cliente para que pueda enviar una nueva. Como todavía no se pidió la seña, el rechazo no implica cobros ni reintegros.

Precondición El operador está autenticado. Existe una solicitud en estado "Pendiente" y dentro

del plazo de respuesta.

Secuencia normal 1. El operador abre una solicitud desde "Solicitudes Pendientes" y presiona

"Rechazar Solicitud".

## 2. El sistema verifica que la solicitud siga pendiente, es decir, que ningún otro

operador la haya procesado, y muestra el formulario de rechazo con los motivos posibles: "Fecha no disponible", "Diseño o ingredientes no realizables", "Datos insuficientes o inconsistentes" y "Otro".

## 3. El operador elige un motivo y escribe un mensaje para el cliente, de hasta 500

caracteres. El mensaje es obligatorio si el motivo es "Otro".

## 4. El operador presiona "Confirmar Rechazo". El sistema verifica que se haya

elegido un motivo y, si corresponde, que el mensaje no esté vacío, y pide una última confirmación: "¿Rechazar la solicitud? Se le avisará al cliente. Esta acción no puede deshacerse." 5. El operador confirma.

## 6. El sistema marca la solicitud como "Rechazada" y registra el motivo, el

mensaje, la fecha y hora y el usuario.

## 7. El sistema avisa al cliente por correo electrónico y en "Mis Pedidos", con el

motivo y el mensaje del negocio, e invita a enviar una nueva solicitud.

Postcondición La solicitud quedó "Rechazada" de forma permanente, con su motivo, fecha y

usuario, y el cliente fue avisado. No se generó pedido ni orden de producción, y no hubo cobro ni reintegro.

Excepciones Paso 2: Si otro operador ya procesó la solicitud, el sistema actualiza la bandeja e

informa que ya fue procesada.

Paso 2: Si venció el plazo de respuesta, el sistema no permite rechazarla, porque ya figura como vencida y el cliente puede reenviarla.

Paso 4: Si no se eligió un motivo, o el motivo es "Otro" y el mensaje está vacío, el sistema bloquea el rechazo e indica qué falta completar.

Paso 7: Si falla el envío del correo, la solicitud queda rechazada y visible para el cliente en "Mis Pedidos", y el sistema genera una alerta interna para que el operador lo contacte

Frecuencia Alta

Estabilidad Alta

ID / Nombre UC-33 — Buscar Pedido

Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado).

Objetivos asociados OBJ-02.

Requisitos asociados IRQ-04.

Descripción El sistema buscará en el registro unificado de órdenes para localizar un pedido

personalizado o una reserva estándar específica utilizando filtros de búsqueda.

Precondición El operador se encuentra autenticado en el sistema.

Secuencia normal 1. El operador ingresa al módulo de gestión de órdenes y pedidos.

## 2. Introduce en el campo de búsqueda el identificador numérico de la orden

o el nombre/teléfono del cliente asociado.

## 3. (Opcional) El operador filtra los resultados por estado del pedido

(Pendiente de Seña, Señado, En Producción, Listo para Entrega, Entregado, Cancelado) o por rango de fechas de retiro.

## 4. El sistema procesa la consulta y despliega las coincidencias encontradas

en pantalla.

## 5. El operador selecciona la orden correcta de la lista para abrir su panel de

operaciones.

Postcondición El pedido buscado quedó localizado y seleccionado en pantalla, habilitando la

ejecución de acciones dependientes.

Excepciones Paso 4: Si el sistema no halla registros que coincidan con los parámetros

introducidos, muestra en pantalla el texto informativo "No se encontraron pedidos activos o históricos bajo esos criterios".

Frecuencia Alta

Estabilidad Alta

ID / Nombre UC-34 — Consultar Agenda de Pedidos

Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado)

Objetivos asociados OBJ-02

Requisitos asociados IRQ-04

Descripción Esta vista está orientada al personal de salón/mostrador (Administrador o

Empleado) para el seguimiento comercial y de cobros de los pedidos activos: estado de pago, datos de contacto del cliente, saldo pendiente y fecha de retiro.

Es complementaria a UC-Consultar Agenda de Producción, que ofrece la vista de planificación de cocina (fechas de inicio de elaboración, días no laborables, carga semanal). Ambas consultan el mismo conjunto de pedidos activos, pero priorizan información distinta según la necesidad operativa de cada rol.

Precondición El operador se encuentra autenticado en el sistema.

Secuencia normal 1. El operador accede a la sección "Agenda de Pedidos" desde el módulo de

pedidos.

## 2. El sistema consulta la base de datos recuperando todos los pedidos en estado

"Señado", "En Producción" o "Listo para Entrega".

## 3. El sistema renderiza la agenda ordenada cronológicamente por fecha de retiro

mostrando para cada pedido: número de orden, nombre del cliente, teléfono de contacto, tipo de pedido (solo torta / solo mesa dulce / torta con mesa dulce), fecha y hora de retiro, estado actual del pedido y estado de pago.

## 4. El operador puede aplicar filtros rápidos por: estado del pedido, tipo de pedido

o rango de fechas.

## 5. El operador selecciona un pedido de la lista para acceder directamente a su

detalle completo mediante UC-35 (Consultar Detalle de Pedido).5. El operador

selecciona un pedido de la lista para acceder directamente a su detalle completo mediante UC-35 (Consultar Detalle de Pedido).

Postcondición El operador visualizó el panorama completo de pedidos activos sin modificar

datos del sistema.

Excepciones Paso 2: Si no existen pedidos activos en el sistema, la pantalla muestra el

mensaje: "No hay pedidos activos en este momento."

Frecuencia Alta

Estabilidad Alta

ID / Nombre UC-34 — Consultar Detalle de Pedido

Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado).

Objetivos asociados OBJ-02.

Requisitos asociados IRQ-04.

Descripción El sistema presentará en pantalla de forma desglosada la totalidad de los datos

comerciales, técnicos, de pago e imágenes asociadas a un pedido previamente localizado, incluyendo el detalle completo según el tipo de pedido (torta, mesa dulce o ambos).

Precondición El operador localizó y seleccionó una orden activa o histórica mediante Buscar

Pedido.

Secuencia normal 1. El operador presiona "Ver Detalle Completo" sobre el pedido seleccionado.

## 2. El sistema recupera del almacenamiento persistente toda la información del

pedido.

## 3. El sistema renderiza la pantalla dividida en bloques informativos:

a. Bloque del Cliente: nombre, apellido y teléfono de contacto.

b. Bloque Comercial: tipo de pedido (solo torta / solo mesa dulce / torta con mesa dulce), canal de origen (presencial u online), precio total, monto de seña abonado y saldo pendiente.

c. Bloque de Torta (si aplica): cubierta, forma, cantidad de pisos y por cada piso: tamaño, peso en kg, porciones estimadas, sabor y relleno.

d. Bloque de Mesa Dulce (si aplica): listado de ítems con cantidades y subtotal por ítem.

e. Bloque de Diseño: temática, dedicatoria y carrusel interactivo con las imágenes de referencia adjuntas.

f. Bloque de Control: fecha y hora de retiro acordada, historial de estados del pedido, estado actual del pago y plazo de cancelación disponible (si aplica según tipo y canal).

Postcondición El operador visualizó la información pormenorizada del pedido sin alterar ningún

dato almacenado.

Excepciones -

Frecuencia Media

Estabilidad Alta

ID / Nombre UC-35 — Modificar Pedido

Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado).

Objetivos asociados OBJ-02.

Requisitos asociados IRQ-04.

Descripción El sistema permite la edición parcial de un pedido personalizado activo según su

estado de avance. Los campos que impactan el precio (cubierta, forma, pisos, sabores, rellenos e ítems de mesa dulce) no son modificables en ningún estado.

Los campos de diseño y logística se habilitan o bloquean según el estado actual del pedido.

Precondición El operador localizó y seleccionó el pedido mediante Buscar Pedido. El pedido se

encuentra en estado "Señado" o "En Producción".

Secuencia normal 1. El Administrador o empleado abre el detalle del pedido y presiona "Modificar

Pedido".

## 2. El sistema evalúa el estado actual del pedido y habilita los campos

correspondientes: a. Si el estado es "Señado": habilita fecha de retiro, temática, dedicatoria, imágenes de referencia y notas adicionales de producción. Los campos de cubierta, forma, pisos, sabores, rellenos e ítems de mesa dulce permanecen bloqueados y en modo solo lectura.

b. Si el estado es "En Producción": habilita únicamente temática, imágenes de referencia y notas adicionales de producción. La fecha de retiro queda bloqueada además de los campos de precio.

## 3. El Administrador o Empleado realiza los cambios permitidos en los campos

habilitados.

## 4. Si el Administrador o Empleado modifica la fecha de retiro (solo disponible en

estado "Señado"), el sistema valida que la nueva fecha cumpla con el umbral mínimo según el tipo de pedido: a. Solo torta: mínimo 2 días corridos desde la fecha actual.

b. Solo mesa dulce: mínimo 30 días corridos desde la fecha actual.

c. Torta con mesa dulce: mínimo 60 días corridos desde la fecha actual.

## 5. El operador presiona "Guardar Cambios".

## 6. El sistema actualiza los datos de forma persistente y refleja los cambios en

tiempo real en la Agenda de Producción.

Postcondición Los cambios permitidos del pedido quedaron guardados de forma persistente y la

Agenda de Producción fue actualizada en tiempo real.

Excepciones Paso 4: Si la nueva fecha de retiro no cumple el umbral mínimo según el tipo de

pedido, el sistema bloquea el guardado y muestra el mensaje: "La fecha seleccionada no cumple con el tiempo mínimo de anticipación requerido para este tipo de pedido" indicando la próxima fecha disponible.

Frecuencia Media

Estabilidad Alta

ID / Nombre UC-36 — Cancelar Pedido Presencial

Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado).

Objetivos asociados OBJ-02.

Requisitos asociados IRQ-04.

Descripción El sistema registrará la cancelación de un pedido personalizado activo operada

por el personal del negocio, aplicando las mismas restricciones de plazo que el canal online según el tipo de pedido. La seña abonada no se devuelve en ningún caso. Este UC es exclusivo para cancelaciones operadas internamente por el personal; las cancelaciones iniciadas por el cliente desde la tienda online se gestionan mediante UC-19 (Cancelar Pedido Personalizado Online).

Precondición El operador localizó y seleccionó el pedido mediante Buscar Pedido. El pedido se

encuentra en estado "Señado".

Secuencia normal 1. El operador abre el detalle del pedido y presiona "Cancelar Pedido".

## 2. El sistema evalúa las condiciones de cancelación:

a. Verifica el tipo de pedido y calcula el plazo máximo de cancelación desde la fecha y hora de registro: 24 horas para solo torta, 4 días para solo mesa dulce, 7 días para torta con mesa dulce.

b. Verifica que el pedido no se encuentre en estado "En Producción" o posterior.

## 3. El sistema muestra el botón "Confirmar Cancelación" junto con la advertencia:

"Al cancelar este pedido la seña abonada no será devuelta al cliente. Esta acción no puede deshacerse."

## 4. El operador confirma la cancelación presionando "Confirmar Cancelación".

## 5. El sistema cambia el estado del pedido a "Cancelado" de forma permanente.

## 6. El sistema libera automáticamente la fecha en la Agenda de Producción y

elimina la tarjeta del pedido del panel de producción.

Postcondición El pedido cambió al estado "Cancelado" de forma permanente, la fecha quedó

liberada en la Agenda de Producción y la seña abonada quedó retenida por el negocio.

Excepciones Paso 2a: Si el plazo de cancelación venció según el tipo de pedido, el sistema

deshabilita el botón de cancelación y muestra el mensaje: "El plazo para cancelar este pedido ha vencido. La seña no puede ser devuelta y el pedido no puede cancelarse desde el sistema. Para gestiones excepcionales comuníquese con el administrador." Paso 2b: Si el pedido ya ingresó a estado "En Producción" o posterior, el sistema deshabilita el botón de cancelación y muestra el mensaje: "Este pedido ya se encuentra en producción y no puede cancelarse."

Frecuencia Baja

Estabilidad Alta

ID / Nombre UC-38 — Consultar Agenda de Producción

Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado)

Objetivos asociados OBJ-02

Requisitos asociados IRQ-04

Descripción El sistema permite actualizar manualmente el estado operativo de un pedido

personalizado desde la Agenda de Producción (UC-Consultar Agenda de Producción)) o el Detalle de Pedido ( UC- Consultar Detalle de Pedido)). Los avances de estado son secuenciales y unidireccionales: Señado → En Producción → Listo para Entrega → Entregado. Al pasar a "En Producción" se deshabilita la cancelación sin cargo. Al pasar a "Entregado" se verifica el cobro del 100% mediante UC-29 (Registrar Cobro de Seña o Saldo Final Presencial) y el pedido se archiva de la agenda activa.

Precondición El operador se encuentra autenticado en el sistema y visualiza el pedido en la

Agenda de Producción o en la ficha de detalle. El pedido se encuentra en estado "Señado", "En Producción" o "Listo para Entrega".

Secuencia normal 1. El operador selecciona la acción de cambio de estado sobre la tarjeta o ficha

del pedido: a. Si el estado es "Señado": el botón disponible es "Iniciar Producción".

b. Si el estado es "En Producción": el botón disponible es "Marcar como Listo".

c. Si el estado es "Listo para Entrega": el botón disponible es "Confirmar Entrega".

## 2. El operador presiona el botón de acción correspondiente.

## 3. Si la acción es "Confirmar Entrega":

a. El sistema verifica el estado de pago del pedido. Si registra saldo pendiente, se ejecuta de forma obligatoria UC-29 (Registrar Cobro de Seña o Saldo Final Presencial) para cobrar el remanente. Al confirmarse el cobro, el proceso continúa.

b. Si el pedido ya tiene el 100% abonado, continúa directamente al paso 4.

## 4. El sistema actualiza el estado del pedido en la base de datos registrando

fecha, hora y operador que realizó el cambio.

## 5. El sistema actualiza visualmente la tarjeta en la Agenda de Producción:

a. Al pasar a "En Producción": la tarjeta cambia a color distintivo de producción en curso y deshabilita la opción de cancelación sin cargo.

b. Al pasar a "Listo para Entrega": la tarjeta se ubica en la sección de entregas pendientes del día.

c. Al pasar a "Entregado": la tarjeta se remueve de la agenda activa y el pedido se archiva en el historial del cliente (UC-18 / UC-25).

Postcondición El estado del pedido fue actualizado de forma persistente y la Agenda de

Producción reflejó el cambio en tiempo real. Si fue entregado, el saldo quedó saldado y el pedido fue archivado de la vista activa.

Excepciones Paso 3a: Si el cliente rehúsa o no puede abonar el saldo pendiente al momento

del retiro, el sistema bloquea el cambio al estado "Entregado", no permite finalizar la entrega y mantiene el pedido en estado "Listo para Entrega".

Frecuencia Alta

Estabilidad Alta

ID / Nombre UC-39 — Registrar Período No Laborable

Actores ACT-01 (Dueña / Administrador)

Objetivos asociados OBJ-02

Requisitos asociados IRQ-04

Descripción El sistema permitirá al Administrador registrar un rango de fechas en el que la

pastelería no estará operativa (vacaciones, feriados cerrados, mantenimiento), inhabilitando automáticamente la selección de esas fechas en el calendario interactivo de la tienda online (UC-12, UC-14) y en el registro presencial de pedidos (UC-31).

Precondición El Administrador se encuentra autenticado con rol Administrador en el panel de

gestión.

Secuencia normal 1. El Administrador accede a Configuración > Períodos No Laborables.

## 2. El Administrador presiona "Agregar Período No Laborable".

## 3. El Administrador selecciona la fecha de inicio y la fecha de fin del período

desde el calendario interactivo.

## 4. El Administrador completa la descripción del motivo (texto libre, por ejemplo:

"Vacaciones de Invierno").

## 5. El Administrador presiona "Guardar Período".

## 6. El sistema verifica que no existan pedidos personalizados activos con fecha de

retiro dentro del rango seleccionado.

## 7. El sistema guarda el período de forma persistente y actualiza automáticamente

los calendarios de disponibilidad web y presencial, bloqueando esas fechas para futuras reservas.

Postcondición El período no laborable quedó registrado y las fechas fueron bloqueadas de

forma inmediata en todos los calendarios de solicitud de pedidos del sistema.

Excepciones Paso 3: Si la fecha de fin es anterior a la fecha de inicio, el sistema bloquea el

guardado y muestra la alerta: "La fecha de fin debe ser posterior o igual a la fecha de inicio." Paso 6: Si existen pedidos activos agendados dentro del período seleccionado, el sistema bloquea el registro y muestra la lista de pedidos en conflicto con el mensaje: "No se puede registrar el período no laborable porque existen pedidos activos agendados. Deben reprogramarse o resolverse antes de bloquear estas fechas."

Frecuencia Baja

Estabilidad Alta

Gestión de Inventario y Catálogo

ID / Nombre UC-45 — Registrar Producto en Catálogo de Recetas

Actores ACT-01 (Dueña / Administrador).

Objetivos asociados OBJ-05, OBJ-06.

Requisitos asociados IRQ-02, IRQ-03, IRQ-13.

Descripción El Administrador da de alta un producto del catálogo, ya sea elaborado con

receta (tortas y tartas de vitrina, medialunas, cupcakes, etc.) o compuesto por otros productos (cajas y packs). El sistema calcula el costo con el precio vigente de los insumos y propone el precio, que el Administrador puede ajustar.

Precondición El Administrador está autenticado. Existen en el sistema los insumos que va a

usar y, si el producto es compuesto, los productos que lo integran.

Secuencia normal 1. El Administrador accede al catálogo y presiona "Nuevo Producto".

## 2. El sistema muestra el formulario de alta.

## 3. El Administrador escribe el nombre y la descripción y adjunta las imágenes del

producto (hasta 5, en JPG, PNG o WebP, de hasta 5 MB cada una). El sistema verifica que el nombre no esté repetido y que cada imagen cumpla el formato y el tamaño.

## 4. El Administrador elige la categoría del catálogo (por ejemplo, tortas, tartas,

cajas dulces, packs o mesa dulce) y marca dónde se vende: en vidriera (mostrador y compra online), como mesa dulce en pedidos personalizados, o en ambos. El sistema verifica que haya elegido una categoría y al menos un lugar de venta.

## 5. El Administrador indica si el producto se elabora con una receta o si es

compuesto por otros productos (cajas y packs).

## 6. El Administrador define la unidad base del stock (por ejemplo, "porción" o

"unidad") y las presentaciones en que se vende, cada una con su nombre y las unidades base que equivale: una torta puede venderse como "Entera" (8 porciones) y "Porción" (1 porción). Si el producto no tiene variantes, tiene una sola presentación. En mesa dulce, la presentación es la docena. El sistema verifica que cada equivalencia sea un número entero mayor a cero y que los nombres no se repitan.

## 7. Si el producto se elabora con receta, el Administrador carga una o más escalas

de producción. De cada escala indica cuántas unidades base rinde, el tiempo de elaboración en horas y los insumos con su cantidad y unidad de medida, tomados del maestro de materia prima (el packaging se carga como un insumo más). Como las cantidades no crecen en proporción al tamaño, el sistema puede proponer los valores de una escala nueva a partir de otra ya cargada, y el Administrador los corrige. El sistema verifica que haya al menos una escala, que cada una tenga al menos un insumo activo sin repetir y que las cantidades y el tiempo sean mayores a cero.

En mesa dulce, las escalas deben ir de 6 en 6 desde 6 hasta la escala máxima del producto (60 por defecto), sin saltos.

## 8. Si el producto es compuesto, el Administrador agrega los productos que lo

integran, cada uno con su cantidad, y de forma opcional insumos adicionales, como la caja. El sistema verifica que haya al menos un producto activo y que las cantidades sean mayores a cero.

## 9. Si el producto tiene receta, el Administrador marca la escala de referencia, que

es la que se usa para calcular el costo (en mesa dulce, la de 12 unidades).

## 10. El Administrador ingresa el porcentaje de costos indirectos y el porcentaje de

margen de ganancia. El sistema verifica que el indirecto esté entre 0 y 100 y que el margen no sea negativo.

## 11. El sistema calcula y muestra en pantalla, a partir de la escala de referencia, el

costo de ingredientes (con el precio vigente de cada insumo, el del último lote ingresado), el costo de mano de obra (las horas por el valor por hora configurado), los indirectos, el costo total y el costo por unidad base. En los

productos compuestos, el costo es la suma del costo de sus productos y de los insumos adicionales. Con eso calcula, para cada presentación, el costo y el precio base (el costo más el margen).

## 12. El sistema propone como precio de venta de cada presentación su precio

base. El Administrador puede cambiarlo. El sistema verifica que sea mayor a cero y, si queda por debajo del costo, lo advierte pero deja guardar.

## 13. El Administrador presiona "Guardar Producto".

## 14. El sistema registra el producto activo con su receta o sus componentes y sus

presentaciones, y guarda el costo y el precio de venta iniciales en el historial de precios.

Postcondición El producto quedó registrado en estado activo, con su receta o sus componentes,

sus presentaciones y su precio de venta. Su costo y su precio iniciales quedaron en el historial de precios.

Excepciones Paso 3: Si ya existe un producto con ese nombre, el sistema bloquea el guardado

e informa. Si una imagen tiene formato incompatible o supera los 5 MB, el sistema rechaza esa imagen sin interrumpir el resto.

Paso 4: Si falta la categoría o el lugar de venta, el sistema bloquea el guardado e indica qué falta elegir Paso 6: Si una equivalencia no es un número entero mayor a cero, o dos presentaciones tienen el mismo nombre, el sistema bloquea el guardado e indica cuál corregir.

Paso 7: Si no hay escalas, si una escala no tiene insumos, si un insumo está repetido o inactivo, o si una cantidad o el tiempo es cero o negativo, el sistema bloquea el guardado e indica en qué escala está el problema Paso 7: En mesa dulce, si una escala no es múltiplo de 6, falta alguna intermedia o supera la escala máxima, el sistema bloquea el guardado e informa cuáles faltan o sobran.

Paso 8: Si el producto compuesto no tiene componentes, si un componente está inactivo o si una cantidad es cero o negativa, el sistema bloquea el guardado e indica el problema.

Paso 10: Si algún porcentaje es inválido, el sistema bloquea el guardado e indica cuál.

Paso 11: Si algún insumo todavía no tiene precio, porque nunca se registró una entrada de lote, el sistema no puede calcular el costo, informa cuál es el insumo y bloquea el guardado hasta que se registre.

Paso 12: Si el precio de venta es cero o negativo, el sistema bloquea el guardado. Si es menor al costo total, muestra "El precio de venta está por debajo del costo. Revisá los valores antes de guardar." y deja continuar.

Frecuencia Baja

Estabilidad Alta

ID / Nombre UC-41 — Buscar Producto en Catálogo

Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado).

Objetivos asociados OBJ-05, OBJ-06.

Requisitos asociados IRQ-02

Descripción El sistema filtrará el catálogo de productos para localizar un artículo específico

por nombre o categoría. Actúa como precondición de Consultar Ficha, Modificar, Desactivar y Registrar Ingreso de Stock.

Precondición El operador se encuentra autenticado en el sistema y posicionado en una interfaz

que requira la manipulación o consulta de productos.

Secuencia normal 1. El operador se posiciona sobre el cuadro de búsqueda del catálogo

comercial.

## 2. Introduce las primeras letras del nombre del artículo o selecciona una

categoría específica desde el menú desplegable.

## 3. El sistema realiza una consulta en tiempo real sobre el listado de productos

registrados.

## 4. El sistema despliega en pantalla la lista de coincidencias encontradas,

detallando el nombre, precio de venta, categoría y estado operativo.

## 5. El operador selecciona el producto correcto del listado para abrir su panel de

opciones o añadirlo a la transacción actual.

Postcondición El artículo comercial buscado quedó localizado y seleccionado en pantalla para la

ejecución de acciones dependientes.

Excepciones Paso 3: Si el criterio introducido no coincide con ningún registro del catálogo, el

sistema muestra el mensaje en pantalla "No se encontraron productos bajo los parámetros ingresados".

Frecuencia Media

Estabilidad Alta

ID / Nombre UC-42 — Modificar Producto y Estructura de Costos

Actores ACT-01 (Dueña / Administrador).

Objetivos asociados OBJ-05, OBJ-06.

Requisitos asociados IRQ-02, IRQ-03, IRQ-13.

Descripción El Administrador modifica los datos comerciales, las presentaciones, la receta o

los componentes de un producto del catálogo. El sistema recalcula el costo con el precio vigente de los insumos y muestra el margen real. El precio de venta no cambia solo: lo decide el Administrador. Los cambios de costo y de precio quedan en el historial de precios.

Precondición El Administrador localiza y selecciona el artículo del catálogo

Secuencia normal 1. El administrador abre la ficha técnica del producto localizado y presiona la

opción "Modificar Producto".

## 2. El sistema habilita los campos del formulario comercial y de costos para su

edición.

## 3. El administrador altera las variables necesarias

## 4. El sistema recalcula de forma automática e inmediata el costo total estimado

y actualiza el margen de rentabilidad bruto reflejado en pantalla.

## 5. El administrador presiona el botón "Guardar Cambios".

## 6. El sistema impacta las modificaciones de forma permanente en la base de

datos

Postcondición Los precios, especificaciones y costos componentes del producto quedaron

actualizados de manera persistente.

Excepciones Paso 3: Si el precio de venta resultante tras los cambios es inferior al costo total

recalculado, el sistema emite una alerta visual: "El precio de venta está por

debajo del costo total. Revisá los valores antes de guardar." Sin bloquear el guardado. Frecuencia Media Estabilidad Alta

ID / Nombre UC-43 — Desactivar Producto del Catálogo Actores ACT-01 (Dueña / Administrador). Objetivos asociados OBJ-05. Requisitos asociados IRQ-02. Descripción El sistema revocará de forma lógica la visibilidad de un artículo del catálogo para

impedir su venta en el mostrador o en la tienda online, resguardando de forma intacta sus registros históricos. Precondición El Administrador localiza y selecciona el artículo comercial mediante la ejecución previa de UC-41 (Buscar Producto en Catálogo), y el mismo está en estado activo. Secuencia normal 1. El administrador ingresa a las opciones del producto y presiona el botón

"Desactivar de la Venta".

## 2. El sistema comprueba de forma automatizada que el producto no se

encuentre incluido dentro de pedidos personalizados activos en curso.

## 3. El sistema solicita la confirmación de la baja del catálogo mediante una

ventana emergente.

## 4. El administrador presiona "Confirmar Desactivación".

## 5. El sistema cambia el atributo de estado del artículo a "Inactivo" de forma

permanente en la base de datos Postcondición El estado del producto cambió a inactivo, quedando totalmente oculto para nuevas operaciones en el POS y en la tienda web. Excepciones Paso 2: Si el artículo seleccionado forma parte de pedidos personalizados vigentes en curso, el sistema bloquea la desactivación y emite una alerta indicando que no puede ocultarse hasta despachar u otorgar cierre a las órdenes vinculadas. Frecuencia Baja Estabilidad Alta

ID / Nombre UC-51 —Reactivar Producto del Catálogo Actores ACT-01 (Dueña / Administrador) Objetivos asociados OBJ-05 Requisitos asociados IRQ-02. Descripción El Administrador vuelve a poner a la venta un producto que había desactivado,

conservando su historial, su receta y sus precios. Precondición El Administrador está autenticado y abrió la ficha de un producto inactivo. Secuencia normal 1. El Administrador presiona "Reactivar Producto" en la ficha.

## 2. El sistema verifica que el nombre no esté en uso por otro producto activo y que

los insumos y componentes del producto sigan activos y con precio.

## 3. El sistema recalcula el costo con los precios vigentes y lo muestra con el

precio de venta actual de cada presentación y su margen real.

## 4. El Administrador confirma la reactivación.

## 5.El sistema marca el producto como activo y lo muestra de nuevo en el catálogo.

Si el costo cambió desde la baja, guarda el valor nuevo en el historial de precios.

Postcondición El producto quedó activo y vuelve a estar disponible en el catálogo y en el punto

de venta, con el stock que tenía.

Excepciones Paso 2: Si otro producto activo usa su nombre, el sistema bloquea la reactivación

e informa que debe cambiarlo antes.

Paso 2: Si algún insumo o componente fue desactivado, el sistema bloquea la reactivación e indica cuál es, para que se corrija en Modificar Producto.

Paso 2: Si algún insumo todavía no tiene precio, el sistema no puede calcular el costo e indica cuál falta.

Frecuencia Media

Estabilidad Alta

ID / Nombre UC-51 —Registrar Producción de Vidriera

Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado).

Objetivos asociados OBJ-04, OBJ-05.

Requisitos asociados IRQ-02, IRQ-03.

Descripción El operador registra lo que se elaboró para la vitrina. El sistema suma las

unidades al stock del producto y descuenta de los lotes de insumos lo que gastó la receta.

Precondición El operador está autenticado. El producto está activo, se vende en vidriera y tiene

receta.

Secuencia normal 1. El operador accede a "Registrar Producción" y busca el producto elaborado.

## 2. El sistema muestra las escalas de la receta del producto con las unidades que

rinde cada una.

## 3. El operador elige la escala que elaboró y cuántas veces la elaboró. El sistema

verifica que ese número sea entero y mayor a cero.

## 4. El sistema muestra cuántas unidades se agregarán al stock y qué insumos se

descontarán, verificando que alcance el stock de cada uno.

## 5. El operador presiona "Confirmar Producción".

## 6. El sistema suma las unidades al stock del producto, descuenta los insumos de

los lotes que vencen primero y registra cada movimiento con el usuario, la fecha y la hora.

## 7. Si algún insumo quedó por debajo de su mínimo, el sistema avisa al

Administrador y genera la solicitud de cotización al proveedor.

Postcondición El stock de vidriera aumentó y los insumos quedaron descontados, con cada

movimiento registrado.

Excepciones Paso 3: Si la cantidad no es un número entero mayor a cero, el sistema bloquea

el paso e indica el error.

Paso 4: Si algún insumo no alcanza, el sistema bloquea la confirmación e indica cuáles faltan y cuánto.

Paso 4: Si el insumo tiene lotes vencidos, el sistema no los usa e informa que hay que darlos de baja. Frecuencia Media Estabilidad Alta

ID / Nombre UC-44 — Registrar Ingreso de Stock en Vidriera Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado). Objetivos asociados OBJ-04. Requisitos asociados IRQ-02, IRQ-05. Descripción El sistema incrementará las existencias disponibles de un producto terminado en

el mostrador del local, actualizando de forma inmediata el indicador de disponibilidad física de la tienda web. Precondición El operador se encuentra autenticado y localiza el artículo comercial mediante la ejecución previa de UC-41 (Buscar Producto en Catálogo). Secuencia normal 1. El operador abre las opciones de stock del producto y selecciona "Registrar

Ingreso a Vidriera".

## 2. El sistema habilita un cuadro numérico mostrando la cantidad actual

disponible en el mostrador.

## 3. El operador digita la cantidad de unidades o kilogramos terminados que se

incorporan físicamente a la exhibición del salón.

## 4. El operador presiona el botón "Confirmar Carga de Stock".

## 5. El sistema suma el valor ingresado al inventario actual y actualiza el registro

persistente (IRQ-05) asentando la fecha y hora exacta. Postcondición Las existencias físicas del producto en el mostrador quedaron incrementadas y la tienda online reflejó la disponibilidad en tiempo real. Excepciones Paso 3: Si el operador introduce un valor numérico negativo o igual a cero, el sistema rechaza la actualización emitiendo una alerta en pantalla. Frecuencia Alta Estabilidad Alta

ID / Nombre UC-45 —Registrar Entrada de Lote por Insumo Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado). Objetivos asociados OBJ-04, OBJ-05, OBJ-10. Requisitos asociados IRQ-03, IRQ-08, IRQ-13. Descripción El operador registra el ingreso de un lote de un insumo al depósito, con su

cantidad, precio de compra, proveedor y fecha de vencimiento. El sistema suma el lote al stock del insumo y guarda el precio de compra, que pasa a ser el precio vigente para calcular costos. Precondición El operador está autenticado y abrió la ficha de un insumo activo.

Secuencia normal 1. El operador presiona "Registrar Entrada de Lote" en la ficha del insumo. El

sistema muestra el stock actual, la unidad de medida y si el insumo es perecedero.

## 2. El operador ingresa la cantidad recibida y el precio unitario de compra. El

sistema verifica que ambos sean mayores a cero.

## 3. El operador elige el proveedor, que por defecto es el principal del insumo. El

sistema verifica que esté activo.

## 4. El operador ingresa la fecha de vencimiento, que es obligatoria si el insumo es

perecedero. El sistema verifica que sea posterior a hoy.

## 5. El operador presiona "Confirmar Entrada de Lote".

## 6. El sistema crea el lote como vigente, registra el ingreso, recalcula el stock del

insumo y guarda el precio de compra en el historial de precios.

## 7. El sistema muestra la confirmación con el nuevo stock.

Postcondición El lote quedó registrado como vigente, el stock del insumo aumentó y el precio de

compra quedó como el vigente del insumo.

Excepciones Paso 2: Si la cantidad o el precio es cero, negativo o está vacío, el sistema

bloquea el guardado e indica el campo a corregir.

Paso 3: Si el proveedor está inactivo, el sistema bloquea el guardado e indica que debe elegir uno activo.

Paso 4: Si el insumo es perecedero y falta la fecha, el sistema bloquea el guardado e informa que es obligatoria.

Paso 4: Si la fecha de vencimiento es de hoy o anterior, el sistema bloquea el guardado e informa: "No se puede ingresar un lote ya vencido."

Frecuencia Media

Estabilidad Alta

ID / Nombre UC-45 —Registrar Movimiento de Inventario de Materia Prima

Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado).

Objetivos asociados OBJ-04, OBJ-10.

Requisitos asociados IRQ-03, MI-02.

Descripción El sistema registrará las salidas y ajustes de stock de un insumo de materia

prima (consumo, desperdicio o baja por vencimiento), descontando las cantidades de los lotes correspondientes con criterio FEFO (primero vence, primero sale). Luego recalcula el stock actual del insumo y lo compara contra el umbral mínimo para evaluar el disparo de MI-02. Los ingresos por compra se registran con UC-45.

Precondición El operador localizó el insumo mediante UC-47 (Buscar Insumo de Materia

Prima) y el insumo posee al menos un lote vigente

Secuencia normal 1. El operador ingresa a la ficha del insumo y selecciona "Registrar Movimiento

de Inventario".

## 2. El sistema despliega el formulario con el stock actual (suma de lotes vigentes)

y el detalle de lotes con su fecha de vencimiento y cantidad restante.

## 3. El operador selecciona el tipo de movimiento: Egreso por consumo, Ajuste por

desperdicio o Baja por vencimiento.

## 4. El operador ingresa la cantidad y el motivo.

## 5. Si el tipo es "Baja por vencimiento", el operador selecciona el lote vencido a

dar de baja y la cantidad se completa con su cantidad restante.

## 6. El operador presiona "Confirmar Movimiento".

## 7. El sistema valida los datos ingresados.

## 8. Si el tipo es consumo o desperdicio, el sistema distribuye la cantidad entre los

lotes vigentes ordenados por fecha de vencimiento ascendente (FEFO), descontando de cada lote su cantidadRestante hasta cubrir el total.

## 9. El sistema registra un movimiento por cada lote afectado, con tipo, cantidad,

motivo, fecha y hora, y usuario.

## 10. El sistema actualiza el estado de los lotes que quedaron en cero a "Agotado".

## 11. El sistema recalcula el stock actual del insumo.

## 12. El sistema compara el stock actual contra el umbral de Stock_Minimo

configurado y, si es inferior, dispara el proceso inteligente MI-02.

Validaciones Datos: - La cantidad debe ser un número mayor a cero. - El motivo es obligatorio para ajustes y bajas. Negocio: - La cantidad de un egreso no puede superar el stock actual (suma de lotes vigentes). - Los lotes vencidos no se consumen en egresos normales; solo se pueden dar de baja. - La baja por vencimiento solo aplica a lotes con fecha de vencimiento anterior a la fecha actual. Permisos: - Pueden ejecutar este caso de uso el Administrador y el Empleado.

Postcondición El stock de los lotes y el stock actual del insumo quedaron actualizados y cada

movimiento quedó asentado con su lote y su responsable.

Excepciones Paso 7: Si la cantidad es menor o igual a cero, el sistema bloquea el registro e

indica el error.

Paso 7: Si la cantidad de un egreso supera el stock actual, el sistema bloquea el registro e informa el stock disponible.

Paso 7: Si se intenta dar de baja un lote que no está vencido, el sistema bloquea el registro e informa que el lote aún está vigente.

Paso 12: Si el stock cae por debajo del mínimo, el sistema ejecuta MI-02 en segundo plano, despacha la Solicitud de Cotización al proveedor y emite una alerta en el panel del Administrador.

Frecuencia Media

Estabilidad Alta

ID / Nombre UC-46 — Registrar Movimiento

Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado).

Objetivos asociados OBJ-04.

Requisitos asociados IRQ-03.

Descripción El sistema filtrará la base de datos de depósito para localizar un ingrediente o

material de empaque específico utilizando su nombre como parámetro de consulta.

Precondición El operador se encuentra autenticado y posicionado dentro del módulo de control

de almacén o inventario base.

Secuencia normal 1. El operador se ubica sobre la barra de búsqueda del inventario de materia

prima.

## 2. Escribe el nombre o las iniciales del insumo que desea inspeccionar.

## 3. El sistema procesa la consulta sobre el maestro de ingredientes y packaging

registrados.

## 4. El sistema despliega el listado de coincidencias encontradas en pantalla,

detallando: nombre del insumo, cantidad actual en depósito y unidad de medida.

## 5. El operador selecciona el insumo correcto para abrir su panel de control o

registrar modificaciones.

Postcondición El insumo de depósito buscado quedó localizado y seleccionado en pantalla para

operaciones subsiguientes

Excepciones Paso 3: Si no se registran materias primas bajo el criterio ingresado, el sistema

muestra la leyenda informativa "No se encontraron insumos en depósito que coincidan con la búsqueda".

Frecuencia Alta

Estabilidad Alta

ID / Nombre UC-47 — Consultar Existencias Actuales (Vidriera e Insumos)

Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado).

Objetivos asociados OBJ-04.

Requisitos asociados IRQ-03, IRQ-05.

Descripción El operador consulta en un solo tablero el stock de los productos de vidriera y de

los insumos del depósito. Los colores de un semáforo muestran qué hay que reponer.

Precondición El operador está autenticado.

Secuencia normal 1. El operador accede a "Existencias y Stocks".

## 2. El sistema muestra un tablero con dos pestañas, "Productos Terminados" y

"Materias Primas". En cada una lista primero los ítems en estado crítico y después el resto, por orden alfabético.

## 3. En "Productos Terminados", el sistema muestra los productos activos de

vidriera con su stock en unidad base y su equivalencia en presentaciones (por ejemplo, "18 porciones: 2 tortas enteras y 2 porciones"). En las cajas y los packs muestra cuántos se pueden armar con el stock de sus componentes. El semáforo es rojo si no hay stock y verde si hay.

## 4. En "Materias Primas", el sistema muestra cada insumo activo con su stock

actual, que es la suma de sus lotes vigentes, y su unidad de medida. El semáforo es verde si el stock supera en más de un 20% el mínimo configurado, amarillo si está entre el mínimo y ese 20% (reposición próxima) y rojo si está por debajo del mínimo.

## 5. Junto a los insumos que tienen lotes por vencer o ya vencidos, el sistema

muestra un indicador con acceso directo a la consulta de lotes próximos a vencer.

## 6. (Opcional) El operador filtra por estado del semáforo o busca por nombre.

Postcondición El operador visualizó el estado del stock sin modificar datos.

Excepciones Paso 2: Si todavía no hay productos o insumos cargados, el sistema muestra la

pestaña vacía con el mensaje "No hay elementos para mostrar".

Paso 4: Si un insumo no tiene mínimo configurado, el sistema lo muestra sin color, con la leyenda "Sin umbral", para que el Administrador lo configure. Paso 6: Si ningún ítem coincide con el filtro, el sistema muestra "No se encontraron elementos con esos criterios".

Frecuencia Alta

Estabilidad Alta

ID / Nombre UC-48 — Configurar Umbrales de Stock Min-Max por Insumo

Actores ACT-01 (Dueña / Administrador).

Objetivos asociados OBJ-04, OBJ-10.

Requisitos asociados IRQ-03

Descripción El sistema guardará los parámetros numéricos límites de existencias mínimas y

máximas para un ingrediente específico en depósito, configurando las reglas que gobiernan el disparo del correo automatizado de cotizaciones.

Precondición El Administrador localiza y selecciona el insumo de materia prima mediante la

ejecución previa de UC-46 (Buscar Insumo de Materia Prima).

Secuencia normal 1. El administrador abre los parámetros del insumo seleccionado y presiona la

opción "Configurar Alertas".

## 2. El sistema habilita los campos numéricos de límites operativos en pantalla.

## 3. El administrador ingresa el valor de Stock_Minimo (umbral que activa la

alerta e inicia el correo) y el valor de Stock_Maximo (capacidad óptima de almacenamiento para el cálculo de reposición).

## 4. El administrador presiona el botón "Guardar Umbrales".

## 5. El sistema actualiza de forma persistente las variables de control en el

registro del insumo (IRQ-03).

Postcondición Los límites numéricos de control de inventario Min-Max quedaron actualizados y

vigentes para las futuras evaluaciones del sistema.

Excepciones Paso 3: Si el administrador introduce un Stock_Minimo mayor o igual al

Stock_Maximo, o ingresa valores negativos, el sistema bloquea el guardado emitiendo una alerta de error de consistencia lógica.

Frecuencia Muy Baja

Estabilidad Alta

ID / Nombre UC-55 — Consultar Lotes Próximos a Vencer

Actores ACT-01 (Dueña / Administrador), ACT-02 (Empleado).

Objetivos asociados OBJ-04.

Requisitos asociados IRQ-03.

Descripción El operador consulta los lotes de insumos que están por vencer o que ya

vencieron y todavía tienen saldo, para usarlos primero o darlos de baja.

Precondición El operador está autenticado.

Secuencia normal 1. El operador accede a "Lotes Próximos a Vencer".

## 2. El sistema lista los lotes con saldo cuyo vencimiento cae dentro de los días de

alerta configurados, junto con los que ya vencieron. Los ordena por fecha de vencimiento, del más cercano al más lejano, y muestra de cada uno el insumo, el proveedor, la fecha de ingreso, la fecha de vencimiento, los días que faltan (o "Vencido"), la cantidad restante y su unidad.

## 3. (Opcional) El operador filtra por insumo, por proveedor o por estado ("Por

vencer" o "Vencido"). El sistema verifica que haya elegido un insumo o proveedor existente.

## 4. Si el lote ya venció, el operador presiona "Dar de baja" y el sistema lo lleva al

registro de movimientos de inventario con el lote y la cantidad ya cargados, como baja por vencimiento.

Postcondición El operador visualizó los lotes por vencer o vencidos sin modificar datos.

Excepciones Paso 2: Si no hay lotes por vencer ni vencidos con saldo, el sistema muestra "No

hay lotes próximos a vencer".

Paso 3: Si ningún lote coincide con el filtro, el sistema muestra "No se encontraron lotes con esos criterios".

Frecuencia Media

Estabilidad Alta

ID / Nombre UC-51 —Consultar Histórico de Precios

Actores ACT-01 (Dueña / Administrador)

Objetivos asociados OBJ-05, OBJ-08.

Requisitos asociados IRQ-02, IRQ-03, IRQ-13.

Descripción El Administrador consulta cómo evolucionaron en el tiempo los precios de los

insumos y los costos y precios de venta de los productos, para entender cómo cambia el margen.

Precondición El Administrador está autenticado.

Secuencia normal 1. El Administrador accede a "Histórico de Precios" y elige qué quiere consultar:

un insumo o un producto.

## 2. El Administrador busca y selecciona el insumo o el producto. En los productos,

elige además la presentación.

## 3. (Opcional) El Administrador indica el período. Por defecto, el sistema muestra

los últimos 12 meses. El sistema verifica que la fecha de inicio no sea posterior a la de fin.

## 4. El sistema muestra un gráfico de la evolución y una tabla con cada cambio, del

más reciente al más antiguo: a. Insumo: precio unitario, fecha desde, fecha hasta, origen (compra de lote o cotización de proveedor) y usuario que lo registró.

b. Producto: costo total, precio de venta, fecha desde, fecha hasta, motivo del cambio (cambio de costo de insumos, ajuste de precio o actualización porcentual) y usuario.

## 5. El sistema indica cuál es el precio vigente, que es el registro sin fecha de fin, y

calcula la variación entre el primer y el último valor del período.

Postcondición El Administrador visualizó la evolución de precios sin modificar datos. Los

registros históricos no se pueden modificar ni eliminar.

Excepciones Paso 3: Si la fecha de inicio es posterior a la de fin, el sistema bloquea la

consulta e indica el error.

Paso 4: Si el insumo o el producto no tiene cambios en el período, el sistema muestra solo su valor vigente con la leyenda "Sin cambios en el período".

Paso 4: Si el insumo o el producto no tiene ningún registro, el sistema muestra "Todavía no hay precios registrados".

Frecuencia Media

Estabilidad Alta

ID / Nombre UC-49 — Registrar Proveedor

Actores ACT-01 (Dueña / Administrador).

Objetivos asociados OBJ-08, OBJ-10.

Requisitos asociados IRQ-08.

Descripción El sistema guardará la información de contacto y comercial de una nueva

empresa proveedora externa en el directorio centralizado de la plataforma.

Precondición El administrador está autenticado en el panel de control exclusivo del sistema.

Secuencia normal 1. El administrador accede al módulo de proveedores y selecciona la opción

"Registrar Proveedor".

## 2. El sistema despliega el formulario de alta corporativa en pantalla.

## 3. El administrador completa los campos requeridos: nombre o razón social de

la empresa, número de teléfono comercial y dirección de correo electrónico institucional.

## 4. (Opcional) El administrador introduce comentarios comerciales adicionales o

la dirección física del depósito en un recuadro de texto libre.

## 5. El administrador presiona el botón "Guardar Proveedor".

## 6. El sistema valida que el nombre comercial y el correo electrónico no se

encuentren duplicados en la base de datos.

## 7. El sistema inserta el registro del proveedor de forma persistente (IRQ-08)

con estado activo.

Postcondición El perfil del nuevo proveedor comercial quedó guardado de manera permanente

en el directorio interno del negocio en estado habilitado.

Excepciones Paso 6: Si la razón social o la dirección de correo ingresada ya pertenecen a otra

empresa registrada, el sistema detiene el registro y emite una advertencia de duplicidad.

Frecuencia Muy Baja

Estabilidad Alta

ID / Nombre UC-50 — Buscar Proveedor

Actores ACT-01 (Dueña / Administrador).

Objetivos asociados OBJ-08.

Requisitos asociados IRQ-08

Descripción El sistema filtrará la base de datos del directorio comercial para localizar la ficha

de un proveedor registrado a partir de su nombre o razón social.

Precondición El administrador está autenticado y posicionado dentro de la pantalla de consulta

de proveedores.

Secuencia normal 1. El administrador se posiciona sobre la barra de búsqueda de la sección de

proveedores.

## 2. Escribe el nombre o las iniciales comerciales de la empresa que desea

consultar.

## 3. El sistema ejecuta una consulta sobre el maestro de entidades comerciales

registradas.

## 4. El sistema despliega en pantalla la lista de resultados, detallando el nombre

comercial, teléfono de atención y correo electrónico de contacto de cada coincidencia.

## 5. El administrador selecciona la empresa correcta para abrir su ficha completa

de opciones.

Postcondición El proveedor buscado quedó localizado y seleccionado en pantalla, habilitando

acciones operativas complementarias.

Excepciones Paso 3: Si la búsqueda no arroja resultados, el sistema muestra en la pantalla el

mensaje informativo "No se encontraron proveedores registrados bajo ese nombre"

Frecuencia Baja

Estabilidad Alta

ID / Nombre UC-51 — Modificar Proveedor

Actores ACT-01 (Dueña / Administrador).

Objetivos asociados OBJ-08.

Requisitos asociados IRQ-08.

Descripción El sistema actualizará las propiedades de localización, teléfonos o correos

electrónicos institucionales de un perfil de proveedor previamente seleccionado.

Precondición El Administrador localiza y selecciona la entidad comercial mediante la ejecución

previa de UC-50 (Buscar Proveedor).

Secuencia normal 1. El administrador abre la ficha técnica de la empresa proveedora y presiona

la opción "Editar Proveedor".

## 2. El sistema habilita los campos de datos del directorio para su edición.

## 3. El administrador altera las variables correspondientes (cambio en el número

telefónico de contacto o actualización del correo de notificaciones).

## 4. El administrador presiona el botón "Guardar Cambios".

## 5. El sistema valida que el correo electrónico modificado siga cumpliendo con

la restricción de unicidad en la base de datos.

## 6. El sistema actualiza los registros de forma persistente en la base de datos

(IRQ-08).

Postcondición Las propiedades de contacto de la entidad proveedora quedaron actualizadas de

forma persistente.

Excepciones Paso 5: Si la nueva dirección de correo ingresada coincide con la de otra

empresa ya registrada en la plataforma, el sistema bloquea el guardado e informa del conflicto al operador.

Frecuencia Muy Baja

Estabilidad Alta

ID / Nombre UC-52 — Dar de Baja Proveedor

Actores ACT-01 (Dueña / Administrador).

Objetivos asociados OBJ-08.

Requisitos asociados IRQ-03, IRQ-08.

Descripción El sistema revocará de forma lógica la vinculación de un distribuidor para impedir

que se le asignen nuevos insumos críticos, manteniendo resguardados sus datos en el historial por consistencia de las cotizaciones previas.

Precondición El Administrador localiza y selecciona al proveedor mediante la ejecución previa

de UC-50 (Buscar Proveedor), y el mismo se encuentra activo.

Secuencia normal 1. El administrador ingresa a las opciones de control de la empresa proveedora

seleccionada y presiona el botón "Dar de Baja Proveedor".

## 2. El sistema comprueba de forma interna en el inventario depósito que el

proveedor no se encuentre asignado actualmente como el Proveedor Principal obligatorio de un insumo de materia prima activo.

## 3. El sistema despliega una ventana interactiva solicitando confirmar la

inactivación comercial.

## 4. El administrador presiona "Confirmar Baja".

## 5. El sistema cambia el atributo de estado del proveedor a "Inactivo" de forma

permanente en la base de datos (IRQ-08)

Postcondición El estado de la entidad comercial cambió a inactivo en el almacenamiento

central, inhabilitando su uso operativo en nuevas configuraciones.

Excepciones Paso 2: Si la empresa proveedora sigue enlazada como proveedor principal de

algún insumo de materia prima activo, el sistema bloquea la baja lógica e informa al Administrador que debe reasignar un nuevo proveedor a esos insumos desde la ficha de configuración del insumo correspondiente antes de poder inactivarlo.

Frecuencia Muy Baja

Estabilidad Alta

Gestión de Reportes y Automatizaciones

ID / Nombre UC-53 — Reporte de Ventas por Período

Actores ACT-01 (Dueña / Administrador)

Objetivos asociados OBJ-06, OBJ-07, OBJ-08

Requisitos asociados IRQ-01 (Clientes), IRQ-04 (Pedidos Personalizados), IRQ-05 (Ventas en

Vidriera/POS), IRQ-10 (Auditoría)

Descripción Permite al Administrador generar un reporte consolidado de ventas filtrado por

período, canal de venta, categoría de producto y/o cliente. El sistema presenta totales, ticket promedio, desglose por canal y por producto, con opción de exportar en PDF o Excel.

Precondición El Administrador está autenticado con rol Admin. Existen ventas registradas en el

sistema para el período consultado.

Secuencia normal 1. El Admin accede al módulo de Reportes y selecciona "Reporte de Ventas por

Período"

## 2. El sistema presenta filtros: Fecha Desde / Hasta (default: mes en curso), Canal

de Venta (Todos / POS-Vidriera / Pedido Personalizado / Tienda Online), Categoría de Producto, Cliente (búsqueda opcional)

## 3. El Admin configura los filtros y confirma

## 4. El sistema consulta IRQ-03 (pedidos en estado Entregado) e IRQ-05 (ventas

en vidriera/POS) dentro del rango definido

## 5. El sistema consolida y presenta: total recaudado ($), cantidad de

transacciones, ticket promedio, desglose por canal (% de participación), top 5 productos más vendidos por unidad y por monto, y evolución temporal (gráfico de barras por semana o por día según el rango)

## 6. El Admin puede exportar el reporte en PDF o Excel

## 7. El sistema genera y descarga el archivo.

Postcondición El reporte es visible en pantalla y, si fue solicitado, descargado en el formato

elegido. El evento queda registrado en IRQ-10 (auditoría).

Excepciones E1: Sin ventas en el período — el sistema muestra el reporte vacío con el

mensaje "Sin registros para el período seleccionado." E2: Fecha Desde posterior a Fecha Hasta — el sistema muestra error de validación y no genera el reporte E3: Error al generar el archivo de exportación — el sistema notifica al Admin y permite reintentar.

Frecuencia Alta

Estabilidad Alta

ID / Nombre UC-54 — Registrar Período No Laborable

Actores ACT-01 (Dueña / Administrador)

Objetivos asociados OBJ-10

Requisitos asociados IRQ-07

Descripción El sistema permitirá al Administrador registrar fechas en las que el negocio no

opera, ya sean feriados provinciales, vacaciones o días personales. El sistema recalculará automáticamente las fechas de inicio sugeridas de los pedidos afectados, alertará sobre pedidos en riesgo y bloqueará esas fechas en la tienda online para nuevos pedidos. Los feriados nacionales se precargan automáticamente desde una API externa al inicio de cada año.

Precondición El Administrador se encuentra autenticado en el sistema.

Secuencia normal 1. El Administrador accede al calendario desde la sección "Agenda de

Producción".

## 2. El sistema muestra el calendario con los feriados nacionales precargados y los

períodos no laborables ya registrados.

## 3. El Administrador selecciona el día o rango de fechas que desea marcar como

no laborable.

## 4. El Administrador ingresa una descripción opcional del motivo (ej: "Vacaciones",

"Feriado provincial").

## 5. El Administrador presiona "Confirmar".

## 6. El sistema registra el período y ejecuta automáticamente:

a. Bloquea esas fechas en la tienda online para nuevos pedidos personalizados y compras estándar.

b. Muestra en la tienda online el aviso: "El local no estará disponible del [fecha inicio] al [fecha fin]." c. Muestra al Administrador la lista de pedidos en estado "Señado", "En Producción" o "Listo para Entrega" con fecha de retiro dentro del período afectado, para que los gestione manualmente contactando a los clientes.

Postcondición El período no laborable quedó registrado, las fechas fueron bloqueadas en la

tienda online y el Administrador recibió la lista de pedidos activos que debe renegociar con los clientes.

Excepciones Paso 3: Si el Administrador intenta registrar un período que se superpone con

uno ya existente, el sistema informa la superposición y solicita confirmación antes de proceder.

Paso 6c: Si no hay pedidos activos con fecha de retiro dentro del período registrado, el sistema muestra el mensaje: "No hay pedidos afectados por este período."

Frecuencia Baja

Estabilidad Alta

ID / Nombre UC-55 — Reporte de Rentabilidad por Producto/Categoría

Actores ACT-01 (Dueña / Administrador).

Objetivos asociados OBJ-05, OBJ-08.

Requisitos asociados IRQ-02, IRQ-04, IRQ-05, IRQ-13.

Descripción El Administrador consulta cuánto se ganó con cada producto y cada categoría en

un período, comparando lo que se vendió con lo que costó elaborarlo. Sirve para decidir qué precios ajustar.

Precondición El Administrador está autenticado

Secuencia normal 1. El Administrador accede a "Reporte de Rentabilidad".

## 2. El sistema muestra los filtros: período (por defecto, el mes en curso), canal de

venta (mostrador, tienda online, pedidos personalizados), categoría y producto.

## 3. El Administrador elige los filtros y presiona "Generar Reporte". El sistema

verifica que la fecha de inicio no sea posterior a la de fin.

## 4. El sistema toma las ventas del período: las de mostrador y online no anuladas,

y los pedidos personalizados entregados. Para cada producto y presentación calcula las unidades vendidas, los ingresos, el costo (las unidades por el costo que tenía el producto en la fecha de cada venta, según el historial de precios), la ganancia y el margen en porcentaje.

## 5. El sistema muestra una tabla por producto y otra por categoría, con totales,

ordenadas de mayor a menor margen. Resalta en rojo los productos con margen

negativo y avisa si hubo cambios de costo dentro del período. Debajo de los totales muestra aparte las señas retenidas por cancelaciones, que son ingresos sin costo asociado.

## 6. (Opcional) El Administrador exporta el reporte en PDF o Excel.

Postcondición El Administrador visualizó la rentabilidad del período sin modificar datos.

Excepciones Paso 3: Si la fecha de inicio es posterior a la de fin, el sistema bloquea el reporte

e indica el error.

Paso 4: Si un producto vendido no tiene un costo registrado a la fecha de la venta, el sistema lo muestra con sus ingresos pero sin margen, con la leyenda "Sin costo registrado".

Paso 5: Si no hubo ventas en el período, el sistema muestra "Sin ventas en el período seleccionado".

Paso 6: Si falla la exportación, el sistema avisa y permite reintentar.

Frecuencia Alta

Estabilidad Alta

ID / Nombre UC-55 — Reporte de Estado de Pedidos y Capacidad

Actores ACT-01 (Dueña / Administrador)

Objetivos asociados OBJ-02, OBJ-08, OBJ-10

Requisitos asociados IRQ-04, IRQ-07

Descripción Presenta un panel de control con los pedidos activos organizados por estado y

fecha de entrega comprometida, junto con un indicador visual de ocupación de la capacidad semanal (pedidos/unidades comprometidas vs. capacidad máxima configurada). Permite al Administrador anticipar cuellos de botella en producción.

Precondición El Administrador está autenticado con rol Admin. Existen pedidos registrados en

el sistema.

Secuencia normal 1. El Admin accede a "Reporte de Estado de Pedidos y Capacidad."

## 2. El sistema muestra por defecto la vista de la semana en curso, con filtros

opcionales: semana anterior / siguiente, estado de pedido (Señado / En Producción / Listo para Entrega), cliente.

## 3. El sistema lista todos los pedidos activos (excluyendo Cancelados y

Entregados salvo que se indique) con columnas: N° de pedido, Cliente, Fecha de entrega comprometida, Estado actual, Descripción breve del pedido, Monto total.

## 4. El sistema calcula y muestra el indicador de capacidad semanal: Pedidos

comprometidos en la semana seleccionada / Capacidad máxima semanal configurada = porcentaje de ocupación. Si supera el umbral de alerta configurado, el indicador se muestra en amarillo; si supera el 100%, en rojo.

## 5. El Admin puede hacer clic en cualquier pedido para ver su ficha completa.

## 6. El Admin puede exportar la lista filtrada en PDF.

Postcondición El Admin tiene visión operativa completa del estado de producción de la semana.

No se modifica ningún dato del sistema.

Excepciones E1: Capacidad semanal no configurada — el indicador muestra "No configurado.

Configure la capacidad máxima en Ajustes del Sistema" en lugar del porcentaje E2: Sin pedidos activos en el período seleccionado — el sistema muestra el panel vacío con mensaje "Sin pedidos activos para el período seleccionado."

Frecuencia Alta

Estabilidad Alta

ID / Nombre UC-56 — Configurar Parámetros de Alerta y Capacidad

Actores ACT-01 (Dueña / Administrador)

Objetivos asociados OBJ-10

Requisitos asociados IRQ-03, IRQ-04, IRQ-07

Descripción Permite al Administrador configurar los parámetros operativos globales del

sistema: capacidad máxima de producción semanal, umbral porcentual de alerta de capacidad, plazo mínimo de anticipación para pedidos personalizados, y límite de pedidos activos simultáneos por cliente. Estos parámetros son utilizados por UC-55 (indicador de capacidad) y UC-09 (validación al registrar pedidos). No incluye la configuración de MI-02 ni MI-03, que tienen sus propios UCs.

Precondición El Administrador está autenticado con rol Admin.

Secuencia normal 1. El Admin accede a Ajustes del Sistema > Capacidad y Alertas

## 2. El sistema muestra el formulario con los valores actuales vigentes: Capacidad

máxima semanal (número de pedidos personalizados, default: 10); Porcentaje de alerta de capacidad (default: 80%); Límite de pedidos personalizados activos por cliente (default: 1 por semana); Plazo mínimo de anticipación para pedidos personalizados en días (default: 3 días).

## 3. El Admin modifica los valores deseados.

## 4. El Admin guarda los cambios

## 5. El sistema valida que todos los valores sean enteros positivos y que el

porcentaje esté entre 1 y 100.

## 6. El sistema persiste los parámetros y confirma con el mensaje "Parámetros

actualizados correctamente."

## 7. Los nuevos valores entran en vigencia de forma inmediata para todos los

módulos que los consumen.

Postcondición Los parámetros configurados son utilizados en tiempo real por UC-55 (indicador

de capacidad) y UC-09 (registro de pedido — validación de límite semanal). El cambio queda registrado en IRQ-10 (auditoría).

Excepciones E1: El Admin ingresa un valor no numérico o negativo — el sistema muestra error

de validación por campo y bloquea el guardado hasta corregir.

E2: El Admin configura la Capacidad máxima semanal en 0 — el sistema muestra advertencia: "Configurar la capacidad en 0 desactiva el control de capacidad.

¿Desea continuar?" con botones Confirmar / Cancelar.

E3: El plazo mínimo de anticipación se configura en 0 — el sistema advierte: "Un plazo de 0 días permite tomar pedidos para el mismo día. ¿Desea continuar?"

Frecuencia Baja

Estabilidad Alta

ID / Nombre UC-57 — Configurar Campaña de Reactivación de Clientes

Actores ACT-01 (Dueña / Administrador)

Objetivos asociados OBJ-08, OBJ-09, OBJ-10

Requisitos asociados IRQ-01, IRQ-09

Descripción Permite al Administrador configurar todos los parámetros del módulo MI-03:

umbral de inactividad en días, plantilla del correo con variables personalizables, frecuencia y hora del job programado, y estado del módulo (activo/inactivo).

Incluye previsualización del correo antes de guardar.

Precondición El Administrador está autenticado con rol Admin. Existe al menos una plantilla de

correo base en el sistema (puede ser la plantilla por defecto).

Secuencia normal 1. El Admin accede a Automatizaciones > Campaña de Reactivación.

## 2. El sistema muestra el estado actual del módulo (Activo / Inactivo), los

parámetros vigentes, y la fecha de próxima ejecución programada.

## 3. El Admin puede modificar: Umbral de inactividad en días (default: 60 días); Día

y hora del job programado (default: lunes 09:00 hs); Plantilla de correo — editor de texto con variables disponibles: {nombre_cliente}, {categoria_favorita}, {fecha_vencimiento_codigo}; Estado del módulo: Activar / Desactivar.

## 4. El Admin puede hacer clic en "Previsualizar correo" para ver el correo

renderizado con datos de ejemplo antes de guardar.

## 5. El Admin guarda los cambios.

## 6. El sistema valida los valores y persiste la configuración.

## 7. El sistema confirma: "Configuración guardada. Próxima ejecución del módulo:

[fecha y hora calculada según el schedule configurado]."

Postcondición El módulo MI-03 opera con la nueva configuración en la próxima ejecución

programada. Los cambios quedan registrados en IRQ-10 (auditoría).

Excepciones E1: El umbral de inactividad es menor a 7 días — el sistema bloquea el guardado

con el mensaje "El umbral mínimo de inactividad es 7 días para evitar envíos masivos no deseados." E2: La plantilla de correo está vacía con el módulo en estado Activo — el sistema bloquea el guardado: "Debe completar la plantilla de correo antes de activar el módulo." E4: La variable {categoria_favorita} está incluida en la plantilla pero el cliente no tiene historial de compras — en tiempo de ejecución (MI-03), el sistema sustituye la variable por el texto configurable "nuestros productos" como valor por defecto.

Frecuencia Baja

Estabilidad Alta

ID / Nombre UC-58 — Reporte de Efectividad de Campaña de Reactivación

Actores ACT-01 (Dueña / Administrador)

Objetivos asociados OBJ-08, OBJ-09, OBJ-10

Requisitos asociados IRQ-09

Descripción Permite al Administrador visualizar los resultados concretos del módulo MI-03:

cuántos clientes fueron contactados, cuántos usaron el código de descuento generado, cuántos fueron efectivamente reactivados y la ganancia estimada atribuida a la campaña. Constituye el cierre del ciclo de MI-03 y permite al Administrador decidir si ajustar los parámetros o desactivar el módulo.

Precondición El Administrador está autenticado con rol Admin. El módulo MI-03 ejecutó al

menos una campaña y existen registros en IRQ-09.

Secuencia normal 1. El Admin accede a Reportes > Efectividad de Campaña de Reactivación.

## 2. El sistema presenta filtros: Período (Fecha Desde / Hasta), Campaña (si se

ejecutaron varias instancias).

## 3. El Admin configura los filtros y confirma.

## 4. El sistema consulta IRQ-09 y calcula los indicadores: Total de clientes

contactados (estado "Contactado"); Total de códigos utilizados (estado "Reactivado"); Total de clientes que no respondieron (estado "No respondió" — código vencido sin uso); Tasa de reactivación = Reactivados / Contactados × 100; Ganancia estimada atribuida = suma de ventas registradas por clientes reactivados usando el código.

## 5. El sistema presenta los indicadores en un panel de resumen con un gráfico de

embudo (Contactados → Reactivados → No respondió) y una tabla detallada con cada cliente: nombre, fecha de contacto, código asignado, estado final, fecha de reactivación (si aplica) y monto de la compra de reactivación.

## 6. El Admin puede exportar en PDF o Excel

Postcondición El Admin obtiene visibilidad sobre el impacto real de MI-03. No se modifica

ningún dato del sistema. El acceso queda registrado en IRQ-10.

Excepciones E1: No existen campañas ejecutadas en el período — el sistema muestra el

mensaje "Sin campañas ejecutadas en el período seleccionado. Configure y active MI-03 en UC-57." E2: El módulo MI-03 nunca fue activado — el sistema muestra el panel vacío con acceso directo a UC-57.

E3: Error al exportar — el sistema notifica al Admin y permite reintentar.

Frecuencia Baja

Estabilidad Alta

ID / Nombre UC-59 — Reporte de Stock de Insumos e Historial de Solicitudes de

Cotización

Actores ACT-01 (Dueña / Administrador)

Objetivos asociados OBJ-04, OBJ-08, OBJ-10

Requisitos asociados IRQ-03 (Insumos / Materia Prima), IRQ-08 (Proveedores), IRQ-10 (Solicitudes de

Cotización / MI-02)

Descripción Permite al Administrador visualizar en un solo panel el estado de stock actual de

todos los insumos de materia prima, identificar cuáles están en estado crítico (por debajo del stock mínimo), y consultar el historial completo de Solicitudes de Cotización enviadas automáticamente por MI-02: proveedor destinatario, insumos solicitados, cantidades, fecha de envío, estado (Enviada / Respondida / Sin respuesta) y respuesta recibida.

Precondición El Administrador está autenticado con rol Admin. Existen insumos registrados en

IRQ-04.

Secuencia normal 1. El Admin accede a Reportes > Stock de Insumos e Historial SdC.

## 2. El sistema presenta dos secciones en la misma pantalla: Panel de Stock Actual

e Historial de SdC.

## 3. Panel de Stock Actual: el sistema lista todos los insumos con columnas

Nombre, Unidad, Stock Actual, Stock Mínimo, Stock Máximo, Proveedor Principal y Estado (Normal / Crítico / Agotado). Los insumos en estado Crítico se resaltan visualmente. El Admin puede filtrar por estado o proveedor.

## 4. Historial de SdC: el sistema lista todas las solicitudes de cotización generadas

por MI-02 en orden cronológico descendente, con columnas: N° de SdC, Fecha y hora de envío, Proveedor, Insumos solicitados (lista resumida), Estado (Enviada / Respondida / Sin respuesta), Fecha de respuesta (si existe). El Admin puede filtrar por proveedor, período y estado.

## 5. El Admin puede hacer clic en una SdC para ver su detalle completo: insumos,

cantidades solicitadas, respuesta del proveedor si fue registrada, y el PDF generado.

## 6. El Admin puede exportar el panel de stock o el historial de SdC por separado

en PDF o Excel.

Postcondición El Admin obtiene visibilidad completa sobre el estado de abastecimiento y el

historial de interacciones con proveedores. No se modifica ningún dato del sistema. El acceso queda registrado en IRQ-10.

Excepciones E1: No existen insumos registrados — el sistema muestra el panel vacío con

acceso directo al UC Gestionar Insumos.

E2: No existen SdC enviadas — la sección de historial muestra "Sin solicitudes de cotización generadas. Active MI-02 y configure los umbrales de stock mínimo." E3: Error al exportar — el sistema notifica al Admin y permite reintentar.

Frecuencia Alta

Estabilidad Alta

ID / Nombre UC-XX — Consultar Auditoría

Actores ACT-01 (Dueña / Administrador).

Objetivos asociados OBJ-03, OBJ-08.

Requisitos asociados IRQ-14.

Descripción El Administrador consulta el registro de las acciones realizadas en el sistema:

quién las hizo, sobre qué dato, cuándo y qué valores cambiaron. Sirve para investigar errores o accesos sospechosos.

Precondición El Administrador está autenticado.

Secuencia normal 1. El Administrador accede a "Auditoría".

## 2. El sistema lista las acciones de los últimos 30 días, de la más reciente a la más

antigua, con la fecha y hora, el usuario (o "Sistema" en las acciones automáticas), el tipo de acción, la entidad afectada y el número de registro.

## 3. (Opcional) El Administrador filtra por período, usuario, tipo de acción, entidad o

número de registro. El sistema verifica que la fecha de inicio no sea posterior a la de fin.

## 4. El Administrador selecciona una acción. El sistema muestra su detalle: la

dirección IP, si se registró, y los campos que cambiaron con su valor anterior y su valor nuevo. Los datos de contraseñas y claves no se muestran: solo se indica que cambiaron.

Postcondición El Administrador visualizó el registro de auditoría sin modificar datos. Los

registros no se pueden modificar ni eliminar.

Excepciones Paso 2: Si no hay acciones registradas en el período, el sistema muestra "No hay

acciones registradas".

Paso 3: Si ninguna acción coincide con los filtros, el sistema muestra "No se encontraron acciones con esos criterios".

Paso 3: Si la fecha de inicio es posterior a la de fin, el sistema bloquea la consulta e indica el error.

Paso 4: Si la acción no cambió campos (por ejemplo, un inicio de sesión), el sistema muestra solo los datos generales.

Frecuencia Media

Estabilidad Alta

## 2.10 Subsistemas

Cada subsistema delimita sus responsabilidades y fronteras operativas, preservando una elevada cohesión y un bajo acoplamiento arquitectónico.

Subsistema de Gestión de Seguridad y Acceso Responsabilidades: Autenticar la identidad de los usuarios, validar los permisos por rol y administrar el ciclo de vida de los perfiles internos. Funciones: Permite el acceso mediante credenciales tradicionales (contraseña cifrada con bcrypt) o mediante Google Identity Platform (OAuth 2. 0), el cual registra de forma automática a nuevos clientes. Desde el portal web, un visitante anónimo puede crear su cuenta con validaciones de unicidad en correo y teléfono; si el email ya existe en un perfil presencial, se efectúa la vinculación previa comprobación. Bloquea el ingreso por 15 minutos ante 5 intentos fallidos consecutivos y gestiona el restablecimiento de clave.

Controla el acceso mediante tres perfiles: Administrador (gestión total), Empleado (atención y producción) y Cliente (tienda online). Administra el personal interno mediante alta, búsqueda, modificación y baja lógica, exigiendo el cambio de clave en el primer ingreso y garantizando la presencia continua de al menos un Administrador activo.

Subsistema de Gestión de Tienda Online Responsabilidades: Proveer un canal de venta web, exponer el catálogo con existencias en tiempo real y habilitar a usuarios registrados la compra de productos estándar y la solicitud de encargos personalizados. Funciones: Muestra el catálogo comercial con imágenes, presentaciones, precios y stock para cualquier visitante sin autenticación. Permite a clientes registrados solicitar tortas personalizadas y mesas dulces (adjuntando hasta 5 imágenes de referencia con anticipación mínima según el tipo), indicando el tiempo estimado de respuesta. Ante la falta de respuesta en plazo, la solicitud pasa a vencida y permite su reenvío.

Administra el carrito de compras (alta, baja y modificación de ítems) y el procesamiento de productos de vidriera, con pago del 100% por billetera virtual (MercadoPago) y selección de horario de retiro. Tras la confirmación del negocio, el cliente abona el 50% de seña por el mismo medio digital. Permite el seguimiento de órdenes e historial de compras, además de la cancelación dentro del plazo previsto informando la retención de seña.

Subsistema de Gestión de Clientes Responsabilidades: Administrar el directorio de clientes del negocio, identificar a los compradores y conservar la trazabilidad de sus operaciones comerciales de forma opcional. Funciones: Permite registrar clientes en el local con datos requeridos (nombre y apellido) y opcionales (teléfono y e-mail), validando la duplicidad de la información proporcionada. Facilita la búsqueda rápida por nombre o teléfono para asociar la venta o el pedido a un perfil. Permite actualizar datos de contacto (preservando las credenciales web), dar de baja lógica a un perfil (bloqueado si posee transacciones pendientes) y reactivarlo. Compila una ficha unificada del historial de consumos que integra ventas de mostrador, compras web y pedidos en una línea de tiempo única.

Subsistema de Gestión de Punto de Venta Responsabilidades: Registrar de manera ágil las ventas de mostrador, descontar el stock de vidriera en tiempo real y llevar el balance financiero de caja. El dinero se recibe físicamente y el software asienta la operación.

Funciones: Provee una interfaz para la selección de productos con cálculo de subtotal inmediato. Permite asociar un cliente o procesar la operación como consumidor final. Asienta cobros en efectivo (con cálculo de vuelto) o transferencias/QR (con número de referencia opcional), descontando existencias al confirmar. Registra el cobro presencial de señas y saldos finales de pedidos personalizados. Permite buscar y anular comprobantes previos, reintegrando stock y ajustando los totales diarios. Emite el cierre de caja diario con el desglose por medio de pago y bloquea anulaciones de períodos cerrados.

Subsistema de Gestión de Pedidos y Producción Responsabilidades: Gestionar el ciclo de vida de los pedidos personalizados, evaluar solicitudes web, monitorear el avance en cocina y administrar el calendario de producción con días no laborables. Funciones: Registra encargos presenciales detallando la especificación técnica de la torta (cubierta, forma, pisos, sabores, rellenos) o mesa dulce (múltiplus de 6), imágenes de referencia, validación de anticipación mínima y cálculo de seña, cobrada en el mismo acto. Presenta las solicitudes web pendientes con temporizador de respuesta para su confirmación (calculando costos de diseño, insumos especiales y mano de obra) o rechazo motivado. Al acreditarse la seña de una solicitud confirmada, se genera automáticamente la orden de producción.

Permite buscar pedidos, consultar su detalle, modificar campos permitidos según el estado y procesar cancelaciones en plazo sin reintegro de seña. Ofrece la agenda de producción con órdenes activas, fechas de inicio sugeridas y períodos no laborables, gestionando las transiciones de estado (Señado, En Producción, Listo para Entrega, Entregado) con auditoría de fecha, hora y usuario.

Subsistema de Gestión de Inventario y Catálogo Responsabilidades: Administrar el catálogo comercial, presentaciones, recetas y costos; controlar las existencias de vidriera y materia prima; y gestionar proveedores con emisión automática de solicitudes de cotización ante faltantes. Funciones: Permite el alta, modificación, desactivación y reactivación de productos, organizados por categoría y canal de venta, con soporte para múltiples presentaciones. Los productos elaborados incorporan recetas escaladas, mientras que cajas y packs estructuran productos compuestos. El sistema calcula costos con precios vigentes de insumos y sugiere precios de venta editables por el Administrador, permitiendo actualizaciones porcentuales masivas. Mantiene el historial de cambios de costos y precios. Registra la elaboración para vidriera, incrementando stock y descontando insumos.

Controla la materia prima por lotes con vencimiento: asienta entradas, egresos, ajustes y bajas, descontando lotes mediante criterio FEFO y calculando existencias vigentes. Genera alertas de vencimiento próximo y compara el stock contra umbrales Min-Max, disparando automáticamente el módulo MI-02 ante escasez. Administra el directorio de proveedores mediante alta, búsqueda, modificación y baja lógica con validación de insumos asignados.

Subsistema de Gestión de Reportes y Automatizaciones Responsabilidades: Brindar información analítica sobre ventas, rentabilidad, producción, stock y auditoría, además de administrar los procesos automatizados con proveedores y clientes inactivos. Funciones: Genera reportes de ventas por período con desglose por canal, ticket promedio e ítems más vendidos, exportables a PDF o Excel. Evalúa la rentabilidad por producto y categoría comparando ingresos frente a costos históricos a la fecha de venta. Expone el estado de pedidos activos y la capacidad semanal como panel informativo sin bloquear la toma de pedidos.

Permite la parametrización global del sistema: capacidad semanal, umbrales de alerta, límite de pedidos por cliente, anticipación mínima, plazos de respuesta y seña, valor hora de mano de obra y días de alerta de vencimiento. Administra la campaña de reactivación de clientes inactivos (MI-03) y su reporte de

efectividad. Muestra el tablero de stock de insumos e historial de solicitudes de cotización (MI-02). Registra períodos no laborables para bloquear reservas en la web y ofrece un panel de auditoría de acciones con trazabilidad de usuario, fecha y valores modificados.

## 2.11 Diagrama de Subsistemas

## 2.12 Requisitos no Funcionales

Los RNF establecen los atributos de calidad del sistema, independientes de la funcionalidad específica.

RNF-01 Usabilidad Objetivos asociados Descripción

Criterios / Comentarios

RNF-02 Rendimiento Objetivos asociados Descripción

Criterios / Comentarios

Todos La interfaz debe ser operable por usuarios sin conocimientos técnicos. El flujo de venta en vidriera debe completarse en no más de 3 pasos. El Panel de Producción debe ser visible de un vistazo sin navegación adicional. Diseño responsive (tablet y PC). Validaciones en tiempo real. Mensajes de error en lenguaje natural.

Todos Las operaciones de consulta y registro deben responder en menos de 2 segundos. El Panel de Producción debe actualizarse sin recargar la página. —

RNF-03 Seguridad y Autenticación

Objetivos asociados Descripción

Criterios / Comentarios

RNF-04 Disponibilidad Objetivos asociados Descripción

Criterios / Comentarios

RNF-05 Escalabilidad Objetivos asociados Descripción

Criterios / Comentarios

Todos Autenticación requerida para todo acceso al sistema corporativo. Contraseñas con hash bcrypt. Tokens JWT con expiración. OAuth 2.0 con validación de firma v1.0: tres roles. Roles adicionales contemplados para versión futura.

OBJ-06 Disponibilidad objetivo: 99% en días laborables. El sistema debe estar operativo durante el horario comercial (08:00–21:00 hs.). —

OBJ-10 La arquitectura modular debe permitir agregar nuevos módulos sin reestructuración del sistema base. NestJS (backend modular) + Next.js + PostgreSQL.

RNF-06 Mantenibilidad

Objetivos asociados Todos

Descripción

Código con principios SOLID. Módulos desacoplados. Repositorio Git con commits semánticos.

Criterios / Comentarios —

RNF-07 Protección de Datos (Ley 25.326)

Objetivos asociados OBJ-09

Descripción

Cumplimiento con la Ley N° 25.326 de Protección de Datos Personales. Datos de clientes visibles solo para usuarios autenticados con rol adecuado.

Criterios / Comentarios —

RNF-08 Portabilidad

Objetivos asociados Todos

Descripción

Accesible desde cualquier navegador moderno (Chrome, Firefox, Edge, Safari) sin instalación adicional. Compatible con resoluciones desde 768px.

Criterios / Comentarios —

RNF-09 Almacenamiento de Archivos de Referencia

Objetivos asociados OBJ-01, OBJ-07

Descripción

Las imágenes de referencia adjuntas a pedidos personalizados deben almacenarse en un servicio de almacenamiento en la nube externo.

Formatos aceptados: JPG, PNG, WebP. Tamaño máximo por archivo: 5 MB. Máximo de archivos por pedido: 5. El frontend debe mostrar previsualizaciones en el formulario y en el detalle del pedido. Los archivos se conservarán durante la vigencia del pedido más 30 días adicionales.

Criterios / Comentarios Servicio sugerido: Supabase Storage o AWS S3 con acceso

autenticado (URLs firmadas con expiración). La eliminación de archivos huérfanos (pedidos cancelados) debe contemplarse en el proceso de limpieza periódica.

## 2.13 Procesos Automatizados - Módulos Inteligentes.

MI-01 Autenticación con Google (OAuth 2.0)

Módulos que intervienen

Valor agregado

No es parte del PMV

Disparador

Flujo automatizado

Parametrización

Estabilidad

Subsistema Seguridad y Acceso, APIs de Google Identity Platform

Elimina la fricción del registro manual para clientes y simplifica el acceso para todos los roles. Reduce el abandono en la tienda online.

El sistema funciona sin OAuth — los usuarios pueden autenticarse con credenciales tradicionales.

El usuario selecciona 'Iniciar sesión con Google' en la pantalla de login.

## 1. Redirección al servidor OAuth de Google.

## 2. Autorización por el usuario.

## 3. Retorno de token JWT firmado por Google.

## 4. Validación del token contra la API de Google.

## 5. Decisión: iniciar sesión (si existe cuenta) o crear cuenta

automáticamente (Cliente nuevo desde tienda online).

## 6. Asignación automática de rol y redirección al panel correspondiente.

Dominios habilitados para auto-creación de cuenta

Alta — aceptado por la cátedra.

MI-02 Generación y Envío Semanal Automatizado de Solicitudes de Cotización (SdC)

Módulos que intervienen

Valor agregado

No es parte del PMV

Disparador

Flujo automatizado

Inventario y Catálogo (Materia Prima), Gestión de Proveedores, Subsistema de Automatizaciones

Mitiga por completo la sobrecarga operativa de la dueña (P-01) al eliminar la necesidad de revisar manualmente las alacenas y redactar correos. El sistema reacciona de forma inmediata ante el desabastecimiento, garantizando que los proveedores reciban la lista de necesidades en tiempo real.

El sistema base puede operar controlando el stock de forma visual en el panel; la automatización del envío de correos es un módulo inteligente de optimización.

El stock actual de uno o más insumos de materia prima cae por debajo del umbral de stock mínimo configurado (provocado por el registro de una venta en el POS o movimientos de inventario).

## 1. Detección e Identificación: Al activarse el disparador, el sistema

identifica el ID del insumo crítico y extrae sus parámetros configurados: Stock_Minimo y Stock_Maximo, y calcula su stock actual como la suma de las cantidades restantes de sus lotes vigentes (no vencidos).

## 2. Cálculo de Reposición Min-Max: El sistema calcula la cantidad

exacta de material que se necesita solicitar para volver al nivel óptimo mediante la fórmula: Cantidad a Solicitar = StockMaximo - StockActual (calculado a partir de lotes vigentes).

## 3. Algoritmo de Agrupación por Proveedor: El sistema busca la

clave foránea (FK) del Proveedor Principal asociado a ese insumo. Si la alerta incluye varios insumos al mismo tiempo, el

algoritmo los agrupa automáticamente por proveedor para no enviar correos duplicados.

## 4. Generación Dinámica de la SdC: Para cada proveedor afectado,

el sistema genera dinámicamente un documento digital estructurado (PDF de Solicitud de Cotización). El documento incluye la información de SweetVG, la fecha/hora del evento, y la lista con las materias primas solicitadas y sus cantidades calculadas.

## 5. Despacho Automatizado: El sistema despacha de forma

automática un correo electrónico al proveedor con el PDF adjunto, solicitando cotización de los ítems en estado crítico.

Parametrización Umbrales de stock mínimo y máximo por insumo de materia prima;

asignación de proveedor principal por materia prima; plantilla base del correo electrónico; activar/desactivar el módulo globalmente.

Estabilidad

Alta.

MI-03 Campaña de Reactivación Automática de Clientes Inactivos

Módulos que intervienen Reportes y Análisis (datos de historial), Subsistema Automatizaciones.

Valor agregado Incrementa la retención de clientes sin intervención manual del

administrador. Recupera ingresos perdidos por inactividad y personaliza la comunicación según las preferencias de cada cliente.

No es parte del PMV El sistema funciona sin este módulo. La fidelización actual es nula e

informal.

Disparador

Job programado que se ejecuta automáticamente a una hora y frecuencia configurables (default: lunes 09:00 hs).

Flujo automatizado 1. El job corre y consulta la base de clientes registrados.

## 2. Identifica a quienes no realizaron ninguna compra (vidriera o pedido)

en los últimos N días (umbral configurable: 30/60/90 días).

## 3. Para cada cliente inactivo: recupera su categoría de producto más

comprada en el historial.

## 4. Genera un correo personalizado usando una plantilla configurable,

con el nombre del cliente y su categoría favorita.

## 5. Envía los correos vía API de correo transaccional (SendGrid).

## 6. Registra en IRQ-09: cliente contactado, plantilla usada, fecha.

## 7. El módulo de Reportes muestra la efectividad: correos enviados,,

clientes reactivados, ganancia estimada atribuida.

Parametrización Umbral de días de inactividad; frecuencia y hora del job, plantilla de

correo (editable); activar/desactivar el módulo.

Aclaración sobre El cliente es marcado como 'Contactado' cuando recibe el correo. 'Reactivado'

Estabilidad

Alta.

## 3. Análisis

## 3.1 Modelo Conceptual

## 3.1.1 Lista de Conceptos Idóneo

## Categoría

## Ejemplos

Objetos físicos o tangibles Insumo (Materia Prima),

Especificaciones descripciones de cosas

Lugares Transacciones

LoteInsumo, Producto Terminado, OrdenDeProduccion o Ficha de Producto (catálogo), Receta, DetalleReceta, PisoTorta, EstadoPedido Vidriera, Taller de Producción Pedido Personalizado, Venta POS, Seña, Pago de Saldo, Solicitud de Cotización

Líneas de transacción/items Ítem de Pedido, DetalleReceta, Ítem

Roles de personas Otras organizaciones Eventos notables

Catálogos

Registro de operaciones

Artefactos financieros de SdC, Ítem de Solicitud Online. Administrador, Empleado, Cliente Proveedor Alerta de Stock Mínimo, Cancelación de Pedido, Ejecución de Campaña Catálogo de Productos, Catálogo de Insumos Historial de Compras, Historial de SdC, Registro de Auditoría Seña, Pago de Saldo

Contenedores de otras Pedido (contiene ítems), Receta cosas

## 3.1.2 Descripción del Concepto

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Símbolo

(contiene DetalleReceta), SdC (contiene ítems), Campaña (contiene registros por cliente)

Persona

Representa los datos personales de un individuo registrado El conjunto de todas las personas (clientes y empleados) cuyos datos están en el sistema

Usuario

Representa la cuenta de acceso al sistema asociada a una Persona El conjunto de todas las cuentas de usuario activas e inactivas

Rol

Intención

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Representa el tipo de permiso asignado a un Usuario El conjunto de roles definidos: cliente, empleado, admin

Sesión

Representa una sesión de acceso activa o cerrada de un Usuario El conjunto de todas las sesiones de acceso registradas

Empleado

Representa a una persona que trabaja en el negocio y opera el sistema El conjunto de todos los empleados registrados, activos e inactivos

Cliente

Representa a una persona registrada como cliente, con historial de compras y pedidos El conjunto de todos los clientes registrados

CarritoOnline

Representa la selección temporal de productos realizada por un Cliente en la tienda web antes de confirmar El conjunto de todos los carritos activos y abandonados

ItemCarrito

Representa un producto seleccionado dentro de un CarritoOnline, con su modalidad y cantidad El conjunto de todos los ítems en carritos online

SolicitudPedidoOnline

Representa la solicitud de pedido personalizado enviada por un Cliente a través de la tienda web El conjunto de todas las solicitudes online recibidas

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Venta

Representa una transacción de venta realizada en el punto de venta físico El conjunto de todas las ventas registradas en el POS

DetalleVenta

Representa cada línea de producto incluida en una Venta El conjunto de todos los ítems de todas las ventas

Pago

Representa un evento de pago asociado a una Venta o a un Pedido (seña o saldo) El conjunto de todos los pagos registrados

MedioPago

Representa el tipo de medio de pago: efectivo, transferencia bancaria o QR (MercadoPago) El conjunto de los medios de pago disponibles en el sistema

Pedido

Representa un encargo personalizado de un Cliente, con productos específicos y fecha de entrega pactada El conjunto de todos los pedidos registrados

DetallePedido

Representa cada ítem o producto incluido en un Pedido El conjunto de todos los ítems de todos los pedidos

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

EstadoPedido

Representa la etapa actual de un Pedido dentro de su ciclo de vida, desde que el cliente lo solicita hasta que es retirado o cancelado. Cada estado habilita o bloquea operaciones específicas sobre el pedido: modificaciones, cancelaciones, cobros y cambios de agenda. El conjunto de estados posibles que puede adoptar cualquier Pedido registrado en el sistema.

Producto

Representa la especificación de un producto de pastelería: receta, categoría y precio El conjunto de todos los productos del catálogo

CategoriaProducto

Representa la clasificación temática de los productos (tortas, alfajores, facturas, etc.) El conjunto de todas las categorías definidas

PisoTorta

Representa la especificación técnica de un piso individual dentro de una torta personalizada. El conjunto de todas las especificaciones de pisos de todas las tortas personalizadas registradas en el sistema.

Receta

Representa la fórmula e instrucciones de preparación de un Producto comercial El conjunto de todas las recetas definidas en el sistema

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención

DetalleReceta

Representa cada componente o insumo requerido en una Receta con su cantidad correspondiente El conjunto de todos los detalles/ítems de todas las recetas

OrdenDeProduccion

Representa la orden de trabajo para la elaboración en cocina de un producto o pedido específico. El conjunto de todas las órdenes de producción registradas.

ModalidadProducto

Representa una presentación o tamaño específico de un Producto, con su precio de venta El conjunto de todas las modalidades de todos los productos

IngredienteReceta

Representa la asociación entre un Producto y un Insumo en su receta, con la cantidad requerida El conjunto de todos los ingredientes de todas las recetas

StockVidriera

Representa la cantidad actual de un Producto terminado disponible en vidriera El conjunto de los registros de stock de productos terminados

Insumo

Representa un ingrediente o materia prima utilizada en la producción El conjunto de todos los insumos registrados

Insumo

Representa una partida de un Insumo ingresada al depósito en una misma compra, con una única

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención fecha de vencimiento, un precio de compra y una cantidad restante. Es la unidad sobre la que se controlan los vencimientos y se descuentan los consumos. El conjunto de todos los lotes de insumos ingresados al depósito, vigentes, agotados y vencidos.

UnidadMedida

Representa la unidad de medida para cuantificar insumos y recetas (kg, g, lt, ml, unidades) El conjunto de unidades de medida definidas

MovimientoInsumo

Representa un ingreso, egreso, ajuste o baja por vencimiento de stock sobre un LoteInsumo específico de un Insumo, con motivo, fecha y usuario responsable. El conjunto de todos los movimientos de inventario

Proveedor

Representa una empresa o persona que abastece insumos al negocio El conjunto de todos los proveedores registrados

SolicitudCotizacion

Representa una solicitud de reabastecimiento enviada automáticamente a un Proveedor por MI-02 cuando un Insumo cae por debajo del stock mínimo El conjunto de todas las SdC generadas

DetalleSdC

Representa cada insumo incluido en una SolicitudCotizacion, con la cantidad solicitada

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

Símbolo

Intención

Extensión

El conjunto de todos los ítems de todas las SdC

itemSolicitud

Representa un producto de mesa dulce seleccionado dentro de una SolicitudPedidoOnline, antes de que esta derive en un Pedido formal El conjunto de los ítems de todas las solicitudes online en curso

PeriodoNoLaborable

Representa un intervalo de fechas en que el negocio no opera, bloqueando la agenda de pedidos El conjunto de todos los períodos no laborables registrados

ConfiguracionSistema

Representa los parámetros globales del sistema: capacidad semanal máxima, anticipación mínima y porcentaje de seña por defecto La única instancia de configuración global del sistema

CampañaReactivacion

Representa la configuración del módulo MI-03: criterios de inactividad y mensaje personalizado La configuración vigente del módulo de reactivación

EjecucionCampaña

La configuración vigente del módulo de reactivación El conjunto de todas las ejecuciones realizadas de MI-03

ClienteCampaña

Representa el seguimiento de un Cliente en una EjecucionCampaña: si fue contactado o no respondió El conjunto de todos los registros de seguimiento por cliente por ejecución

## 3.1.3 Relaciones entre los atributos

Concepto A Asociación Concepto B Persona

posee Usuario

Usuario

tiene asignado Rol

Usuario

inicia

Sesión

Persona

especializa a Cliente

Persona

especializa a Empleado

Cliente

posee CarritoOnline

CarritoOnline contiene ItemCarrito

ItemCarrito referencia Producto

Multiplicidad Descripción 1 - 0..1 Una Persona puede

poseer una cuenta de Usuario en el sistema.

## 0..* - 1 Todo Usuario tiene

asignado un único Rol. 1 - 0..* Un Usuario puede haber iniciado múltiples Sesiones. 1 - 0..1 Una Persona puede especializarse como Cliente. 1 - 0..1 Una Persona puede especializarse como Empleado. 1 - 0..1 Un Cliente posee como máximo un CarritoOnline activo. 1 - 0..* Un CarritoOnline contiene cero o más ItemCarrito.

## 0..* - 1 Cada ItemCarrito

referencia exactamente a un Producto.

ItemCarrito referencia ModalidadProducto 0..* - 1 Cada ItemCarrito referencia a una ModalidadProducto.

Cliente

genera SolicitudPedidoOnline 1 - 0..* Un Cliente puede

SolicitudPedidoOnline origina Pedido

SolicitudPedidoOnline contiene ItemSolicitud

ItemSolicitud referencia Producto haber generado múltiples SolicitudPedidoOnline .

## 0..1 - 0..1 Una

SolicitudPedidoOnline aprobada origina un único Pedido. 1 - 0..* Una SolicitudPedidoOnline puede contener múltiples ItemSolicitud.

## 0..* - 1 Cada ItemSolicitud

referencia a un Producto.

ItemSolicitud referencia ModalidadProducto 0..* - 1 Cada ItemSolicitud referencia a una ModalidadProducto.

Empleado

registra

Venta

contiene

DetalleVenta referencia

DetalleVenta referencia

Venta

se paga con

Pedido

se paga con

Pedido

genera

Pedido

contiene

Pedido

tiene

Pago

utiliza

Cliente

realiza

Pedido

contiene

DetallePedido referencia

Producto

se clasifica en

Producto

tiene

Producto

tiene registrado

Producto

tiene

Receta

contiene

DetalleReceta referencia

Venta

1 - 0..* Un Empleado registra

múltiples Ventas en mostrador. DetalleVenta 1 - 1. * Toda Venta contiene al menos un DetalleVenta. Producto 0. * - 1 Cada DetalleVenta referencia a un Producto. ModalidadProducto 0. * - 1 Cada DetalleVenta referencia a una ModalidadProducto. Pago 1 - 1 Toda Venta se liquida con exactamente un Pago. Pago 1 - 1. * Un Pedido registra uno o más Pagos (seña y saldo). OrdenDeProduccion 1 - 0. 1 Un Pedido confirmado genera una OrdenDeProduccion. PisoTorta 1 - 0. 5 Un Pedido de torta contiene de 1 a 5 PisoTorta. EstadoPedido 0. * - 1 Todo Pedido tiene exactamente un EstadoPedido activo. MedioPago 0. * - 1 Todo Pago utiliza exactamente un MedioPago. Pedido 1 - 0.

* Un Cliente puede realizar múltiples Pedidos. DetallePedido 1 - 0. * Un Pedido de mesa dulce contiene DetallePedido. Producto 0. * - 1 Cada DetallePedido referencia a un Producto. CategoriaProducto 0. * - 0. * Un Producto pertenece a una o más CategoriaProducto. ModalidadProducto 1 - 1. * Todo Producto tiene al menos una ModalidadProducto. StockVidriera 1 - 0. 1 Un Producto puede tener un registro de StockVidriera. Receta 1 - 0. 1 Un Producto elaborado tiene una única Receta. DetalleReceta 1 - 1. * Toda Receta contiene al menos un DetalleReceta. Insumo

## 0..* - 1 Cada DetalleReceta

referencia a un Insumo.

DetalleReceta se mide en UnidadMedida

Insumo

se mide en UnidadMedida

Insumo

se almacena en LoteInsumo

LoteInsumo proviene de Proveedor

MovimientoInsumo afecta a LoteInsumo

Insumo

es abastecido por Proveedor

SolicitudCotizacion contiene DetalleSdC

DetalleSdC referencia Insumo

## 0..* - 1 Cada DetalleReceta

especifica su UnidadMedida.

## 0..* - 1 Todo Insumo

especifica su UnidadMedida base. 1 - 0..* Un Insumo se almacena en cero o más LoteInsumo.

## 0..* - 0..1 Un LoteInsumo

puede provenir de un Proveedor.

## 0..* - 1 Cada

MovimientoInsumo afecta a un LoteInsumo.

## 0..* - 0..* Un Insumo puede ser

abastecido por varios Proveedores. 1 - 1..* Toda SolicitudCotizacion contiene al menos un DetalleSdC.

## 0..* - 1 Cada DetalleSdC

referencia a un Insumo.

EjecucionCampaña pertenece a CampañaReactivacion 0..* - 1 Toda

EjecucionCampaña pertenece a CampañaReactivacio n.

ClienteCampaña pertenece a EjecucionCampaña 0..* - 1 Cada

ClienteCampaña referencia Cliente

Venta

asocia Cliente opcionalmente

SolicitudCotizacion se envía a Proveedor

Insumo

tiene asignado Proveedor

MovimientoInsumo es registrado por Empleado

Auditoria

es registrada por Usuario

CierreCaja es realizado por Empleado

ClienteCampaña pertenece a una EjecucionCampaña.

## 0..* - 1 Cada

ClienteCampaña referencia a un Cliente.

## 0..* - 0..1 Una Venta en POS

puede asociarse a un Cliente registrado.

## 0..* - 1 Toda

SolicitudCotizacion se envía a un Proveedor.

## 0..* - 0..1 Un Insumo tiene un

Proveedor Principal asignado para MI-02.

## 0..* - 1 Todo

MovimientoInsumo es registrado por un Empleado.

## 0..* - 0..1 Un registro de

Auditoria puede asociarse al Usuario emisor.

## 0..* - 1 Todo CierreCaja es

realizado por un Empleado autorizado.

Venta

pertenece a CierreCaja

Pago

pertenece a CierreCaja

Comprobante emite para Venta

Comprobante emite para Pago

IngredienteReceta compone Receta

IngredienteReceta referencia Insumo

PisoTorta

pertenece a Pedido

StockVidriera mantiene stock de Producto

ItemCarrito pertenece a CarritoOnline

## 0..* - 0..1 Una Venta queda

comprendida dentro de un CierreCaja diario.

## 0..* - 0..1 Un Pago queda

comprendido dentro de un CierreCaja diario.

## 0..1 - 1 Un Comprobante se

emite para respaldar una Venta.

## 0..1 - 1 Un Comprobante se

emite para respaldar un Pago de pedido.

## 1..* - 1 Cada

IngredienteReceta forma parte de una Receta.

## 0..* - 1 Cada

IngredienteReceta referencia a un Insumo.

## 1..5 - 1 Cada PisoTorta

pertenece a exactamente un Pedido.

## 0..1 - 1 Cada registro de

StockVidriera corresponde a un Producto.

## 0..* - 1 Cada ItemCarrito

pertenece a un CarritoOnline.

ItemSolicitud pertenece a SolicitudPedidoOnline 0..* - 1 Cada ItemSolicitud

DetalleVenta pertenece a Venta

DetallePedido pertenece a Pedido

DetalleReceta pertenece a Receta

LoteInsumo almacena Insumo pertenece a una SolicitudPedidoOnline .

## 1..* - 1 Cada DetalleVenta

pertenece a una Venta.

## 0..* - 1 Cada DetallePedido

pertenece a un Pedido.

## 1..* - 1 Cada DetalleReceta

pertenece a una Receta.

## 0..* - 1 Cada LoteInsumo

almacena unidades de un único Insumo.

DetalleSdC pertenece a SolicitudCotizacion 1..* - 1 Cada DetalleSdC

## 3.1.4 Descripción de los Atributos

pertenece a una SolicitudCotizacion.

Concepto

Atributo – Descripción Persona nombre: Nombre de pila de la persona.

apellido: Apellido de la persona.

telefono: Numero de telefono principal de contacto.

email: Correo electronico de contacto.

fechaNacimiento: Fecha de nacimiento de la persona. Usuario contrasena: Hash de la clave de acceso.

activo: Estado de habilitacion de la cuenta.

ultimoAcceso: Fecha y hora del inicio de sesion mas reciente.

intentosFallidos: Contador de intentos fallidos consecutivos.

origenAuth: Mecanismo de autenticacion utilizado. Rol nombre: Nombre identificador del rol.

descripcion: Detalle de responsabilidades y permisos del rol. Sesion token: Identificador o token firmado emitido para la sesion.

fechaInicio: Fecha y hora de inicio de la sesion.

fechaCierre: Fecha y hora de finalizacion o expiracion.

estado: Estado actual de la sesion. Empleado estado: Condicion operativa del trabajador.

fechaAlta: Fecha de incorporacion registrada.

fechaBaja: Fecha de desvinculacion o baja logica.

primerLogin: Indicador de si debe cambiar la clave provisoria. Cliente estado: Estado del cliente en el sistema.

fechaRegistro: Fecha y hora de alta del cliente.

fechaUltimaCompra: Fecha de la ultima compra o pedido registrado.

notaInterna: Observaciones o notas operativas sobre el cliente. CarritoOnline fechaCreacion: Marca temporal de creacion del carrito.

fechaUltimaModificacion: Marca temporal de la ultima actualizacion. ItemCarrito cantidad: Numero de unidades seleccionadas.

precioUnitarioVigente: Precio unitario capturado al agregar el item. ItemSolicitud cantidad: Numero de unidades solicitadas del producto.

precioUnitarioVigente: Precio unitario capturado al incluir el item. SolicitudPedidoOnline descripcion: Detalle explicativo de la solicitud o evento.

fechaSolicitud: Fecha y hora en que se registro la solicitud.

estado: Estado de gestion de la solicitud. Venta numeroVenta: Identificador unico o numero de comprobante.

fechaHora: Fecha y hora exacta de la venta.

canalOrigen: Canal por el cual se origino la venta.

estado: Estado de la venta.

porcentajeDescuento: Porcentaje de descuento aplicado.

operadorDescuento: Nombre o identificador de quien autorizo el descuento. DetalleVenta cantidad: Numero de unidades vendidas.

precioUnitario: Precio unitario aplicado en la transaccion. Pago monto: Importe cobrado en la operacion.

fechaHora: Fecha y hora del registro del pago.

tipo: Categoria o concepto del pago.

comprobante: Numero de comprobante o referencia de transaccion.

estado: Estado de confirmacion del pago. MedioPago nombre: Nombre comercial del medio de pago.

descripcion: Detalle de condiciones o recargos asociados. Pedido numeroPedido: Identificador unico del encargo.

fechaPedido: Fecha y hora de registro del pedido.

fechaEntregaComprometida: Fecha y hora acordada para la entrega.

canalOrigen: Canal por el que ingresaron datos.

tipoPedido: Categoria de composicion.

cubierta: Tipo de terminacion.

tematica: Descripcion libre del tema y diseno.

dedicatoria: Texto libre para escribir sobre el pedido.

porcentajeSena: Porcentaje del monto total exigido como anticipo.

descripcion: Instrucciones generales o notas del encargo. DetallePedido descripcionItem: Descripcion del producto o servicio personalizado.

cantidad: Numero de unidades solicitadas.

precioUnitario: Precio pactado por unidad. EstadoPedido nombre: Nombre de la etapa.

descripcion: Explicacion de las operaciones permitidas y bloqueadas. PisoTorta numeroPiso: Numero de orden del piso.

forma: Silueta geometrica.

pesoKg: Peso estimado en kilogramos del piso.

porcionesEstimadas: Cantidad calculada de porciones.

sabor: Sabor de bizcochuelo.

saborPersonalizado: Descripcion especial cuando el sabor es personalizado.

relleno: Relleno seleccionado.

rellenoPersonalizado: Descripcion especial cuando el relleno es personalizado. CategoriaProducto nombre: Denominacion comercial de la categoria.

descripcion: Explicacion sobre los productos agrupados. Producto nombre: Nombre comercial del producto.

descripcion: Detalle comercial e informativo.

precioBase: Precio de referencia base.

precioVenta: Precio sugerido al publico.

costoPackaging: Costo asignado a envases.

costoManoObra: Costo asignado a la mano de obra.

porcentajeGastosIndirectos: Porcentaje recargado por costos fijos.

unidadMedidaBase: Unidad en la que se expresa el producto.

activo: Indicador de visibilidad en catalogo. ModalidadProducto nombre: Nombre de la variante o presentacion.

precioVenta: Importe de venta fijado para la presentacion.

activo: Estado de disponibilidad de la variante. Receta nombre: Nombre identificatorio de la formula.

rendimientoPorLote: Unidades o volumen producidos por tanda.

descripcionElaboracion: Pasos e instrucciones tecnicas.

unidadRendimiento: Unidad de medida en que se expresa el rendimiento. DetalleReceta cantidadRequerida: Cantidad de insumo requerida para la receta.

unidad: Unidad de medida asociada a la cantidad. Insumo nombre: Nombre o denominacion comercial del insumo.

descripcion: Especificaciones tecnicas complementarias.

unidadMedida: Unidad base para el control de inventario.

stockMinimo: Umbral inferior para alertas.

stockMaximo: Nivel objetivo para calcular la reposicion.

esPerecedero: Indicador de si el insumo exige fecha de vencimiento. LoteInsumo fechaIngreso: Fecha y hora en que el lote ingreso al deposito.

fechaVencimiento: Fecha de caducidad del lote.

cantidadInicial: Cantidad ingresada originalmente.

cantidadRestante: Cantidad aun no consumida.

precioUnitarioCompra: Precio por unidad pagado al adquirir el lote.

estado: Situacion actual del lote. OrdenDeProduccion fechaCreacion: Fecha y hora en que fue generada la orden.

fechaInicioSugerida: Fecha recomendada para iniciar la preparacion.

tiempoEstimadoDias: Dias estimados de trabajo requeridos.

estado: Avance en cocina de la orden. UnidadMedida nombre: Nombre completo de la unidad de medida.

sigla: Abreviatura estandar de la unidad. MovimientoInsumo tipoMovimiento: Sentido de la operacion de inventario.

cantidad: Volumen de insumo afectado.

fechaHora: Fecha y hora exacta del registro.

motivo: Explicacion o justificacion del movimiento.

Proveedor

nombre: Razon social o nombre comercial.

contacto: Nombre de la persona de contacto.

email: Correo electronico para envio de solicitudes.

telefono: Telefono de contacto comercial.

activo: Estado de la relacion comercial. SolicitudCotizacion numeroSdc: Identificador unico de la solicitud.

fechaEnvio: Fecha y hora de despacho del correo.

emailDestino: Correo al que se envio la solicitud.

estado: Estado del tramite.

fechaRespuesta: Fecha en que se registro la respuesta. DetalleSdC cantidadSolicitada: Cantidad de insumo requerida.

precioCotizado: Precio unitario informado por el proveedor. StockVidriera cantidadDisponible: Unidades disponibles para la venta.

fechaUltimaActualizacion: Fecha y hora de la ultima modificacion.

precioVentaActual: Precio unitario de venta al momento de la reposicion.

estado: Estado del stock disponible. PeriodoNoLaborable fechaDesde: Fecha de inicio de la suspension de actividades.

fechaHasta: Fecha de finalizacion de la suspension.

motivo: Explicacion o causa del periodo no laborable. ConfiguracionSistema capacidadMaxSemanal: Limite global de pedidos procesables por semana.

porcentajeAlertaCapacidad: Porcentaje de ocupacion que dispara la alerta.

anticipacionMinimaDias: Dias minimos de antelacion para pedidos.

porcentajeSenaDefecto: Porcentaje estandar exigido como anticipo.

limitePedidosPorCliente: Maximo de pedidos activos simultaneos por cliente.

diasAlertaVencimiento: Dias de anticipacion para avisar vencimientos.

costoManoObraHora: Valor hora de mano de obra para costos. CampanaReactivacion diasInactividad: Umbral de dias sin compras para considerar inactivo.

plantillaCorreo: Texto del correo con variables personalizables.

frecuenciaCron: Expresion de programacion del job automatizado.

duracionCodigoDias: Dias de validez del codigo de descuento.

porcentajeDescuento: Porcentaje de descuento ofrecido en la campana.

activa: Indicador de si el modulo esta activo. EjecucionCampana fechaEjecucion: Fecha y hora en que se ejecuto la campana.

totalContactados: Cantidad total de clientes a los que se envio el correo.

totalReactivados: Cantidad de clientes que realizaron una compra posterior. ClienteCampana fechaVencimientoCodigo: Fecha limite para canjear el beneficio.

fechaReactivacion: Fecha en la que se concreto la compra asociada.

estado: Estado del cliente ante la campana. ProduccionVidriera fechaElaboracion: Fecha y hora en que se registro la tanda producida.

cantidadProducida: Unidades o lotes elaborados para reposicion. HistorialPrecioInsumo precioAnterior: Precio unitario que regia antes del cambio.

precioNuevo: Precio unitario actualizado.

fechaDesde: Fecha y hora a partir de la cual rige el nuevo precio.

fechaHasta: Fecha y hora en que dejo de regir el precio anterior. HistorialPrecioProducto precioVentaAnterior: Precio de venta que regia antes del cambio.

precioVentaNuevo: Precio de venta actualizado.

costoCalculadoAnterior: Costo total segun receta al modificar.

fechaDesde: Fecha y hora a partir de la cual rige el nuevo precio.

fechaHasta: Fecha y hora en que dejo de regir el precio anterior. Auditoria fechaHora: Marca temporal exacta del evento auditado.

entidadAfectada: Nombre de la tabla o concepto modificado.

idRegistroAfectado: Identificador unico de la entidad modificada. DetalleAuditoria campoModificado: Nombre del atributo que cambio de valor.

valorAnterior: Valor previo a la modificacion.

valorNuevo: Valor asignado tras la modificacion. TipoAccionAuditoria nombre: Tipo de operacion realizada.

descripcion: Explicacion del tipo de accion registrada. EscalaReceta factorEscala: Factor de multiplicacion para ajustar la cantidad.

cantidadProducidaCalculada: Cantidad total resultante de escalar la receta.

ComponenteProducto

EstimacionCostoTorta

CambioEstadoPedido

CierreCaja cantidad: Numero de unidades de la receta o subproducto. costoParcial: Costo asignado a la fraccion del ingrediente. costoInsumos: Suma del costo de materias primas necesarias. costoManoObra: Importe estimado de mano de obra. costoDiseno: Costo adicional asignado por complejidad decorativa. montoTotalEstimado: Suma total calculada para el diseno. fechaHora: Marca temporal exacta del cambio de estado. observaciones: Notas breves registradas al realizar la transicion. fechaHora: Fecha y hora de realizacion del cierre diario. montoTotalEfectivo: Suma total recabada en efectivo. montoTotalDigital: Suma total recabada mediante pagos digitales. montoTotalGeneral: Suma acumulada total del dia.

## 3.1.5 Diagrama Conceptual

## 3.2 Comportamiento Del Sistema

## 3.2.1 Diagrama de Secuencia de Sistemas a Nivel Sistema y Contratos

## Gestión de Seguridad y Acceso.

UC-01 — Iniciar Sesión con Credenciales.

Contrato de Operación

Nombre

iniciarSesion(email: String, password: String)

Responsabilidad Valida las credenciales del usuario y genera una sesión autenticada con el rol

correspondiente.

Tipo

Sistema

Referencias cruzadas UC-01

Excepciones

Si el correo no existe o la contraseña es incorrecta, se muestra un mensaje de error genérico sin detalles. Si la cuenta está inactiva, se bloquea el acceso e informa la suspensión.

Salida

Redirección al panel correspondiente al rol del usuario.

Precondiciones El usuario no tiene sesión activa. Existe un perfil registrado en el sistema con

ese correo electrónico y estado activo.

Postcondiciones

● Se creó una instancia de Sesion. Sesion.token.

● se estableció con el JWT generado. Sesion.rol ● se estableció con el rol del Usuario. Sesion.fechaCaducidad.

● se estableció. Sesion se asoció con el Usuario correspondiente.

UC-02 — Iniciar Sesión con Google (OAuth 2.0).

Contrato de Operación

Nombre

procesarCallbackGoogle(tokenGoogle: String)

Responsabilidad Valida el token recibido de Google, recupera los datos de identidad e inicia la

sesión del usuario, creando un perfil de cliente si es su primer acceso desde la tienda web.

Tipo

Sistema

Referencias cruzadas UC-02

Excepciones

Si la validación del token falla o Google no responde, se interrumpe el flujo. Si el correo no existe y la petición proviene del panel interno, el acceso es rechazado.

Salida

Redirección al panel correspondiente al rol del usuario.

Precondiciones El tokenGoogle fue emitido por Google Identity y no ha expirado. El sistema

recibió la respuesta del callback OAuth.

Postcondiciones

● Si el correo no existía en la BD y la petición provenía de la tienda

web: ● se creó una instancia de Cliente; Cliente.nombre, Cliente.email fueron establecidos; Cliente.estado = "Activo" fue establecido; Cliente.rol =

"Cliente" fue establecido.

● Se creó una instancia de Sesion. Sesion.token, Sesion.rol y

Sesion.fechaCaducidad fueron establecidos. Sesion ● se asoció con el Usuario (nuevo o existente).

Notas

UC-03 — Autorregistrarse como Cliente.

Contrato de Operación

Nombre

registrarCliente(nombre: String, apellido: String, telefono: String, email: String, password: String)

Responsabilidad Crear una cuenta de cliente desde la interfaz pública de la tienda web.

Tipo

Sistema

Referencias cruzadas UC-03 — Autorregistrarse como Cliente

Excepciones

Si el email ya pertenece a otro usuario, indicar errorEmailDuplicado. Si el número de teléfono ya está registrado, indicar errorTelefonoDuplicado.

Salida

Sesión iniciada con redirección automática al catálogo comercial.

Precondiciones El usuario no tiene sesión activa en la plataforma.

Postcondiciones • Se creó una instancia de Persona con los datos ingresados.

- Se creó una instancia de Usuario asociada a Persona.
- Se modificó Usuario.contraseña al hash correspondiente.
- Se asoció el Rol de "Cliente" al Usuario.
- Se creó una instancia de Cliente asociada al Usuario con estado "Activo".
- Se generó una instancia de Sesion activa.

UC-04 — Cerrar Sesión.

Contrato de Operación

Nombre

cerrarSesion()

Responsabilidad Invalidar la sesión activa del usuario y revocar el token de autenticación.

Tipo

Sistema

Referencias cruzadas UC-04 — Cerrar Sesión

Excepciones

Si el token ya expiró o es inválido, se efectúa la redirección al login registrando la desconexión.

Salida

Redirección a la pantalla de inicio de sesión.

Precondiciones Existe una instancia de Sesion activa asociada al Usuario.

Postcondiciones • Se modificó Sesion.estado a "Cerrada".

- Se modificó Sesion.fechaCierre a la fecha y hora actuales.
- Se invalidó el token JWT del usuario.

UC-05 — Recuperar Contraseña.

Contrato de Operación

Nombre

solicitarRecuperacionContraseña(email: String)

Responsabilidad Generar un token de restablecimiento temporal y despachar el correo con el

enlace de recuperación.

Tipo

Sistema

Referencias cruzadas UC-05 — Recuperar Contraseña

Excepciones

Si el email no está registrado o la cuenta está inactiva, se emite una respuesta idéntica genérica por motivos de seguridad.

Salida

Mensaje "Si el correo está registrado, recibirás un enlace en breve."

Precondiciones El usuario solicita la recuperación desde la interfaz pública de acceso.

Postcondiciones • Si el correo existe: se creó una instancia de TokenRecuperacion asociada al

Usuario.

- Se estableció TokenRecuperacion.expiracion a 1 hora a partir de la fecha

actual.

- Se envió un correo transaccional con el enlace seguro de restablecimiento.

UC-06 — Cambiar Contraseña.

Contrato de Operación

Nombre

cambiarContraseña(passwordActual: String, nuevaPassword: String)

Responsabilidad Permitir a un usuario autenticado modificar su propia contraseña de acceso.

Tipo

Sistema

Referencias cruzadas UC-06 — Cambiar Contraseña

Excepciones

Si la contraseña actual no coincide, indicar errorPasswordIncorrecta. Si la nueva clave no cumple los requisitos de seguridad, indicar errorRequisitosSeguridad.

Salida

Mensaje de confirmación "Contraseña actualizada con éxito."

Precondiciones El usuario cuenta con una sesión autenticada en el sistema.

Postcondiciones • Se modificó Usuario.contraseña al hash de la nueva clave.

- Se actualizó la fecha de última modificación de credenciales.

UC-07 — Registrar Usuario Empleado .

Contrato de operación

Nombre

registrarEmpleado(nombre: String, apellido: String, email: String, passwordProvisoria: String, rol: String)

Responsabilidad Alta de una cuenta de usuario interna de personal corporativo con

credenciales temporales.

Tipo

Sistema

Referencias cruzadas UC-07 — Registrar Usuario Empleado

Excepciones

Si el correo electrónico ya se encuentra registrado en el sistema, indicar errorCorreoDuplicado.

Salida

Confirmación de alta y notificación enviada al empleado con credenciales temporales.

Precondiciones El usuario autenticado posee el rol de Administrador (ACT-01).

Postcondiciones • Se creó una instancia de Persona con los datos personales.

- Se creó una instancia de Usuario con contraseña provisoria.
- Se asoció el Rol especificado al Usuario.
- Se creó una instancia de Empleado con estado "Activo" y primerLogin = true.
- Se modificó Empleado.fechaAlta con la fecha actual.
- Se envió correo de bienvenida con credenciales temporales.

UC-08 — Buscar Usuario Empleado.

Nombre

buscarEmpleado(criterio: String)

Responsabilidad Consultar y filtrar la lista de usuarios de personal según nombre, correo o rol.

Tipo

Sistema

Referencias cruzadas UC-08 — Modificar Datos de Usuario Empleado

Excepciones

Si no existen coincidencias, emitir el mensaje "No se encontraron empleados que coincidan con la búsqueda."

Salida

Listado consolidado de registros de empleados con sus estados y roles.

Precondiciones El usuario autenticado posee el rol de Administrador.

Postcondiciones Ninguna (operación de consulta pura de datos).

UC-09 — Modificar Datos de Usuario Empleado.

Contrato de Operación

Nombre

guardarCambiosEmpleado(idEmpleado: Integer, nombre: String, apellido: String, email: String, rol: String)

Responsabilidad Actualizar los datos personales, de contacto o el perfil de acceso de un

empleado registrado.

Tipo

Sistema

Referencias cruzadas UC-09 — Modificar Datos de Usuario Empleado

Excepciones

Si el nuevo correo electrónico ya pertenece a otro usuario registrado, indicar errorCorreoDuplicado.

Salida

Confirmación de actualización exitosa en pantalla.

Precondiciones Existe una cuenta de Empleado registrada con idEmpleado. El Administrador

posee sesión autenticada.

Postcondiciones • Persona.nombre y Persona.apellido fueron actualizados.

- Persona.email fue actualizado.
- Se asoció el nuevo Rol especificado al Usuario.

UC-10 — Dar de Baja Usuario Empleado

Nombre

confirmarBajaEmpleado(idEmpleado: Integer) Responsabilidad Desactivar la cuenta de un empleado de forma lógica, revocando sus accesos y cerrando sus sesiones activas. Tipo Sistema Referencias cruzadas UC-10 — Dar de Baja Usuario Empleado Excepciones Si la cuenta a desactivar es la única cuenta activa con el rol de Administrador en el sistema, se bloquea la operación emitiendo el mensaje correspondiente. Salida Confirmación de cuenta desactivada y sesiones invalidadas. Precondiciones Existe un Empleado registrado con idEmpleado en estado activo. El usuario autenticado posee rol Administrador. La cuenta no es la única cuenta activa con rol Administrador. Postcondiciones • Empleado.estado = "Inactivo" fue establecido.

- Se registró Empleado.fechaBaja con la fecha actual.
- Si el usuario poseía sesiones activas, se invalidaron sus tokens JWT.

Gestión de Tienda Online

UC-11 — Consultar Catálogo Público Web.

Contrato de operación Nombre

consultarCatalogo() Responsabilidad Recuperar y presentar el listado de productos disponibles del catálogo público, sin requerir autenticación. Tipo Sistema Referencias cruzadas UC-11 — Consultar Catálogo Público Web Excepciones Ninguna. Si no hay productos activos, se retorna lista vacía. Salida Listado de productos activos con nombre, descripción, imagen referencial y precio base Precondiciones - Postcondiciones -

Nombre

filtrarCatalogo(criterio: String, categoria: String) Responsabilidad Recuperar y presentar el subconjunto del catálogo que coincida con el criterio de búsqueda y/o categoría seleccionada. Tipo sistema Referencias cruzadas cruzadas: UC-11 — Consultar Catálogo Público Web Excepciones Si no hay coincidencias, se retorna lista vacía. Salida Subconjunto filtrado de productos con nombre, descripción, imagen y precio base. Precondiciones - Postcondiciones -

UC-12 — Solicitar Torta Personalizada Online.

Contrato de Operación

Nombre

solicitarTortaPersonalizada(descripcion: String, fechaEntrega: Fecha, imagenReferencia: Archivo)

Responsabilidad Registrar la solicitud de una torta personalizada enviada por el cliente

desde la tienda web. La solicitud se confirma automáticamente y deriva en un Pedido formal al acreditarse el pago de la seña

Tipo

Sistema

Referencias cruzadas UC-11 — Solicitar Torta Personalizada Online

Excepciones Si la descripción está vacía, indicar errorDescripcionRequerida. Si la

fecha de entrega no respeta la anticipación mínima configurada, indicar errorAnticipacionInsuficiente(plazoMinimo)

Salida

Confirmación de solicitud recibida con número de seguimiento

Precondiciones El Cliente está autenticado

Postcondiciones • Se creó una instancia de SolicitudPedidoOnline asociada al Cliente

- Se modificó SolicitudPedidoOnline.estado a PENDIENTE
- Se modificó SolicitudPedidoOnline.fechaSolicitud a la fecha y hora

actuales

- Se almacenó SolicitudPedidoOnline.imagenReferencia si fue

proporcionada

UC-13 — Agregar Mesa Dulce al Pedido.

Contrato de Operación

Nombre

agregarItemMesaDulce(idSolicitud: Integer, idProducto: Integer, idModalidad: Integer, cantidad: Integer) Responsabilidad Agregar un producto al detalle de una solicitud de mesa dulce en curso Tipo Sistema Referencias cruzadas UC-12 — Agregar Mesa Dulce al Pedido; UC-13 Excepciones Si la SolicitudPedidoOnline no pertenece al cliente autenticado, indicar errorAccesoDenegado. Si el Producto o la ModalidadProducto no existen o están inactivos, indicar errorProductoNoDisponible. Si cantidad ≤ 0, indicar errorCantidadInvalida Salida Solicitud actualizada con el nuevo ítem Precondiciones El Cliente está autenticado. La SolicitudPedidoOnline existe con estado PENDIENTE. El Producto y la ModalidadProducto existen y están activos

Postcondiciones • Se creó una instancia de ItemSolicitud asociada a la

SolicitudPedidoOnline

- Se modificó ItemSolicitud.cantidad a la cantidad indicada • Se

modificó ItemSolicitud.precioUnitarioVigente al precio actual de la ModalidadProducto

- Se asoció el ítem al Producto y a la ModalidadProducto

UC-14 — Solicitar Mesa Dulce Online.

Contrato de Operación

Nombre

solicitarMesaDulce(cantidadPersonas: Integer, descripcion: String, fechaEvento: Fecha, items[])

Responsabilidad Registrar la solicitud de una mesa dulce personalizada con los

productos seleccionados por el cliente

Tipo

Sistema

Referencias cruzadas UC-13 — Solicitar Mesa Dulce Online

Excepciones Si cantidadPersonas ≤ 0, indicar errorDatosInvalidos. Si la fecha de

evento no respeta la anticipación mínima, indicar

errorAnticipacionInsuficiente(plazoMinimo). Si algún producto de items[] está inactivo, indicar errorProductoNoDisponible

Salida

Confirmación de solicitud con número de seguimiento

Precondiciones El Cliente está autenticado

Postcondiciones • Se creó una instancia de SolicitudPedidoOnline asociada al Cliente

- Se modificó SolicitudPedidoOnline.estado a PENDIENTE
- Se modificó SolicitudPedidoOnline.fechaSolicitud a la fecha y hora

actuales

- Se crearon instancias de ItemSolicitud por cada producto en items[]

asociadas a la SolicitudPedidoOnline

UC-15 — Comprar Productos Estándar Online.

Contrato de Operación

Nombre

registrarCompraOnline(items[], idMedioPago: Integer)

Responsabilidad Registrar la compra de productos estándar del catálogo realizada a

través de la tienda web

Tipo

Sistema

Referencias cruzadas UC-14 — Comprar Productos Estándar Online; UC-15

Excepciones Si items[] está vacío, indicar errorSinProductos. Si algún producto fue

desactivado, indicar errorProductoNoDisponible(productos[]). Si el pago falla, indicar errorPago

Salida

Confirmación de compra con número de venta

Precondiciones El Cliente está autenticado. Todos los Producto y ModalidadProducto

referenciados existen y están activos. El MedioPago existe

Postcondiciones • Se creó una instancia de Venta con canalOrigen = ONLINE

- Se crearon instancias de DetalleVenta por cada ítem con el precio

vigente al momento de la compra

- Se asociaron los DetalleVenta a la Venta
- Se creó una instancia de Pago de tipo COMPLETO asociada a la

Venta

- Se asoció el Pago al MedioPago
- Se modificó Cliente.ultimaCompra a la fecha actual

UC-16 — Pagar mediante Billetera Virtual.

Contrato de Operación

Nombre

iniciarPagoQR(idVenta: Integer, monto: Decimal)

Responsabilidad Generar una orden de pago en MercadoPago y devolver el QR para

que el cliente escanee con su billetera virtual

Tipo

Sistema Referencias cruzadas UC-16 — Pagar mediante Billetera Virtual; MI-MercadoPago Excepciones Si MercadoPago no responde, indicar errorServicioPagoNoDisponible.

Si la Venta ya tiene un pago registrado, indicar errorVentaYaPagada Salida Código QR para escanear con la billetera virtual Precondiciones La Venta existe y su Pago está pendiente. El servicio de MercadoPago está disponible Postcondiciones • Se modificó Pago.estado a PENDIENTE_CONFIRMACION

- Se registró el payment_id de MercadoPago en el Pago

Nombre

confirmarPagoQR(paymentId: String, hmacSignature: String) Responsabilidad Recibir la confirmación de pago de MercadoPago via webhook, verificar la firma HMAC y registrar el pago como completado Tipo Sistema Referencias cruzadas UC-15 — Pagar mediante Billetera Virtual; MI-MercadoPago Excepciones Si la firma HMAC no es válida, rechazar la notificación. Si el paymentId no corresponde a ninguna venta pendiente, ignorar la notificación Salida HTTP 200 a MercadoPago confirmando recepción Precondiciones Existe un Pago con el paymentId en estado PENDIENTE_CONFIRMACION. La firma HMAC es válida Postcondiciones • Se modificó Pago.estado a COMPLETADO

- Se modificó Pago.fecha a la fecha y hora de la confirmación

Notas

Esta operación es invocada por MercadoPago, no por el cliente

UC-17 — Consultar Estado de Pedido Propio.

Contrato de operación

Nombre

consultarMisPedidos() Responsabilidad Recuperar y presentar el listado de pedidos registrados por el cliente autenticado. Tipo Sistema Referencias cruzadas UC-17 — Consultar Mis Pedidos Excepciones Ninguna. Si el cliente no tiene pedidos, se retorna lista vacía. Salida Lista de pedidos del cliente con número, tipo, fecha, estado actual y monto total. Precondiciones El usuario autenticado posee rol Cliente. Postcondiciones -

UC-18 — Consultar Historial de Compras Propio.

Contrato de la operación Nombre

consultarHistorialCompras() Responsabilidad Recuperar y presentar el historial de compras online completadas por el cliente autenticado. Tipo Sistema Referencias cruzadas UC-18 — Consultar Historial de Compras Excepciones Ninguna. Si no hay compras, se retorna lista vacía. Salida Listado de ventas completadas con fecha, productos adquiridos, monto total y medio de pago utilizado. Precondiciones El usuario autenticado posee rol Cliente. Postcondiciones -

UC-19 — Cancelar Pedido Personalizado Online.

Contrato de Operación Nombre

cancelarPedidoOnline(idPedido: Integer, motivo: String) Responsabilidad Cancelar un pedido personalizado solicitado online, siempre que el estado lo permita Tipo Sistema Referencias cruzadas UC-19 — Cancelar Pedido Personalizado Online Excepciones Si el Pedido no pertenece al cliente autenticado, indicar errorAccesoDenegado. Si el estado del pedido no permite cancelación (En Producción / Listo para Entrega/ Entregado), indicar errorEstadoNoCancelable(estadoActual) Salida Confirmación de cancelación Precondiciones El cliente se encuentra autenticado en la tienda online y posee un pedido en estado "Señado" que no ha ingresado a producción. Postcondiciones • Se modificó Pedido.estado a CANCELADO

- La seña abonada se retiene conforme a la política del negocio (no se

modifica el Pago existente)

Gestión de Clientes

● UC-20 — Registrar Cliente.

Contrato de Operación

Nombre

registrarCliente(nombre: String, apellido: String, telefono: String, email: String, nota: String) Responsabilidad Almacena un nuevo perfil de cliente registrado de forma presencial por el personal del negocio. Tipo Sistema Referencias cruzadas UC-20 Excepciones Si el teléfono ya está asignado a otra cuenta, se bloquea el registro. Si el email fue ingresado y ya pertenece a otra cuenta, se bloquea el registro. Salida Confirmación de registro exitoso en pantalla.

Precondiciones El operador posee sesión activa con rol "Administrador" o "Empleado".

El telefono no se encuentra registrado en la base de datos. Si se proporcionó email, tampoco se encuentra registrado.

Postcondiciones Se creó una instancia de Cliente. Cliente.nombre y Cliente.apellido

fueron establecidos. Cliente.telefono fue establecido. Si se proporcionó email: Cliente.email fue establecido. Si se proporcionó nota: Cliente.notaInterna fue establecida. Cliente.estado = "Activo" fue establecido. Cliente.fechaAlta fue establecida con la fecha del día.

UC-21 — Buscar Cliente.

Contrato de operación

Nombre

buscarCliente(criterio: String)

Responsabilidad Recuperar y presentar el listado de clientes cuyo nombre, apellido o

teléfono coincidan con el criterio ingresado.

Tipo

Sistema

Referencias cruzadas UC-21 — Buscar Cliente

Excepciones Si no hay coincidencias, se retorna lista vacía.

Salida

Lista de clientes con nombre completo, teléfono y correo electrónico. Precondiciones El usuario autenticado posee rol Administrador o Empleado. Postcondiciones -

UC-22 — Consultar Ficha de Cliente.

Contrato de operación

Nombre

consultarFichaCliente(idCliente: Integer) Responsabilidad Recuperar y presentar todos los datos de contacto y notas del cliente indicado. Tipo sistema Referencias cruzadas UC-22 — Consultar Ficha de Cliente Excepciones Si no existe Cliente con idCliente, indicar errorClienteNoEncontrado. Salida Datos completos del cliente: nombre, apellido, teléfono, email, notas y estado de la cuenta. Precondiciones El usuario autenticado posee rol Administrador o Empleado. Existe un Cliente con el idCliente proporcionado. Postcondiciones -

UC-23 — Modificar Datos de Cliente.

Contrato de Operación

Nombre

guardarCambiosCliente(idCliente: Integer, nombre: String, apellido: String, telefono: String, email: String, nota: String) Responsabilidad Actualiza los datos de contacto y la nota interna del perfil de un cliente previamente seleccionado. Tipo Sistema Referencias cruzadas UC-23 Excepciones Si el nuevo teléfono ya pertenece a otra cuenta, se bloquea la actualización. Si el nuevo email ya pertenece a otra cuenta, se bloquea la actualización. Salida Confirmación de actualización exitosa en pantalla. Precondiciones Existe una instancia de Cliente con idCliente en estado activo. El telefono proporcionado no pertenece a ningún otro usuario del sistema.

Si se proporcionó email, tampoco pertenece a ningún otro usuario. Postcondiciones Cliente.nombre fue actualizado. Cliente.apellido fue actualizado.

Cliente.telefono fue actualizado. Si se modificó el email: Cliente.email

fue actualizado. Si se modificó la nota: Cliente.notaInterna fue actualizada.

UC-24 — Dar de Baja Cliente.

Contrato de Operación

Nombre

confirmarBajaCliente(idCliente: Integer)

Responsabilidad Desactiva el perfil del cliente de forma lógica, bloquea su acceso a la

tienda online, invalida sus sesiones activas y preserva su historial de transacciones.

Tipo

Sistema

Referencias cruzadas UC-24

Excepciones Ninguna en esta operación. La validación de pedidos activos fue

realizada en la operación previa de solicitud.

Salida

Confirmación de desactivación exitosa en pantalla.

Precondiciones Existe una instancia de Cliente con idCliente en estado activo. El

cliente no posee pedidos en estado "Señado", "En Producción" ni "Listo para Entrega". El administrador confirmó la baja mediante el diálogo de confirmación.

Postcondiciones Cliente.estado = "Inactivo" fue establecido. Si el cliente poseía

sesiones activas: todas las instancias de Sesion asociadas tuvieron su estado establecido en "Inactiva" y su token invalidado. Las asociaciones entre las Sesiones activas y el Cliente fueron rotas. Los datos históricos de transacciones del Cliente se preservaron intactos.

UC-25 — Consultar Historial de Cliente.

Contrato de operación

Nombre

consultarHistorialCliente(idCliente: Integer) Responsabilidad Recuperar y presentar el historial de pedidos y compras asociados al cliente indicado. Tipo sistema Referencias cruzadas UC-25 — Consultar Historial de Cliente Excepciones Si no existe Cliente con idCliente, indicar errorClienteNoEncontrado. Salida Historial de transacciones del cliente: pedidos realizados, compras, fechas, montos y estados. Precondiciones El usuario autenticado posee rol Administrador o Empleado. Existe un Cliente con el idCliente proporcionado. Postcondiciones -

Gestión de Punto de Venta UC-26 — Registrar Venta en Vidriera (POS).

Contrato de operación Nombre

confirmarVenta(idCliente: Integer, productos: List, medioPago: String, montoRecibido: Float) Responsabilidad Registra de forma inmutable la venta de mostrador, descuenta el stock de vidriera y emite el comprobante digital. Tipo Sistema Referencias cruzadas UC-26

Excepciones Si la cantidad de algún producto supera el stock disponible, se bloquea

la confirmación. Si el comprobante de pago digital no fue confirmado mediante UC-28, el sistema no habilita la confirmación.

Salida

Comprobante digital de la venta emitido en pantalla.

Precondiciones El operador posee sesión activa con rol "Administrador" o "Empleado".

El cliente fue asociado a la transacción mediante UC-20. Todos los productos seleccionados tienen stock suficiente en vidriera. El pago fue acreditado según el medio seleccionado.

Postcondiciones Se creó una instancia de Venta. Venta.fecha, Venta.hora, Venta.total,

Venta.medioPago y Venta.estado = "Activa" fueron establecidos. Si se aplicó descuento: Venta.porcentajeDescuento y Venta.operadorDescuento fueron establecidos. Venta se asoció con el Cliente correspondiente. Por cada ítem vendido: se creó una instancia de LineaVenta; LineaVenta.cantidad y LineaVenta.precioUnitario fueron establecidos; LineaVenta se asoció con Venta y con Producto. El atributo Stock.cantidad de cada Producto involucrado fue decrementado en las unidades vendidas. Se creó una instancia de Comprobante y se asoció con Venta.

UC-27 — Buscar Venta Histórica.

Contrato de operación

Nombre

buscarVentaHistorica(criterio: String)

Responsabilidad Recuperar y presentar el listado de ventas completadas que coincidan

con el criterio (número de ticket, nombre de cliente o fecha). Tipo sistema Referencias cruzadas UC-27 — Buscar Venta Histórica Excepciones Si no hay coincidencias, se retorna lista vacía. Salida: Lista de ventas con número de ticket, fecha, cliente (si aplica), monto total y medio de pago. Salida Lista de ventas con número de ticket, fecha, cliente (si aplica), monto total y medio de pago. Precondiciones El usuario autenticado posee rol Administrador o Empleado. Postcondiciones -

UC-28 — Anular Venta.

Contrato de Operación

Nombre

anularVenta(idVenta: Integer) Responsabilidad Cancela lógicamente una venta de mostrador errónea, revierte el stock de los productos involucrados y la excluye del balance del día. Tipo Sistema Referencias cruzadas UC-28

Excepciones Si la venta ya se encuentra en estado "Anulada", se bloquea la

operación. Si la venta pertenece a un día cuyo cierre de caja ya fue registrado, se bloquea la operación.

Salida

Confirmación de anulación exitosa en pantalla.

Precondiciones Existe una instancia de Venta con idVenta en estado "Activa". La Venta

pertenece a un día sin cierre de caja registrado. El administrador confirmó la anulación mediante el diálogo de confirmación.

Postcondiciones Venta.estado = "Anulada" fue establecido. El atributo Stock.cantidad de

cada Producto incluido en la Venta fue incrementado con las unidades restituidas. Venta.total fue descontado del total acumulado de ingresos del día en curso.

UC-29 — Confirmar Pago Digital.

Contrato de Operación

Nombre

confirmarPagoDigital(medioPago: String, operador: String)

Responsabilidad Asienta la confirmación manual de un pago digital recibido en el

mostrador y libera el flujo operativo dependiente.

Tipo

Sistema

Referencias cruzadas UC-29

Excepciones Si el monto del comprobante no coincide con el total requerido, el

sistema no avanza y devuelve el control al flujo de origen manteniendo la transacción en estado pendiente.

Salida

Control retornado al flujo que invocó el UC (UC-25 o UC-29).

Precondiciones Existe una transacción pendiente de confirmación de pago digital. El

operador verificó visualmente que el monto del comprobante coincide con el total requerido.

Postcondiciones Se creó una instancia de RegistroPagoDigital.

RegistroPagoDigital.medioPago, RegistroPagoDigital.operadorConfirmacion y RegistroPagoDigital.fechaHora fueron establecidos.

RegistroPagoDigital se asoció con la transacción correspondiente (Venta o Pedido).

UC-30 — Registrar Cobro de Seña o Saldo Final Presencial.

Contrato de Operación

Nombre

registrarCobro(idPedido: Integer, monto: Float, medioPago: String)

Responsabilidad Asienta un ingreso de dinero vinculado a un pedido personalizado y

actualiza el estado de pago de la orden según el monto acumulado.

Tipo

Sistema

Referencias cruzadas UC-30

Excepciones Si el monto ingresado supera el saldo remanente, se bloquea el

registro. Si el monto ingresado es inferior al saldo remanente, se bloquea el registro. Si el comprobante de pago digital no fue confirmado mediante UC-28, el sistema no habilita el registro.

Salida

Recibo digital del cobro emitido en pantalla.

Precondiciones Existe una instancia de Pedido con idPedido con saldo pendiente de

pago. El monto ingresado es igual al saldo remanente. El pago fue acreditado según el medio seleccionado.

Postcondiciones Se creó una instancia de RegistroCobro. RegistroCobro.monto,

RegistroCobro.medioPago y RegistroCobro.fechaHora fueron establecidos. RegistroCobro se asoció con el Pedido.

Pedido.montoAbonado fue incrementado con el monto cobrado. Si el total abonado alcanzó el 50% del total del pedido: Pedido.estadoPago = "Señado" fue establecido. Si el total abonado alcanzó el 100% del total del pedido: Pedido.estadoPago = "Pagado Completo" fue establecido.

● UC-31 — Generar Cierre de Caja Diario

Contrato de Operación

Nombre

confirmarCierreCaja()

Responsabilidad Consolida y registra de forma inmutable el resumen financiero del día y

genera el comprobante digital del cierre.

Tipo

Sistema

Referencias cruzadas UC-31

Excepciones Si ya existe un cierre de caja registrado para el día en curso, se

bloquea la operación y se muestra el cierre existente en modo solo lectura.

Salida

Comprobante digital del cierre de caja disponible para exportar en PDF.

Precondiciones El administrador posee sesión activa con rol "Administrador". No existe

un cierre de caja registrado para el día en curso.

Postcondiciones Se creó una instancia de CierreCaja. CierreCaja.fecha,

CierreCaja.hora y CierreCaja.administrador fueron establecidos.

CierreCaja.totalEfectivo, CierreCaja.totalTransferencia, CierreCaja.totalQR, CierreCaja.totalDescuentos y CierreCaja.totalGeneral fueron establecidos con los valores consolidados del día.

Se creó una instancia de ComprobanteCierre y se asoció con CierreCaja. Las transacciones registradas con posterioridad al cierre quedaron asociadas al día siguiente.

Gestión de Pedidos y Producción

UC-32 — Registrar Pedido Personalizado Presencial.

Contrato de Operación

Nombre

confirmarPedido(idCliente: Integer, tipoPedido: String, cubierta: String, tematica: String, dedicatoria: String, fechaEntrega: Fecha, horaEntrega: Hora, montoTotal: Decimal, montoSeña: Decimal, listaPisos: List, listaMesaDulce: List)

Responsabilidad Registrar un nuevo pedido personalizado presencial en el sistema con

su detalle técnico y de composición.

Tipo

Sistema

Referencias cruzadas UC-32 — Registrar Pedido Personalizado Presencial

Excepciones Si la fecha de entrega no respeta la anticipación mínima o cae en un

período no laborable, se interrumpe la operación emitiendo errorFechaInvalida. Si la capacidad semanal de la agenda está superada, se informa la advertencia correspondiente.

Salida

Confirmación de pedido registrado y número de pedido generado.

Precondiciones El operador se encuentra autenticado. El Cliente objetivo está

registrado y activo. La fecha de entrega ingresada respeta el plazo mínimo de anticipación configurado.

Postcondiciones • Se creó una instancia de Pedido.

- Pedido.numeroPedido fue generado de forma única.
- Pedido.fechaPedido fue establecida con la fecha y hora actuales.
- Pedido.fechaEntregaComprometida, Pedido.tipoPedido,

Pedido.cubierta, Pedido.tematica, Pedido.dedicatoria, Pedido.montoTotal y Pedido.montoSeña fueron establecidos.

- Pedido.canalOrigen = PRESENCIAL fue establecido.
- Pedido.estado = "PendienteDeSeña" fue establecido.
- Pedido se asoció con el Cliente correspondiente.
- Por cada elemento en listaPisos, se creó una instancia de PisoTorta

asociada al Pedido.

- Por cada elemento en listaMesaDulce, se creó una instancia de

DetallePedido asociada al Pedido.

UC-33— Buscar Pedido.

Contrato de Operación Nombre

buscarPedido(criterio: String) Responsabilidad Recuperar y presentar el listado de pedidos cuyo número, nombre de cliente o estado coincidan con el criterio ingresado. Tipo Sistema Referencias cruzadas UC-33 — Buscar Pedido Excepciones Si no hay coincidencias, se retorna lista vacía. Salida Lista de pedidos con número, cliente, fecha de entrega, estado y monto total. Precondiciones El usuario autenticado posee rol Administrador o Empleado. Postcondiciones -

UC-34 — Consultar Agenda de Pedido.

Contrato de Operación

Nombre

consultarAgendaPedido(idPedido: Integer) Responsabilidad Recuperar y presentar la línea de tiempo de estados del pedido indicado, con fechas y usuario responsable de cada transición. Tipo Sistema Referencias cruzadas UC-34 — Consultar Agenda de Pedido Excepciones Si no existe Pedido con idPedido, indicar errorPedidoNoEncontrado. Salida Historial cronológico de estados: estado anterior, estado nuevo, fecha de transición, usuario responsable. Precondiciones El usuario autenticado posee rol Administrador o Empleado. Existe un Pedido con el idPedido proporcionado. Postcondiciones -

UC-35 — Consultar Detalle de Pedido.

Contrato de Operación Nombre

consultarDetallePedido(idPedido: Integer) Responsabilidad Recuperar y presentar todos los datos del pedido indicado: ítems, personalización, fechas, pagos registrados y estado actual. Tipo Sistema Referencias cruzadas C-35 — Consultar Detalle de Pedido

Excepciones Si no existe Pedido con idPedido, indicar errorPedidoNoEncontrado. Salida

icha completa del pedido: datos del cliente, ítems con descripción y cantidad, monto total, seña registrada, saldo pendiente, estado actual y fecha estimada de entrega. Precondiciones El usuario autenticado posee rol Administrador o Empleado. Existe un Pedido con el idPedido proporcionado. Postcondiciones -

UC-36 — Modificar Pedido.

Contrato de Operación

Nombre

CO-35 — guardarCambiosPedido(idPedido: Integer, tematica: String, dedicatoria: String, fechaEntrega: Fecha, horaEntrega: Hora, detallesModificados: List) Responsabilidad Actualizar las especificaciones técnicas o de entrega de un pedido activo en función de su estado actual. Tipo Sistema Referencias cruzadas UC-36 — Modificar Pedido

Excepciones Si el pedido está en estado "EnProducción", se bloquea la modificación

de sabores, rellenos y fecha de entrega. Si el pedido está en estado "ListoParaEntrega", se bloquean todos los campos de modificación.

Salida

Confirmación de cambios guardados y agenda de producción actualizada.

Precondiciones Existe una instancia de Pedido activa con idPedido. El estado del

pedido permite las modificaciones solicitadas según las reglas de negocio.

Postcondiciones • Se modificaron Pedido.tematica y Pedido.dedicatoria con los nuevos

valores recibidos.

- Si fue alterada y el estado lo permitía:

Pedido.fechaEntregaComprometida fue actualizada.

- Si se modificaron componentes de torta o mesa dulce: las

propiedades de las instancias de PisoTorta y DetallePedido correspondientes fueron actualizadas.

- Si los cambios alteraron el costo total: Pedido.montoTotal y

Pedido.montoSeña fueron recalculados y actualizados.

UC-37 — Cancelar Pedido Presencial.

Contrato de Operación

Nombre

confirmarCancelacion(idPedido: Integer, motivo: String)

Responsabilidad Cancelar lógicamente una orden presencial y gestionar la política de

retención o reintegro de seña según corresponda.

Tipo

Sistema

Referencias cruzadas UC-37 — Cancelar Pedido Presencial

Excepciones Si el pedido está en estado "EnProducción" o posterior, la cancelación

se bloquea notificando que la orden ya ingresó a elaboración avanzada.

Salida

Confirmación de pedido cancelado y cupo liberado en la agenda.

Precondiciones Existe una instancia de Pedido con idPedido en estado

"PendienteDeSeña" o "Señado". La orden no ha ingresado a producción.

Postcondiciones • Se modificó Pedido.estado a "Cancelado".

- Se registró el motivo de cancelación asociado al Pedido.
- Se liberó la fecha ocupada en la Agenda de Producción.
- Si correspondía reintegro presencial: se creó una instancia de

MovimientoCaja de egreso por la devolución de seña.

UC-38 — Consultar Agenda de Producción.

Contrato de Operación

Nombre

consultarAgendaProduccion() Responsabilidad Recuperar y presentar el calendario de pedidos activos ordenados por fecha de entrega estimada. Tipo Sistema Referencias cruzadas Referencia cruzadas: UC-38 — Consultar Agenda de Producción Excepciones Si no hay pedidos activos, se retorna lista vacía. Salida Lista de pedidos en estado Pendiente de Seña, Señado o En Producción, con nombre del cliente, descripción del pedido, fecha estimada de entrega y estado actual Precondiciones El usuario autenticado posee rol Administrador o Empleado. Postcondiciones -

UC-39 — Gestionar Estado de Producción del Pedido.

Contrato de Operación

Nombre

avanzarEstadoPedido(idPedido: Integer)

Responsabilidad Avanzar la etapa operativa del flujo de elaboración de un pedido en la

cocina ("Iniciar Producción" o "Marcar como Listo para Entrega").

Tipo

Sistema

Referencias cruzadas UC-39 — Gestionar Estado de Producción del Pedido

Excepciones Si el pedido está en estado "PendienteDeSeña", el sistema no permite

iniciar la producción hasta que no se acredite el pago mínimo.

Salida

Notificación de cambio de estado exitoso y actualización de la tarjeta en la Agenda de Producción.

Precondiciones Existe una instancia de Pedido con idPedido en estado "Señado" o

"EnProducción".

Postcondiciones • Si el estado anterior era "Señado": Se modificó Pedido.estado a

"EnProducción".

- Si el estado anterior era "EnProducción": Se modificó Pedido.estado

a "ListoParaEntrega".

- Se registró la marca de fecha y hora del cambio de estado en la línea

de tiempo del Pedido.

- La tarjeta del pedido en la Agenda de Producción fue actualizada con

su nuevo estado.

Gestión de Inventario y Catálogo

● UC-40 — Registrar Producto en Catálogo de Recetas.

Contrato de Operación

Nombre

registrarProducto(nombre: String, descripcion: String, categorias: List, unidadPrecio: String, precioVenta: Decimal, ingredientes: List, porcentajeIndirectos: Decimal)

Responsabilidad Registrar un nuevo producto en el catálogo comercial especificando

sus datos básicos, categorías, precio de venta y estructura de costos por receta con cálculo de rentabilidad.

Tipo

Sistema

Referencias cruzadas UC-40 — Registrar Producto en Catálogo de Recetas

Excepciones Si el nombre del producto ya existe en el catálogo, emitir

errorProductoDuplicado. Si algún ingrediente de la lista no existe o está inactivo, emitir errorIngredienteInvalido.

Salida

Confirmación de producto registrado en estado activo con cálculo de costo total y margen de rentabilidad.

Precondiciones El usuario autenticado posee rol de Administrador. Las categorías e

insumos especificados existen en el sistema.

Postcondiciones • Se creó una instancia de Producto con estado activo.

- Producto.nombre, Producto.descripcion, Producto.precioVenta y

Producto.porcentajeGastosIndirectos fueron establecidos.

- Se crearon las asociaciones entre Producto y CategoriaProducto.
- Se creó una instancia de Receta vinculada al Producto.
- Por cada ítem en ingredientes, se creó una instancia de

DetalleReceta vinculada a Receta y al Insumo correspondiente.

● UC-41 — Buscar Producto en Catálogo.

Nombre

buscarProducto(criterio: String)

Responsabilidad Recuperar y presentar el listado de productos del catálogo interno cuyo

nombre o categoría coincidan con el criterio ingresado.

Tipo

Sistema

Referencias cruzadas UC-41 — Registrar Producto en Catálogo de Recetas

Excepciones Si no hay coincidencias, se retorna lista vacía. Salida

Lista de productos con nombre, categoría, precio base y estado (activo/inactivo). Precondiciones El usuario autenticado posee rol Administrador o Empleado. Postcondiciones -

UC-42 — Modificar Producto y Estructura de Costos.

Contrato de Operación

Nombre

guardarCambiosProducto(idProducto: Integer, nombre: String, descripcion: String, precioVenta: Decimal, ingredientes: List, porcentajeIndirectos: Decimal) Responsabilidad Actualizar las propiedades comerciales y la estructura de costos por receta de un producto existente, recalculando su margen de rentabilidad. Tipo Sistema Referencias cruzadas UC-42 — Modificar Producto y Estructura de Costos

Excepciones Si el nombre modificado ya pertenece a otro producto, emitir

errorNombreDuplicado.

Salida

Confirmación de cambios guardados y margen de rentabilidad recalculado.

Precondiciones Existe un Producto registrado con idProducto. El usuario autenticado

posee el rol de Administrador.

Postcondiciones • Producto.nombre, Producto.descripcion, Producto.precioVenta y

Producto.porcentajeGastosIndirectos fueron actualizados.

- Se actualizó la Receta asociada al Producto.
- Se actualizaron las instancias de DetalleReceta vinculadas a la

Receta según la lista de ingredientes proporcionada.

UC-43 — Desactivar Producto del Catálogo.

Contrato de Operación

Nombre

confirmarDesactivacion(idProducto: Integer)

Responsabilidad Desactivar de forma lógica un producto del catálogo, ocultándolo de la

tienda online y del POS sin eliminar su historial.

Tipo

Sistema

Referencias cruzadas UC-43 — Desactivar Producto del Catálogo

Excepciones Si el producto tiene pedidos activos vinculados (en estado Señado o

EnProducción), se bloquea la desactivación emitiendo errorPedidosActivosVinculados. Salida Confirmación de producto desactivado (estado Inactivo). Precondiciones Existe una instancia de Producto activa con idProducto. El usuario autenticado posee rol Administrador. Postcondiciones • Producto.activo = false fue establecido.

- El producto quedó oculto en la interfaz del POS y de la tienda online.

UC-44 — Registrar Ingreso de Stock en Vidriera.

Contrato de Operación

Nombre

confirmarCargaStock(idProducto: Integer, cantidad: Integer) Responsabilidad Registrar el ingreso de unidades de un producto terminado al stock de vidriera, actualizando en tiempo real la disponibilidad en la tienda online. Tipo Sistema Referencias cruzadas UC-44 — Registrar Ingreso de Stock en Vidriera Excepciones Si la cantidad ingresada es menor o igual a cero, emitir errorCantidadInvalida. Salida Confirmación de stock incrementado y disponibilidad actualizada.

Precondiciones Existe una instancia de Producto activa con idProducto. El operador

posee sesión activa con rol Administrador o Empleado.

Postcondiciones • StockVidriera.cantidadDisponible fue incrementado en la cantidad

ingresada.

- StockVidriera.fechaUltimaActualizacion fue establecida con la fecha y

hora actuales.

- Se actualizó la disponibilidad del Producto en el catálogo de la tienda

online.

UC-45 — Registrar Entrada de Lote de Insumo.

Contrato de Operación

Nombre

confirmarEntradaLote(idInsumo: Integer, cantidad: Decimal, precioUnitario: Decimal, idProveedor: Integer, fechaVencimiento: Fecha)

Responsabilidad Registrar el ingreso de un nuevo lote de un insumo al depósito, con su

fecha de vencimiento y precio de compra, y recalcular el stock actual del insumo.

Tipo

Sistema

Referencias cruzadas UC-45 — Registrar Entrada de Lote de Insumo

Excepciones Si cantidad ≤ 0 o precioUnitario ≤ 0, indicar errorValorInvalido. Si el

insumo es perecedero y fechaVencimiento es nula, indicar errorVencimientoRequerido. Si fechaVencimiento ≤ fecha actual, indicar errorLoteVencido. Si el proveedor está inactivo, indicar errorProveedorInactivo.

Salida

Confirmación de lote registrado y nuevo stock actual del insumo.

Precondiciones Existe un Insumo activo con idInsumo. El Proveedor existe y está

activo. El operador posee sesión activa con rol Administrador o Empleado.

Postcondiciones • Se creó una instancia de LoteInsumo asociada al Insumo y al

Proveedor.

- LoteInsumo.fechaIngreso, LoteInsumo.fechaVencimiento,

LoteInsumo.cantidadInicial, LoteInsumo.precioUnitarioCompra fueron establecidos.

- LoteInsumo.cantidadRestante = cantidadInicial y LoteInsumo.estado

= "Vigente" fueron establecidos.

- Se creó una instancia de MovimientoInsumo de tipo "Ingreso"

asociada al LoteInsumo.

- Insumo.stockActual fue recalculado con la suma de los lotes vigentes.

UC-46 — Registrar Movimiento de Inventario de Materia Prima.

Contrato de Operación

Nombre

confirmarMovimiento(idInsumo: Integer, tipoMovimiento: String, cantidad: Decimal, motivo: String, idLote: Integer)

Responsabilidad Registrar un egreso, ajuste o baja por vencimiento de stock de materia

prima, descontando de los lotes según FEFO, y disparar MI-02 si el stock calculado cae por debajo del mínimo.

Tipo

Sistema

Referencias cruzadas UC-46 — Registrar Movimiento de Inventario de Materia Prima; MI-02

Excepciones Si cantidad ≤ 0, indicar errorCantidadInvalida. Si el tipo es egreso y la

cantidad supera el stock actual, indicar errorStockInsuficiente. Si el tipo es baja por vencimiento y el lote no está vencido, indicar errorLoteNoVencido. Si el tipo es ajuste o baja y no se informó motivo, indicar errorMotivoRequerido.

Salida

Confirmación de movimiento registrado y stock actual actualizado. Si aplica, notificación de alerta de stock crítico y ejecución de MI-02.

Precondiciones Existe un Insumo activo con idInsumo con al menos un lote vigente. El

operador posee sesión activa con rol Administrador o Empleado.

Postcondiciones • Por cada lote afectado, se creó una instancia de MovimientoInsumo

asociada a ese LoteInsumo.

- MovimientoInsumo.tipoMovimiento, cantidad, motivo, fechaHora y

usuario fueron establecidos.

- LoteInsumo.cantidadRestante fue decrementado según el orden

FEFO.

- Si LoteInsumo.cantidadRestante = 0: LoteInsumo.estado = "Agotado"

fue establecido.

- Insumo.stockActual fue recalculado con la suma de los lotes vigentes.
- Si Insumo.stockActual < Insumo.stockMinimo, se disparó la ejecución

del módulo inteligente MI-02.

UC-46 — Buscar Insumo de Materia Prima.

Nombre

buscarInsumo(criterio: String) Responsabilidad Recuperar y presentar el listado de insumos cuyo nombre o proveedor coincidan con el criterio ingresado. Tipo Sistema Referencias cruzadas UC-46 — Registrar Movimiento de Inventario de Materia Prima Excepciones Si no hay coincidencias, se retorna lista vacía. Salida Lista de insumos con nombre, unidad de medida, stock actual, umbral mínimo y proveedor asociado. Precondiciones El usuario autenticado posee rol Administrador o Empleado. Postcondiciones -

UC-47 — Consultar Existencias Actuales (Vidriera e Insumos).

Contrato de Operación

Nombre

consultarExistencias(estado: String, proveedor: Integer) Responsabilidad Presentar un tablero consolidado con los niveles de stock actual tanto de productos en vidriera como de insumos en depósito, incluyendo alertas semafóricas. Tipo Sistema Referencias cruzadas UC-47 — Consultar Existencias Actuales (Vidriera e Insumos) Excepciones Si no hay registros para el filtro aplicado, mostrar el tablero vacío con mensaje informativo. Salida Tablero de existencias consolidado con indicadores semafóricos (Verde/Amarillo/Rojo). Precondiciones El usuario se encuentra autenticado con rol Administrador o Empleado. Postcondiciones Ninguna (operación de consulta pura de datos).

UC-48 — Configurar Umbrales de Stock Min-Max por Insumo.

Contrato de Operación

Nombre

guardarUmbrales(idInsumo: Integer, stockMinimo: Decimal, stockMaximo: Decimal)

Responsabilidad Establecer los valores de stock mínimo y máximo para un insumo de

materia prima, utilizados por el módulo MI-02 para el reabastecimiento automático.

Tipo

Sistema

Referencias cruzadas UC-48 — Configurar Umbrales de Stock Min-Max por Insumo; MI-02

Excepciones Si stockMinimo es mayor o igual a stockMaximo, emitir

errorUmbralInvalido. Si alguno de los valores es negativo, emitir errorValorNegativo.

Salida

Confirmación de umbrales persistidos y vigentes para MI-02.

Precondiciones Existe un Insumo registrado con idInsumo. El usuario autenticado

posee el rol de Administrador.

Postcondiciones • Insumo.stockMinimo y Insumo.stockMaximo fueron actualizados con

los nuevos valores.

- Los nuevos umbrales entran en vigencia de inmediato para las reglas

de disparo de MI-02.

UC-50 — Consultar Lotes Próximos a Vencer.

Contrato de Operación

Nombre

consultarLotesPorVencer(idInsumo: Integer, idProveedor: Integer, estado: String) Responsabilidad Recuperar y presentar los lotes vigentes con vencimiento dentro del plazo de alerta configurado y los lotes vencidos con saldo. Tipo Sistema Referencias cruzadas UC-50 — Consultar Lotes Próximos a Vencer Excepciones Si no hay lotes que cumplan los criterios, se retorna lista vacía. Salida Lista de lotes con insumo, proveedor, fecha de vencimiento, días restantes, cantidad restante y estado. Precondiciones El usuario autenticado posee rol Administrador o Empleado. Postcondiciones Ninguna (operación de consulta pura de datos).

UC-49 — Registrar Proveedor.

Contrato de Operación

Nombre

guardarProveedor(nombre: String, telefono: String, email: String, comentarios: String) Responsabilidad Registrar una nueva empresa proveedora de insumos en el directorio central del sistema. Tipo Sistema Referencias cruzadas UC-49 — Registrar Proveedor

Excepciones Si el email ya pertenece a otro proveedor registrado, emitir

errorEmailProveedorDuplicado. Salida Confirmación de proveedor registrado en estado activo. Precondiciones El usuario autenticado posee el rol de Administrador. Postcondiciones • Se creó una instancia de Proveedor.

- Proveedor.nombre, Proveedor.telefono, Proveedor.email y

Proveedor.contacto fueron establecidos.

- Proveedor.activo = true fue establecido.

UC-50 — Buscar Proveedor.

Nombre

buscarProveedor(criterio: String) Responsabilidad Recuperar y presentar el listado de proveedores cuyo nombre coincida con el criterio ingresado. Tipo sistema Referencias cruzadas UC-50 — Buscar Proveedor Excepciones Si no hay coincidencias, se retorna lista vacía. Salida Lista de proveedores con nombre, teléfono, email y estado. Precondiciones El usuario autenticado posee rol Administrador o Empleado. Postcondiciones -

UC-51 — Modificar Proveedor.

Contrato de Operación

Nombre

guardarCambiosProveedor(idProveedor: Integer, nombre: String, telefono: String, email: String, contacto: String) Responsabilidad Actualizar los datos de contacto y localización de una empresa proveedora registrada previamente. Tipo Sistema Referencias cruzadas UC-51 — Modificar Proveedor Excepciones Si el email modificado coincide con el de otro proveedor ya registrado, emitir errorEmailProveedorDuplicado. Salida Confirmación de datos de proveedor actualizados de forma persistente.

Precondiciones Existe un Proveedor activo con idProveedor. El usuario autenticado

posee el rol de Administrador.

Postcondiciones • Proveedor.nombre, Proveedor.telefono, Proveedor.email y

Proveedor.contacto fueron actualizados con los nuevos valores en la base de datos.

UC-52 — Dar de Baja Proveedor.

Contrato de Operación

Nombre

confirmarBaja(idProveedor: Integer)

Responsabilidad Revocar de forma lógica la vinculación comercial con un proveedor,

impidiendo que reciba nuevas solicitudes de cotización pero resguardando sus datos en el historial.

Tipo

Sistema

Referencias cruzadas UC-52 — Dar de Baja Proveedor

Excepciones Si el proveedor se encuentra asignado como proveedor principal de un

insumo de materia prima activo, emitir errorProveedorAsignadoAInsumoActivo.

Salida

Confirmación de proveedor dado de baja (estado Inactivo).

Precondiciones Existe un Proveedor activo con idProveedor. El proveedor no es el

proveedor principal obligatorio de ningún insumo activo. El usuario autenticado posee el rol de Administrador.

Postcondiciones • Proveedor.activo = false fue establecido.

- El proveedor queda inhabilitado para futuras configuraciones u

operaciones automáticas (MI-02).

Gestión de Reportes y Automatizaciones

UC-53 — Reporte de Ventas por Período.

Contrato de operación

Nombre

Responsabilidad

Tipo

Sistema

Referencias cruzadas UC-53

Excepciones

Salida

Precondiciones

Postcondiciones

UC-54 — Registrar Periodo No Laborable.

Contrato de Operación

Nombre

guardarPeriodoNoLaborable(fechaInicio: Fecha, fechaFin: Fecha, motivo: String)

Responsabilidad Registrar un período no laborable para que MI-02 excluya esas fechas de las

sugerencias de reposición y la tienda online bloquee esas fechas en el selector de entrega.

Tipo

Sistema

Referencias cruzadas UC-54 — Registrar Periodo No Laborable

Excepciones

Si el rango de fechas se solapa con un período no laborable ya registrado, el sistema advierte e impide el guardado duplicado. Si fechaFin < fechaInicio, el sistema rechaza el ingreso.

Salida

Confirmación de registro con el rango de fechas registrado.

Precondiciones El Administrador está autenticado. fechaInicio ≤ fechaFin. El rango no se

solapa con períodos no laborables ya existentes.

Postcondiciones • Se creó una instancia de PeriodoNoLaborable con fechaInicio, fechaFin y

motivo.

- Las fechas comprendidas en el período quedaron bloqueadas en el

calendario de disponibilidad de la tienda online.

- MI-02 excluye el rango registrado de las sugerencias automáticas de

reposición.

UC-55 — Reporte de Rentabilidad por Producto/Categoría.

Contrato de operación

Nombre

Responsabilidad

Tipo

Sistema

Referencias cruzadas UC-55

Excepciones

Salida

Precondiciones

Postcondiciones

UC-56 — Reporte de Estado de Pedidos y Capacidad.

Contrato de operación

Nombre

Responsabilidad

Tipo

Sistema

Referencias cruzadas UC-56

Excepciones

Salida

Precondiciones

Postcondiciones

UC-57 — Configurar Parámetros de Alerta y Capacidad Semanal.

Contrato de Operación

Nombre

guardarParametrosCapacidad(capacidadMaxSemanal: Integer, umbralAlerta: Decimal, limitePedidosPorCliente: Integer, anticipacionMinimaDias: Integer)

Responsabilidad Actualizar y persistir los parámetros operativos globales del sistema para el

control de capacidad de producción y alertas.

Tipo

Sistema

Referencias cruzadas UC-57 — Configurar Parámetros de Alerta y Capacidad Semanal

Excepciones

Si algún valor es negativo o no numérico, el sistema emite un error de validación. Si el umbral de alerta no está entre 1 y 100, se rechaza la configuración.

Salida

Mensaje "Parámetros actualizados correctamente."

Precondiciones El Administrador está autenticado con rol Admin.

Postcondiciones • Se actualizaron las propiedades en la instancia de ConfiguracionSistema.

- Los nuevos valores entran en vigencia de forma inmediata para los módulos

que los consumen.

UC-58 — Configurar Campaña de Reactivación de Clientes.

Contrato de Operación

Nombre

guardarConfiguracionCampana(umbralInactividadDias: Integer, diaEjecucion: String, horaEjecucion: Time, plantillaCorreo: String, activa: Boolean)

Responsabilidad Configurar y guardar los parámetros de la campaña de reactivación

automática de clientes inactivos (MI-03).

Tipo

Sistema

Referencias cruzadas UC-58 — Configurar Campaña de Reactivación de Clientes; MI-03

Excepciones

Si umbralInactividadDias es menor a 7 días, se bloquea el guardado. Si la plantilla está vacía y la campaña está activa, se informa errorPlantillaVacia.

Salida

Confirmación de configuración guardada y próxima fecha de ejecución calculada.

Precondiciones El Administrador está autenticado con rol Admin.

Postcondiciones • Se actualizaron las propiedades en la instancia de CampanaReactivacion.

- El módulo MI-03 programará su próxima ejecución según los nuevos

parámetros.

UC-59 — Reporte de Efectividad de Campaña de Reactivación.

Nombre

Responsabilidad

Tipo

Sistema

Referencias cruzadas UC-59

Excepciones

Salida

Precondiciones

Postcondiciones

UC-60 — Reporte de Stock de Insumos e Historial de SdC.

Contrato de operación

Nombre Responsabilidad Tipo Referencias cruzadas Excepciones Salida Precondiciones Postcondiciones

Sistema UC-60

## 4. Diseño

## 4.1 Diagramas De Secuencia de Diseño

Los Diagramas de Secuencia de Diseño (DSD) representan la vista interna del sistema: muestran cómo los objetos de software colaboran para satisfacer cada operación del sistema definida en los contratos de operación.

Para la asignación de responsabilidades se aplican los patrones GRASP (General Responsibility Assignment Software Patterns).

S. Seguridad y Acceso

UC-01

UC-02

UC-03

UC-04

UC-05

UC-06

UC-07

UC-08

UC-09

UC-10

S. Gestión de Tienda Online

S. Gestión de Clientes

S. Gestión de Punto de Venta

S. Gestión de Pedidos y Producción

S. Gestión de Inventario y Catálogo

S. Gestión de Reportes y Automatizaciones

## 4.2 Diagrama de Clases

## 5. Pruebas

## 5.1 Introducción

La metodología utilizada para realizar las pruebas es la metodología de caja negra. Se crearán distintos casos de prueba para poder comprobar las salidas que da el sistema.

## 5.2 Casos de Prueba

## 12. Glosario de Términos

Término Categoría

Seña Sustantivo

Vidriera Sustantivo

Box surtido Sustantivo

Modo Sale Concepto del

sistema

Panel de Concepto del Producción sistema

PMV Acrónimo

POS Acrónimo

Webhook Término técnico

OAuth 2.0 Término técnico

JWT Acrónimo

Módulo inteligente Concepto

académico

UP

Acrónimo

IRQ

Acrónimo

RNF Acrónimo

UC

Acrónimo

Imágenes de Concepto del referencia sistema

Definición

Pago anticipado (hasta 50% del total) para confirmar un pedido personalizado. Garantiza que la producción iniciará.

Mostrador donde se exhiben y venden productos terminados del día, sin pedido previo.

Caja armada con combinación de productos dulces y/o salados, vendida como unidad empaquetada.

Proceso automatizado que convierte un pedido cancelado (con seña y en producción) en stock de liquidación en vidriera.

Vista centralizada de pedidos activos con estados automáticos y única acción manual ('Marcar como Listo'). Reemplaza el Kanban clásico por razones de usabilidad.

Producto Mínimo Viable. Versión funcional básica que cubre los requisitos esenciales para operar el negocio.

Point of Sale. Módulo de venta en mostrador para ventas inmediatas.

Notificación HTTP enviada por un sistema externo (ej: MercadoPago) al recibir un evento, como la confirmación de un pago.

Protocolo de autorización estándar que permite autenticarse con una cuenta de Google sin compartir la contraseña con el sistema.

JSON Web Token. Estándar para transmitir información de autenticación de forma segura entre partes.

Proceso automatizado que genera valor agregado al negocio, es parametrizable y va más allá de una consulta SQL simple.

Unified Process. Metodología de desarrollo iterativa e incremental adoptada en este proyecto.

Information Requirement. Requisito de información: especifica qué datos debe almacenar el sistema.

Requisito No Funcional. Atributo de calidad del sistema (rendimiento, seguridad, usabilidad, etc.).

Use Case. Caso de uso: descripción de la interacción entre un actor y el sistema para lograr un objetivo.

Archivos de imagen opcionales (JPG, PNG, WebP) que el cliente o el operador adjuntan a un pedido personalizado para orientar al pastelero sobre el diseño esperado. No son documentos finales de diseño.

Término Categoría

Límite semanal de Parámetro pedidos configurable

Compra estándar Adquisición de online productos de

vidriera realizada a través de la tienda web con cobro inmediato del total.

Definición

Número máximo de pedidos online que el sistema permite por semana, configurable por el Administrador. Actúa como alerta informativa durante el flujo de aprobación (UC-38); no bloquea automáticamente al cliente.

El cliente selecciona fecha y hora de retiro presencial. No requiere seña parcial: el pago es completo al momento de confirmar.