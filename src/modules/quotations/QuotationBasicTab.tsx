import { useCallback, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { catalogueName, type CatalogueEntry } from '../../../shared/catalogue/catalogue.contracts';
import { emptyLocalized } from '../../../shared/quotations/quotation.contracts';
import { CatalogueForm } from '../catalogue/CatalogueForm';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { CataloguePicker } from '../catalogue/CataloguePicker';
import type {
  QuotationContent,
  LocalizedContent,
} from '../../../shared/quotations/quotation.contracts';
import { quotationTypes } from '../../../shared/quotations/quotation.contracts';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import type { QuotationTabProps } from './quotation-editor.types';
import { QuotationLocalizedField } from './QuotationFields';
import { useQuotationText } from './quotation.labels';

export function QuotationBasicTab({
  content,
  setContent,
  language,
  options,
  customerId,
  onCustomer,
  destinations,
  onDestinationSaved,
}: {
  customerId: string;
  onCustomer: (id: string) => void;
  destinations: CatalogueEntry[];
  onDestinationSaved: (entry: CatalogueEntry) => void;
} & QuotationTabProps) {
  const { text, label, isRTL } = useQuotationText();
  const [addingDestination, setAddingDestination] = useState(false);
  const destinationBusy = useRef(false);
  const setDestinationBusy = useCallback((locked: boolean) => {
    destinationBusy.current = locked;
  }, []);
  const closeDestination = useCallback(() => {
    if (!destinationBusy.current) setAddingDestination(false);
  }, []);
  const savedDestinationName = catalogueName(content.destination, isRTL ? 'ar' : 'en');

  function selectDestination(entry: CatalogueEntry | undefined) {
    setContent((previous) => ({
      ...previous,
      destinationCatalogueId: entry?.id,
      destination: entry?.name ?? emptyLocalized(),
    }));
  }
  const localized = (
    key:
      'title' | 'summary' | 'location' | 'duration' | 'groupSize' | 'travelStyle' | 'departurePort',
    title: string,
    multiline = false,
  ) => (
    <QuotationLocalizedField
      key={key}
      label={title}
      value={content[key]}
      language={language}
      multiline={multiline}
      maxLength={key === 'title' ? 200 : key === 'summary' ? 2000 : 160}
      onChange={(value: LocalizedContent) =>
        setContent((previous) => ({ ...previous, [key]: value }))
      }
    />
  );
  return (
    <div className="space-y-6">
      <div className="grid md:grid-cols-2 gap-6">
        <Select
          id="quotation-customer"
          label={text('Customer', 'العميل')}
          value={customerId}
          onChange={(event) => onCustomer(event.target.value)}
        >
          <option value="">{text('Unassigned draft', 'مسودة بدون عميل')}</option>
          {options.customers.map((customer) => (
            <option key={customer.id} value={customer.id}>
              {customer.name}
              {customer.email ? ` · ${customer.email}` : ''}
            </option>
          ))}
        </Select>
        <Select
          id="quotation-type"
          label={text('Trip type', 'نوع الرحلة')}
          value={content.type}
          onChange={(event) =>
            setContent((previous) => ({
              ...previous,
              type: event.target.value as QuotationContent['type'],
            }))
          }
        >
          {quotationTypes.map((type) => (
            <option key={type} value={type}>
              {label(type)}
            </option>
          ))}
        </Select>
        {localized('title', text('Quotation title', 'عنوان الكوتيشن'))}
        {localized('location', text('Primary location', 'الموقع الرئيسي'))}
        <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end md:col-span-2">
          <CataloguePicker
            id="destination-catalogue"
            label={text('Saved destinations', 'الوجهات المحفوظة')}
            entries={destinations.filter(
              (entry) =>
                entry.active &&
                (content.type !== 'one-day-tours' || entry.details.showInOneDayTours !== false),
            )}
            value={content.destinationCatalogueId}
            searchable
            savedLabel={savedDestinationName}
            emptyText={
              !content.destinationCatalogueId && savedDestinationName
                ? savedDestinationName
                : text('Select a saved destination', 'اختر وجهة محفوظة')
            }
            onSelect={selectDestination}
          />
          <Button type="button" onClick={() => setAddingDestination(true)} className="sm:h-12">
            <Plus size={16} aria-hidden="true" />
            {text('Add new', 'إضافة جديد')}
          </Button>
        </div>
        <Modal
          isOpen={addingDestination}
          onClose={closeDestination}
          title={text('Add New Destination', 'إضافة وجهة جديدة')}
          size="lg"
        >
          <CatalogueForm
            kind="destinations"
            options={options}
            linkedIds={[]}
            onBusyChange={setDestinationBusy}
            onSaved={(entry) => {
              onDestinationSaved(entry);
              selectDestination(entry);
              setDestinationBusy(false);
              setAddingDestination(false);
            }}
            onCancel={closeDestination}
          />
        </Modal>
        {localized('duration', text('Duration', 'المدة'))}
        {localized('groupSize', text('Group size', 'حجم المجموعة'))}
        {localized('travelStyle', text('Travel style', 'نمط الرحلة'))}
        {content.type === 'nile-cruises' && (
          <Select
            id="quotation-cruise"
            label={text('Cruise class', 'فئة الكروز')}
            value={content.cruiseType}
            onChange={(event) =>
              setContent((previous) => ({
                ...previous,
                cruiseType: event.target.value as QuotationContent['cruiseType'],
              }))
            }
          >
            <option value="">—</option>
            {[
              'standard-nile-cruises',
              'deluxe-nile-cruise',
              'superior-nile-cruise',
              'luxury-nile-cruise',
            ].map((type) => (
              <option key={type} value={type}>
                {label(type)}
              </option>
            ))}
          </Select>
        )}
        {(content.type === 'shore-excursions' || content.type === 'nile-cruises') &&
          localized('departurePort', text('Departure port', 'ميناء الانطلاق'))}
        {content.type === 'multi-days-tours' && (
          <CataloguePicker
            id="category-catalogue"
            label={text('Add a Multi Day Category', 'أضف فئة رحلة متعددة الأيام')}
            entries={options.catalogue['multi-day-categories'].filter(
              (entry) => !content.categories.includes(entry.name.en || entry.name.ar),
            )}
            disabled={content.categories.length >= 20}
            onSelect={(entry) => {
              if (entry)
                setContent((previous) => ({
                  ...previous,
                  categories: [...previous.categories, entry.name.en || entry.name.ar],
                  categoryCatalogueRefs: [
                    ...(previous.categoryCatalogueRefs ?? []).filter((ref) =>
                      previous.categories.includes(ref.name),
                    ),
                    { id: entry.id, name: entry.name.en || entry.name.ar },
                  ],
                }));
            }}
          />
        )}
        <Input
          key={content.categories.join('|')}
          id="quotation-categories"
          label={text('Additional categories (comma separated)', 'تصنيفات إضافية (تفصل بفاصلة)')}
          defaultValue={content.categories.join(', ')}
          onBlur={(event) =>
            setContent((previous) => ({
              ...previous,
              categories: event.target.value
                .split(',')
                .map((value) => value.trim())
                .filter(Boolean),
            }))
          }
        />
        <Input
          id="quotation-expiry"
          label={text('Quotation valid until', 'صلاحية الكوتيشن حتى')}
          type="date"
          value={content.validUntil}
          onChange={(event) =>
            setContent((previous) => ({ ...previous, validUntil: event.target.value }))
          }
        />
      </div>
      {localized('summary', text('Short summary', 'نبذة مختصرة'), true)}
      <p className="text-sm text-gray-500">
        {text(
          'Create a customer by converting a lead or using Customers. A draft can remain unassigned; sharing and booking require an actual customer.',
          'يمكن إنشاء عميل بتحويل ليد أو من صفحة العملاء. المسودة ممكن بدون عميل؛ المشاركة والحجز يتطلبان عميلًا فعليًا.',
        )}
      </p>
    </div>
  );
}
