import { catalogueName, type CatalogueEntry } from '../../../shared/catalogue/catalogue.contracts';
import { Select } from '../../components/ui/Select';
import { useQuotationText } from '../quotations/quotation.labels';

export function CataloguePicker({
  id,
  label,
  entries,
  value = '',
  onSelect,
  emptyText,
  searchable,
  savedLabel,
  disabled = false,
}: {
  id: string;
  label: string;
  entries: CatalogueEntry[];
  value?: string;
  onSelect: (entry: CatalogueEntry | undefined) => void;
  emptyText?: string;
  searchable?: boolean;
  savedLabel?: string;
  disabled?: boolean;
}) {
  const { isRTL, text } = useQuotationText();
  const missingSelection = Boolean(
    value && savedLabel && !entries.some((entry) => entry.id === value),
  );
  return (
    <Select
      id={id}
      label={label}
      searchable={searchable}
      value={missingSelection || entries.some((entry) => entry.id === value) ? value : ''}
      disabled={disabled}
      onChange={(event) => onSelect(entries.find((entry) => entry.id === event.target.value))}
    >
      <option value="">{emptyText ?? text('Choose from catalogue', 'اختار من الكتالوج')}</option>
      {missingSelection && (
        <option value={value} disabled>
          {savedLabel}
        </option>
      )}
      {entries.map((entry) => (
        <option value={entry.id} key={entry.id}>
          {catalogueName(entry.name, isRTL ? 'ar' : 'en')}
        </option>
      ))}
    </Select>
  );
}
