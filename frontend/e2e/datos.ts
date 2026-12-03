import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

/**
 * Datos de prueba que se cargan directo en la base de datos del backend (con sus mismas
 * librerías), para no depender del Administrador real ni pasar por pantallas ajenas a cada prueba.
 * Todo lo que se crea usa correos `e2e.*@sweetvg.test` y se borra al terminar.
 */

const carpetaBackend = path.resolve(__dirname, "../../backend");
const requerir = createRequire(path.join(carpetaBackend, "package.json"));
// El frontend no depende de `pg` ni de `bcrypt`: se usan los del backend, con los tipos mínimos necesarios.
interface ConexionABase {
  connect(): Promise<void>;
  query<T = unknown>(texto: string, valores?: unknown[]): Promise<{ rows: T[] }>;
  end(): Promise<void>;
}
const { Client } = requerir("pg") as {
  Client: new (opciones: object) => ConexionABase;
};
const bcrypt = requerir("bcrypt") as {
  hash(clave: string, costo: number): Promise<string>;
};

export const DOMINIO = "@sweetvg.test";
export const PREFIJO = "e2e.";
export const CLAVE = "Clave2026";
export const correo = (nombre: string) => `${PREFIJO}${nombre}${DOMINIO}`;

function leerEntornoDelBackend(): Record<string, string> {
  const texto = readFileSync(path.join(carpetaBackend, ".env"), "utf-8");
  const entorno: Record<string, string> = {};
  for (const linea of texto.split(/\r?\n/)) {
    const coincidencia = /^([A-Z0-9_]+)=(.*)$/.exec(linea.trim());
    if (coincidencia) entorno[coincidencia[1]] = coincidencia[2];
  }
  return entorno;
}

async function conBase<T>(accion: (cliente: ConexionABase) => Promise<T>): Promise<T> {
  const entorno = leerEntornoDelBackend();
  const cliente = new Client({
    host: entorno.DB_HOST,
    port: Number(entorno.DB_PORT),
    database: entorno.DB_NAME,
    user: entorno.DB_USER,
    password: entorno.DB_PASSWORD,
  });
  await cliente.connect();
  try {
    return await accion(cliente);
  } finally {
    await cliente.end();
  }
}

interface CuentaDePrueba {
  nombre: string;
  apellido?: string;
  rol: "Administrador" | "Empleado" | "Cliente";
  contrasena?: string;
  /** Solo para el personal: todavía tiene la contraseña provisoria. */
  primerLogin?: boolean;
  /** Solo para clientes: cuántos días atrás se registró (por defecto, hoy). */
  diasDeAntiguedad?: number;
}

export async function crearCuenta(datos: CuentaDePrueba): Promise<{ email: string; id: string }> {
  const email = correo(datos.nombre.toLowerCase());
  const hash = await bcrypt.hash(datos.contrasena ?? CLAVE, 4);
  return conBase(async (db) => {
    const persona = await db.query<{ id: string }>(
      `INSERT INTO persona (nombre, apellido, telefono, email) VALUES ($1, $2, NULL, $3) RETURNING id`,
      [datos.nombre, datos.apellido ?? "Prueba", email],
    );
    const id = persona.rows[0].id;
    await db.query(
      `INSERT INTO usuario ("personaId", "rolId", contrasena, activo, "origenAuth", "intentosFallidos")
       SELECT $1, id, $2, true, 'Credenciales', 0 FROM rol WHERE nombre = $3`,
      [id, hash, datos.rol],
    );
    if (datos.rol === "Cliente") {
      await db.query(
        `INSERT INTO cliente (id, estado, "fechaRegistro", "canalAlta") VALUES ($1, 'Activo', CURRENT_DATE - $2::int, 'Online')`,
        [id, datos.diasDeAntiguedad ?? 0],
      );
    } else {
      await db.query(
        `INSERT INTO empleado (id, estado, "fechaAlta", "primerLogin") VALUES ($1, 'Activo', CURRENT_DATE, $2)`,
        [id, datos.primerLogin ?? false],
      );
    }
    return { email, id };
  });
}

