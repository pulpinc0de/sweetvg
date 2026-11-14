/**
 * Por cuánto se multiplica una cantidad en `desde` para llevarla a `hasta`. Solo se convierten
 * equivalentes fijos (gramos y kilos, mililitros y litros); cualquier otra combinación no se
 * puede convertir y devuelve `null`.
 */
const EQUIVALENCIAS: Record<string, Record<string, number>> = {
  kg: { g: 1000 },
  g: { kg: 0.001 },
  l: { ml: 1000 },
  ml: { l: 0.001 },
};

export function factorDeConversion(
  desde: string,
  hasta: string,
): number | null {
  if (desde === hasta) return 1;
  return EQUIVALENCIAS[desde]?.[hasta] ?? null;
}

/** Las siglas en las que se puede cargar en una receta un insumo que se mide en `sigla`. */
export function unidadesCompatibles(sigla: string): string[] {
  return [sigla, ...Object.keys(EQUIVALENCIAS[sigla] ?? {})];
}
