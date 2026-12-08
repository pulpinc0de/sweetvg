import type { DataSource } from 'typeorm';

/**
 * Las pruebas que toman pedidos reservan insumos: para no depender del stock real de la base de
 * desarrollo, se agrega un lote grande de cada insumo activo. Se lo carga con una fecha de ingreso
 * vieja, así no cambia el precio vigente de nadie (que es el del último lote ingresado), y sin
 * vencimiento. Devuelve la función que lo borra (con sus reservas y movimientos) al terminar.
 */
export async function agregarStockDePrueba(
  dataSource: DataSource,
): Promise<() => Promise<void>> {
  const filas: { id: string }[] = await dataSource.query(
    `INSERT INTO "lote_insumo" ("fechaIngreso", "fechaVencimiento", "cantidadInicial", "cantidadRestante", "precioUnitarioCompra", "estado", "insumoId")
     SELECT '2000-01-01T00:00:00Z', NULL, 100000, 100000, 1, 'Vigente', i."id" FROM "insumo" i WHERE i."activo"
     RETURNING "id"`,
  );
  const ids = filas.map((f) => f.id);
  return async () => {
    if (ids.length === 0) return;
    await dataSource.query(
      `DELETE FROM "reserva_insumo" WHERE "loteId" = ANY($1)`,
      [ids],
    );
    await dataSource.query(
      `DELETE FROM "movimiento_insumo" WHERE "loteId" = ANY($1)`,
      [ids],
    );
    await dataSource.query(`DELETE FROM "lote_insumo" WHERE "id" = ANY($1)`, [
      ids,
    ]);
  };
}
