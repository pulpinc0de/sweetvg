# SweetVG · Frontend

Tienda online y panel interno de SweetVG. Next.js (App Router) + TypeScript + Tailwind CSS.

## Cómo correrlo

```bash
cp .env.example .env.local   # y completar los valores
npm install
npm run dev                  # http://localhost:3001  (el backend va en el 3000)
```

Otros comandos: `npm test` (pruebas), `npm run lint`, `npm run build`.

## Cómo está armado

- **Todas las llamadas al backend pasan por `/api/...`** (`src/app/api/[...ruta]/route.ts`). Ese proxy guarda el
  token de sesión en una cookie `httpOnly` —el navegador la envía pero ningún script puede leerla— y se lo agrega
  a cada pedido. El navegador nunca ve el token.
- **El backend es el único que decide.** La pantalla solo hace validaciones simples de comodidad; los errores del
  servidor se muestran siempre junto al campo correspondiente (`src/lib/formularios.ts`).
- `src/proxy.ts` solo evita mostrar pantallas internas a quien no tiene cookie de sesión.

```
src/
├── app/            rutas: (tienda), (autenticacion), panel/ y api/ (el proxy)
├── components/     ui/ (comunes), auth/, empleados/
├── hooks/          sesión y consultas
├── lib/            cliente de la API, errores, formularios
└── types/          tipos de las respuestas del backend
```
