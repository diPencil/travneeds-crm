import { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Shield,
  Lock,
  Check,
  Minus,
  ShieldCheck,
  Search,
  Users,
  UserCheck,
  Truck,
  FileText,
  Compass,
  CalendarCheck,
  Receipt,
  MessagesSquare,
  Mail,
  History,
  LayoutDashboard,
  Sliders,
  Info,
  Layers,
  Save,
  RotateCcw,
  Loader2,
  Building2,
  type LucideIcon,
} from 'lucide-react';
import type { UserDirectory } from '../../../shared/users/users.contracts';
import { useApiResource } from '../../lib/http/useApiResource';
import { apiRequest } from '../../lib/http/api';
import { useLocale } from '../../localization/useLocale';
import { useAuth } from '../auth/useAuth';
import { useToastContext } from '../../hooks/useToastContext';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { DataState } from '../../components/ui/DataState';
import { Pagination } from '../../components/ui/Pagination';
import { usePagination } from '../../hooks/usePagination';
import { cn } from '../../utils/cn';
import { PortalPermissionMatrixView } from '../portal/PortalPermissionMatrixView';

export interface MatrixAction {
  id: string;
  nameEn: string;
  nameAr: string;
  status: 'granted' | 'admin_only' | 'not_granted';
  descriptionEn?: string;
  descriptionAr?: string;
}

export interface MatrixModule {
  id: string;
  category: 'core' | 'crm' | 'operations' | 'finance' | 'admin';
  categoryLabelEn: string;
  categoryLabelAr: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  icon: LucideIcon;
  actions: MatrixAction[];
}

