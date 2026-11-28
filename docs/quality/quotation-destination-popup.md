# Quotation destination popup verification

Chrome opened the shared destination form from Basic & Customer in English on desktop and in Arabic RTL with dark appearance at 390 px. The desktop scenario rejected a duplicate name, saved a unique destination through the authenticated Catalogue API, and confirmed that the dropdown selected it on the same URL while preserving the English and Arabic quotation title. The Catalogue list API returned the saved record from the isolated MariaDB schema.

The saved quotation stored both the catalogue ID and the localized destination name. The test checked the new name in the document presentation, generated a PDF for the draft, and verified the browser print fallback. The legacy name-only destination payload still appeared in the public presentation, and its English and Arabic PDFs generated successfully.

The final run of npm run check enabled Chrome and PDF coverage. All 57 tests passed with zero skips, and both production builds completed. Vite reported a bundle-size warning.
