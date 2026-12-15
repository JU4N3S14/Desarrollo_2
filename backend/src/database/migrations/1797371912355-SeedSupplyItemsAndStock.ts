import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Datos semilla de RF-05: artículos de dotación y minibar, y el stock inicial
 * de cada habitación según su tipo.
 *
 * Es idempotente (ON CONFLICT DO NOTHING): no duplica ni sobrescribe lo que
 * ya exista. El minibar solo se reparte en los tipos que lo anuncian como
 * amenidad (Doble y Suite). Precios en COP.
 */
const ITEMS: { name: string; category: string; price: number | null }[] = [
  { name: 'Agua 500 ml', category: 'minibar', price: 4000 },
  { name: 'Gaseosa 350 ml', category: 'minibar', price: 5000 },
  { name: 'Cerveza 330 ml', category: 'minibar', price: 8000 },
  { name: 'Papas fritas', category: 'minibar', price: 4500 },
  { name: 'Chocolatina', category: 'minibar', price: 3500 },
  { name: 'Toalla de baño', category: 'linen', price: null },
  { name: 'Toalla de mano', category: 'linen', price: null },
  { name: 'Juego de sábanas', category: 'linen', price: null },
  { name: 'Kit de aseo', category: 'kit', price: null },
  { name: 'Papel higiénico', category: 'kit', price: null },
];

type StockLine = { item: string; quantity: number; min: number };

const STOCK: Record<string, StockLine[]> = {
  Sencilla: [
    { item: 'Toalla de baño', quantity: 2, min: 1 },
    { item: 'Toalla de mano', quantity: 2, min: 1 },
    { item: 'Juego de sábanas', quantity: 2, min: 1 },
    { item: 'Kit de aseo', quantity: 4, min: 2 },
    { item: 'Papel higiénico', quantity: 4, min: 2 },
  ],
  Doble: [
    { item: 'Toalla de baño', quantity: 4, min: 2 },
    { item: 'Toalla de mano', quantity: 4, min: 2 },
    { item: 'Juego de sábanas', quantity: 3, min: 1 },
    { item: 'Kit de aseo', quantity: 6, min: 2 },
    { item: 'Papel higiénico', quantity: 6, min: 2 },
    { item: 'Agua 500 ml', quantity: 6, min: 2 },
    { item: 'Gaseosa 350 ml', quantity: 4, min: 2 },
    { item: 'Cerveza 330 ml', quantity: 4, min: 2 },
    { item: 'Papas fritas', quantity: 3, min: 1 },
    { item: 'Chocolatina', quantity: 3, min: 1 },
  ],
  Suite: [
    { item: 'Toalla de baño', quantity: 8, min: 4 },
    { item: 'Toalla de mano', quantity: 8, min: 4 },
    { item: 'Juego de sábanas', quantity: 4, min: 2 },
    { item: 'Kit de aseo', quantity: 8, min: 4 },
    { item: 'Papel higiénico', quantity: 8, min: 4 },
    { item: 'Agua 500 ml', quantity: 8, min: 3 },
    { item: 'Gaseosa 350 ml', quantity: 6, min: 2 },
    { item: 'Cerveza 330 ml', quantity: 6, min: 2 },
    { item: 'Papas fritas', quantity: 4, min: 2 },
    { item: 'Chocolatina', quantity: 4, min: 2 },
  ],
};

export class SeedSupplyItemsAndStock1797371912355 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const i of ITEMS) {
      await queryRunner.query(
        `INSERT INTO "supply_items" ("name", "category", "unit_price")
         VALUES ($1, $2, $3)
         ON CONFLICT ("name") DO NOTHING`,
        [i.name, i.category, i.price],
      );
    }

    for (const [type, lines] of Object.entries(STOCK)) {
      for (const l of lines) {
        await queryRunner.query(
          `INSERT INTO "room_stock" ("room_id", "item_id", "quantity", "min_quantity")
           SELECT r."id", i."id", $3::int, $4::int
           FROM "rooms" r
           JOIN "room_types" t ON t."id" = r."room_type_id"
           JOIN "supply_items" i ON i."name" = $2
           WHERE t."name" = $1
           ON CONFLICT ("room_id", "item_id") DO NOTHING`,
          [type, l.item, l.quantity, l.min],
        );
      }
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const names = ITEMS.map((i) => i.name);
    await queryRunner.query(
      `DELETE FROM "room_stock"
       WHERE "item_id" IN (SELECT "id" FROM "supply_items" WHERE "name" = ANY($1))`,
      [names],
    );
    // Conserva los artículos que ya tengan consumos registrados.
    await queryRunner.query(
      `DELETE FROM "supply_items" i
       WHERE i."name" = ANY($1)
         AND NOT EXISTS (SELECT 1 FROM "minibar_consumptions" c WHERE c."item_id" = i."id")`,
      [names],
    );
  }
}
