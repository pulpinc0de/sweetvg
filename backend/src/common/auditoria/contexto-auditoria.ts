import { AsyncLocalStorage } from 'node:async_hooks';

/** Quién hace el pedido en curso y desde dónde, para la auditoría. */
export interface ContextoAuditoria {
  usuarioId: string | null;
  ip: string | null;
}

const almacen = new AsyncLocalStorage<ContextoAuditoria>();

/** Corre `funcion` con el contexto dado: todo lo que haga (aunque sea asincrónico) lo ve. */
export function conContextoDeAuditoria<T>(
  contexto: ContextoAuditoria,
  funcion: () => T,
): T {
  return almacen.run(contexto, funcion);
}

/** El contexto del pedido en curso; vacío en las tareas automáticas. */
export function contextoDeAuditoria(): ContextoAuditoria | undefined {
  return almacen.getStore();
}
