import type { Pool, PoolConnection, RowDataPacket } from 'mysql2/promise';
import type {
  CatalogueEntry,
  CatalogueHotel,
  CatalogueKind,
  CatalogueSelection,
} from '../../../../shared/catalogue/catalogue.contracts.js';
import { pool } from '../../database/pool.js';
import { HttpError } from '../../http/errors.js';

type Db = Pool | PoolConnection;
const fields =
  'id,kind,name_en,name_ar,slug,hotel_id,details,price_currency,price_amount,cost_amount,version,active';
function toEntry(row: RowDataPacket): CatalogueEntry {
  return {
    id: row.id,
    kind: row.kind,
    name: { en: row.name_en, ar: row.name_ar },
    slug: row.slug ?? '',
    hotelId: row.hotel_id,
    hotelName:
      row.hotel_name_en || row.hotel_name_ar
        ? { en: row.hotel_name_en ?? '', ar: row.hotel_name_ar ?? '' }
        : undefined,
    details: {
      ...JSON.parse(row.details),
      ...(row.price_currency ? { currency: row.price_currency } : {}),
      ...(row.price_amount === null ? {} : { price: String(row.price_amount) }),
      ...(row.cost_amount === null ? {} : { cost: String(row.cost_amount) }),
    },
    version: row.version,
    active: Boolean(row.active),
  };
}
export async function readCatalogueEntry(db: Db, id: string, kind?: CatalogueKind) {
  const [rows] = await db.execute<RowDataPacket[]>(
    `SELECT c.id, c.kind, c.name_en, c.name_ar, c.slug, c.hotel_id, c.details,
            c.price_currency, c.price_amount, c.cost_amount, c.version, c.active,
            h.name_en AS hotel_name_en, h.name_ar AS hotel_name_ar
     FROM travel_catalogue c
     LEFT JOIN travel_catalogue h ON h.id = c.hotel_id
     WHERE c.id=? AND (? IS NULL OR c.kind=?)`,
    [id, kind ?? null, kind ?? null],
  );
  if (!rows[0]) throw new HttpError(404, 'CATALOGUE_NOT_FOUND');
  return toEntry(rows[0]);
}
export async function catalogueList(
  kind: CatalogueKind,
  search: string,
  page: number,
  pageSize = 50,
) {
  const trimmed = search.trim();
  const isRoom = kind === 'rooms';
  let where = 'WHERE c.kind=?';
  const params: (string | number)[] = [kind];
  if (trimmed) {
    const pattern = `%${trimmed.replace(/[!%_]/g, '!$&')}%`;
    where += isRoom
      ? " AND (c.name_en LIKE ? ESCAPE '!' OR c.name_ar LIKE ? ESCAPE '!' OR c.slug LIKE ? ESCAPE '!' OR h.name_en LIKE ? ESCAPE '!' OR h.name_ar LIKE ? ESCAPE '!')"
      : " AND (c.name_en LIKE ? ESCAPE '!' OR c.name_ar LIKE ? ESCAPE '!' OR c.slug LIKE ? ESCAPE '!')";
    if (isRoom) {
      params.push(pattern, pattern, pattern, pattern, pattern);
    } else {
      params.push(pattern, pattern, pattern);
    }
  }
  params.push(pageSize + 1, (page - 1) * pageSize);
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT c.id, c.kind, c.name_en, c.name_ar, c.slug, c.hotel_id, c.details,
            c.price_currency, c.price_amount, c.cost_amount, c.version, c.active,
            h.name_en AS hotel_name_en, h.name_ar AS hotel_name_ar
     FROM travel_catalogue c
     LEFT JOIN travel_catalogue h ON h.id = c.hotel_id
     ${where} ORDER BY c.active DESC,
     COALESCE(CAST(JSON_VALUE(c.details,'$.displayOrder') AS UNSIGNED),999999),c.name_en,c.name_ar,c.id LIMIT ? OFFSET ?`,
    params,
  );
  return {
    entries: rows.slice(0, pageSize).map(toEntry),
    hasMore: rows.length > pageSize,
    pageSize,
  };
}
export async function readCatalogueSelection(): Promise<CatalogueSelection> {
  const [rows] = await pool.query<
    RowDataPacket[]
  >(`SELECT ${fields} FROM travel_catalogue WHERE active=TRUE AND kind<>'rooms'
    ORDER BY COALESCE(CAST(JSON_VALUE(details,'$.displayOrder') AS UNSIGNED),999999),name_en,name_ar,id`);
  const selection: CatalogueSelection = {
    destinations: [],
    'multi-day-categories': [],
    hotels: [],
    meals: [],
    amenities: [],
    'travel-add-ons': [],
  };
  for (const row of rows) {
    const entry = toEntry(row);
    if (entry.kind !== 'rooms') selection[entry.kind].push(entry);
  }
  return selection;
}
export async function readCatalogueHotel(db: Db, id: string): Promise<CatalogueHotel> {
  const hotel = await readCatalogueEntry(db, id, 'hotels');
  const [rooms] = await db.execute<RowDataPacket[]>(
    `SELECT ${fields} FROM travel_catalogue WHERE hotel_id=? AND active=TRUE ORDER BY name_en,name_ar,id`,
    [id],
  );
  const [options] = await db.execute<RowDataPacket[]>(
    `SELECT ${fields
      .split(',')
      .map((field) => 'e.' + field)
      .join(',')}
    FROM travel_catalogue e WHERE e.active=TRUE AND (
      EXISTS(SELECT 1 FROM travel_hotel_options l WHERE l.hotel_id=? AND l.option_id=e.id)
      OR (e.kind='meals' AND EXISTS(SELECT 1 FROM travel_catalogue r WHERE r.hotel_id=? AND r.active=TRUE AND JSON_VALUE(r.details,'$.mealId')=e.id))
    ) ORDER BY e.name_en,e.name_ar,e.id`,
    [id, id],
  );
  return { hotel, rooms: rooms.map(toEntry), options: options.map(toEntry) };
}
