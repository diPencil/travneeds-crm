import type { QuotationDocument, LocalizedContent } from './quotation.contracts.js';
import { hotelNights } from './quotation-pricing.js';
import { formatFinanceMoney } from '../finance/money.js';
import { quotationDocumentStyle } from './quotation-document-style.js';

export const escapeQuotationHtml = (value: unknown) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (character) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ??
      character,
  );

export function quotationDocumentHtml(
  document: QuotationDocument,
  locale: 'en' | 'ar',
  images: Record<string, string>,
  fontCss = '',
  logo = '',
): string {
  const c = document.content;
  const price = document.price;
  const ar = locale === 'ar';
  const e = escapeQuotationHtml;
  const text = (en: string, arabic: string) => (ar ? arabic : en);
  const value = (content: LocalizedContent) => content[locale] || content[ar ? 'en' : 'ar'];
  const plain = (content: LocalizedContent) => e(value(content));
  const rich = (content: LocalizedContent) => value(content); // Only server-sanitized revision content enters this renderer.
  const money = (amount: string | null) =>
    e(formatFinanceMoney(amount, c.pricing.currency, ar ? 'ar-EG' : 'en-US'));
  const image = (id: string, alt = '', className = '') =>
    images[id] ? `<img src="${e(images[id])}" alt="${e(alt)}" class="${className}">` : '';

  const formatDayBadge = (dayValue: string, index: number) => {
    const trimmed = (dayValue || '').trim();
    if (!trimmed || /^\d+$/.test(trimmed)) {
      const num = trimmed ? Number(trimmed) : index + 1;
      const pad = num < 10 ? `0${num}` : `${num}`;
      return ar ? `اليوم ${pad}` : `DAY ${pad}`;
    }
    return trimmed;
  };

  const section = (id: string, title: string, html: string) =>
    `<section class="q-section" id="${id}"><h2>${title}</h2>${html}</section>`;

  const types = {
    'one-day-tours': text('One Day Tour', 'رحلة يوم واحد'),
    'multi-days-tours': text('Multi-Day Journey', 'رحلة متعددة الأيام'),
    'nile-cruises': text('Nile Cruise', 'نايل كروز'),
    'shore-excursions': text('Shore Excursion', 'رحلة من الميناء'),
  };

  // Hero Gallery with senior developer multi-image handling
  const gallery = c.gallery.filter((item) => images[item.mediaId]);
  let hero = '';
  if (gallery.length >= 3) {
    hero = `<div class="q-gallery q-gallery-3">${image(gallery[0].mediaId, value(gallery[0].alt), 'q-cover')}<div class="q-gallery-side">${gallery
      .slice(1, 3)
      .map((item) => image(item.mediaId, value(item.alt)))
      .join('')}</div></div>`;
  } else if (gallery.length === 2) {
    hero = `<div class="q-gallery q-gallery-2">${gallery
      .map((item) => image(item.mediaId, value(item.alt), 'q-cover-half'))
      .join('')}</div>`;
  } else if (gallery.length === 1) {
    hero = `<div class="q-gallery q-gallery-1">${image(gallery[0].mediaId, value(gallery[0].alt), 'q-cover-full')}</div>`;
  } else if (images[c.highlightImage]) {
    hero = `<div class="q-gallery q-gallery-1">${image(c.highlightImage, value(c.title), 'q-cover-full')}</div>`;
  }

  const facts = [
    [text('Duration', 'المدة'), plain(c.duration)],
    [text('Group size', 'حجم المجموعة'), plain(c.groupSize)],
    [text('Travel style', 'نمط الرحلة'), plain(c.travelStyle)],
    [text('Destination', 'الوجهة'), plain(c.destination)],
  ];

  const overview = value(c.overview)
    ? section(
        'overview',
        text('Overview & Experience', 'نظرة عامة وتجربة الرحلة'),
        `<div class="q-rich">${rich(c.overview)}</div>`,
      )
    : '';

  const highlights = c.highlights.length
    ? section(
        'highlights',
        text('Highlights & Experiences', 'أبرز معالم وتجارب الرحلة'),
        `${image(c.highlightImage, '', 'q-highlight-banner')}<div class="q-highlight-grid">${c.highlights
          .map(
            (item) =>
              `<article class="q-highlight"><h3>✨ ${plain(item.title)}</h3><ul class="q-clean-list">${value(
                item.items,
              )
                .split('\n')
                .map((line) => line.trim())
                .filter(Boolean)
                .map(
                  (line) =>
                    `<li><span class="q-icon-check">✓</span><span>${e(line.replace(/^[-•*]\s*/, ''))}</span></li>`,
                )
                .join('')}</ul></article>`,
          )
          .join('')}</div>`,
      )
    : '';

  const itinerary = c.itinerary.length
    ? section(
        'itinerary',
        text('Day-by-Day Itinerary', 'برنامج الرحلة المفصل'),
        `<div class="q-itinerary-list">${c.itinerary
          .map((item, index) => {
            const hasImg = Boolean(images[item.image]);
            const dayBadge = formatDayBadge(value(item.day), index);
            return `<article class="q-day-card">
                <div class="q-day-header">
                  <div class="q-day-title-group">
                    <span class="q-day-badge">${e(dayBadge)}</span>
                    <h3 class="q-day-title">${plain(item.title)}</h3>
                  </div>
                  ${value(item.meals) ? `<span class="q-meals-chip">🍽️ ${plain(item.meals)}</span>` : ''}
                </div>
                <div class="q-day-body ${hasImg ? '' : 'q-no-img'}">
                  <div class="q-day-desc">
                    <div class="q-rich">${rich(item.description)}</div>
                  </div>
                  ${hasImg ? image(item.image, value(item.title), 'q-day-photo') : ''}
                </div>
              </article>`;
          })
          .join(
            '',
          )}</div>${value(c.itineraryNote) ? `<div class="q-itinerary-note-card"><div class="q-note-header"><span class="q-note-icon">📌</span><span class="q-note-title">${text('Important Note', 'ملاحظة هامة حول البرنامج')}</span></div><div class="q-note-body">${rich(c.itineraryNote)}</div></div>` : ''}`,
      )
    : '';

  const hotels = c.hotels.length
    ? section(
        'hotels',
        text('Hotels & Accommodations', 'الفنادق وأماكن الإقامة'),
        c.hotels
          .map((stay) => {
            let nights: number | null = null;
            try {
              nights =
                stay.checkIn && stay.checkOut ? hotelNights(stay.checkIn, stay.checkOut) : null;
            } catch {
              /* Invalid draft dates remain visible without invented nights. */
            }
            return `<article class="q-hotel">
              <div class="q-hotel-header">
                <div>
                  <div class="q-hotel-title">
                    <span>${plain(stay.name)}</span>
                    ${stay.rating ? `<span class="q-stars">${'★'.repeat(Number(stay.rating))}</span>` : ''}
                  </div>
                  <div class="q-hotel-meta">📍 ${plain(stay.location)} · 📅 <bdi>${e(stay.checkIn)} → ${e(stay.checkOut)}</bdi>${nights ? ` (${nights} ${text('nights', 'ليالٍ')})` : ''}</div>
                </div>
                <span class="q-inclusion-tag ${stay.includedInPackage ? 'q-tag-included' : 'q-tag-extra'}">
                  ${stay.includedInPackage ? text('Included in Package', 'مشمول بالسعر') : text('Additional Charge', 'رسوم إضافية')}
                </span>
              </div>
              ${stay.images.map((id) => image(id, value(stay.name), 'q-hotel-photo')).join('')}
              ${value(stay.description) ? `<div class="q-rich">${rich(stay.description)}</div>` : ''}
              ${value(stay.amenities) ? `<p class="q-hotel-meta" style="margin-top: 8px;"><strong>${text('Amenities', 'المرافق المتاحة')}:</strong> ${plain(stay.amenities)}</p>` : ''}
              <div class="q-table-scroll"><table class="q-table"><thead><tr>${[
                text('Room Type', 'نوع الغرفة'),
                text('Meal Plan', 'الإقامة'),
                text('Count', 'العدد'),
                text('Occupancy', 'الإشغال'),
                text('Rate / Night', 'سعر الليلة'),
              ]
                .map((label) => `<th>${label}</th>`)
                .join('')}</tr></thead><tbody>${stay.rooms
                .map(
                  (room) =>
                    `<tr><td><strong>${plain(room.name)}</strong>${room.description && value(room.description) ? `<div class="q-hotel-meta">${plain(room.description)}</div>` : ''}</td><td>${plain(room.board)}</td><td>${room.count}</td><td>${room.adults} ${text('adults', 'بالغين')}${room.children ? `, ${room.children} ${text('children', 'أطفال')}` : ''}${room.childAges.length ? ` (${room.childAges.join(', ')} yrs)` : ''}</td><td><bdi>${money(room.sellPerNight || null)}</bdi></td></tr>`,
                )
                .join('')}</tbody></table></div>
            </article>`;
          })
          .join(''),
      )
    : '';

  const inclusions =
    value(c.included) || value(c.excluded)
      ? section(
          'inclusions',
          text('Inclusions & Exclusions', 'المشمول وغير المشمول في العرض'),
          `<div class="q-inclusions-grid">
            <div class="q-inc-box">
              <h3>✓ ${text("What's Included", 'ما يشمله العرض')}</h3>
              <ul class="q-clean-list">${value(c.included)
                .split('\n')
                .map((line) => line.trim())
                .filter(Boolean)
                .map(
                  (line) =>
                    `<li><span class="q-icon-check">✓</span><span>${e(line.replace(/^[-•*]\s*/, ''))}</span></li>`,
                )
                .join('')}</ul>
            </div>
            <div class="q-exc-box">
              <h3>✕ ${text("What's Excluded", 'ما لا يشمله العرض')}</h3>
              <ul class="q-clean-list">${value(c.excluded)
                .split('\n')
                .map((line) => line.trim())
                .filter(Boolean)
                .map(
                  (line) =>
                    `<li><span class="q-icon-cross">✕</span><span>${e(line.replace(/^[-•*]\s*/, ''))}</span></li>`,
                )
                .join('')}</ul>
            </div>
          </div>`,
        )
      : '';

  const addons = c.addOns.length
    ? section(
        'addons',
        text('Optional Add-ons & Experiences', 'الإضافات والتجارب الاختيارية'),
        `<div class="q-addons-grid">${c.addOns
          .map((item) => {
            const isSelected = c.pricing.selectedAddOns.includes(item.id);
            return `<div class="q-addon-card ${isSelected ? 'q-addon-selected' : ''}">
              <div>
                <div class="q-addon-name">${plain(item.title)}</div>
                <div class="q-addon-price">${item.price ? money(item.price) : text('On request', 'حسب الطلب')}</div>
              </div>
              ${isSelected ? `<span class="q-inclusion-tag q-tag-included">✓ ${text('Selected', 'محدد')}</span>` : `<span class="q-inclusion-tag q-tag-extra">+ ${text('Optional', 'اختياري')}</span>`}
            </div>`;
          })
          .join('')}</div>`,
      )
    : '';

  const periods = c.datePrices.length
    ? section(
        'dates',
        text('Travel-Date Price Guide', 'دليل أسعار فترات السفر'),
        `<p class="q-hotel-meta" style="margin-bottom: 12px;">${text('Informational seasonal rates separate from this quotation confirmation.', 'أسعار الفترات هي دليل موسمي منفصل عن التسعير النهائي المؤكد لهذا الكوتيشن.')}</p><div class="q-addons-grid">${c.datePrices.map((period) => `<article class="q-addon-card" style="flex-direction: column; align-items: flex-start;"><h3>${plain(period.title)}</h3><div class="q-hotel-meta"><bdi>${e(period.startDate)} → ${e(period.endDate)}</bdi></div><div class="q-addon-price">${plain(period.prefix)} <bdi>${money(period.price || null)}</bdi></div>${period.tiers.map((tier) => `<div class="q-hotel-meta">${plain(tier.label)}: <bdi>${money(tier.price || null)}</bdi> ${plain(tier.suffix)}</div>`).join('')}${plain(period.note) ? `<div class="q-hotel-meta" style="margin-top: 4px;">${plain(period.note)}</div>` : ''}</article>`).join('')}</div>`,
      )
    : '';

  const media =
    gallery.length > 3 || c.videos.length
      ? section(
          'media',
          text('Journey Media & Highlights', 'معرض صور وفيديوهات الرحلة'),
          `<div class="q-highlight-grid">${gallery
            .slice(3)
            .map(
              (item) =>
                `<figure style="margin: 0;">${image(item.mediaId, value(item.alt), 'q-step-img')}<figcaption class="q-hotel-meta" style="margin-top: 4px;">${plain(item.alt)}${item.creditLabel ? ` · ${item.creditUrl ? `<a target="_blank" rel="noopener noreferrer" href="${e(item.creditUrl)}">${e(item.creditLabel)}</a>` : e(item.creditLabel)}` : ''}</figcaption></figure>`,
            )
            .join(
              '',
            )}${c.videos.map((item) => `<article class="q-highlight">${image(item.thumbnail, value(item.title), 'q-step-img')}<h3>${plain(item.title)}</h3><p class="q-hotel-meta">${e(item.platform)} · <bdi>${e(item.publishedOn)}</bdi></p><a class="q-map-btn" style="margin-top: 8px;" target="_blank" rel="noopener noreferrer" href="${e(item.url)}">▶ ${text('Watch video', 'مشاهدة الفيديو')}</a></article>`).join('')}</div>`,
        )
      : '';

  const locations = c.locations.length
    ? section(
        'locations',
        text('Key Places & Destinations', 'الوجهات والمواقع السياحية'),
        `<div class="q-locations-grid">${c.locations
          .map((item) => {
            const locName = plain(item.name);
            const hasCoords = Boolean(item.latitude && item.longitude);
            const query = hasCoords
              ? `${item.latitude.trim()},${item.longitude.trim()}`
              : locName.trim();
            const mapUrl = query
              ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
              : '';
            return `<article class="q-loc-card">
              <h3>📍 ${plain(item.name)}</h3>
              ${mapUrl ? `<a class="q-map-btn" target="_blank" rel="noopener noreferrer" href="${e(mapUrl)}">🗺️ ${text('View Location on Map', 'عرض الموقع على الخريطة')}</a>` : ''}
            </article>`;
          })
          .join('')}</div>`,
      )
    : '';

  const terms = value(c.terms)
    ? section(
        'terms',
        text('Terms & Conditions', 'الشروط والأحكام وسياسة الحجز'),
        `<p class="q-multiline" style="font-size: 12px; color: #475569; line-height: 1.6;">${plain(c.terms)}</p>`,
      )
    : '';

  const summaryRows = [
    [text('Travelers Package Total', 'إجمالي باقة المسافرين'), price?.travelersTotal ?? null],
    [text('Selected Add-ons', 'الإضافات المحددة'), price?.addOnTotal ?? null],
    [
      text('Additional Hotel Stays', 'الإقامات الفندقية الإضافية'),
      price?.additionalHotelTotal ?? null,
    ],
  ];

  const pricing = `<aside class="q-price">
    <div class="q-price-header">
      <span class="q-price-tag">${text('Total Investment', 'ملخص السعر الإجمالي')}</span>
      <span class="q-currency-badge">${e(c.pricing.currency)}</span>
    </div>
    <div class="q-price-total"><bdi>${money(price?.total ?? null)}</bdi></div>
    <div class="q-pax-pill">
      👥 ${c.pricing.adults} ${text('Adults', 'بالغين')}${c.pricing.children ? ` · ${c.pricing.children} ${text('Children', 'أطفال')}` : ''}${c.pricing.infants ? ` · ${c.pricing.infants} ${text('Infants', 'رضع')}` : ''}
    </div>
    <dl class="q-amounts">
      ${summaryRows.map(([label, amount]) => `<div><dt>${label}</dt><dd><bdi>${money(amount)}</bdi></dd></div>`).join('')}
    </dl>
    ${price?.onRequestAddOns.length ? `<p class="q-hotel-meta" style="margin-top: 10px; color: #b45309;">⚠️ ${text('On-request services are not included in this total.', 'الخدمات حسب الطلب غير محتسبة في هذا الإجمالي.')}</p>` : ''}
    ${c.validUntil ? `<div class="q-validity-badge">⏳ ${text('Price guaranteed until', 'السعر مضمون ومؤكد حتى')}: <strong><bdi>${e(c.validUntil)}</bdi></strong></div>` : ''}
    <div class="q-guarantee-note">✓ ${text('Includes all taxes and specified services.', 'يشمل كافة الضرائب والخدمات المحددة بالبرنامج.')}</div>
  </aside>`;

  const navLinks: [string, string][] = [];
  if (overview) navLinks.push(['overview', text('Overview', 'نظرة عامة')]);
  if (highlights) navLinks.push(['highlights', text('Highlights', 'أبرز المعالم')]);
  if (itinerary) navLinks.push(['itinerary', text('Itinerary', 'البرنامج')]);
  if (hotels) navLinks.push(['hotels', text('Hotels', 'الفنادق')]);
  if (inclusions) navLinks.push(['inclusions', text('Inclusions', 'المشمول')]);
  if (addons) navLinks.push(['addons', text('Add-ons', 'الإضافات')]);
  if (periods) navLinks.push(['dates', text('Dates', 'التواريخ')]);
  if (media) navLinks.push(['media', text('Gallery', 'الصور والفيديو')]);
  if (locations) navLinks.push(['locations', text('Locations', 'المواقع')]);
  if (terms) navLinks.push(['terms', text('Terms', 'الشروط')]);

  const navHtml = navLinks.length
    ? `<nav class="q-nav">${navLinks
        .map(([id, label]) => `<a href="#${id}">${label}</a>`)
        .join('')}</nav>`
    : '';

  return `<!doctype html>
<html lang="${locale}" dir="${ar ? 'rtl' : 'ltr'}">
<head>
  <meta charset="utf-8">
  <meta name="referrer" content="no-referrer">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
  <title>${e(document.reference)} — ${plain(c.title)}</title>
  <style>${fontCss}${quotationDocumentStyle}</style>
</head>
<body>
  <div class="q-wrap">
    <header class="q-top">
      <div class="q-brand">
        ${logo ? `<img class="q-logo" src="${e(logo)}" alt="${e(document.branding.projectName)}">` : `<span class="q-brand-name">${e(document.branding.projectName)}</span>`}
        <span class="q-official-tag">${text('Verified Travel Proposal', 'عرض سفر رسمي ومعتمد')}</span>
      </div>
      <div class="q-meta-card">
        <div class="q-ref-badge"><bdi>${e(document.reference)}</bdi></div>
        <div class="q-meta-client">${text('Prepared for', 'أُعدّ لصالح')}: <strong>${e(document.customer?.fullName ?? text('Valued Client', 'عميلنا العزيز'))}</strong></div>
      </div>
    </header>

    <section class="q-hero">
      ${hero}
      <div class="q-heading">
        <span class="q-type-badge">${types[c.type] || text('Tour Package', 'باقة سفر')}</span>
        <h1>${plain(c.title)}</h1>
        ${plain(c.location) ? `<p class="q-location-pill">📍 ${plain(c.location)}</p>` : ''}
        ${plain(c.summary) ? `<p class="q-lead-summary">${plain(c.summary)}</p>` : ''}
        ${c.type === 'nile-cruises' && c.cruiseType ? `<p class="q-location-pill">🚢 ${e(c.cruiseType)}</p>` : ''}
        ${c.type === 'shore-excursions' && value(c.departurePort) ? `<p class="q-location-pill">⚓ ${text('Departure port', 'ميناء الانطلاق')}: ${plain(c.departurePort)}</p>` : ''}
        <div class="q-facts">${facts
          .filter(([, value]) => value)
          .map(
            ([label, value]) => `<div class="q-fact"><small>${label}</small><b>${value}</b></div>`,
          )
          .join('')}</div>
      </div>
    </section>

    ${navHtml}

    <div class="q-layout">
      <main class="q-main">
        ${overview}
        ${highlights}
        ${itinerary}
        ${hotels}
        ${inclusions}
        ${addons}
        ${periods}
        ${media}
        ${locations}
        ${terms}
      </main>
      ${pricing}
    </div>

    <footer class="q-footer">
      <span><strong>${e(document.branding.projectName)}</strong> · ${text('Integrated Travel Operations', 'إدارة العمليات السياحية')}</span>
      <span><bdi>${e(document.reference)}</bdi> · ${text('Official Travel Proposal', 'وثيقة عرض سفر معتمدة')}</span>
    </footer>
  </div>
</body>
</html>`;
}
