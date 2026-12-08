# SweetVG · Frontend

Tienda online y panel interno de SweetVG. Next.js (App Router) + TypeScript + Tailwind CSS.

## Cómo correrlo

```bash
cp .env.example .env.local   # y completar los valores
npm install
npm run dev                  # http://localhost:3001  (el backend va en el 3000)
```

Otros comandos: `npm test` (pruebas de componentes y utilidades), `npm run lint`, `npm run build`.

## Pruebas de navegador (de punta a punta)

`npm run test:e2e` abre el Chrome instalado y recorre las pantallas como lo haría cada persona: la clienta
compra una torta y paga la seña, la empleada la lleva por producción hasta la entrega, venta en el mostrador,
cotización automática a proveedores (MI-02), campaña de reactivación con cupón (MI-03), compra con carrito y
retiro, pedido tomado en el local, anulación y cierre de caja, inventario y catálogo, reportes, tareas
programadas, acceso y usuarios.

En el backend de pruebas las tareas programadas no corren solas: cada prueba dispara la que necesita. La prueba
de cierre de caja se saltea si la caja de hoy ya está cerrada (y deshace el cierre que hace).

Levantan **su propia copia del sistema**, aparte de la que se usa para trabajar (no hace falta apagarla):
un backend en el puerto 3010 (`backend/test/servidor-e2e.ts`) y un frontend en el 3011 (carpeta `.next-e2e`).
Usan la misma base de datos. En ese backend **MercadoPago y el correo están simulados**: el checkout es una
página de mentira y la prueba "paga" mandándole al sistema el mismo aviso firmado que mandaría MercadoPago, así
no se gasta dinero ni se mandan correos de verdad. Cada prueba carga sus propios datos (`e2e.*@sweetvg.test`) y
los borra al terminar; lo que cambia de la base (stock, parámetros, campaña) lo deja como estaba.

- `npx playwright test --headed` muestra el navegador trabajando; `--ui` permite avanzar paso a paso.
- Al terminar queda un informe en `playwright-report/` (`npx playwright show-report`); si una prueba falla,
  trae capturas y la traza de lo que pasó.
- Las pruebas del backend (`npm run test:e2e` dentro de `backend/`) recorren lo mismo por la API, incluido el
  recorrido completo de una torta en `flujo-torta-completo.e2e-spec.ts`.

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
