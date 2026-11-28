# Quotation booking file verification

Chrome opened Quotation Details, converted an unaccepted draft, checked that conversion alone left the booking lookup empty, opened the converted file in From Quotation, supplied a missing customer, travel date, selling price and operational notes, and created a pending booking. The server returned the completed date and exact selling amount, and the quotation then reported Booked. The existing From Catalogue browser scenarios also passed.

Isolated MariaDB integration verified owner scope, concurrent conversion and booking retries, a zero Finance row count at conversion, the pinned revision after editing the quotation, exact on-request selling prices and costs, invoice defaults, Customer File visibility, and confirmed report totals. The pending booking check verified that operational reporting excludes pending records.

Migration 038 was applied locally. The browser-enabled npm run check passed all 58 tests with zero skips and both builds completed.

## Confirmed booking and status colors

Chrome verified all seven status KPI icon color classes and the Draft badge in English light appearance and Arabic RTL dark appearance at 390 px. The test converted an unaccepted draft, verified that the quote stayed Draft until creation, supplied the missing booking details and selected Create & Confirm. The quotation became Booked and the booking became Confirmed.

Chrome opened the Customer File, Finance booking record and CAD Financial Reports. The confirmed booking recorded CAD 150.55 in revenue, CAD 65.25 in cost and CAD 85.30 in profit. Replaying the request returned the same booking, and a new request key was rejected. The isolated database had one booking and one Finance projection for the quote, with zero payments.

The browser-enabled npm run check passed all 58 tests with zero skips and both production builds completed.