/** Borra todo lo que crearon las pruebas (las cuentas, sus sesiones, carritos, compras y solicitudes). */
export async function borrarDatosDePrueba(): Promise<void> {
  await conBase(async (db) => {
    const ids = (
      await db.query<{ id: string }>(`SELECT id FROM persona WHERE email LIKE $1`, [
        `${PREFIJO}%${DOMINIO}`,
      ])
    ).rows.map((fila) => fila.id);
    if (ids.length === 0) return;
    // Un cierre de caja hecho por una prueba se deshace: los cobros vuelven a quedar sin cerrar.
    const cierres = `SELECT c.id FROM cierre_caja c JOIN usuario u ON u.id = c."usuarioId" WHERE u."personaId" = ANY($1)`;
    await db.query(`UPDATE pago SET "cierreCajaId" = NULL WHERE "cierreCajaId" IN (${cierres})`, [ids]);
    await db.query(`DELETE FROM cierre_caja WHERE id IN (${cierres})`, [ids]);
    // Primero lo que cuelga de los clientes: pedidos, solicitudes, compras y carritos.
    // Producir descuenta insumos: esos movimientos quedan a nombre de quien inició la producción.
    await db.query(
      `DELETE FROM movimiento_insumo WHERE "usuarioId" IN (SELECT id FROM usuario WHERE "personaId" = ANY($1))`,
      [ids],
    );
    const pedidos = `SELECT id FROM pedido WHERE "clienteId" = ANY($1)`;
    await db.query(`DELETE FROM reserva_insumo WHERE "pedidoId" IN (${pedidos})`, [ids]);
    await db.query(`DELETE FROM pago WHERE "pedidoId" IN (${pedidos})`, [ids]);
    await db.query(`DELETE FROM pedido WHERE "clienteId" = ANY($1)`, [ids]);
    await db.query(`DELETE FROM solicitud_pedido_online WHERE "clienteId" = ANY($1)`, [ids]);
    // Los cupones de la campaña que recibió la clienta (y la compra donde lo usó).
    await db.query(`DELETE FROM cliente_campana WHERE "clienteId" = ANY($1)`, [ids]);
    // Las ventas del mostrador sin cliente quedan a nombre de la empleada que las registró.
    const ventas = `SELECT id FROM venta WHERE "clienteId" = ANY($1) OR "empleadoId" = ANY($1)`;
    await db.query(`DELETE FROM pago WHERE "ventaId" IN (${ventas})`, [ids]);
    await db.query(`DELETE FROM detalle_venta WHERE "ventaId" IN (${ventas})`, [ids]);
    await db.query(`DELETE FROM venta WHERE "clienteId" = ANY($1) OR "empleadoId" = ANY($1)`, [ids]);
    await db.query(`DELETE FROM carrito_online WHERE "clienteId" = ANY($1)`, [ids]);
    await db.query(`DELETE FROM usuario WHERE "personaId" = ANY($1)`, [ids]);
    await db.query(`DELETE FROM empleado WHERE id = ANY($1)`, [ids]);
    await db.query(`DELETE FROM cliente WHERE id = ANY($1)`, [ids]);
    await db.query(`DELETE FROM persona WHERE id = ANY($1)`, [ids]);
  });
}

/**
 * Comprar o producir un pedido reserva y descuenta insumos. Para no depender del stock real de la
 * base de desarrollo se agrega un lote grande de cada insumo activo (con fecha de ingreso vieja, así
 * no cambia el precio vigente de nadie). Devuelve la función que lo borra, con sus reservas y movimientos.
 */
export async function agregarStockDePrueba(): Promise<() => Promise<void>> {
  const ids = await conBase(async (db) =>
    (
      await db.query<{ id: string }>(
        `INSERT INTO lote_insumo ("fechaIngreso", "fechaVencimiento", "cantidadInicial", "cantidadRestante", "precioUnitarioCompra", estado, "insumoId")
         SELECT '2000-01-01T00:00:00Z', NULL, 100000, 100000, 1, 'Vigente', i.id FROM insumo i WHERE i.activo
         RETURNING id`,
      )
    ).rows.map((fila) => fila.id),
  );
  return () =>
    conBase(async (db) => {
      if (ids.length === 0) return;
      await db.query(`DELETE FROM reserva_insumo WHERE "loteId" = ANY($1)`, [ids]);
      await db.query(`DELETE FROM movimiento_insumo WHERE "loteId" = ANY($1)`, [ids]);
      await db.query(`DELETE FROM lote_insumo WHERE id = ANY($1)`, [ids]);
    });
}

/**
 * Fija el stock de vidriera de un producto (por ejemplo, para vender sin depender de lo que haya
 * cargado). Devuelve la función que lo deja como estaba.
 */
