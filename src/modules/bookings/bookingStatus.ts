import type { BadgeVariant } from '../../components/ui/StatusBadge';

export function getBookingStatusVariant(status: string | null | undefined): BadgeVariant {
  switch (status) {
    case 'confirmed':
      return 'blue';
    case 'completed':
      return 'emerald';
    case 'pending':
      return 'amber';
    case 'cancelled':
      return 'rose';
    default:
      return 'gray';
  }
}
