import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import type { CreateCatalogueBookingInput } from '../../../../shared/bookings/booking.contracts.js';
import {
  bookingNights,
  bookingRoomFits,
  bookingUnitRate,
  catalogueBookingTotals,
  type CatalogueBookingOptions,
} from '../../../../shared/bookings/catalogue-booking.js';
import {
  catalogueTourKinds,
  type CatalogueKind,
} from '../../../../shared/catalogue/catalogue-kinds.js';
import type { CatalogueEntry } from '../../../../shared/catalogue/catalogue.contracts.js';
import { decimalToMinor } from '../../../../shared/finance/money.js';
import { transaction } from '../../database/pool.js';
import { HttpError } from '../../http/errors.js';
import {
  readActiveCatalogueEntries,
  readCatalogueEntry,
} from '../catalogue/catalogue.repository.js';

async function bookingCurrencies(db: PoolConnection) {
  const [settings] = await db.query<RowDataPacket[]>(
    'SELECT base_currency,default_display_currency FROM project_settings WHERE id=1',
  );
  const [rows] = await db.query<RowDataPacket[]>(
    'SELECT code FROM project_currencies ORDER BY code',
  );
  const base = String(settings[0].base_currency);
  const currencies = [...new Set([base, ...rows.map(({ code }) => String(code))])].sort();
  const preferred = String(settings[0].default_display_currency ?? base);
  return { currencies, defaultCurrency: currencies.includes(preferred) ? preferred : base };
}

export function readCatalogueBookingOptions(): Promise<CatalogueBookingOptions> {
  return transaction(async (db) => {
    const entries = await readActiveCatalogueEntries(db);
    const hotelIds = new Set(entries.filter(({ kind }) => kind === 'hotels').map(({ id }) => id));
    const [hotelOptions] = await db.query<RowDataPacket[]>(
      'SELECT hotel_id AS hotelId,option_id AS optionId FROM travel_hotel_options',
    );
    const [suppliers] = await db.query<RowDataPacket[]>(
      "SELECT CAST(id AS CHAR) AS id,full_name AS name FROM suppliers WHERE archived_at IS NULL AND status='Active' ORDER BY full_name",
    );
    return {
      entries: entries
        .filter(({ hotelId }) => !hotelId || hotelIds.has(hotelId))
        .map(({ id, kind, name, details, hotelId, version }) => ({
          id,
          kind,
          name,
          hotelId,
          version,
          details: {
            currency: details.currency,
            price: details.price,
            cost: details.cost,
            supplierId: details.supplierId,
            destinationId: details.destinationId,
            mealId: details.mealId,
            adults: details.adults,
            children: details.children,
            infants: details.infants,
          },
        })),
      hotelOptions: hotelOptions.map(({ hotelId, optionId }) => ({ hotelId, optionId })),
      suppliers: suppliers.map(({ id, name }) => ({ id, name })),
      ...(await bookingCurrencies(db)),
    };
  });
}

export async function activeBookingEntry(
  db: PoolConnection,
  id: string,
  kind?: CatalogueKind,
  version?: number,
) {
  const entry = await readCatalogueEntry(db, id, kind);
  if (!entry.active) throw new HttpError(409, 'CATALOGUE_ENTRY_UNAVAILABLE');
  if (version !== undefined && entry.version !== version)
    throw new HttpError(409, 'CATALOGUE_BOOKING_CHANGED');
  return entry;
}

function unitValues(
  entry: CatalogueEntry,
  currency: string,
  isAdmin: boolean,
  unitPrice?: string,
  unitCost?: string | null,
) {
  const rate = bookingUnitRate(entry.details, currency);
  if (
    !isAdmin &&
    ((entry.details.currency !== currency &&
      (entry.details.price !== undefined || entry.details.cost !== undefined)) ||
      (rate.price !== undefined &&
        unitPrice !== undefined &&
        decimalToMinor(unitPrice) !== decimalToMinor(rate.price)) ||
      (rate.cost !== undefined &&
        unitCost !== undefined &&
        (unitCost === null || decimalToMinor(unitCost) !== decimalToMinor(rate.cost))))
  )
    throw new HttpError(403, 'CATALOGUE_RATE_OVERRIDE_FORBIDDEN');

  const price = unitPrice ?? rate.price;
  if (price === undefined) throw new HttpError(400, 'CATALOGUE_PRICE_REQUIRED');
  return { price, cost: unitCost === undefined ? (rate.cost ?? null) : unitCost };
}

async function loadSupplier(db: PoolConnection, id: string | undefined) {
  if (!id) return null;
  const [rows] = await db.execute<RowDataPacket[]>(
    "SELECT CAST(id AS CHAR) AS id,full_name AS name FROM suppliers WHERE id=? AND archived_at IS NULL AND status='Active' FOR UPDATE",
    [id],
  );
  if (!rows[0]) throw new HttpError(409, 'SUPPLIER_UNAVAILABLE');
  return { id, name: String(rows[0].name) };
}