export async function fijarStockDeVidriera(producto: string, cantidad: number): Promise<() => Promise<void>> {
  return conBase(async (db) => {
    const { rows } = await db.query<{ id: string }>(`SELECT id FROM producto WHERE nombre = $1`, [producto]);
    if (rows.length === 0) throw new Error(`No existe el producto de ejemplo "${producto}".`);
    const id = rows[0].id;
    const antes = await db.query<{ cantidadDisponible: number }>(
      `SELECT "cantidadDisponible" FROM stock_vidriera WHERE "productoId" = $1`,
      [id],
    );
    await db.query(
      `INSERT INTO stock_vidriera ("productoId", "cantidadDisponible", "fechaUltimaActualizacion")
       VALUES ($1, $2, now())
       ON CONFLICT ("productoId") DO UPDATE SET "cantidadDisponible" = $2`,
      [id, cantidad],
    );
    return () =>
      conBase(async (db2) => {
        if (antes.rows.length === 0) {
          await db2.query(`DELETE FROM stock_vidriera WHERE "productoId" = $1`, [id]);
        } else {
          await db2.query(`UPDATE stock_vidriera SET "cantidadDisponible" = $2 WHERE "productoId" = $1`, [
            id,
            antes.rows[0].cantidadDisponible,
          ]);
        }
      });
  });
}

export async function stockDeVidriera(producto: string): Promise<number> {
  return conBase(async (db) => {
    const { rows } = await db.query<{ cantidadDisponible: number }>(
      `SELECT s."cantidadDisponible" FROM stock_vidriera s JOIN producto p ON p.id = s."productoId" WHERE p.nombre = $1`,
      [producto],
    );
    return rows[0]?.cantidadDisponible ?? 0;
  });
}

/** Cambia parámetros del negocio (por ejemplo, prender la cotización automática). Devuelve la función que los deja como estaban. */
export async function fijarConfiguracion(valores: Record<string, boolean | number>): Promise<() => Promise<void>> {
  const columnas = Object.keys(valores);
  if (columnas.some((columna) => !/^[A-Za-z]+$/.test(columna))) throw new Error("Nombre de parámetro inválido.");
  const lista = columnas.map((columna) => `"${columna}"`).join(", ");
  return conBase(async (db) => {
    const antes = (await db.query<Record<string, boolean | number>>(`SELECT ${lista} FROM configuracion_sistema`)).rows[0];
    const asignar = (nombres: string[]) => nombres.map((columna, i) => `"${columna}" = $${i + 1}`).join(", ");
    await db.query(`UPDATE configuracion_sistema SET ${asignar(columnas)}`, columnas.map((c) => valores[c]));
    return () =>
      conBase(async (db2) => {
        await db2.query(`UPDATE configuracion_sistema SET ${asignar(columnas)}`, columnas.map((c) => antes[c]));
      });
  });
}

export const NOMBRE_INSUMO_DE_PRUEBA = `${PREFIJO} Harina`;
export const PROVEEDORES_DE_PRUEBA = {
  molino: { nombre: `${PREFIJO} Molino`, email: correo("molino") },
  norte: { nombre: `${PREFIJO} Norte`, email: correo("norte") },
};

/**
 * Un insumo con 20 kg de stock (mínimo 10, máximo 50) que venden dos proveedores. Si el stock baja
 * de 10, el sistema pide cotización de la diferencia hasta 50.
 */
export async function crearInsumoConProveedores(): Promise<{ insumoId: string }> {
  return conBase(async (db) => {
    const insumo = await db.query<{ id: string }>(
      `INSERT INTO insumo (nombre, "stockMinimo", "stockMaximo", "esPerecedero", activo, "unidadMedidaId")
       SELECT $1, 10, 50, false, true, id FROM unidad_medida WHERE sigla = 'kg' RETURNING id`,
      [NOMBRE_INSUMO_DE_PRUEBA],
    );
    const insumoId = insumo.rows[0].id;
    await db.query(
      `INSERT INTO lote_insumo ("fechaIngreso", "fechaVencimiento", "cantidadInicial", "cantidadRestante", "precioUnitarioCompra", estado, "insumoId")
       VALUES (now(), NULL, 20, 20, 1000, 'Vigente', $1)`,
      [insumoId],
    );
    for (const proveedor of Object.values(PROVEEDORES_DE_PRUEBA)) {
      const { rows } = await db.query<{ id: string }>(
        `INSERT INTO proveedor (nombre, contacto, email, telefono, activo) VALUES ($1, $1, $2, '3751000000', true) RETURNING id`,
        [proveedor.nombre, proveedor.email],
      );
      await db.query(`INSERT INTO insumo_proveedor ("insumoId", "proveedorId") VALUES ($1, $2)`, [insumoId, rows[0].id]);
    }
    return { insumoId };
  });
}

