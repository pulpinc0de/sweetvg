# SweetVG

Tienda online de una pastelería artesanal. Permite consultar el catálogo, comprar productos de vidriera con carrito, y solicitar tortas personalizadas y mesas dulces.

## Estructura

```
SweetVG/
├── frontend/        Aplicación web (Next.js + TypeScript)
├── backend/         API y lógica de negocio (pendiente)
└── documentacion/   Trabajo final y casos de uso
```

## Frontend

Requisitos: Node.js 20 o superior.

```bash
cd frontend/nextjs-app
npm install
npm run dev      # http://localhost:3000
```

Otros comandos: `npm run build` (compilar), `npm run lint` (revisar el código).

### Pantallas implementadas

| Ruta | Descripción | Casos de uso |
| --- | --- | --- |
| `/` | Catálogo público con categorías, búsqueda, stock y carrito | UC-10, UC-14, UC-15, UC-16 |
| `/solicitar-torta` | Formulario de solicitud de torta personalizada, con mesa dulce opcional | UC-11, UC-13 |

### Estado actual

El frontend funciona con datos de ejemplo (`src/data`) y sin autenticación real: el rol (visitante o cliente) se alterna desde el encabezado. Falta conectar el backend para el guardado de solicitudes, los pagos y los pedidos.

## Backend

Pendiente.

## Flujo de trabajo

- `main`: rama estable.
- Cada cambio se desarrolla en una rama propia y se integra a `main` mediante pull request.
