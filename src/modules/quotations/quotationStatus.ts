import type { QuotationStatus } from '../../../shared/quotations/quotation.contracts';
import type { BadgeVariant } from '../../components/ui/StatusBadge';

export const quotationStatusAppearance = {
  draft: { variant: 'gray', iconColor: 'text-gray-700 dark:text-gray-400' },
  ready: { variant: 'blue', iconColor: 'text-blue-700 dark:text-blue-400' },
  sent: { variant: 'purple', iconColor: 'text-purple-700 dark:text-purple-400' },
  accepted: { variant: 'teal', iconColor: 'text-teal-700 dark:text-teal-400' },
  booked: { variant: 'green', iconColor: 'text-green-700 dark:text-green-400' },
  expired: { variant: 'orange', iconColor: 'text-orange-700 dark:text-orange-400' },
  declined: { variant: 'red', iconColor: 'text-red-700 dark:text-red-400' },
} satisfies Record<QuotationStatus, { variant: BadgeVariant; iconColor: string }>;

function isQuotationStatus(status: string): status is QuotationStatus {
  return Object.prototype.hasOwnProperty.call(quotationStatusAppearance, status);
}

export function getQuotationStatusVariant(status: string): BadgeVariant {
  return isQuotationStatus(status) ? quotationStatusAppearance[status].variant : 'gray';
}