/** La cotización que el sistema armó para el insumo de prueba. */
export async function rondaDeCotizacionDePrueba(): Promise<string | null> {
  return conBase(async (db) => {
    const { rows } = await db.query<{ id: string }>(
      `SELECT r.id FROM ronda_cotizacion r
       WHERE EXISTS (SELECT 1 FROM solicitud_cotizacion s JOIN proveedor p ON p.id = s."proveedorId"
                     WHERE s."rondaId" = r.id AND p.nombre LIKE $1)
       ORDER BY r.numero DESC LIMIT 1`,
      [`${PREFIJO}%`],
    );
    return rows[0]?.id ?? null;
  });
}

/** Borra el insumo, los proveedores y las cotizaciones de prueba. */
export async function borrarCotizacionesDePrueba(): Promise<void> {
  await conBase(async (db) => {
    const insumos = `SELECT id FROM insumo WHERE nombre LIKE $1`;
    const proveedores = `SELECT id FROM proveedor WHERE nombre LIKE $1`;
    const patron = [`${PREFIJO}%`];
    await db.query(`DELETE FROM detalle_sdc WHERE "insumoId" IN (${insumos})`, patron);
    await db.query(`DELETE FROM solicitud_cotizacion WHERE "proveedorId" IN (${proveedores})`, patron);
    await db.query(
      `DELETE FROM ronda_cotizacion r WHERE NOT EXISTS (SELECT 1 FROM solicitud_cotizacion s WHERE s."rondaId" = r.id)
         AND r."fechaCreacion" > now() - interval '1 day'`,
    );
    await db.query(`DELETE FROM movimiento_insumo WHERE "loteId" IN (SELECT id FROM lote_insumo WHERE "insumoId" IN (${insumos}))`, patron);
    await db.query(`DELETE FROM lote_insumo WHERE "insumoId" IN (${insumos})`, patron);
    await db.query(`DELETE FROM insumo_proveedor WHERE "insumoId" IN (${insumos})`, patron);
    await db.query(`DELETE FROM insumo WHERE nombre LIKE $1`, patron);
    await db.query(`DELETE FROM proveedor WHERE nombre LIKE $1`, patron);
  });
}

/**
 * Guarda cómo está la campaña de reactivación y qué ejecuciones había. Al restaurar, la deja igual y
 * quita las ejecuciones que hizo la prueba (con sus contactos, que dependen de ellas).
 */
export async function guardarEstadoDeLaCampana(): Promise<() => Promise<void>> {
  type Fila = Record<string, unknown>;
  const { campanas, reglas, ejecuciones } = await conBase(async (db) => ({
    campanas: (await db.query<Fila>(`SELECT * FROM campana_reactivacion`)).rows,
    reglas: (await db.query<Fila>(`SELECT * FROM regla_cupon`)).rows,
    ejecuciones: (await db.query<{ id: string }>(`SELECT id FROM ejecucion_campana`)).rows.map((fila) => fila.id),
  }));
  return () =>
    conBase(async (db) => {
      await db.query(`DELETE FROM ejecucion_campana WHERE NOT (id = ANY($1))`, [ejecuciones]);
      for (const [tabla, filas] of [
        ["campana_reactivacion", campanas],
        ["regla_cupon", reglas],
      ] as const) {
        for (const { id, ...resto } of filas) {
          const columnas = Object.keys(resto);
          const asignaciones = columnas.map((columna, i) => `"${columna}" = $${i + 2}`).join(", ");
          await db.query(`UPDATE ${tabla} SET ${asignaciones} WHERE id = $1`, [id, ...columnas.map((c) => resto[c])]);
        }
      }
    });
}

/** Si el negocio ya cerró la caja de hoy: en ese caso no se puede (ni se debe) probar otro cierre. */
export async function hayCierreDeHoy(): Promise<boolean> {
  return conBase(async (db) => {
    const { rows } = await db.query(
      `SELECT 1 FROM cierre_caja WHERE fecha = (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date`,
    );
    return rows.length > 0;
  });
}

