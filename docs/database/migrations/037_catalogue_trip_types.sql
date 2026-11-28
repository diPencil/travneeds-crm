ALTER TABLE travel_catalogue
  MODIFY COLUMN kind ENUM(
    'destinations','multi-day-categories','hotels','rooms','meals','amenities','travel-add-ons',
    'one-day-tours','shore-excursions','nile-cruises'
  ) NOT NULL;
