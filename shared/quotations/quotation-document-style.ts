export const quotationDocumentStyle = `
* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body {
  margin: 0;
  background: #f8fafc;
  color: #1e293b;
  font: 14px/1.7 QuotationFont, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
a { color: #2563eb; text-decoration: none; overflow-wrap: anywhere; font-weight: 600; }
a:hover { text-decoration: underline; }
img { max-width: 100%; object-fit: cover; display: block; }
h1,h2,h3,h4,p,dl,dd { margin: 0; }
h1 { font-size: 30px; line-height: 1.25; font-weight: 800; color: #0f172a; letter-spacing: -0.02em; }
h2 { font-size: 20px; line-height: 1.35; font-weight: 700; color: #0f172a; display: flex; align-items: center; gap: 8px; margin-bottom: 16px; }
h3 { font-size: 15px; font-weight: 700; color: #1e293b; margin-bottom: 6px; }
p+p { margin-top: 10px; }

.q-wrap { max-width: 1160px; padding: 28px 20px; margin: auto; }

/* Top Header */
.q-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 20px;
  padding: 16px 24px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 18px;
  box-shadow: 0 2px 10px -2px rgba(15, 23, 42, 0.04);
}
.q-brand { display: flex; align-items: center; gap: 14px; }
.q-logo { max-width: 180px; max-height: 48px; object-fit: contain; }
.q-brand-name { font-size: 20px; font-weight: 800; color: #1e3a8a; letter-spacing: -0.02em; }
.q-official-tag {
  display: inline-block;
  background: #eff6ff;
  color: #2563eb;
  border: 1px solid #dbeafe;
  border-radius: 99px;
  padding: 3px 10px;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.q-meta-card { text-align: end; line-height: 1.4; }
.q-ref-badge {
  display: inline-block;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  font-weight: 800;
  color: #0f172a;
  background: #f1f5f9;
  padding: 3px 10px;
  border-radius: 8px;
  margin-bottom: 4px;
}
.q-meta-client { font-size: 12px; color: #64748b; }
.q-meta-client strong { color: #0f172a; }

/* Hero Card */
.q-hero {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 22px;
  overflow: hidden;
  box-shadow: 0 4px 18px -2px rgba(15, 23, 42, 0.05);
  margin-bottom: 18px;
}
.q-gallery { display: grid; gap: 8px; background: #f1f5f9; }
.q-gallery-3 { grid-template-columns: 2fr 1fr; height: 320px; }
.q-gallery-2 { grid-template-columns: 1fr 1fr; height: 300px; }
.q-gallery-1 { grid-template-columns: 1fr; height: 300px; }
.q-cover { width: 100%; height: 320px; object-fit: cover; }
.q-cover-half { width: 100%; height: 300px; object-fit: cover; }
.q-cover-full { width: 100%; height: 300px; object-fit: cover; }
.q-gallery-side { display: grid; grid-template-rows: 1fr 1fr; gap: 8px; overflow: hidden; height: 320px; }
.q-gallery-side img { width: 100%; height: 156px; object-fit: cover; }

.q-heading { padding: 28px; }
.q-type-badge {
  display: inline-block;
  background: #eff6ff;
  color: #2563eb;
  border: 1px solid #bfdbfe;
  border-radius: 99px;
  padding: 4px 12px;
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  margin-bottom: 10px;
}
.q-location-pill {
  color: #2563eb;
  font-size: 14px;
  font-weight: 600;
  margin-top: 6px;
}
.q-lead-summary {
  color: #64748b;
  margin-top: 10px;
  font-size: 14px;
  line-height: 1.6;
}

/* Facts Grid */
.q-facts {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin-top: 22px;
  padding-top: 18px;
  border-top: 1px solid #f1f5f9;
}
.q-fact {
  background: #f8fafc;
  border: 1px solid #f1f5f9;
  border-radius: 12px;
  padding: 10px 14px;
}
.q-fact small {
  display: block;
  color: #64748b;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  margin-bottom: 3px;
}
.q-fact b {
  font-size: 13px;
  font-weight: 800;
  color: #0f172a;
}

/* Sub-Navigation Pills */
.q-nav {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  padding: 4px 0 18px;
}
.q-nav a {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #ffffff;
  color: #475569;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 8px 16px;
  font-size: 12px;
  font-weight: 700;
  transition: all 0.2s;
  cursor: pointer;
  box-shadow: 0 1px 3px rgba(0,0,0,0.03);
}
.q-nav a:hover {
  background: #eff6ff;
  color: #2563eb;
  border-color: #bfdbfe;
  transform: translateY(-1px);
  text-decoration: none;
}

/* Layout */
.q-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 330px;
  gap: 22px;
  align-items: start;
}
.q-main { min-width: 0; }

/* Sections */
.q-section {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 20px;
  padding: 24px;
  margin-bottom: 20px;
  box-shadow: 0 2px 10px -2px rgba(15, 23, 42, 0.04);
  scroll-margin-top: 24px;
}
.q-section h2 { border-bottom: 1px solid #f1f5f9; padding-bottom: 12px; }

/* Rich Text */
.q-rich { font-size: 13px; line-height: 1.7; color: #334155; }
.q-rich ul, .q-rich ol { padding-inline-start: 20px; }
.q-rich table { border-collapse: collapse; width: 100%; margin: 12px 0; border-radius: 8px; overflow: hidden; }
.q-rich td, .q-rich th { border: 1px solid #e2e8f0; padding: 9px 12px; font-size: 12px; }
.q-rich th { background: #f8fafc; font-weight: 700; }

/* Highlights */
.q-highlight-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 14px; }
.q-highlight {
  background: #f8fafc;
  border: 1px solid #f1f5f9;
  border-radius: 16px;
  padding: 16px;
}
.q-highlight h3 { font-size: 14px; color: #0f172a; margin-bottom: 8px; }
.q-highlight-banner {
  width: 100%;
  max-height: 200px;
  border-radius: 14px;
  margin-bottom: 16px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.06);
}

/* Itinerary Day Cards (Redesigned with Senior Craftsmanship) */
.q-itinerary-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 14px;
}
.q-day-card {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 20px;
  transition: all 0.2s ease;
  break-inside: avoid;
}
.q-day-card:hover {
  border-color: #cbd5e1;
  background: #ffffff;
  box-shadow: 0 4px 14px -2px rgba(15, 23, 42, 0.06);
}
.q-day-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 12px;
  border-bottom: 1px solid #f1f5f9;
}
.q-day-title-group {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.q-day-badge {
  background: #2563eb;
  color: #ffffff;
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding: 4px 12px;
  border-radius: 8px;
  box-shadow: 0 2px 6px rgba(37, 99, 235, 0.2);
}
.q-day-title {
  font-size: 16px;
  font-weight: 700;
  color: #0f172a;
  margin: 0;
}
.q-meals-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  background: #ecfdf5;
  color: #047857;
  border: 1px solid #a7f3d0;
  border-radius: 99px;
  padding: 3px 10px;
  font-size: 11px;
  font-weight: 600;
}
.q-day-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 220px;
  gap: 18px;
  align-items: start;
  margin-top: 14px;
}
.q-day-body.q-no-img {
  grid-template-columns: 1fr;
}
.q-day-desc {
  font-size: 13px;
  line-height: 1.7;
  color: #334155;
}
.q-day-photo {
  width: 220px;
  height: 150px;
  object-fit: cover;
  border-radius: 12px;
  box-shadow: 0 4px 10px -2px rgba(15, 23, 42, 0.08);
}

/* Important Itinerary Note Card */
.q-itinerary-note-card {
  margin-top: 18px;
  padding: 16px 20px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-inline-start: 4px solid #2563eb;
  border-radius: 14px;
}
.q-note-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 700;
  color: #1e3a8a;
  margin-bottom: 6px;
}
.q-note-body {
  font-size: 12px;
  line-height: 1.6;
  color: #475569;
}

/* Hotels */
.q-hotel {
  background: #f8fafc;
  border: 1px solid #f1f5f9;
  border-radius: 16px;
  padding: 18px;
  margin-bottom: 16px;
}
.q-hotel:last-child { margin-bottom: 0; }
.q-hotel-header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 12px; }
.q-hotel-title { font-size: 16px; font-weight: 700; color: #0f172a; display: flex; align-items: center; gap: 8px; }
.q-stars { color: #f59e0b; font-size: 13px; }
.q-hotel-meta { font-size: 12px; color: #64748b; margin-top: 2px; }
.q-inclusion-tag {
  display: inline-block;
  padding: 3px 10px;
  border-radius: 99px;
  font-size: 11px;
  font-weight: 700;
}
.q-tag-included { background: #ecfdf5; color: #059669; border: 1px solid #a7f3d0; }
.q-tag-extra { background: #fef3c7; color: #b45309; border: 1px solid #fde68a; }
.q-hotel-photo { width: 100%; max-height: 200px; border-radius: 12px; margin: 12px 0; }

.q-table-scroll { overflow-x: auto; margin-top: 12px; }
.q-table {
  border-collapse: separate;
  border-spacing: 0;
  width: 100%;
  font-size: 12px;
  text-align: start;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  overflow: hidden;
  background: #ffffff;
}
.q-table td, .q-table th { padding: 9px 12px; border-bottom: 1px solid #f1f5f9; text-align: start; }
.q-table tr:last-child td { border-bottom: none; }
.q-table th { background: #f8fafc; color: #475569; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; }

/* Inclusions & Exclusions */
.q-inclusions-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.q-inc-box {
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: 16px;
  padding: 18px;
}
.q-inc-box h3 { color: #166534; font-size: 14px; margin-bottom: 12px; display: flex; align-items: center; gap: 6px; }
.q-exc-box {
  background: #fff1f2;
  border: 1px solid #fecdd3;
  border-radius: 16px;
  padding: 18px;
}
.q-exc-box h3 { color: #9f1239; font-size: 14px; margin-bottom: 12px; display: flex; align-items: center; gap: 6px; }
.q-clean-list { list-style: none; padding: 0; margin: 0; font-size: 12px; color: #334155; }
.q-clean-list li { display: flex; align-items: flex-start; gap: 8px; margin-bottom: 8px; line-height: 1.5; }
.q-icon-check { color: #16a34a; font-weight: bold; flex-shrink: 0; }
.q-icon-cross { color: #e11d48; font-weight: bold; flex-shrink: 0; }

/* Optional Addons */
.q-addons-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 12px; }
.q-addon-card {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 12px 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
.q-addon-card.q-addon-selected { border-color: #3b82f6; background: #eff6ff; }
.q-addon-name { font-size: 13px; font-weight: 700; color: #0f172a; }
.q-addon-price { font-size: 12px; font-weight: 800; color: #2563eb; }

/* Locations */
.q-locations-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 14px; }
.q-loc-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 12px;
  transition: all 0.2s ease;
  box-shadow: 0 1px 3px rgba(0,0,0,0.03);
}
.q-loc-card:hover {
  border-color: #cbd5e1;
  box-shadow: 0 4px 14px -2px rgba(15, 23, 42, 0.06);
  transform: translateY(-1px);
}
.q-loc-card h3 {
  font-size: 15px;
  font-weight: 700;
  color: #0f172a;
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}
.q-map-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #2563eb;
  border-radius: 10px;
  padding: 7px 14px;
  font-size: 12px;
  font-weight: 700;
  transition: all 0.2s ease;
  cursor: pointer;
  text-decoration: none;
  width: fit-content;
}
.q-map-btn:hover {
  background: #2563eb;
  color: #ffffff;
  border-color: #2563eb;
  text-decoration: none;
  box-shadow: 0 3px 10px rgba(37, 99, 235, 0.25);
}

/* Sticky Pricing Card */
.q-price {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 20px;
  padding: 22px;
  box-shadow: 0 4px 18px -2px rgba(15, 23, 42, 0.06);
  position: sticky;
  top: 24px;
  border-top: 5px solid #2563eb;
}
.q-price-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
.q-price-tag { font-size: 11px; font-weight: 800; color: #64748b; text-transform: uppercase; letter-spacing: 0.08em; }
.q-currency-badge {
  background: #f1f5f9;
  color: #0f172a;
  border-radius: 6px;
  padding: 2px 8px;
  font-size: 11px;
  font-weight: 800;
  font-family: monospace;
}
.q-price-total {
  font-size: 30px;
  font-weight: 800;
  color: #2563eb;
  line-height: 1.15;
  letter-spacing: -0.02em;
  margin-bottom: 8px;
}
.q-pax-pill {
  font-size: 12px;
  color: #475569;
  font-weight: 600;
  background: #f8fafc;
  padding: 6px 12px;
  border-radius: 10px;
  border: 1px solid #f1f5f9;
  margin-bottom: 14px;
}
.q-amounts { margin: 12px 0; }
.q-amounts div {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12px;
  padding: 6px 0;
  border-bottom: 1px solid #f1f5f9;
  font-size: 12px;
}
.q-amounts dt { color: #64748b; }
.q-amounts dd { font-weight: 700; color: #0f172a; }
.q-validity-badge {
  background: #eff6ff;
  color: #1e40af;
  border: 1px solid #dbeafe;
  border-radius: 10px;
  padding: 8px 12px;
  font-size: 11px;
  line-height: 1.5;
  margin-top: 14px;
}
.q-guarantee-note {
  font-size: 11px;
  color: #64748b;
  margin-top: 8px;
  text-align: center;
}

/* Footer */
.q-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  border-top: 1px solid #e2e8f0;
  padding: 22px 0 8px;
  color: #64748b;
  font-size: 12px;
  margin-top: 18px;
}

.q-multiline { white-space: pre-wrap; }

/* Responsive */
@media (max-width: 768px) {
  .q-wrap { padding: 14px; }
  .q-top { flex-direction: column; align-items: flex-start; gap: 12px; }
  .q-meta-card { text-align: start; }
  .q-gallery-3, .q-gallery-2, .q-gallery-1 { grid-template-columns: 1fr; height: 220px; }
  .q-gallery-side { display: none; }
  .q-cover, .q-cover-half, .q-cover-full { height: 220px; }
  .q-heading { padding: 20px; }
  h1 { font-size: 24px; }
  .q-facts { grid-template-columns: 1fr 1fr; }
  .q-layout { grid-template-columns: 1fr; }
  .q-day-body { grid-template-columns: 1fr; }
  .q-day-photo { width: 100%; height: 180px; }
  .q-inclusions-grid { grid-template-columns: 1fr; }
  .q-price { position: static; }
}

/* Print & PDF */
@page { size: A4; margin: 12mm; }
@media print {
  body { background: white; font-size: 10pt; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  .q-wrap { max-width: none; padding: 0; }
  .q-nav { display: none !important; }
  .q-layout { display: block; }
  .q-top { border-radius: 12px; box-shadow: none; margin-bottom: 14px; padding: 12px 18px; }
  .q-hero { border-radius: 12px; box-shadow: none; margin-bottom: 14px; }
  .q-gallery-3, .q-gallery-2, .q-gallery-1 { height: 180px; }
  .q-gallery-side img { height: 86px; }
  .q-heading { padding: 16px; }
  .q-section { border: 1px solid #e2e8f0; border-radius: 12px; box-shadow: none; padding: 16px; margin-bottom: 14px; }
  .q-day-card { border: 1px solid #e2e8f0; box-shadow: none; background: white; }
  .q-price { break-inside: avoid; margin-top: 16px; box-shadow: none; }
  h1 { font-size: 20px; }
  h2 { font-size: 15px; break-after: avoid; }
  tr, .q-day-card, .q-hotel, .q-footer { break-inside: avoid; }
  .q-table-scroll { overflow: visible; }
  .q-table { min-width: 0; table-layout: fixed; }
}
`;
