export interface PortalCompany {
  id: string;
  fullName: string;
  company: string;
  email: string | null;
  phone: string | null;
  nationality: string | null;
  status: string;
  type: 'Corporate';
  assignedName: string | null;
}

export interface PortalOverview {
  company: PortalCompany;
  counts: {
    quotations: number;
    invoices: number;
    bookings: number;
    documents: number;
  };
  mustChangePassword: boolean;
  isPreview: boolean;
}

export interface PortalQuotationRecord {
  id: string;
  reference: string;
  title: string;
  status: string;
  total: string | null;
  currency: string;
  tripType: string;
  validUntil: string | null;
  createdAt: string;
}

export interface PortalQuotationDetail extends PortalQuotationRecord {
  contentJson?: string;
  priceJson?: string | null;
}

export interface PortalInvoiceItem {
  position: number;
  description: string;
  quantity: string;
  unitPrice: string;
  amount: string;
}

export interface PortalInvoiceRecord {
  id: string;
  number: string;
  status: string;
  currency: string;
  amount: string;
  subtotal: string | null;
  discount: string;
  taxRate: string;
  taxLabel: string | null;
  taxAmount: string | null;
  issuedOn: string | null;
  dueOn: string | null;
  documentDate: string | null;
  terms: string | null;
  notes: string | null;
  items: PortalInvoiceItem[];
}

export interface PortalBookingRecord {
  id: string;
  quotationId: string;
  bookingReference: string;
  quotationReference: string;
  status: string;
  createdAt: string;
  title: string;
  currency: string;
  total: string | null;
}

export interface PortalDocumentRecord {
  id: string;
  title: string;
  kind: string;
  reference: string | null;
  date: string;
}

export interface PortalUser {
  id: string;
  email: string;
  fullName: string;
  customerId: string;
  status: 'active' | 'disabled';
  mustChangePassword: boolean;
}

export interface PortalSession {
  user: PortalUser;
  csrfToken: string;
  isPreview?: boolean;
  enabledModules: string[];
}

export interface PortalAccessInfo {
  enabled: boolean;
  email: string | null;
  fullName: string | null;
  lastLoginAt: string | null;
  invitedAt: string | null;
  disabledAt: string | null;
  mustChangePassword?: boolean;
  permissions?: Record<string, boolean>;
}

export interface PortalModuleDefinition {
  id: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  icon: string;
  path: string;
  defaultEnabled: boolean;
  isCore?: boolean;
}

export const PORTAL_MODULES: PortalModuleDefinition[] = [
  {
    id: 'overview',
    nameEn: 'Overview & Metrics',
    nameAr: 'لوحة التحكم والملخص',
    descriptionEn: 'Company executive overview, commercial KPIs, and activity timeline.',
    descriptionAr: 'الملخص التنفيذي للشركة، مؤشرات الأداء التجارية، والنشاط الأخير.',
    icon: 'LayoutDashboard',
    path: '/portal',
    defaultEnabled: true,
    isCore: true,
  },
  {
    id: 'quotations',
    nameEn: 'Quotations',
    nameAr: 'عروض الأسعار',
    descriptionEn: 'Browse, inspect, and track status of corporate travel proposals.',
    descriptionAr: 'استعراض ومراجعة عروض الأسعار وحالاتها والمقترحات السياحية.',
    icon: 'FileText',
    path: '/portal/quotations',
    defaultEnabled: true,
  },
  {
    id: 'invoices',
    nameEn: 'Invoices & Billing',
    nameAr: 'الفواتير والمطالبات',
    descriptionEn:
      'Official tax invoices, itemized statements, payment terms, and printable bills.',
    descriptionAr: 'الفواتير الضريبية الرسمية، بنود المطالبات، شروط السداد، والطباعة.',
    icon: 'Receipt',
    path: '/portal/invoices',
    defaultEnabled: true,
  },
  {
    id: 'bookings',
    nameEn: 'Confirmed Bookings',
    nameAr: 'الحجوزات والرحلات',
    descriptionEn: 'Confirmed travel packages, itinerary reservations, and trip status.',
    descriptionAr: 'الحجوزات والرحلات المؤكدة وتفاصيل برامج السفر المعتمدة.',
    icon: 'Briefcase',
    path: '/portal/bookings',
    defaultEnabled: true,
  },
  {
    id: 'documents',
    nameEn: 'Documents & Contracts',
    nameAr: 'المستندات والعقود',
    descriptionEn: 'Corporate travel agreements, vouchers, policy files, and attachments.',
    descriptionAr: 'العقود السياحية، قسائم السفر، ملفات السياسات، والمستندات المرفقة.',
    icon: 'FolderOpen',
    path: '/portal/documents',
    defaultEnabled: true,
  },
  {
    id: 'account',
    nameEn: 'Company Profile & Security',
    nameAr: 'ملف الشركة والأمان',
    descriptionEn: 'Registered company data, account manager contact, and password management.',
    descriptionAr: 'بيانات الشركة المسجلة، معلومات مدير الحساب، وتغيير كلمة المرور.',
    icon: 'UserCheck',
    path: '/portal/account',
    defaultEnabled: true,
    isCore: true,
  },
];

export interface PortalMatrixCustomer {
  customerId: string;
  name: string;
  company: string;
  email: string | null;
  phone: string | null;
  portalEnabled: boolean;
  permissions: Record<string, boolean>;
  hasCustomOverrides: boolean;
}

export interface PortalPermissionMatrixResponse {
  modules: PortalModuleDefinition[];
  customers: PortalMatrixCustomer[];
}
