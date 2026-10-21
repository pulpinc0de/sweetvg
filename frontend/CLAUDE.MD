### Tecnologías y estándares de desarrollo

El frontend debe desarrollarse con Next.js, utilizando TypeScript y siguiendo las convenciones recomendadas por el framework.

Aplicá los siguientes principios:

- **SOLID:** aplicá sus principios cuando aporten valor, evitando abstracciones innecesarias.
- **Clean Code:** priorizá legibilidad, funciones pequeñas, responsabilidades bien definidas y bajo acoplamiento.
- **camelCase:** utilizalo para variables, funciones, métodos y handlers. Respetá PascalCase para componentes y tipos cuando corresponda.
- **Patrones de Next.js y React:** utilizá correctamente App Router, layouts, Server Components, Client Components, hooks y las convenciones de archivos del framework.
- **Separación de responsabilidades:** mantené separados los componentes visuales, la lógica reutilizable, las llamadas a servicios y los tipos.
- **Componentización:** reutilizá componentes cuando tenga sentido, evitando duplicaciones y componentes excesivamente grandes.
- **Tipado:** evitá `any` y aprovechá TypeScript para mantener un código seguro y coherente.
- **Calidad:** evitá código innecesario, dependencias redundantes y patrones aplicados sin justificación.

Antes de implementar, revisá la estructura de la carpeta actual. Creá el proyecto Next.js directamente en la carpeta `frontend`, sin generar otra carpeta `frontend` dentro de ella.

Respetá el diseño de Claude Design y priorizá una implementación fiel, mantenible y responsive. No inventes funcionalidades de negocio que no estén especificadas.

Si necesitás tomar decisiones arquitectónicas, elegí la alternativa más sencilla que cumpla los requisitos y explicá brevemente las decisiones importantes.