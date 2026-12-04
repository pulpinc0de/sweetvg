/**
 * El backend de pruebas (`backend/test/servidor-e2e.ts`) simula MercadoPago y el correo. Estas
 * funciones le piden "pagar" una orden o le preguntan qué correos "mandó".
 */
const BACKEND = "http://localhost:3010";

/** Paga la última orden abierta en MercadoPago: el sistema recibe el aviso firmado, como en la vida real. */
export async function pagarUltimaOrden(opciones: { sinAviso?: boolean } = {}): Promise<{ idOrden: string; monto: number }> {
  const respuesta = await fetch(`${BACKEND}/api/test/pagar-orden`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(opciones),
  });
  if (!respuesta.ok) throw new Error(`No se pudo simular el pago (${respuesta.status}).`);
  return respuesta.json();
}

/** Dispara ya una tarea programada (en el sistema real corre sola cada tanto). */
export async function ejecutarTarea(nombre: "senas-impagas" | "lotes-vencidos"): Promise<void> {
  const respuesta = await fetch(`${BACKEND}/api/test/tarea/${nombre}`, { method: "POST" });
  if (!respuesta.ok) throw new Error(`No se pudo ejecutar la tarea ${nombre} (${respuesta.status}).`);
}

export interface CorreoEnviado {
  para: string;
  asunto: string;
  texto: string;
}

export async function correosPara(email: string): Promise<CorreoEnviado[]> {
  const respuesta = await fetch(`${BACKEND}/api/test/correos?para=${encodeURIComponent(email)}`);
  return respuesta.json();
}
