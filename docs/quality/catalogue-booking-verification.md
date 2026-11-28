# Direct Catalogue booking verification

The direct booking wizard uses current Catalogue and Settings records. The browser scenario exercises all ten service types through the same form. Integration coverage creates confirmed bookings for all ten types and checks the customer file, Finance booking details and CAD report categories. The lodging case freezes the hotel, room, meal, destination, supplier and linked add-on in the booking snapshot and verifies the supplier foreign-key row. The direct booking rows previously disappeared from the CRM Customer File because its history query required a joined quotation. The query now includes direct bookings while retaining the existing booking scope and quotation history.

The integration scenario also checks exact decimal calculations, nullable costs, enabled currencies, staff permissions, invalid dates and relationships, stale rates, concurrent idempotency, and exclusion of pending revenue from Finance reports. Fixtures run in the random MariaDB test schema and do not populate the development database.

Final run: npm run check with CORE_TEST_BROWSER=1 exited successfully. All 57 tests passed with zero skips. Chrome also validated the booking form at 390 px in Arabic RTL and dark mode. Vite reported a bundle-size warning and both builds completed.
