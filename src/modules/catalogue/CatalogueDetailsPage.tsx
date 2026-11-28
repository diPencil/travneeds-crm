import { Link } from 'react-router-dom';
import {
  catalogueName,
  type CatalogueEntryDetails,
  type CatalogueKind,
} from '../../../shared/catalogue/catalogue.contracts';
import { Card, CardContent } from '../../components/ui/Card';
import { DataState } from '../../components/ui/DataState';
import { PageHeader } from '../../components/ui/PageHeader';
import { useApiResource } from '../../lib/http/useApiResource';
import { useQuotationText } from '../quotations/quotation.labels';
import { catalogueListPath, catalogueSectionName } from './catalogue-navigation';

export function CatalogueDetailsPage({ kind, id }: { kind: CatalogueKind; id: string }) {
  const { text, isRTL } = useQuotationText();
  const language = isRTL ? 'ar' : 'en';
  const resource = useApiResource<CatalogueEntryDetails>(
    `/catalogue/${kind}/${encodeURIComponent(id)}/details`,
  );
  const [en, ar] = catalogueSectionName(kind);
  const record = resource.error ? null : resource.data;
  const entry = record?.entry;
  const name = entry ? catalogueName(entry.name, language) : text('View Details', 'عرض التفاصيل');
  const details = entry?.details;
  const description = details?.description && catalogueName(details.description, language);
  const location = details?.location && catalogueName(details.location, language);
  const amount = (value?: string) =>
    value ? [value, details?.currency].filter(Boolean).join(' ') : undefined;
  const yesNo = (value?: boolean) =>
    value === undefined ? undefined : value ? text('Yes', 'نعم') : text('No', 'لا');
  const fields = [
    { label: text('English name', 'الاسم بالإنجليزية'), value: entry?.name.en },
    { label: text('Arabic name', 'الاسم بالعربية'), value: entry?.name.ar },
    {
      label: text('Status', 'الحالة'),
      value: entry?.active ? text('Active', 'نشط') : text('Inactive', 'غير نشط'),
    },
    { label: text('Slug', 'المعرّف النصي'), value: entry?.slug },
    { label: text('Display order', 'ترتيب العرض'), value: details?.displayOrder },
    { label: text('Hotel stars', 'نجوم الفندق'), value: details?.rating },
    { label: text('Address', 'العنوان'), value: location },
    {
      label: text('Supplier', 'المورد'),
      value:
        record?.supplierName ?? (details?.supplierId ? text('Unavailable', 'غير متاح') : undefined),
    },
    { label: text('Supplier contact', 'التواصل مع المورد'), value: details?.contact },
    { label: text('Adults', 'البالغون'), value: details?.adults },
    { label: text('Children', 'الأطفال'), value: details?.children },
    { label: text('Infants', 'الرضع'), value: details?.infants },
    {
      label: text('Board', 'نظام الإقامة'),
      value: details?.board && catalogueName(details.board, language),
    },
    {
      label:
        kind === 'rooms'
          ? text('Selling price per night', 'سعر البيع لليلة')
          : text('Price', 'السعر'),
      value: amount(details?.price),
    },
    {
      label: kind === 'rooms' ? text('Cost per night', 'تكلفة الليلة') : text('Cost', 'التكلفة'),
      value: amount(details?.cost),
    },
    {
      label: text('Show in destination list', 'تظهر في قائمة الوجهات'),
      value: yesNo(details?.showInDestinations),
    },
    {
      label: text('Show in one-day tours', 'تظهر في رحلات اليوم الواحد'),
      value: yesNo(details?.showInOneDayTours),
    },
    {
      label: text('Destination', 'الوجهة'),
      value:
        details?.destinationId &&
        !record?.relatedEntries.some(({ id }) => id === details.destinationId)
          ? text('Unavailable', 'غير متاح')
          : undefined,
    },
    {
      label: text('Meal plan', 'خطة الوجبات'),
      value:
        details?.mealId && !record?.relatedEntries.some(({ id }) => id === details.mealId)
          ? text('Unavailable', 'غير متاح')
          : undefined,
    },
  ].filter(({ value }) => value != null && value !== '');

  return (
    <div className="page-container space-y-6">
      <PageHeader
        title={name}
        description={text(en, ar)}
        back={catalogueListPath(kind)}
        backLabel={text(`All ${en}`, `كل ${ar}`)}
        className="[&>div:first-child]:flex-wrap [&>div:first-child>div]:min-w-0 [&_h1]:break-words"
      />
      <Card>
        <CardContent className="space-y-6">
          <DataState {...resource} retry={resource.reload} />
          {record && (
            <>
              <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {fields.map(({ label, value }) => (
                  <div className="min-w-0" key={label}>
                    <dt className="text-sm text-slate-500 dark:text-slate-400">{label}</dt>
                    <dd className="break-words font-medium">
                      <bdi>{value}</bdi>
                    </dd>
                  </div>
                ))}
              </dl>
              {description && (
                <section className="space-y-2">
                  <h2 className="font-bold">{text('Description', 'الوصف')}</h2>
                  <div
                    className="break-words"
                    dir="auto"
                    dangerouslySetInnerHTML={{ __html: description }}
                  />
                </section>
              )}
              {Boolean(details?.images?.length) && (
                <section className="space-y-2">
                  <h2 className="font-bold">{text('Images', 'الصور')}</h2>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {details?.images?.map((image, index) => (
                      <img
                        key={index}
                        src={'/api/quotation-media/' + encodeURIComponent(image)}
                        alt={text(`${name} image ${index + 1}`, `صورة ${index + 1} لـ ${name}`)}
                        loading="lazy"
                        className="aspect-video w-full rounded-2xl bg-slate-100 object-contain dark:bg-slate-800"
                      />
                    ))}
                  </div>
                </section>
              )}
              {Boolean(record.relatedEntries.length) && (
                <section className="space-y-2">
                  <h2 className="font-bold">{text('Related entries', 'السجلات المرتبطة')}</h2>
                  <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {record.relatedEntries.map((related) => (
                      <li
                        key={related.id}
                        className="min-w-0 rounded-xl border border-slate-200 p-3 dark:border-slate-700"
                      >
                        <span className="block text-sm text-slate-500 dark:text-slate-400">
                          {text(...catalogueSectionName(related.kind))}
                          {!related.active && <> · {text('Inactive', 'غير نشط')}</>}
                        </span>
                        <Link
                          className="break-words font-medium text-blue-700 underline dark:text-blue-400"
                          to={catalogueListPath(related.kind) + '/' + related.id}
                          dir="auto"
                        >
                          {catalogueName(related.name, language)}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
