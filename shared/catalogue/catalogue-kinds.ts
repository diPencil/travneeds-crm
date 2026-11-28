export const catalogueKinds = [
  'one-day-tours',
  'shore-excursions',
  'nile-cruises',
  'destinations',
  'multi-day-categories',
  'hotels',
  'rooms',
  'meals',
  'amenities',
  'travel-add-ons',
] as const;
export const catalogueTourKinds = [
  'one-day-tours',
  'multi-day-categories',
  'shore-excursions',
  'nile-cruises',
] as const;
export type CatalogueKind = (typeof catalogueKinds)[number];