const SYSTEM_MODULES: MatrixModule[] = [
  {
    id: 'dashboard',
    category: 'core',
    categoryLabelEn: 'Core',
    categoryLabelAr: 'الأساس',
    nameEn: 'Dashboard Overview',
    nameAr: 'لوحة التحكم والملخص',
    descriptionEn: 'Business KPIs, conversion metrics, booking charts, and shortcut navigation.',
    descriptionAr: 'مؤشرات الأداء الرئيسية، نسب التحويل، الرسوم البيانية، والاختصارات.',
    icon: LayoutDashboard,
    actions: [
      { id: 'view', nameEn: 'View', nameAr: 'عرض', status: 'granted' },
      { id: 'analytics', nameEn: 'Analytics', nameAr: 'التحليلات', status: 'granted' },
      { id: 'export', nameEn: 'Export', nameAr: 'تصدير', status: 'admin_only' },
    ],
  },
  {
    id: 'leads',
    category: 'crm',
    categoryLabelEn: 'CRM',
    categoryLabelAr: 'إدارة العلاقات',
    nameEn: 'Leads Management',
    nameAr: 'العملاء المحتملون',
    descriptionEn:
      'Potential client tracking, lead pipelines, qualification, and sales conversion.',
    descriptionAr: 'متابعة الاستفسارات المحتملة، خط المبيعات، التأهيل، والتحويل إلى عملاء.',
    icon: Users,
    actions: [
      { id: 'view', nameEn: 'View', nameAr: 'عرض', status: 'granted' },
      { id: 'create', nameEn: 'Create', nameAr: 'إضافة', status: 'granted' },
      { id: 'edit', nameEn: 'Edit', nameAr: 'تعديل', status: 'granted' },
      { id: 'convert', nameEn: 'Convert', nameAr: 'تحويل', status: 'granted' },
      { id: 'export', nameEn: 'Export', nameAr: 'تصدير', status: 'granted' },
      { id: 'archive', nameEn: 'Archive', nameAr: 'أرشفة', status: 'admin_only' },
    ],
  },
  {
    id: 'customers',
    category: 'crm',
    categoryLabelEn: 'CRM',
    categoryLabelAr: 'إدارة العلاقات',
    nameEn: 'Customer Directory',
    nameAr: 'دليل العملاء',
    descriptionEn:
      'Individual and corporate profiles, passenger records, documents, and booking history.',
    descriptionAr: 'ملفات الأفراد والشركات، بيانات المسافرين، المستندات، وسجل الحجوزات.',
    icon: UserCheck,
    actions: [
      { id: 'view', nameEn: 'View', nameAr: 'عرض', status: 'granted' },
      { id: 'create', nameEn: 'Create', nameAr: 'إضافة', status: 'granted' },
      { id: 'edit', nameEn: 'Edit', nameAr: 'تعديل', status: 'granted' },
      { id: 'export', nameEn: 'Export', nameAr: 'تصدير', status: 'granted' },
      { id: 'archive', nameEn: 'Archive', nameAr: 'أرشفة', status: 'admin_only' },
    ],
  },
  {
    id: 'suppliers',
    category: 'crm',
    categoryLabelEn: 'CRM',
    categoryLabelAr: 'إدارة العلاقات',
    nameEn: 'Supplier Tracker',
    nameAr: 'سجل الموردين والشركاء',
    descriptionEn: 'Hotels, transport providers, local operators, contracts, and vendor contacts.',
    descriptionAr: 'الفنادق، شركات النقل، المشغلون المحليون، العقود، وجهات الاتصال.',
    icon: Truck,
    actions: [
      { id: 'view', nameEn: 'View', nameAr: 'عرض', status: 'granted' },
      { id: 'create', nameEn: 'Create', nameAr: 'إضافة', status: 'granted' },
      { id: 'edit', nameEn: 'Edit', nameAr: 'تعديل', status: 'granted' },
      { id: 'export', nameEn: 'Export', nameAr: 'تصدير', status: 'granted' },
      { id: 'archive', nameEn: 'Archive', nameAr: 'أرشفة', status: 'admin_only' },
    ],
  },
  {
    id: 'quotations',
    category: 'operations',
    categoryLabelEn: 'Operations',
    categoryLabelAr: 'العمليات',
    nameEn: 'Quotations & Proposals',
    nameAr: 'عروض الأسعار والكوتيشنات',
    descriptionEn:
      'Bilingual trip builder, pricing tiers, media galleries, client links, and PDF generation.',
    descriptionAr:
      'منشئ البرامج ثنائي اللغة، شرائح الأسعار، معرض الصور، روابط المشاركة، وتصدير PDF.',
    icon: FileText,
    actions: [
      { id: 'view', nameEn: 'View', nameAr: 'عرض', status: 'granted' },
      { id: 'create', nameEn: 'Create', nameAr: 'إنشاء', status: 'granted' },
      { id: 'edit', nameEn: 'Edit', nameAr: 'تعديل', status: 'granted' },
      { id: 'export', nameEn: 'Export / PDF', nameAr: 'تصدير وPDF', status: 'granted' },
      { id: 'send', nameEn: 'Share Link', nameAr: 'مشاركة', status: 'granted' },
      { id: 'delete', nameEn: 'Delete', nameAr: 'حذف', status: 'admin_only' },
    ],
  },
  {
    id: 'catalogue',
    category: 'operations',
    categoryLabelEn: 'Operations',
    categoryLabelAr: 'العمليات',
    nameEn: 'Travel Catalogue',
    nameAr: 'الكتالوج السياحي',
    descriptionEn: 'Preset destinations, hotel packages, itineraries, and master travel assets.',
    descriptionAr: 'الوجهات الجاهزة، باقات الفنادق، مسارات الرحلات، والأصول السياحية.',
    icon: Compass,
    actions: [
      { id: 'view', nameEn: 'View', nameAr: 'عرض', status: 'granted' },
      { id: 'create', nameEn: 'Create', nameAr: 'إضافة', status: 'granted' },
      { id: 'edit', nameEn: 'Edit', nameAr: 'تعديل', status: 'granted' },
      { id: 'delete', nameEn: 'Delete', nameAr: 'حذف', status: 'admin_only' },
    ],
  },
  {
    id: 'bookings',
    category: 'operations',
    categoryLabelEn: 'Operations',
    categoryLabelAr: 'العمليات',
    nameEn: 'Travel Bookings',
    nameAr: 'الحجوزات المؤكدة',
    descriptionEn:
      'Confirmed travel reservations, customer linkages, operational milestones, and updates.',
    descriptionAr: 'الحجوزات السياحية المؤكدة، ربط العملاء، مراحل التنفيذ، والتحديثات.',
    icon: CalendarCheck,
    actions: [
      { id: 'view', nameEn: 'View', nameAr: 'عرض', status: 'granted' },
      { id: 'create', nameEn: 'Create', nameAr: 'إنشاء حجز', status: 'granted' },
      { id: 'edit', nameEn: 'Edit', nameAr: 'تعديل', status: 'granted' },
      { id: 'cancel', nameEn: 'Cancel', nameAr: 'إلغاء حجز', status: 'admin_only' },
    ],
  },
  {
    id: 'finance',
    category: 'finance',
    categoryLabelEn: 'Finance',
    categoryLabelAr: 'المالية',
    nameEn: 'Financial Controls & Invoices',
    nameAr: 'المالية والفواتير والتقارير',
    descriptionEn:
      'Commercial reports, customer tax invoices, payment records, and currency boundaries.',
    descriptionAr: 'التقارير التجارية، الفواتير الضريبية، سجلات الدفع، وإدارة العملات.',
    icon: Receipt,
    actions: [
      { id: 'view', nameEn: 'View Reports', nameAr: 'استعراض التقارير', status: 'admin_only' },
      {
        id: 'invoice_create',
        nameEn: 'Issue Invoices',
        nameAr: 'إصدار فواتير',
        status: 'admin_only',
      },
      { id: 'invoice_edit', nameEn: 'Edit Drafts', nameAr: 'تعديل المسودات', status: 'admin_only' },
      {
        id: 'payment.record',
        nameEn: 'Record Payments',
        nameAr: 'تسجيل دفعات',
        status: 'granted',
      },
      {
        id: 'payment.verify',
        nameEn: 'Verify Payments',
        nameAr: 'اعتماد الدفعات',
        status: 'admin_only',
      },
      {
        id: 'payment.void',
        nameEn: 'Void Payments',
        nameAr: 'إلغاء الدفعات',
        status: 'admin_only',
      },
      {
        id: 'payment.refund',
        nameEn: 'Refund Payments',
        nameAr: 'استرداد الدفعات',
        status: 'admin_only',
      },
      {
        id: 'supplier.settle',
        nameEn: 'Settle Suppliers',
        nameAr: 'تسوية مستحقات الموردين',
        status: 'admin_only',
      },
      { id: 'export', nameEn: 'Export Ledger', nameAr: 'تصدير القيود', status: 'admin_only' },
    ],
  },
  {
    id: 'inbox',
    category: 'operations',
    categoryLabelEn: 'Operations',
    categoryLabelAr: 'العمليات',
    nameEn: 'Omnichannel Inbox',
    nameAr: 'صندوق الوارد والمحادثات',
    descriptionEn: 'Customer chat, live quotation discussions, multi-channel inbound messaging.',
    descriptionAr: 'محادثات العملاء، نقاشات العروض الحية، والرسائل الواردة من القنوات المتعددة.',
    icon: MessagesSquare,
    actions: [
      { id: 'view', nameEn: 'View Chats', nameAr: 'قراءة الرسائل', status: 'granted' },
      { id: 'send', nameEn: 'Send Messages', nameAr: 'إرسال ردود', status: 'granted' },
      { id: 'link_crm', nameEn: 'Link CRM', nameAr: 'ربط بالعميل', status: 'granted' },
    ],
  },
  {
    id: 'emails',
    category: 'operations',
    categoryLabelEn: 'Operations',
    categoryLabelAr: 'العمليات',
    nameEn: 'Email Operations',
    nameAr: 'البريد الإلكتروني',
    descriptionEn: 'Quotation dispatch, proposal deliveries, SMTP auditing, and status logs.',
    descriptionAr: 'إرسال عروض الأسعار، تسليم المقترحات للعملاء، سجلات الـ SMTP وحالات الوصول.',
    icon: Mail,
    actions: [
      { id: 'view', nameEn: 'View Logs', nameAr: 'عرض السجلات', status: 'granted' },
      { id: 'send', nameEn: 'Send Email', nameAr: 'إرسال بريد', status: 'granted' },
      { id: 'smtp', nameEn: 'SMTP Config', nameAr: 'إعدادات الخادم', status: 'admin_only' },
    ],
  },
  {
    id: 'users',
    category: 'admin',
    categoryLabelEn: 'Administration',
    categoryLabelAr: 'الإدارة',
    nameEn: 'User Management & Security',
    nameAr: 'إدارة المستخدمين والأمان',
    descriptionEn:
      'Employee profiles, role assignments, invitation tokens, and session revocations.',
    descriptionAr: 'ملفات الموظفين، تعيين الأدوار، رموز الدعوة، وإنهاء الجلسات النشطة.',
    icon: Shield,
    actions: [
      { id: 'view', nameEn: 'Directory', nameAr: 'دليل الفريق', status: 'admin_only' },
      { id: 'invite', nameEn: 'Invite Staff', nameAr: 'دعوة موظف', status: 'admin_only' },
      { id: 'edit_roles', nameEn: 'Assign Roles', nameAr: 'تعديل الأدوار', status: 'admin_only' },
      { id: 'suspend', nameEn: 'Suspend User', nameAr: 'إيقاف الحساب', status: 'admin_only' },
      { id: 'revoke', nameEn: 'Revoke Sessions', nameAr: 'إلغاء الجلسات', status: 'admin_only' },
    ],
  },
  {
    id: 'audit',
    category: 'admin',
    categoryLabelEn: 'Administration',
    categoryLabelAr: 'الإدارة',
    nameEn: 'System Audit Trail',
    nameAr: 'سجل نشاط النظام والرقابة',
    descriptionEn:
      'Seven-column immutable audit records, actor tracking, and operational security history.',
    descriptionAr: 'سجل النشاط الإداري، تتبع العمليات، ومراجعة الأمان الشاملة على مستوى النظام.',
    icon: History,
    actions: [
      { id: 'view_own', nameEn: 'Personal Log', nameAr: 'النشاط الشخصي', status: 'granted' },
      {
        id: 'view_system',
        nameEn: 'System Audit',
        nameAr: 'سجل النظام العام',
        status: 'admin_only',
      },
      { id: 'export', nameEn: 'Export Logs', nameAr: 'تصدير السجل', status: 'admin_only' },
    ],
  },
  {
    id: 'settings',
    category: 'admin',
    categoryLabelEn: 'Administration',
    categoryLabelAr: 'الإدارة',
    nameEn: 'Project Settings & Identity',
    nameAr: 'إعدادات وهوية المشروع',
    descriptionEn:
      'Brand assets, multi-currency conversion registry, API integrations, and monthly license.',
    descriptionAr: 'هوية المشروع واللوجو، أسعار الصرف والعملات، مفاتيح الربط، وتفعيل الترخيص.',
    icon: Sliders,
    actions: [
      { id: 'identity', nameEn: 'Branding', nameAr: 'الهوية والشعار', status: 'admin_only' },
      { id: 'currencies', nameEn: 'Currencies', nameAr: 'أسعار الصرف', status: 'admin_only' },
      { id: 'integrations', nameEn: 'Integrations', nameAr: 'الربط الخارجي', status: 'admin_only' },
      { id: 'activation', nameEn: 'Activation', nameAr: 'ترخيص النظام', status: 'admin_only' },
    ],
  },
];