/** Pedidos reales (no de las pruebas) con la seña vencida: la tarea programada también los tocaría. */
export async function hayPedidosRealesConSenaVencida(): Promise<boolean> {
  return conBase(async (db) => {
    const { rows } = await db.query(
      `SELECT 1 FROM pedido p JOIN estado_pedido e ON e.id = p."estadoId" JOIN persona c ON c.id = p."clienteId"
       WHERE e.nombre = 'PendienteDeSena' AND p."fechaLimiteSena" < now() AND COALESCE(c.email, '') NOT LIKE $1`,
      [`${PREFIJO}%`],
    );
    return rows.length > 0;
  });
}

/** Hace de cuenta que pasó la espera del pago de los pedidos que el cliente de prueba dejó apartados. */
export async function vencerSenaDe(clienteId: string): Promise<void> {
  await conBase(async (db) => {
    await db.query(`UPDATE pedido SET "fechaLimiteSena" = now() - interval '1 minute' WHERE "clienteId" = $1`, [clienteId]);
  });
}

export async function pedidosDe(clienteId: string): Promise<string[]> {
  return conBase(async (db) => {
    const { rows } = await db.query<{ estado: string }>(
      `SELECT e.nombre AS estado FROM pedido p JOIN estado_pedido e ON e.id = p."estadoId" WHERE p."clienteId" = $1`,
      [clienteId],
    );
    return rows.map((fila) => fila.estado);
  });
}

export const NOMBRE_INSUMO_VENCIDO = `${PREFIJO} Crema vencida`;

/** Un insumo con un lote que venció ayer y todavía figura como vigente. */
export async function crearInsumoConLoteVencido(): Promise<void> {
  await conBase(async (db) => {
    const insumo = await db.query<{ id: string }>(
      `INSERT INTO insumo (nombre, "esPerecedero", activo, "unidadMedidaId")
       SELECT $1, true, true, id FROM unidad_medida WHERE sigla = 'kg' RETURNING id`,
      [NOMBRE_INSUMO_VENCIDO],
    );
    await db.query(
      `INSERT INTO lote_insumo ("fechaIngreso", "fechaVencimiento", "cantidadInicial", "cantidadRestante", "precioUnitarioCompra", estado, "insumoId")
       VALUES (now() - interval '10 days', current_date - 1, 3, 3, 500, 'Vigente', $1)`,
      [insumo.rows[0].id],
    );
  });
}

export async function estadosDeLotes(insumo: string): Promise<string[]> {
  return conBase(async (db) => {
    const { rows } = await db.query<{ estado: string }>(
      `SELECT l.estado FROM lote_insumo l JOIN insumo i ON i.id = l."insumoId" WHERE i.nombre = $1`,
      [insumo],
    );
    return rows.map((fila) => fila.estado);
  });
}

/**
 * Borra los productos, categorías e insumos `e2e.` con todo lo que generó usarlos. Va antes de
 * borrar las cuentas: la producción, la merma y los historiales quedan a nombre de quien los hizo.
 */
export async function borrarCatalogoDePrueba(): Promise<void> {
  await conBase(async (db) => {
    const patron = [`${PREFIJO}%`];
    const productos = `SELECT id FROM producto WHERE nombre LIKE $1`;
    const modalidades = `SELECT id FROM modalidad_producto WHERE "productoId" IN (${productos})`;
    const insumos = `SELECT id FROM insumo WHERE nombre LIKE $1`;
    const lotes = `SELECT id FROM lote_insumo WHERE "insumoId" IN (${insumos})`;
    for (const sentencia of [
      `DELETE FROM movimiento_insumo WHERE "loteId" IN (${lotes})`,
      `DELETE FROM produccion_vidriera WHERE "productoId" IN (${productos})`,
      `DELETE FROM merma_vidriera WHERE "productoId" IN (${productos})`,
      `DELETE FROM stock_vidriera WHERE "productoId" IN (${productos})`,
      `DELETE FROM historial_precio_producto WHERE "modalidadId" IN (${modalidades})`,
      `DELETE FROM modalidad_producto WHERE "productoId" IN (${productos})`,
      `DELETE FROM receta WHERE "productoId" IN (${productos})`,
      `DELETE FROM producto WHERE nombre LIKE $1`,
      `DELETE FROM reserva_insumo WHERE "loteId" IN (${lotes})`,
      `DELETE FROM lote_insumo WHERE "insumoId" IN (${insumos})`,
      `DELETE FROM historial_precio_insumo WHERE "insumoId" IN (${insumos})`,
      `DELETE FROM insumo WHERE nombre LIKE $1`,
      `DELETE FROM categoria_producto WHERE nombre LIKE $1`,
    ]) {
      await db.query(sentencia, patron);
    }
  });
}
