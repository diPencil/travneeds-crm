import { useState, type ReactNode } from 'react';
import {
  Search,
  Eye,
  Edit,
  Archive,
  RotateCcw,
  ArrowRight,
  Mail,
  Plus,
  MessageSquare,
  FileText,
  PlusCircle,
  Sliders,
  Building2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { CrmKind, CrmRecord } from '../../../shared/crm/crm.contracts';
import { useLocale } from '../../localization/useLocale';
import { useAuth } from '../auth/useAuth';
import { apiRequest, ApiError } from '../../lib/http/api';
import { useToastContext } from '../../hooks/useToastContext';
import { Card, CardContent } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { TableActionsDropdown } from '../../components/ui/TableActionsDropdown';
import { ConfirmationModal } from '../../components/ui/ConfirmationModal';
import { SendMessageModal } from './SendMessageModal';
import { Pagination } from '../../components/ui/Pagination';
import { FundSupplierModal } from '../suppliers/FundSupplierModal';
import { AdjustSupplierModal } from '../suppliers/AdjustSupplierModal';

export function CrmFilters({
  search,
  onSearch,
  children,
}: {
  search: string;
  onSearch: (value: string) => void;
  children: ReactNode;
}) {
  const { isRTL } = useLocale();
  return (
    <Card className="rounded-3xl border-0 shadow-[0_4px_24px_-8px_rgba(0,0,0,0.05)] bg-white dark:bg-gray-900 mb-8">
      <CardContent className="p-6">
        <div className="flex flex-col md:flex-row items-center gap-4">
          <div className="flex-1 w-full relative">
            <Search className="absolute top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 start-4" />
            <Input
              aria-label={isRTL ? 'بحث السجلات' : 'Search records'}
              placeholder={isRTL ? 'ابحث بالاسم أو البريد…' : 'Search by name, email...'}
              value={search}
              onChange={(event) => onSearch(event.target.value)}
              className="h-12 bg-slate-50 border-0 rounded-2xl font-medium ps-12"
            />
          </div>
          {children}
        </div>
      </CardContent>
    </Card>
  );
}
export function CrmActions({
  kind,
  record,
  reload,
}: {
  kind: CrmKind;
  record: CrmRecord;
  reload: () => void;
}) {
  const { user, csrfToken } = useAuth();
  const { isRTL } = useLocale();
  const navigate = useNavigate();
  const toast = useToastContext();
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [convertModalOpen, setConvertModalOpen] = useState(false);
  const [messageModalOpen, setMessageModalOpen] = useState(false);
  const [fundModalOpen, setFundModalOpen] = useState(false);
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function archive() {
    if (!csrfToken || busy) return;
    setBusy(true);
    try {
      await apiRequest(`/crm/${kind}/${record.id}/archive`, {
        method: 'PATCH',
        body: { version: record.version, archived: !record.archivedAt },
        csrfToken,
      });
      setConfirmModalOpen(false);
      reload();
    } catch (error) {
      toast.error(
        error instanceof ApiError && error.code === 'VERSION_CONFLICT'
          ? isRTL
            ? 'السجل اتغير. أعد تحميل القائمة.'
            : 'Record changed. Reload the list.'
          : isRTL
            ? 'تعذر تنفيذ العملية'
            : 'Could not complete operation',
      );
    } finally {
      setBusy(false);
    }
  }

  async function convertToCorporate() {
    if (!csrfToken || busy || kind !== 'customers' || record.type === 'Corporate') return;
    setBusy(true);
    try {
      await apiRequest(`/crm/customers/${record.id}`, {
        method: 'PATCH',
        body: {
          version: record.version,
          fullName: record.fullName,
          type: 'Corporate',
        },
        csrfToken,
      });
      setConvertModalOpen(false);
      toast.success(
        isRTL
          ? 'تم تحويل العميل إلى حساب شركات بنجاح'
          : 'Customer converted to Corporate Account successfully',
      );
      reload();
    } catch (error) {
      toast.error(
        error instanceof ApiError && error.code === 'VERSION_CONFLICT'
          ? isRTL
            ? 'السجل اتغير. أعد تحميل القائمة.'
            : 'Record changed. Reload the list.'
          : isRTL
            ? 'تعذر تحويل نوع الحساب'
            : 'Could not convert account type',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <TableActionsDropdown
        actions={[
          {
            label:
              kind === 'customers'
                ? isRTL
                  ? 'ملف العميل'
                  : 'Customer File'
                : kind === 'suppliers'
                  ? isRTL
                    ? 'ملف المورد'
                    : 'Supplier File'
                  : isRTL
                    ? 'عرض التفاصيل'
                    : 'View Details',
            icon: Eye,
            onClick: () => navigate(`/${kind}/${record.id}`),
          },
          {
            label: isRTL ? 'كشف الحساب' : 'Account Statement',
            icon: FileText,
            hidden: kind !== 'suppliers' || Boolean(record.archivedAt),
            onClick: () => navigate(`/suppliers/${record.id}/statement`),
          },
          {
            label: isRTL ? 'تمويل الرصيد' : 'Fund Balance',
            icon: PlusCircle,
            hidden: kind !== 'suppliers' || Boolean(record.archivedAt),
            onClick: () => setFundModalOpen(true),
          },
          {
            label: isRTL ? 'تسوية الرصيد' : 'Adjust Balance',
            icon: Sliders,
            hidden: kind !== 'suppliers' || Boolean(record.archivedAt),
            onClick: () => setAdjustModalOpen(true),
          },
          {
            label: isRTL ? 'إرسال رسالة' : 'Send Message',
            icon: MessageSquare,
            hidden: kind !== 'customers' || Boolean(record.archivedAt),
            onClick: () => setMessageModalOpen(true),
          },
          {
            label: isRTL ? 'كوتيشن جديد' : 'New Quotation',
            icon: Plus,
            hidden:
              kind !== 'customers' || record.status === 'Suspended' || Boolean(record.archivedAt),
            onClick: () => navigate(`/quotations/new?customerId=${record.id}`),
          },
          {
            label: isRTL ? 'تحويل إلى حساب شركات' : 'Convert to Corporate',
            icon: Building2,
            hidden:
              kind !== 'customers' || record.type === 'Corporate' || Boolean(record.archivedAt),
            onClick: () => setConvertModalOpen(true),
          },
          {
            label: isRTL ? 'تعديل' : 'Edit',
            icon: Edit,
            hidden: Boolean(record.archivedAt),
            onClick: () => navigate(`/${kind}/${record.id}/edit`),
          },
          {
            label: isRTL ? 'فتح البريد' : 'Open Email',
            icon: Mail,
            hidden: !record.email,
            onClick: () => {
              window.location.href = `mailto:${encodeURIComponent(record.email || '')}`;
            },
          },
          {
            label: isRTL ? 'تحويل لعميل' : 'Convert to Customer',
            icon: ArrowRight,
            hidden:
              kind !== 'leads' || Boolean(record.convertedCustomerId) || Boolean(record.archivedAt),
            onClick: () => navigate(`/leads/${record.id}/convert`),
          },
          {
            label: record.archivedAt
              ? isRTL
                ? 'استعادة'
                : 'Restore'
              : isRTL
                ? 'أرشفة'
                : 'Archive',
            icon: record.archivedAt ? RotateCcw : Archive,
            hidden: !user?.roles.includes('admin'),
            onClick: () => setConfirmModalOpen(true),
          },
        ]}
      />
      {confirmModalOpen && (
        <ConfirmationModal
          isOpen={confirmModalOpen}
          title={
            record.archivedAt
              ? isRTL
                ? 'تأكيد الاستعادة'
                : 'Confirm Restore'
              : isRTL
                ? 'تأكيد الأرشفة'
                : 'Confirm Archive'
          }
          message={
            record.archivedAt
              ? isRTL
                ? 'هل أنت متأكد من استعادة هذا السجل؟'
                : 'Are you sure you want to restore this record?'
              : isRTL
                ? 'هل أنت متأكد من أرشفة هذا السجل؟ يمكنك استعادته لاحقاً من الأرشيف.'
                : 'Are you sure you want to archive this record? You can restore it later from the archive.'
          }
          variant={record.archivedAt ? 'info' : 'warning'}
          isLoading={busy}
          onClose={() => setConfirmModalOpen(false)}
          onConfirm={() => void archive()}
        />
      )}
      {convertModalOpen && (
        <ConfirmationModal
          isOpen={convertModalOpen}
          title={isRTL ? 'تأكيد التحويل إلى حساب شركات' : 'Confirm Conversion to Corporate'}
          message={
            isRTL
              ? `هل أنت متأكد من تحويل العميل "${record.fullName}" إلى حساب شركات (Corporate Account)؟ سيتم نقله إلى قائمة حسابات الشركات مع الاحتفاظ بكافة بياناته وحجوزاته وسجلاته.`
              : `Are you sure you want to convert customer "${record.fullName}" to a Corporate Account? This customer will be moved to Corporate Accounts while retaining all bookings, quotations, and records.`
          }
          confirmText={isRTL ? 'تأكيد التحويل' : 'Confirm Conversion'}
          cancelText={isRTL ? 'إلغاء' : 'Cancel'}
          variant="info"
          isLoading={busy}
          onClose={() => setConvertModalOpen(false)}
          onConfirm={() => void convertToCorporate()}
        />
      )}
      {messageModalOpen && (
        <SendMessageModal
          isOpen={messageModalOpen}
          customer={{
            id: record.id,
            fullName: record.fullName,
            email: record.email,
            phone: record.phone,
          }}
          onClose={() => setMessageModalOpen(false)}
          onSuccess={(threadId) => {
            setMessageModalOpen(false);
            toast.success(
              isRTL ? 'تم إرسال الرسالة بنجاح' : 'Message sent successfully',
              isRTL ? 'تم إنشاء المحادثة في صندوق المحادثات.' : 'Conversation updated in inbox.',
              8000,
              {
                label: isRTL ? 'عرض في صندوق المحادثات' : 'Review in Inbox',
                href: `/inbox?thread=${threadId}`,
              },
            );
          }}
        />
      )}
      {fundModalOpen && (
        <FundSupplierModal
          isOpen={fundModalOpen}
          onClose={() => setFundModalOpen(false)}
          supplierId={record.id}
          supplierName={record.fullName}
          currentBalances={record.balances}
          onSuccess={reload}
        />
      )}
      {adjustModalOpen && (
        <AdjustSupplierModal
          isOpen={adjustModalOpen}
          onClose={() => setAdjustModalOpen(false)}
          supplierId={record.id}
          supplierName={record.fullName}
          currentBalances={record.balances}
          onSuccess={reload}
        />
      )}
    </>
  );
}
export function CrmPagination({
  page,
  total,
  pageSize = 50,
  onPage,
  onPageSize,
  cardFooter,
}: {
  page: number;
  total: number;
  pageSize?: number;
  onPage: (value: string) => void;
  onPageSize?: (value: number) => void;
  cardFooter?: boolean;
}) {
  return (
    <Pagination
      page={page}
      total={total}
      pageSize={pageSize}
      onPage={(next) => onPage(String(next))}
      onPageSize={onPageSize}
      cardFooter={cardFooter}
    />
  );
}