const DEFAULT_PERMISSIONS: Record<string, 'granted' | 'admin_only' | 'not_granted'> = {};
for (const mod of SYSTEM_MODULES) {
  for (const act of mod.actions) {
    DEFAULT_PERMISSIONS[`${mod.id}:${act.id}`] = act.status;
  }
}

export function RolesPage() {
  const { isRTL } = useLocale();
  const { user, csrfToken } = useAuth();
  const toast = useToastContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const resource = useApiResource<UserDirectory>('/users');
  const permissionsResource = useApiResource<{
    permissions: Record<string, 'granted' | 'admin_only' | 'not_granted'>;
  }>('/users/permissions');

  const tabParam = searchParams.get('tab');
  const initialTab: 'matrix' | 'roles' | 'portal' =
    tabParam === 'portal' ? 'portal' : tabParam === 'roles' ? 'roles' : 'matrix';

  const [activeTab, setActiveTab] = useState<'matrix' | 'roles' | 'portal'>(initialTab);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [inspectModule, setInspectModule] = useState<MatrixModule | null>(null);

  const handleTabChange = (tab: 'matrix' | 'roles' | 'portal') => {
    setActiveTab(tab);
    setSearchParams(
      (prev) => {
        const copy = new URLSearchParams(prev);
        if (tab === 'matrix') {
          copy.delete('tab');
        } else {
          copy.set('tab', tab);
        }
        return copy;
      },
      { replace: true },
    );
  };

  // Local uncommitted user edits during the current session
  const [edits, setEdits] = useState<Record<string, 'granted' | 'admin_only' | 'not_granted'>>({});
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);

  const serverPermissions = permissionsResource.data?.permissions ?? {};

  const getActionStatus = (
    moduleId: string,
    actionId: string,
    defaultStatus: 'granted' | 'admin_only' | 'not_granted',
  ): 'granted' | 'admin_only' | 'not_granted' => {
    const key = `${moduleId}:${actionId}`;
    return edits[key] ?? serverPermissions[key] ?? defaultStatus;
  };

  const hasUnsavedChanges = Object.keys(edits).length > 0;
  const changedCount = Object.keys(edits).length;

  const setActionStatus = (
    moduleId: string,
    actionId: string,
    status: 'granted' | 'admin_only' | 'not_granted',
  ) => {
    const key = `${moduleId}:${actionId}`;
    const baseline = serverPermissions[key] ?? DEFAULT_PERMISSIONS[key] ?? 'granted';
    setEdits((prev) => {
      if (status === baseline) {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      }
      return { ...prev, [key]: status };
    });
  };

  const cycleStatus = (
    moduleId: string,
    actionId: string,
    currentStatus: 'granted' | 'admin_only' | 'not_granted',
  ) => {
    const next: 'granted' | 'admin_only' | 'not_granted' =
      currentStatus === 'granted'
        ? 'admin_only'
        : currentStatus === 'admin_only'
          ? 'not_granted'
          : 'granted';
    setActionStatus(moduleId, actionId, next);
  };

  const handleSave = async () => {
    if (!csrfToken || saving || !hasUnsavedChanges) return;
    try {
      setSaving(true);
      const merged = { ...serverPermissions, ...edits };
      await apiRequest('/users/permissions', {
        method: 'PUT',
        body: { permissions: merged },
        csrfToken,
      });
      setEdits({});
      toast.success(isRTL ? 'تم حفظ تعديلات الصلاحيات بنجاح' : 'Permissions saved successfully');
      await permissionsResource.reload();
    } catch {
      toast.error(isRTL ? 'تعذر حفظ تعديلات الصلاحيات' : 'Failed to save permissions');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!csrfToken || resetting) return;
    try {
      setResetting(true);
      await apiRequest('/users/permissions/reset', {
        method: 'POST',
        csrfToken,
      });
      setEdits({});
      toast.success(
        isRTL ? 'تمت استعادة الصلاحيات الافتراضية للنظام' : 'Default permissions restored',
      );
      await permissionsResource.reload();
    } catch {
      toast.error(isRTL ? 'تعذر استعادة الصلاحيات' : 'Failed to reset permissions');
    } finally {
      setResetting(false);
    }
  };

  const adminCount =
    resource.data?.users.filter((item) => item.roles.includes('admin')).length ?? 0;
  const employeeCount =
    resource.data?.users.filter((item) => item.roles.includes('employee')).length ?? 0;
  const totalUsers = resource.data?.metrics.total ?? adminCount + employeeCount;

  const filteredModules = useMemo(() => {
    return SYSTEM_MODULES.filter((mod) => {
      if (selectedCategory !== 'all' && mod.category !== selectedCategory) {
        return false;
      }
      if (!search.trim()) return true;
      const term = search.toLowerCase();
      const matchName =
        mod.nameEn.toLowerCase().includes(term) || mod.nameAr.toLowerCase().includes(term);
      const matchDesc =
        mod.descriptionEn.toLowerCase().includes(term) ||
        mod.descriptionAr.toLowerCase().includes(term);
      const matchAction = mod.actions.some(
        (a) =>
          a.nameEn.toLowerCase().includes(term) ||
          a.nameAr.toLowerCase().includes(term) ||
          a.id.toLowerCase().includes(term),
      );
      return matchName || matchDesc || matchAction;
    });
  }, [search, selectedCategory]);

  const matrixPagination = usePagination(filteredModules, 10);

  if (!user?.roles.includes('admin')) {
    return <PageHeader title={isRTL ? 'غير مصرح' : 'Access denied'} />;
  }

  return (
    <div className="page-container space-y-6">
      {/* 1. Header with View Switcher & Action Buttons */}
      <PageHeader
        back="/users"
        title={isRTL ? 'مصفوفة الصلاحيات والأدوار' : 'Roles & Permission Matrix'}
        description={
          isRTL
            ? 'مصفوفة التحكم في الوصول الحية المطبقة في النظام لكل وحدة ودور وظيفي'
            : 'Live role permissions enforced by the server across all system modules'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {activeTab !== 'portal' && hasUnsavedChanges && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={saving}
                onClick={handleSave}
                className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs flex items-center gap-1.5 cursor-pointer font-bold"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>{isRTL ? 'حفظ التعديلات' : 'Save Changes'}</span>
                {changedCount > 0 && (
                  <span className="ms-1 px-1.5 py-0.5 rounded-full bg-white/25 text-[10px] font-black">
                    {changedCount}
                  </span>
                )}
              </Button>
            )}
            {activeTab !== 'portal' && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={resetting || saving}
                onClick={handleReset}
                className="bg-white/10 hover:bg-white/20 text-white border-white/20 flex items-center gap-1.5 cursor-pointer"
                title={isRTL ? 'استعادة ضبط الصلاحيات الافتراضي' : 'Reset to default permissions'}
              >
                {resetting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5" />
                )}
                <span>{isRTL ? 'استعادة الافتراضي' : 'Reset Defaults'}</span>
              </Button>
            )}
            <div className="flex items-center gap-1 bg-white/10 p-1 rounded-2xl border border-white/15">
              <button
                type="button"
                onClick={() => handleTabChange('matrix')}
                className={cn(
                  'px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer',
                  activeTab === 'matrix'
                    ? 'bg-white text-blue-600 shadow-xs'
                    : 'text-white hover:bg-white/10',
                )}
              >
                <Layers className="w-3.5 h-3.5" />
                {isRTL ? 'مصفوفة النظام' : 'System Matrix'}
              </button>
              <button
                type="button"
                onClick={() => handleTabChange('roles')}
                className={cn(
                  'px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer',
                  activeTab === 'roles'
                    ? 'bg-white text-blue-600 shadow-xs'
                    : 'text-white hover:bg-white/10',
                )}
              >
                <Shield className="w-3.5 h-3.5" />
                {isRTL ? 'أدوار النظام' : 'System Roles'}
              </button>
              <button
                type="button"
                onClick={() => handleTabChange('portal')}
                className={cn(
                  'px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer',
                  activeTab === 'portal'
                    ? 'bg-white text-blue-600 shadow-xs'
                    : 'text-white hover:bg-white/10',
                )}
              >
                <Building2 className="w-3.5 h-3.5" />
                {isRTL ? 'بوابة الشركات' : 'Corporate Portal'}
              </button>
            </div>
          </div>
        }
      />

      {activeTab === 'portal' ? (
        <PortalPermissionMatrixView />
      ) : (
        <>
          {/* 2. Key Metrics Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="rounded-2xl border border-gray-100 bg-white p-4 shadow-xs dark:border-gray-800 dark:bg-gray-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-gray-400">
                  {isRTL ? 'أدوار النظام' : 'System Roles'}
                </span>
                <span className="p-2 rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">
                  <Shield className="w-4 h-4" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-black text-gray-900 dark:text-white">2</span>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {isRTL ? 'مدير وموظف (ثابتة)' : 'Admin & Employee'}
                </span>
              </div>
            </Card>

            <Card className="rounded-2xl border border-gray-100 bg-white p-4 shadow-xs dark:border-gray-800 dark:bg-gray-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-gray-400">
                  {isRTL ? 'أعضاء الفريق' : 'Active Staff'}
                </span>
                <span className="p-2 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400">
                  <Users className="w-4 h-4" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-black text-gray-900 dark:text-white">
                  {totalUsers}
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {isRTL
                    ? `${adminCount} مدير · ${employeeCount} موظف`
                    : `${adminCount} Admin · ${employeeCount} Employee`}
                </span>
              </div>
            </Card>

            <Card className="rounded-2xl border border-gray-100 bg-white p-4 shadow-xs dark:border-gray-800 dark:bg-gray-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-gray-400">
                  {isRTL ? 'الوحدات المغطاة' : 'Covered Modules'}
                </span>
                <span className="p-2 rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400">
                  <Compass className="w-4 h-4" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-black text-gray-900 dark:text-white">
                  {SYSTEM_MODULES.length}
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {isRTL ? 'وحدة متكاملة' : 'Integrated modules'}
                </span>
              </div>
            </Card>

            <Card className="rounded-2xl border border-gray-100 bg-white p-4 shadow-xs dark:border-gray-800 dark:bg-gray-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-gray-400">
                  {isRTL ? 'التطبيق البرمجي' : 'Enforcement'}
                </span>
                <span className="p-2 rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400">
                  <Lock className="w-4 h-4" />
                </span>
              </div>
              <div className="mt-2 flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                  {isRTL ? 'مطبق عبر الخادم' : 'Server Enforced'}
                </span>
              </div>
            </Card>
          </div>

          {/* 3. Main Body: Switch between Matrix and Roles View */}
          {activeTab === 'matrix' ? (
            <Card className="rounded-3xl border border-gray-100 bg-white shadow-xs dark:border-gray-800 dark:bg-gray-900 overflow-hidden">
              <CardContent className="p-6">
                {/* Legend & Filter Controls */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-gray-100 dark:border-gray-800">
                  {/* Legend (matches web-source) */}
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-gray-600 dark:text-gray-400">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
                        <Check size={11} strokeWidth={3} />
                      </span>
                      <span>{isRTL ? 'ممنوحة للموظف' : 'Granted to Employee'}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300">
                        <Lock size={10} strokeWidth={2.5} />
                      </span>
                      <span>{isRTL ? 'للمدير العام فقط' : 'Administrator only'}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-gray-100 text-gray-400 dark:bg-gray-800 dark:text-gray-500">
                        <Minus size={11} strokeWidth={3} />
                      </span>
                      <span>{isRTL ? 'غير ممنوحة' : 'Not granted'}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300">
                        <ShieldCheck size={11} strokeWidth={2.5} />
                      </span>
                      <span>{isRTL ? 'وصول كامل للمدير' : 'Full access (Admin)'}</span>
                    </span>
                  </div>

                  {/* Search & Category Filter */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <div className="relative min-w-[220px]">
                      <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
                      <input
                        type="search"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder={
                          isRTL
                            ? 'البحث في الوحدات والصلاحيات...'
                            : 'Search modules & permissions...'
                        }
                        className="w-full h-9 ps-9 pe-3 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 text-xs font-medium text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div className="flex items-center gap-1 bg-gray-100 dark:bg-gray-800/60 p-1 rounded-xl text-xs font-semibold">
                      {[
                        { id: 'all', labelEn: 'All', labelAr: 'الكل' },
                        { id: 'crm', labelEn: 'CRM', labelAr: 'CRM' },
                        { id: 'operations', labelEn: 'Operations', labelAr: 'العمليات' },
                        { id: 'finance', labelEn: 'Finance', labelAr: 'المالية' },
                        { id: 'admin', labelEn: 'Admin', labelAr: 'الإدارة' },
                      ].map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setSelectedCategory(cat.id)}
                          className={cn(
                            'px-2.5 py-1 rounded-lg transition-all cursor-pointer',
                            selectedCategory === cat.id
                              ? 'bg-white text-blue-700 shadow-2xs font-bold dark:bg-gray-700 dark:text-blue-300'
                              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white',
                          )}
                        >
                          {isRTL ? cat.labelAr : cat.labelEn}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Matrix Table */}
                <div className="mt-4 overflow-x-auto rounded-2xl border border-gray-100 dark:border-gray-800">
                  {/* Quick Helper Banner */}
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3.5 bg-blue-50/60 dark:bg-blue-950/30 border-b border-gray-100 dark:border-gray-800 text-xs">
                    <div className="flex items-center gap-2 text-blue-900 dark:text-blue-200">
                      <Info className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>
                        {isRTL
                          ? '💡 تحكم مرن: يمكنك النقر مباشرة على أي زر صلاحية في الجدول للتبديل بين الحالات (ممنوحة للموظف / مقتصرة على المدير / معطلة)، ثم حفظ التغييرات.'
                          : '💡 Flexible Control: Click any permission badge directly to toggle between (Granted to Employee / Admin Only / Disabled), then save your changes.'}
                      </span>
                    </div>
                    {hasUnsavedChanges && (
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        disabled={saving}
                        onClick={handleSave}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white shrink-0 flex items-center gap-1.5 cursor-pointer font-bold"
                      >
                        {saving ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Save className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {isRTL ? `حفظ ${changedCount} تعديل` : `Save ${changedCount} changes`}
                        </span>
                      </Button>
                    )}
                  </div>

                  <table className="w-full text-start text-xs border-collapse">
                    <thead>
                      <tr className="bg-gray-50/80 dark:bg-gray-800/60 text-gray-500 dark:text-gray-400 uppercase font-bold tracking-wider border-b border-gray-100 dark:border-gray-800">
                        <th className="px-4 py-3.5 w-12 text-center">#</th>
                        <th className="px-4 py-3.5 min-w-[220px] text-start">
                          {isRTL ? 'الوحدة ونطاق العمل' : 'Module & Scope'}
                        </th>
                        <th className="px-4 py-3.5 w-[200px] text-start">
                          <div className="flex items-center gap-2 text-blue-700 dark:text-blue-400">
                            <ShieldCheck className="w-4 h-4 shrink-0" />
                            <div>
                              <span className="block font-bold">
                                {isRTL ? 'مدير النظام' : 'Administrator'}
                              </span>
                              <span className="text-[10px] text-gray-500 font-normal">
                                {isRTL ? 'وصول كامل غير مقيد' : 'Full Access'}
                              </span>
                            </div>
                          </div>
                        </th>
                        <th className="px-4 py-3.5 min-w-[360px] text-start">
                          <div className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
                            <Users className="w-4 h-4 shrink-0 text-emerald-600" />
                            <div>
                              <span className="block font-bold">
                                {isRTL ? 'الموظف' : 'Employee'}
                              </span>
                              <span className="text-[10px] text-gray-500 font-normal">
                                {isRTL
                                  ? 'الصلاحيات الممنوحة والمقيدة'
                                  : 'Granted & Restricted Actions'}
                              </span>
                            </div>
                          </div>
                        </th>
                        <th className="px-4 py-3.5 w-24 text-center">
                          {isRTL ? 'تفاصيل' : 'Details'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800 bg-white dark:bg-gray-900">
                      {filteredModules.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="py-12 text-center text-gray-500 dark:text-gray-400"
                          >
                            {isRTL
                              ? 'لا توجد وحدات مطابقة للبحث الحالي.'
                              : 'No modules matched your search.'}
                          </td>
                        </tr>
                      ) : (
                        matrixPagination.pagedItems.map((mod, index) => {
                          const IconComponent = mod.icon;
                          return (
                            <tr
                              key={mod.id}
                              className="hover:bg-blue-50/20 dark:hover:bg-blue-950/10 transition-colors"
                            >
                              {/* Row Index */}
                              <td className="px-4 py-3 text-center font-bold text-gray-400">
                                {matrixPagination.from + index}
                              </td>

                              {/* Module Info */}
                              <td className="px-4 py-3">
                                <div className="flex items-start gap-3">
                                  <span className="p-2 rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400 shrink-0 mt-0.5">
                                    <IconComponent className="w-4 h-4" />
                                  </span>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                      <span className="font-bold text-gray-900 dark:text-white text-sm">
                                        {isRTL ? mod.nameAr : mod.nameEn}
                                      </span>
                                      <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400">
                                        {isRTL ? mod.categoryLabelAr : mod.categoryLabelEn}
                                      </span>
                                    </div>
                                    <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400 line-clamp-1">
                                      {isRTL ? mod.descriptionAr : mod.descriptionEn}
                                    </p>
                                  </div>
                                </div>
                              </td>

                              {/* Administrator Full Access Column */}
                              <td className="px-4 py-3">
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800">
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  <span>{isRTL ? 'وصول كامل' : 'Full access'}</span>
                                </span>
                              </td>

                              {/* Employee Action Pills (interactive toggle) */}
                              <td className="px-4 py-3">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {mod.actions.map((action) => {
                                    const effectiveStatus = getActionStatus(
                                      mod.id,
                                      action.id,
                                      action.status,
                                    );
                                    const actionKey = `${mod.id}:${action.id}`;
                                    const isCustom =
                                      (edits[actionKey] ?? serverPermissions[actionKey]) !==
                                        undefined &&
                                      (edits[actionKey] ?? serverPermissions[actionKey]) !==
                                        action.status;
                                    const hasLocalEdit = edits[actionKey] !== undefined;

                                    const clickTitle = isRTL
                                      ? `انقر للتبديل: حالياً (${
                                          effectiveStatus === 'granted'
                                            ? 'ممنوحة للموظف'
                                            : effectiveStatus === 'admin_only'
                                              ? 'مقتصرة على المدير'
                                              : 'معطلة للموظف'
                                        })`
                                      : `Click to cycle: currently (${
                                          effectiveStatus === 'granted'
                                            ? 'Granted'
                                            : effectiveStatus === 'admin_only'
                                              ? 'Admin only'
                                              : 'Not granted'
                                        })`;

                                    if (effectiveStatus === 'granted') {
                                      return (
                                        <button
                                          key={action.id}
                                          type="button"
                                          onClick={() =>
                                            cycleStatus(mod.id, action.id, effectiveStatus)
                                          }
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800 shadow-2xs hover:bg-emerald-100 hover:border-emerald-300 transition-all cursor-pointer select-none active:scale-95"
                                          title={clickTitle}
                                        >
                                          <Check size={12} strokeWidth={3} className="shrink-0" />
                                          <span>{isRTL ? action.nameAr : action.nameEn}</span>
                                          {hasLocalEdit ? (
                                            <span
                                              className="w-2 h-2 rounded-full bg-amber-500 ms-0.5 animate-pulse"
                                              title={
                                                isRTL ? 'تعديل جديد غير محفوظ' : 'Unsaved change'
                                              }
                                            />
                                          ) : isCustom ? (
                                            <span
                                              className="w-1.5 h-1.5 rounded-full bg-blue-500 ms-0.5"
                                              title={isRTL ? 'معدلة' : 'Custom'}
                                            />
                                          ) : null}
                                        </button>
                                      );
                                    }
                                    if (effectiveStatus === 'admin_only') {
                                      return (
                                        <button
                                          key={action.id}
                                          type="button"
                                          onClick={() =>
                                            cycleStatus(mod.id, action.id, effectiveStatus)
                                          }
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50/70 text-amber-700 border border-dashed border-amber-300 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-800 hover:bg-amber-100 transition-all cursor-pointer select-none active:scale-95"
                                          title={clickTitle}
                                        >
                                          <Lock size={11} className="shrink-0 text-amber-600" />
                                          <span>{isRTL ? action.nameAr : action.nameEn}</span>
                                          {hasLocalEdit ? (
                                            <span
                                              className="w-2 h-2 rounded-full bg-amber-500 ms-0.5 animate-pulse"
                                              title={
                                                isRTL ? 'تعديل جديد غير محفوظ' : 'Unsaved change'
                                              }
                                            />
                                          ) : isCustom ? (
                                            <span
                                              className="w-1.5 h-1.5 rounded-full bg-blue-500 ms-0.5"
                                              title={isRTL ? 'معدلة' : 'Custom'}
                                            />
                                          ) : null}
                                        </button>
                                      );
                                    }
                                    return (
                                      <button
                                        key={action.id}
                                        type="button"
                                        onClick={() =>
                                          cycleStatus(mod.id, action.id, effectiveStatus)
                                        }
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-50 text-gray-400 border border-gray-200 dark:bg-gray-800 dark:text-gray-500 dark:border-gray-700 line-through opacity-75 hover:opacity-100 hover:bg-gray-100 transition-all cursor-pointer select-none active:scale-95"
                                        title={clickTitle}
                                      >
                                        <Minus size={11} className="shrink-0" />
                                        <span>{isRTL ? action.nameAr : action.nameEn}</span>
                                        {hasLocalEdit ? (
                                          <span
                                            className="w-2 h-2 rounded-full bg-amber-500 ms-0.5 animate-pulse"
                                            title={
                                              isRTL ? 'تعديل جديد غير محفوظ' : 'Unsaved change'
                                            }
                                          />
                                        ) : isCustom ? (
                                          <span
                                            className="w-1.5 h-1.5 rounded-full bg-blue-500 ms-0.5"
                                            title={isRTL ? 'معدلة' : 'Custom'}
                                          />
                                        ) : null}
                                      </button>
                                    );
                                  })}
                                </div>
                              </td>

                              {/* Review Action */}
                              <td className="px-4 py-3 text-center">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setInspectModule(mod)}
                                  className="h-8 text-xs font-semibold text-blue-600 hover:text-blue-800 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                                >
                                  <Info className="w-3.5 h-3.5 me-1" />
                                  {isRTL ? 'عرض' : 'Inspect'}
                                </Button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                  {filteredModules.length > 0 && (
                    <Pagination
                      page={matrixPagination.page}
                      pageSize={matrixPagination.pageSize}
                      total={matrixPagination.total}
                      onPage={matrixPagination.setPage}
                      onPageSize={matrixPagination.setPageSize}
                      pageSizeOptions={[5, 10, 20]}
                      cardFooter
                    />
                  )}
                </div>
              </CardContent>
            </Card>
          ) : (
            /* 4. Roles Overview View (cards matching web-source Roles table) */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Admin Role Card */}
              <Card className="rounded-3xl border border-gray-100 bg-white p-6 shadow-xs dark:border-gray-800 dark:bg-gray-900">
                <div className="flex items-start justify-between gap-4 pb-4 border-b border-gray-100 dark:border-gray-800">
                  <div className="flex items-center gap-3">
                    <span className="p-3 rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">
                      <ShieldCheck className="w-6 h-6" />
                    </span>
                    <div>
                      <h3 className="text-base font-bold text-gray-900 dark:text-white">
                        {isRTL ? 'مدير النظام' : 'Administrator'}
                      </h3>
                      <span className="inline-flex items-center gap-1.5 mt-0.5 text-xs text-blue-600 font-bold dark:text-blue-400">
                        <code>admin</code> · {isRTL ? 'دور نظام محمي' : 'Protected System Role'}
                      </span>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                    {adminCount} {isRTL ? 'حساب نشط' : 'Accounts'}
                  </span>
                </div>

                <p className="mt-4 text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                  {isRTL
                    ? 'يمتلك المدير العام صلاحيات كاملة وغير مقيدة على كافة أقسام النظام، بما في ذلك إدارة المستخدمين والأدوار، وإعدادات المشروع والعملات، وسجلات الرقابة، والإلغاء المالي.'
                    : 'The administrator holds full, unrestricted access to all system modules, including team management, system settings, financial controls, and complete operational auditing.'}
                </p>

                <div className="mt-6 space-y-2.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                    {isRTL ? 'الصلاحيات الإدارية الحصرية' : 'Exclusive Administrative Privileges'}
                  </span>
                  <ul className="space-y-2 text-xs font-medium text-gray-700 dark:text-gray-300">
                    <li className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>
                        {isRTL
                          ? 'إدارة حسابات الفريق، الدعوات، والأدوار، والجلسات'
                          : 'Team accounts, invitations, roles, and session security'}
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>
                        {isRTL
                          ? 'الرقابة المالية، إصدار الفواتير، والتقارير المحاسبية'
                          : 'Financial controls, itemized invoicing, and commercial reporting'}
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>
                        {isRTL
                          ? 'إعدادات المشروع، أسعار الصرف، والترخيص الشهري'
                          : 'Project branding, exchange rates registry, and local activation'}
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>
                        {isRTL
                          ? 'أرشفة واستعادة سجلات العملاء والموردين والعملاء المحتملين'
                          : 'Archiving and restoring CRM leads, customers, and suppliers'}
                      </span>
                    </li>
                  </ul>
                </div>
              </Card>

              {/* Employee Role Card */}
              <Card className="rounded-3xl border border-gray-100 bg-white p-6 shadow-xs dark:border-gray-800 dark:bg-gray-900">
                <div className="flex items-start justify-between gap-4 pb-4 border-b border-gray-100 dark:border-gray-800">
                  <div className="flex items-center gap-3">
                    <span className="p-3 rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400">
                      <Users className="w-6 h-6" />
                    </span>
                    <div>
                      <h3 className="text-base font-bold text-gray-900 dark:text-white">
                        {isRTL ? 'الموظف التشغيلي' : 'Staff Employee'}
                      </h3>
                      <span className="inline-flex items-center gap-1.5 mt-0.5 text-xs text-emerald-600 font-bold dark:text-emerald-400">
                        <code>employee</code> · {isRTL ? 'دور تشغيلي' : 'Operational Staff Role'}
                      </span>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                    {employeeCount} {isRTL ? 'حساب نشط' : 'Accounts'}
                  </span>
                </div>

                <p className="mt-4 text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                  {isRTL
                    ? 'مخصص للموظفين لمتابعة العمليات اليومية في الـ CRM وعروض الأسعار والكتالوج السياحي والتواصل مع العملاء عبر صندوق الوارد دون صلاحية تعديل الإعدادات أو الوصول المالي الحساس.'
                    : 'Designed for daily operations: leads management, customer records, trip building, catalogue entries, and customer messaging without access to sensitive financial or system settings.'}
                </p>

                <div className="mt-6 space-y-2.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                    {isRTL ? 'نطاق الصلاحيات التشغيلية' : 'Operational Capabilities Scope'}
                  </span>
                  <ul className="space-y-2 text-xs font-medium text-gray-700 dark:text-gray-300">
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        {isRTL
                          ? 'إضافة وتعديل ومتابعة العملاء والعملاء المحتملين والموردين'
                          : 'Create, update, and manage Leads, Customers, and Suppliers'}
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        {isRTL
                          ? 'إنشاء عروض الأسعار السياحية وتعديلها ومشاركتها مع العملاء'
                          : 'Build quotations, customize traveler tiers, and share proposals'}
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        {isRTL
                          ? 'استخدام صندوق الوارد والمراسلات وربط المحادثات بملفات العملاء'
                          : 'Customer conversations, messaging, and CRM thread linking'}
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Lock className="w-4 h-4 text-amber-500 shrink-0" />
                      <span className="text-gray-500 dark:text-gray-400">
                        {isRTL
                          ? 'محمي ومحجوب: الرقابة المالية، إدارة المستخدمين، والإعدادات'
                          : 'Locked & Protected: Finance, User Administration, and Settings'}
                      </span>
                    </li>
                  </ul>
                </div>
              </Card>
            </div>
          )}

          {/* 5. Detail Inspection Modal */}
          {inspectModule && (
            <Modal
              isOpen={Boolean(inspectModule)}
              onClose={() => setInspectModule(null)}
              title={
                isRTL
                  ? `تفاصيل صلاحيات: ${inspectModule.nameAr}`
                  : `Module Permissions: ${inspectModule.nameEn}`
              }
              size="lg"
            >
              <div className="space-y-6">
                <div className="flex items-center gap-3 p-4 rounded-2xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40">
                  <span className="p-2.5 rounded-xl bg-blue-600 text-white shrink-0">
                    <inspectModule.icon className="w-5 h-5" />
                  </span>
                  <div>
                    <h4 className="font-bold text-gray-900 dark:text-white text-sm">
                      {isRTL ? inspectModule.nameAr : inspectModule.nameEn}
                    </h4>
                    <p className="text-xs text-gray-600 dark:text-gray-300 mt-0.5">
                      {isRTL ? inspectModule.descriptionAr : inspectModule.descriptionEn}
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  <span className="text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-gray-400">
                    {isRTL ? 'تعديل وتحديد صلاحيات الوحدة' : 'Module Actions & Permission Settings'}
                  </span>
                  <div className="divide-y divide-gray-100 dark:divide-gray-800 rounded-2xl border border-gray-100 dark:border-gray-800 overflow-hidden">
                    {inspectModule.actions.map((act) => {
                      const effectiveStatus = getActionStatus(inspectModule.id, act.id, act.status);
                      return (
                        <div
                          key={act.id}
                          className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-gray-900"
                        >
                          <div>
                            <span className="font-bold text-xs text-gray-900 dark:text-white">
                              {isRTL ? act.nameAr : act.nameEn}
                            </span>
                            <code className="ms-2 text-[10px] text-gray-400">{act.id}</code>
                          </div>

                          <div className="flex items-center gap-2">
                            {/* 3-way toggle button group */}
                            <div className="inline-flex items-center p-0.5 rounded-xl bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs">
                              <button
                                type="button"
                                onClick={() => setActionStatus(inspectModule.id, act.id, 'granted')}
                                className={cn(
                                  'px-2.5 py-1 rounded-lg font-bold transition-all flex items-center gap-1 cursor-pointer',
                                  effectiveStatus === 'granted'
                                    ? 'bg-emerald-600 text-white shadow-2xs'
                                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white',
                                )}
                              >
                                <Check size={11} strokeWidth={3} />
                                <span>{isRTL ? 'ممنوحة للموظف' : 'Granted'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setActionStatus(inspectModule.id, act.id, 'admin_only')
                                }
                                className={cn(
                                  'px-2.5 py-1 rounded-lg font-bold transition-all flex items-center gap-1 cursor-pointer',
                                  effectiveStatus === 'admin_only'
                                    ? 'bg-amber-600 text-white shadow-2xs'
                                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white',
                                )}
                              >
                                <Lock size={10} />
                                <span>{isRTL ? 'المدير فقط' : 'Admin only'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setActionStatus(inspectModule.id, act.id, 'not_granted')
                                }
                                className={cn(
                                  'px-2.5 py-1 rounded-lg font-bold transition-all flex items-center gap-1 cursor-pointer',
                                  effectiveStatus === 'not_granted'
                                    ? 'bg-gray-600 text-white shadow-2xs'
                                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white',
                                )}
                              >
                                <Minus size={11} strokeWidth={3} />
                                <span>{isRTL ? 'غير ممنوحة' : 'Not granted'}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/50 text-xs text-gray-500 dark:text-gray-400 flex items-center gap-2">
                  <Info className="w-4 h-4 text-blue-500 shrink-0" />
                  <span>
                    {isRTL
                      ? 'أي تغيير تقوم به هنا ينعكس فورياً في مصفوفة الصلاحيات، ويمكنك حفظ التعديلات في أي وقت.'
                      : 'Changes made here update the permission matrix immediately and can be saved at any time.'}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-gray-800">
                  <span className="text-xs text-gray-500 dark:text-gray-400">
                    {hasUnsavedChanges
                      ? isRTL
                        ? `لديك ${changedCount} تعديلات غير محفوظة`
                        : `${changedCount} unsaved changes`
                      : ''}
                  </span>
                  <div className="flex items-center gap-2">
                    {hasUnsavedChanges && (
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        disabled={saving}
                        onClick={handleSave}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer font-bold flex items-center gap-1.5"
                      >
                        {saving ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Save className="w-4 h-4" />
                        )}
                        <span>{isRTL ? 'حفظ التعديلات' : 'Save Changes'}</span>
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setInspectModule(null)}
                    >
                      {isRTL ? 'إغلاق' : 'Close'}
                    </Button>
                  </div>
                </div>
              </div>
            </Modal>
          )}
        </>
      )}

      {/* Resource Loading & Error State */}
      <DataState {...resource} retry={resource.reload} />
    </div>
  );
}