export async function resolveCatalogueBooking(
  db: PoolConnection,
  input: CreateCatalogueBookingInput,
  entry: CatalogueEntry,
  isAdmin: boolean,
) {
  const nights = bookingNights(input.startDate, input.endDate);
  if (!Number.isInteger(nights) || nights < 0) throw new HttpError(400, 'INVALID_BOOKING_DATES');
  const [enabled] = await db.execute<RowDataPacket[]>(
    'SELECT code FROM project_currencies WHERE code=? FOR UPDATE',
    [input.currency],
  );
  if (!enabled.length) {
    const [settings] = await db.query<RowDataPacket[]>(
      'SELECT base_currency FROM project_settings WHERE id=1',
    );
    if (settings[0].base_currency !== input.currency)
      throw new HttpError(400, 'BOOKING_CURRENCY_DISABLED');
  }

  const pricing = input.pricing;
  const room =
    entry.kind === 'rooms'
      ? entry
      : pricing?.room
        ? await activeBookingEntry(db, pricing.room.id, 'rooms', pricing.room.version)
        : null;
  if (pricing?.room && (entry.kind !== 'hotels' || room?.hotelId !== entry.id))
    throw new HttpError(400, 'INVALID_BOOKING_ROOM');
  const hotel =
    entry.kind === 'hotels'
      ? entry
      : room?.hotelId
        ? await activeBookingEntry(db, room.hotelId, 'hotels')
        : null;
  const supplierId = hotel?.details.supplierId ?? entry.details.supplierId;
  if (supplierId && pricing?.supplierId && pricing.supplierId !== supplierId && !isAdmin)
    throw new HttpError(403, 'CATALOGUE_SUPPLIER_OVERRIDE_FORBIDDEN');
  const supplier = await loadSupplier(db, pricing?.supplierId ?? supplierId);
  const primary = room ?? entry;
  if (!pricing) {
    const rates = unitValues(
      primary,
      input.currency,
      isAdmin,
      input.totalAmount,
      input.supplierCostAmount,
    );
    return { total: rates.price, cost: rates.cost, supplier, snapshot: {} };
  }
  if (
    (room !== null) !== (pricing.basis === 'room-night') ||
    (!room && pricing.roomCount !== 1) ||
    (room && nights === 0)
  )
    throw new HttpError(400, 'INVALID_BOOKING_PRICE_BASIS');
  if (room && !bookingRoomFits(room.details, input, pricing.roomCount))
    throw new HttpError(400, 'BOOKING_ROOM_CAPACITY_EXCEEDED');

  const destinationId =
    entry.kind === 'destinations'
      ? entry.id
      : (hotel?.details.destinationId ?? entry.details.destinationId);
  const supportsDestination =
    Boolean(hotel) ||
    entry.kind === 'destinations' ||
    catalogueTourKinds.some((kind) => kind === entry.kind);
  if (
    pricing.destinationId &&
    (!supportsDestination || (destinationId && pricing.destinationId !== destinationId))
  )
    throw new HttpError(400, 'INVALID_BOOKING_DESTINATION');
  const resolvedDestinationId = pricing.destinationId ?? destinationId;
  const destination = resolvedDestinationId
    ? await activeBookingEntry(db, resolvedDestinationId, 'destinations')
    : null;

  let optionIds: string[] = [];
  if (hotel) {
    const [options] = await db.execute<RowDataPacket[]>(
      'SELECT option_id FROM travel_hotel_options WHERE hotel_id=?',
      [hotel.id],
    );
    optionIds = options.map(({ option_id }) => String(option_id));
  }
  if (
    pricing.mealId &&
    (!hotel || (!optionIds.includes(pricing.mealId) && pricing.mealId !== room?.details.mealId))
  )
    throw new HttpError(400, 'INVALID_BOOKING_MEAL');
  const mealId = pricing.mealId ?? room?.details.mealId;
  const meal = mealId ? await activeBookingEntry(db, mealId, 'meals') : null;

  const baseRate = unitValues(
    primary,
    input.currency,
    isAdmin,
    pricing.unitPrice,
    pricing.unitCost,
  );
  const quantity =
    pricing.basis === 'room-night'
      ? pricing.roomCount * nights
      : pricing.basis === 'traveller'
        ? input.adults + input.children + input.infants
        : 1;
  const addOns = [];
  for (const item of pricing.addOns) {
    const [links] = await db.execute<RowDataPacket[]>(
      'SELECT hotel_id FROM travel_hotel_options WHERE option_id=?',
      [item.id],
    );
    if (
      item.id === entry.id ||
      (links.length && !links.some(({ hotel_id }) => hotel_id === hotel?.id))
    )
      throw new HttpError(400, 'INVALID_BOOKING_ADD_ON');
    const option = await activeBookingEntry(db, item.id, 'travel-add-ons', item.version);
    const rate = unitValues(option, input.currency, isAdmin, item.unitPrice, item.unitCost);
    addOns.push({
      id: option.id,
      name: option.name,
      version: option.version,
      ...rate,
      quantity: item.quantity,
    });
  }
  const totals = catalogueBookingTotals([{ ...baseRate, quantity }, ...addOns]);
  if (!totals) throw new HttpError(400, 'INVALID_BOOKING_TOTAL');
  const reference = (item: CatalogueEntry | null) =>
    item && { id: item.id, name: item.name, version: item.version };
  return {
    ...totals,
    supplier,
    snapshot: {
      hotel: reference(hotel),
      room: reference(room),
      meal: reference(meal),
      destination: reference(destination),
      basis: pricing.basis,
      roomCount: room ? pricing.roomCount : null,
      nights: room ? nights : null,
      baseRate: { ...baseRate, quantity },
      addOns,
    },
  };
}
