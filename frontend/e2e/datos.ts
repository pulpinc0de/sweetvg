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
        `INSERT INTO cliente (id, estado, "fechaRegistro", "canalAlta") VALUES ($1, 'Activo', CURRENT_DATE, 'Online')`,
        [id],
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
    // Primero lo que cuelga de los clientes: solicitudes, compras y carritos.
    await db.query(`DELETE FROM solicitud_pedido_online WHERE "clienteId" = ANY($1)`, [ids]);
    const ventas = `SELECT id FROM venta WHERE "clienteId" = ANY($1)`;
    await db.query(`DELETE FROM pago WHERE "ventaId" IN (${ventas})`, [ids]);
    await db.query(`DELETE FROM detalle_venta WHERE "ventaId" IN (${ventas})`, [ids]);
    await db.query(`DELETE FROM venta WHERE "clienteId" = ANY($1)`, [ids]);
    await db.query(`DELETE FROM carrito_online WHERE "clienteId" = ANY($1)`, [ids]);
    await db.query(`DELETE FROM usuario WHERE "personaId" = ANY($1)`, [ids]);
    await db.query(`DELETE FROM empleado WHERE id = ANY($1)`, [ids]);
    await db.query(`DELETE FROM cliente WHERE id = ANY($1)`, [ids]);
    await db.query(`DELETE FROM persona WHERE id = ANY($1)`, [ids]);
  });
}

/** Hace que las solicitudes pendientes de una cuenta de prueba pasen a "Vencida", como si nadie las hubiera respondido. */
export async function vencerSolicitudesDe(email: string): Promise<void> {
  await conBase(async (db) => {
    await db.query(
      `UPDATE solicitud_pedido_online SET estado = 'Vencida'
       WHERE estado = 'Pendiente' AND "clienteId" IN (SELECT id FROM persona WHERE email = $1)`,
      [email],
    );
  });
}
