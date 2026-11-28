# Travneeds Design System

مرجع تصميم الـ CRM قبل إعادة بناء الموديولز. تاريخ الالتقاط 18 نوفمبر 2026.
القيم مستخرجة من نسخة المشروع المحلية، وتشمل التعديلات التي كانت موجودة قبل التنظيف.

## مصدر التصميم

افتارات `public/avatar-male.png` و`public/avatar-female.png` مستعادة من الأصول الأصلية. هي أصول تصميم مقصودة وليست بيانات تجريبية. الاختيار محفوظ في بيانات الحساب؛ لا يتم استنتاجه من الاسم. الهيدر والسايدبار يستخدمان الحلقة والعلامة الأصليتين لحساب الجلسة، وجدول المستخدمين يحتفظ بصورة دائرية صغيرة بحد رمادي. يحافظ User Management وLeads وCustomers وSuppliers على البانر الأزرق والكروت ذات الأيقونات الكبيرة والفلاتر والجداول وأسلوب النماذج الأصلية. القيم تأتي من API أو تظهر غير متاحة عندما ينقص مصدرها.

الهوية المرجعية هي واجهة Travneeds الحالية. عند نقل منطق من أي مشروع مصدر، نستخدم هذا المرجع والمكوّنات المشتركة لبناء الواجهة.

| الجزء | المصدر المستمر داخل المشروع |
| --- | --- |
| Shell | `src/components/layout/Layout.tsx` |
| Sidebar | `src/components/layout/Sidebar.tsx` |
| Header | `src/components/layout/Header.tsx` |
| Shared components | `src/components/ui/` |
| Global styles | `src/index.css` |
| Tailwind theme | `tailwind.config.js` |
| Fonts and document metadata | `index.html` |
| Language provider | `src/localization/LocaleProvider.tsx` |
| Direction helpers | `src/localization/direction.ts` |
| Formatting | `src/utils/format.ts` |
| Login | `src/modules/auth/LoginPage.tsx` |
| Dashboard | `src/modules/dashboard/Dashboard.tsx` |
| Account profile | `src/modules/account/ProfileModal.tsx` |
| Notifications | `src/modules/notifications/NotificationsPage.tsx` |
| Activity log | `src/modules/audit/ActivityLogModal.tsx` |
| User detail tabs | `src/modules/users/UserDetailsPage.tsx` |
| System audit trail | `src/modules/users/SystemLogsPage.tsx` |

النسخة المحلية المرجعية للموديولز السابقة في `Travneeds-CRM-old-modules/`. هذا المجلد مستبعد من Git. المواصفات التالية داخل الريبو حتى يظل التصميم متاحًا عند استخدام نسخة مستقلة منه.

## الألوان

| الاستخدام | Light | Dark |
| --- | --- | --- |
| خلفية مساحة العمل | `#F4F7FE` | `gray-950` = `#030712` |
| Sidebar / Card / Modal | `#FFFFFF` | `gray-900` = `#111827` |
| Primary / Page banner | `blue-600` = `#2563EB` | نفس اللون |
| Primary hover | `blue-700` = `#1D4ED8` | نفس اللون |
| Navigation active text | `blue-500` = `#3B82F6` | `blue-400` = `#60A5FA` |
| Navigation active background | `#EFF6FF` | `blue-600 / 20%` |
| Form field | `slate-50` = `#F8FAFC` | `gray-800` = `#1F2937` |
| Main text | `gray-900` = `#111827` | `#FFFFFF` |
| Secondary text | `gray-500` = `#6B7280` | `gray-400` = `#9CA3AF` |
| Label | `gray-700` = `#374151` | `gray-300` = `#D1D5DB` |
| Border | `gray-100` = `#F3F4F6` | `gray-800` = `#1F2937` |
| Focus ring | `blue-500` = `#3B82F6` | نفس اللون |
| Destructive | `red-600` = `#DC2626` | النص غالبًا `red-400` |
| Positive trend | `emerald-500` = `#10B981` | نفس اللون |
| Negative trend | `rose-500` = `#F43F5E` | نفس اللون |
| Verified avatar | `teal-600` = `#0D9488` | `teal-400` = `#2DD4BF` |

سلم الرمادي المخصص في Tailwind مطابق للقيم التالية.

| Token | Hex |
| --- | --- |
| gray-50 | `#F9FAFB` |
| gray-100 | `#F3F4F6` |
| gray-200 | `#E5E7EB` |
| gray-300 | `#D1D5DB` |
| gray-400 | `#9CA3AF` |
| gray-500 | `#6B7280` |
| gray-600 | `#4B5563` |
| gray-700 | `#374151` |
| gray-800 | `#1F2937` |
| gray-900 | `#111827` |

باقي مجموعات الألوان تستخدم Tailwind 3 القياسي. الـ Header سطح أبيض بشفافية 90% مع `backdrop-blur-md`. بطاقة المستخدم في السايدبار تستخدم تدرجًا من `#2563EB` إلى `#1D4ED8`.

## الخطوط

| الاستخدام | Font family | الأوزان المحملة |
| --- | --- | --- |
| النصوص والحقول والجداول | `Inter, sans-serif` | 400, 500, 600, 700, 800 |
| العناوين h1–h6 | `Outfit, sans-serif` | 400, 500, 600, 700, 800 |

الخطوط محملة من Google Fonts في `index.html`. النص العربي يستخدم الـ fallback المتاح في الجهاز لأن النسخة الأصلية لا تعرّف خطًا عربيًا منفصلًا. لذلك قد يختلف رسم الحروف العربية بين الأجهزة. هذه ملاحظة عن التصميم الملتقط، واختيار خط عربي موحد يمكن تنفيذه بقرار لاحق.

| العنصر | الحجم والوزن |
| --- | --- |
| Page title | 24px، ومن `sm` يصبح 30px، bold، tracking-tight |
| Card title | 18px، semibold |
| Main text / buttons | 14px، medium أو bold |
| Page description | 14px، blue-100، opacity 90% |
| Sidebar item | 13.5px، semibold |
| Sidebar child | 12.5px، medium |
| Sidebar group | 9px، bold، uppercase، tracking-widest |
| KPI value | 24px، bold |
| KPI label / table heading | 10px، bold، uppercase، tracking-widest |
| Status badge | 10px، bold |

العناوين تستخدم `font-display tracking-tight`. العربية في `StatusBadge` تستخدم `tracking-normal` وتستغني عن تحويل الأحرف إلى uppercase.

## المسافات والزوايا والظلال

الأساس وحدة 4px. المسافات الأكثر استخدامًا 4، 8، 12، 16، 20، 24، 32px.

| العنصر | القياس |
| --- | --- |
| Page vertical sections | `space-y-6` = 24px |
| Main content padding | 16px أفقيًا، 24px من `sm`، 8px رأسيًا |
| Card content | 24px |
| Card header | 24px أفقيًا × 20px رأسيًا |
| Page banner | 24px، ثم 32px من `sm` |
| Banner bottom margin | 32px |
| Control radius | `rounded-2xl` = 16px |
| Button radius | `rounded-xl` = 12px |
| Main card/banner/header/modal radius | `rounded-3xl` = 24px |
| Tab/menu small radius | 6px، 8px، 12px حسب النمط |
| Badge/avatar | `rounded-full` |
| Card shadow | `0 8px 30px rgb(0 0 0 / 0.04)` |
| Header shadow | `0 8px 30px rgb(0 0 0 / 0.06)` |
| Sidebar shadow | `8px 0 24px rgba(15,23,42,0.04)`، مع عكس X في RTL |
| Interactive KPI hover | `0 8px 32px -8px rgba(37,99,235,0.15)` |

## Layouts

### Application shell

`min-h-screen bg-[#F4F7FE] dark:bg-gray-950 overflow-x-clip`.
السايدبار ثابت على كامل الارتفاع. المساحة الرئيسية تتحرك بإضافة padding في جهة بداية اللغة.

| الحالة | عرض Sidebar | مساحة Main |
| --- | --- | --- |
| Desktop expanded | 256px | `ltr:lg:pl-64 rtl:lg:pr-64` |
| Desktop collapsed | 72px | `ltr:lg:pl-[72px] rtl:lg:pr-[72px]` |
| Mobile | drawer، 256px | بدون حجز عرض للسايدبار |

الـ drawer خارج الشاشة عند الإغلاق، يتحرك من اليسار في LTR ومن اليمين في RTL. الـ overlay رمادي بشفافية 50%. الـ Sidebar يستخدم `z-[120]`، والـ overlay الخاص به `z-[110]`. انتقالات العرض والتحريك 300ms.

### Sidebar

السطح أبيض أو gray-900. منطقة الشعار ارتفاعها 80px وpadding أفقي 24px. الشعار `/logo.png` بارتفاع 40px و`object-contain`.
Navigation container يستخدم `py-3 px-2.5` وتمريرًا رأسيًا مع إخفاء الـ scrollbar.

| العنصر | الشكل |
| --- | --- |
| Parent row | ارتفاع 44px، padding أفقي 16px، radius 16px |
| Icon | 18px، ومسافة 12px عن العنوان |
| Active row | `bg-[#eff6ff] text-[#3b82f6] dark:bg-blue-600/20 dark:text-blue-400` |
| Inactive row | gray-500، hover gray-50، dark hover gray-800/50 |
| Submenu | إزاحة 36px، خط بداية gray-100 أو gray-800 |
| Child row | ارتفاع 36px، radius 12px، active blue-50/50 |
| Collapsed tooltip | gray-900، نص أبيض 12px، يظهر على hover خارج السايدبار |
| User footer | تدرج أزرق، radius 24px، shadow-blue-500/20 |

المجموعات الجديدة تجمع Leads وCustomers وSuppliers تحت CRM، مع Finance وUser Management وSettings. أسماء وروابط الموديولز قابلة للتطوير مع الحفاظ على هذه القياسات.

### Header

`sticky top-4 z-[100] mx-4 sm:mx-6 mb-6 rounded-3xl`، padding أفقي 16px ورأسي 8px ثم 10px من `sm`.
البحث سطح slate-50 أو gray-800 مع radius 16px وأيقونة Search 20px. يظهر البحث المباشر من `md`، ويظهر زر البحث والمربع المنبثق على الهاتف.
مبدّل اللغة شرائح داخل سطح slate-100/80، الخيار المختار أبيض أو gray-900 مع shadow-sm وscale-105. على الهاتف مبدّل E/ع بقياس 60×34px ومؤشر 26px. يظهر ترحيب المستخدم من `xl`.
القائمة الشخصية بعرض 256px على الشاشات الأكبر، وعلى الهاتف تستخدم `fixed top-20 inset-x-4`. قوائم الإشعارات كانت بعرض 384px. محاذاة هذه القوائم ناحية نهاية اللغة.

### Standard module page

```tsx
<div className="page-container">
  <PageHeader title={title} description={description} actions={actions} />
  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
    {/* StatCard instances when backed by module data */}
  </div>
  <Card>
    <CardHeader><CardTitle>{sectionTitle}</CardTitle></CardHeader>
    <CardContent>{content}</CardContent>
  </Card>
</div>
```

### Page banner

المرجع `PageHeader`. سطح أزرق `#2563EB`، نص أبيض، radius 24px، shadow-lg مع blue-500/20. على الهاتف العناصر عمودية، ومن `sm` تصبح أفقية. العنوان والشرح في كتلة، والإجراءات في كتلة مستقلة بـ gap 8px ثم 12px.
أزرار البانر غالبًا بيضاء مع نص blue-600، أو شفافة بحد أبيض منخفض الشفافية. داخل `.banner-actions` وتحت 640px تتحول الأزرار إلى 36×36px وتُخفى نصوصها بصريًا، والأيقونات 18px. يلزم اسم مفهوم للزر عند إخفاء نصه.
النسخة الأصلية تضيف `sm:flex-row-reverse` في RTL إلى PageHeader وتعكس مجموعة الإجراءات. هذا السلوك محفوظ في المكوّن المشترك.

### List / detail / form layouts

صفحات القوائم تستخدم PageHeader ثم مؤشرات ثم كارت فلاتر أو كارت جدول. التفاصيل تستخدم بطاقة تعريف وتابات ومحتوى التاب. النماذج تستخدم بطاقة بفواصل `space-y-6` وحقول تتدرج من عمود واحد إلى عمودين حسب العرض. Footer النموذج يجمع الإلغاء والحفظ. وصف الحقل ورسالة الخطأ أسفل الحقل.

## المكوّنات

### Cards

`Card` سطح أبيض أو gray-900 بدون border، radius 24px، وظل 4%. `CardHeader` بحد سفلي gray-100 أو gray-800. `CardContent` padding 24px. `CardTitle` بحجم 18px.
يوجد أيضًا النمط القديم `.card-premium` بحد gray-100، radius 12px، shadow-sm، وhover يرفع العنصر 2px ويضيف حد blue-500/30 وshadow-md. المكوّن `Card` هو نمط الكارت الرئيسي الحالي.

### StatCard

Props تشمل `label`, `value`, `icon`, `trend`, `trendType`, `iconColor`, `iconBg`, `onClick`, `isActive`.
Padding 20px. أيقونة العلامة المائية 96px ثم 112px من `sm`، خارج الركن السفلي بمقدار 16px، opacity 10% أو 20% في dark. تتحرك وتكبر إلى 125% عند hover. تنعكس جهة الأيقونة في العربية. الحالة المختارة `ring-2 ring-blue-500`. الكارت القابل للنقر يرتفع 4px، والكارت العادي 2px عند hover. `iconBg` موجود في API الأصلي لكنه لا يرسم خلفية مستقلة حاليًا.

### Buttons

`inline-flex items-center justify-center gap-2 rounded-xl font-bold`، انتقال 300ms، hover يرفع 2px ويضيف shadow-md، focus ring بعرض 2px وoffset 2px.

| Variant | Default | Hover / focus |
| --- | --- | --- |
| primary | blue-600، text-white | blue-700، ring-blue-500 |
| secondary | gray-600، text-white | gray-700، ring-gray-500 |
| outline | أبيض، border-gray-300، text-gray-700 | gray-50، ring-blue-500 |
| ghost | text-gray-700 | gray-100، ring-gray-500 |
| danger | red-600، text-white | red-700، ring-red-500 |

| Size | Padding | Text |
| --- | --- | --- |
| sm | 12×6px | 14px |
| md | 16×8px | 14px |
| lg | 24×12px | 16px |

Disabled أو loading يضيفان opacity 50% وcursor-not-allowed ويعطّلان الزر. loading يظهر spinner 16px. `.ui-button` يستخدم `min-inline-size: max-content` ويعكس ترتيب الأيقونة والنص في RTL. ألوان dark للـ outline والـ ghost تحتاج className من المستدعي في النسخة الأصلية.

### Inputs and Select

ارتفاع 48px، radius 16px، border-0، padding أفقي 16px، shadow-sm. Light slate-50، Dark gray-800. النص medium gray-900/white، والـ placeholder gray-400/gray-500. Focus ring-blue-500 بعرض 2px، والانتقال 200ms.
Label 14px medium، ورسالة الخطأ 14px red-600 أو red-400. المسافة بين العناصر 4px. Error يغيّر focus إلى الأحمر، ويضيف border-red-500 مع بقاء عرض الحد الأصلي صفرًا.
`Input` يجعل email/url/tel/number/date/datetime-local/time بقيم LTR مع عزل bidi. النص العادي يتبع اللغة. `Select` يتبع اتجاه الصفحة ويستخدم native browser arrow.
ربط label بالحقل عبر id/htmlFor وخصائص aria الخاصة بالأخطاء نقطة تحسين مستقبلية للمكوّنات الأصلية.

### Tabs

المشروع السابق يحتوي أكثر من نمط تاب. نختار النمط وفق مساحة الصفحة مع الحفاظ على الوضوح في الحالتين.

| النمط | Container | Inactive | Active |
| --- | --- | --- | --- |
| Supplier detail tabs | flex، overflow-x-auto، gap-2 | `shrink-0 rounded-md px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50` | `bg-blue-50 text-blue-700` |
| Header segmented language | `rounded-2xl bg-slate-100/80 p-1.5 dark:bg-gray-800` | gray-500، hover white/50 | `rounded-xl bg-white text-blue-600 shadow-sm dark:bg-gray-900 dark:text-blue-400 scale-105` |
| Notification filter pills | flex gap-2 | `rounded-full px-3 py-1.5 text-[13px] font-semibold text-gray-600` | `bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400` |

الـ tab row يمرر أفقيًا على الشاشات الصغيرة. يحتفظ النص العربي باتجاهه، مع محاذاة المحتوى إلى start. عند إنشاء مكوّن tabs عام نضيف tablist/tab/tabpanel والتنقل بلوحة المفاتيح. هذه الخصائص لم تكن موحّدة في الشاشات الأصلية.

### Tables

`.table-container` يستخدم overflow-x-auto، radius 12px، border gray-100/gray-800، خلفية white/gray-900، shadow-sm. `.table-premium` بعرض كامل، نص 14px، محاذاة يسار في LTR ويمين في RTL.
الرأس gray-50 أو gray-800/50، نص 10px bold gray-500، uppercase وtracking-widest في الإنجليزية، tracking-normal في العربية. الخلايا padding 24×16px، وحد علوي gray-100/gray-800. Hover gray-50 أو gray-800/50. النص الطويل داخل خلية قد يستخدم truncate، مع منع كسر أرقام المرجع والمبالغ.

### TableActionsDropdown

زر MoreHorizontal وقائمة عبر portal إلى body. القائمة تتموضع وفق حدود الشاشة والاتجاه ويمكن فتحها لأعلى عند نقص المساحة. تُغلق بالنقر خارجها أو scroll/resize، مع استثناء تمرير القائمة نفسها. Props تشمل actions بأيقونة وعنوان وonClick وvariant default/danger وhidden. انقل إجراءات كل موديول إلى هذا المكوّن بدل تكرار القوائم.

### Pagination & usePagination

مكوّن ترقيم الصفحات المشترك `Pagination` تحت `src/components/ui/Pagination.tsx` وهوك الترقيم `usePagination` تحت `src/hooks/usePagination.ts`:
- **التصميم والهوية:** الزر النشط يتبع اللون الأساسي للنظام `bg-blue-600 text-white font-bold rounded-xl shadow-sm shadow-blue-500/20` في الوضعين الفاتح والداكن، والأزرار غير النشطة وأزرار السابق والتالي تستخدم `rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-blue-500 hover:text-blue-600`.
- **عرض العداد:** عند الصفر يعرض النص النظيف `عرض 0 من 0` / `Showing 0 of 0`، وعند وجود عناصر يعرض النطاق الفعلي `Showing from-to of total`.
- **الدمج مع الجداول (Card Footer):** خيار `cardFooter: true` يدمج شريط الترقيم بسلاسة كذيل للجدول داخل كارت الجدول مباشرة (`px-6 py-4 border-t border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 rounded-b-3xl`) دون ترك فراغ أو خطوط منفصلة طافية في خلفية الصفحة.
- **تغطية الجداول:** مدمج في كافة جداول الـ CRM (العملاء، العملاء المحتملين، الموردين)، وجداول إدارة المستخدمين والدعوات والصلاحيات (`UsersPage`, `InvitationsPage`, `RolesPage`)، ومصفوفة صلاحيات البوابة (`PortalPermissionMatrixView`)، وجداول بوابة عملاء الشركات (عروض الأسعار، الفواتير، الحجوزات، والمستندات).

### StatusBadge

`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold` مع عزل bidi.

| Variant | Light background / text | Dark background / text |
| --- | --- | --- |
| blue | blue-100 / blue-700 | blue-900/30 / blue-400 |
| emerald | emerald-100 / emerald-700 | emerald-900/30 / emerald-400 |
| amber | amber-100 / amber-700 | amber-900/30 / amber-400 |
| rose | rose-100 / rose-700 | rose-900/30 / rose-400 |
| purple | purple-100 / purple-700 | purple-900/30 / purple-400 |
| indigo | indigo-100 / indigo-700 | indigo-900/30 / indigo-400 |
| gray | gray-100 / gray-700 | gray-800 / gray-400 |

النمط `.badge-standard` القديم يستخدم padding أفقي 10px. أسماء الحالات تأتي من لغة التطبيق.

### Modals and confirmation

`Modal` يستخدم portal، overlay أسود 50%، z-index 200، padding خارجي 16px، سطح white/gray-900 radius 24px shadow-2xl. أقصى ارتفاع 90vh ومحتوى قابل للتمرير. Header وcontent padding 24px، title 18px semibold، close icon 24px.

| Size | Maximum width |
| --- | --- |
| sm | 448px |
| md | 512px |
| lg | 672px |
| xl | 896px |

`ConfirmationModal` بعرض 448px وradius 16px وpadding 24px. Overlay أسود 60% مع blur. أيقونة الحالة 24px داخل مربع 48px radius 12px. العنوان 20px bold، الوصف 14px medium. variants danger/red، warning/orange، success/green، info/blue. مسافة الإجراءات العلوية 32px وgap 12px. الحالة isLoading تتصل بزر التأكيد.
المكوّنات الأصلية تغلق عبر overlay وزر الإغلاق. Focus trap وEscape وdialog semantics ليست مكتملة في النسخة الملتقطة.

### Avatars, toasts and scrollbars

`UserAvatar` صورة دائرية object-cover، ring-teal-600 بعرض 2px وoffset 2px، وdark teal-400. المقاس الافتراضي 40×40px، والهيدر 32×32px، والسايدبار المطوي 28×28px. علامة verified بحجم 40% وبحد أدنى 14px، وأيقونة Check بيضاء. موضع علامة التوثيق ثابت bottom-right في الأصل.
`ToastContainer` أعلى نهاية الصفحة، 16px من الحافتين، z-index 100، gap 8px. الأنواع success/error/warning/info، مع إغلاق وإزالة تلقائية عبر الـ toast hooks. الموضع يمين في LTR ويسار في RTL.
أثناء تجهيز القاعدة الجديدة تم توصيل الرسائل بنفس حالة ToastProvider، وتصحيح ترتيب تعريف معالج الإغلاق. الطبقة الحالية للرسائل 210 حتى تظهر فوق Modal العام ذي الطبقة 200.

نماذج الحفظ تعرض توست نجاح بعد رد السيرفر، ويظل التوست ظاهرًا عند إغلاق النموذج أو الانتقال إلى السجل المحفوظ. تظل أخطاء الحفظ في النموذج لتوضيح سبب الفشل.

أزرار تصدير CSV تعرض توست نجاح مترجم باسم الملف أسفل منتصف الشاشة لمدة تسع ثوانٍ، بعيدًا عن لوحة التنزيلات في المتصفح. تعرض الرسالة بدء التنزيل لأن حفظ الملف يديره المتصفح.
Scrollbars بعرض وارتفاع 6px، thumb gray-200/gray-700، hover gray-300/gray-600، radius full، track شفاف. `.scrollbar-hide` يخفي الشريط ويحتفظ بالتمرير.

## العربية RTL والإنجليزية LTR

`LocaleProvider` يدعم `en` و`ar`. الافتراضي en. يحفظ الاختيار في `travneeds-locale` داخل localStorage، ويضبط lang وdir وclasses `locale-en/locale-ar` و`dir-ltr/dir-rtl` على html. الرسائل في `src/localization/messages/`. fallback هو الإنجليزية ثم المفتاح.
التحويل يوقف animations/transitions مؤقتًا 100ms عبر `no-transitions` لمنع تحريك التخطيط أثناء عكس الاتجاه.

| Concern | LTR | RTL |
| --- | --- | --- |
| Sidebar position | left | right |
| Main reserved padding | left | right |
| Text | start/left | start/right |
| Submenu separator | border-left | border-right |
| Dropdown anchor | right | left |
| Toast anchor | right | left |
| Forward/back icons | original | directional flip |
| Email/phone/URL/ID | isolated LTR | isolated LTR |
| Numeric/date fields | LTR | LTR |

نستخدم `pickDirectionalValue`, `logical-start`, `logical-end`, `bidi-isolate`, `ltr-value`, `rtl-flip` كما هي في helpers والـ CSS. الأيقونات الاتجاهية مثل الأسهم تُعكس، وأيقونات المستخدم والإعدادات لا تحتاج عكسًا.
`formatDate` و`formatDateTime` يستخدمان en-US/ar-EG. النسخة الأصلية من `formatCurrency` تُرجع صيغة Western مسبوقة بـ US$ في الوضع العربي حتى عند تمرير عملة مختلفة. هذا قيد موجود يلزم معالجته أثناء بناء Settings والعملات. ملف التصميم يوثّق السلوك الحالي.

## Responsive and motion

| Breakpoint | Min width | الاستخدام |
| --- | --- | --- |
| base | 0 | عمود واحد، drawer، بحث الهاتف |
| sm | 640px | padding 24px، بانر أفقي، قوائم anchored |
| md | 768px | بحث الهيدر الكامل، لغة segmented |
| lg | 1024px | Sidebar ثابت، إمكانية collapse |
| xl | 1280px | ترحيب الهيدر، شبكات أعرض |
| 2xl | 1536px | Tailwind الافتراضي |

`.page-container` يطبق fade-in 500ms ease-in-out. الواجهة تستخدم transitions 200–300ms، watermark 500ms. لا نكرر عناصر مؤشرات أو badges بلا بيانات فعلية.

## Login

Login يحتفظ بتصميمه الحالي بما فيه DotMap canvas، لون النقاط rgba(37,99,235,opacity)، وFramer Motion، وحالات إظهار كلمة المرور والتحقق من الحقول ورسائل الدخول. التحقق الحالي يستخدم جلسات السيرفر وحسابات MySQL الحقيقية.

## تنظيم الـ tokens للتطوير القادم

القيم السابقة هي مرجع الشكل. عند إضافة تخصيص الألوان في Settings، يُطبّق الربط على ثلاث طبقات ثم تُوصَل المكوّنات بهذه المتغيرات.

```css
:root {
  /* Primitive */
  --blue-600: #2563eb;
  --blue-700: #1d4ed8;
  --white: #ffffff;
  --gray-900: #111827;
  --workspace-light: #f4f7fe;
  --radius-24: 24px;
  --space-24: 24px;

  /* Semantic */
  --color-primary: var(--blue-600);
  --color-primary-hover: var(--blue-700);
  --color-surface: var(--white);
  --color-workspace: var(--workspace-light);
  --color-text: var(--gray-900);

  /* Component */
  --card-background: var(--color-surface);
  --card-radius: var(--radius-24);
  --card-padding: var(--space-24);
  --page-banner-background: var(--color-primary);
}

.dark {
  --color-surface: var(--gray-900);
  --color-workspace: #030712;
  --color-text: var(--white);
}
```

هذا مثال للربط المستقبلي. النسخة الحالية تستخدم Tailwind والقيم الثابتة المبينة في هذا المستند. Settings القادمة تشمل ألوان المشروع واللوجو وfavicon واسم المشروع والعملات والتحويل بينها.

## مراجعة أي موديول منقول

- استخدام Shell وPageHeader وCard وButton والحقول المشتركة.
- فحص الاتجاهين en/ar، مع أرقام ومبالغ وبريد إلكتروني داخل نص عربي.
- فحص Light/Dark، والسايدبار expanded/collapsed/mobile.
- فحص عرض 375px و768px و1024px و1440px، وتمرير الجداول والتابات.
- التأكد من أسماء الأزرار، والحالة النشطة للتابات، وloading/error/empty/disabled حسب البيانات.
- مقارنة القيم والقياسات بالجدوال السابقة، وفصل منطق المصدر عن تصميم صفحاته أثناء الدمج.

هذا المرجع مستخرج من الكود. التحقق البصري في المتصفح يُسجّل بشكل مستقل عن استخراج المواصفات.

## تحديث مرحلة الأساس المتصل بقاعدة البيانات

- صفحة Login موجودة في src/modules/auth/، وقد أزيلت Landing بطلب المالك.
- الألوان الزرقاء الحالية تستخدم متغيرات --brand-50 إلى --brand-950، مع نفس قيم الأزرق الأصلية افتراضيًا. BrandingProvider يحدّث الاسم واللون واللوجو وfavicon من API الإعدادات. تخصيص اللون متصل بمعظم درجات اللون الأساسية في المكوّنات المشتركة. الرسومات الزخرفية القديمة قد تحتفظ بقيمها الثابتة.
- صفحة Settings تعرض تابات هوية المشروع والعملات والتفعيل. التابات تدعم الأسهم مع مراعاة RTL وHome وEnd. الحفظ متصل بقاعدة البيانات ويحمي من الكتابة فوق تعديل جلسة أخرى.
- أيقونة القلم في كل صف من جدول أسعار الصرف تفتح السعر والمصدر وتاريخ السريان في نموذج التعديل وتنقل التركيز إلى حقل السعر. بعد الحفظ يتحدث الجدول ويظهر إشعار نجاح.
- تبويب هوية المشروع يعرض معاينة الشعار وأيقونة الموقع قبل كل حقل مسار. تتحدث المعاينة مع تعديل المسار أو نجاح الرفع. زر الحفظ يطبّق الهوية على المشروع.
- حقول اللوجو وfavicon تقبل مسارات ملفات محلية موجودة داخل public. رفع الصور وإدارتها كميديا مؤجل.
- Modal العام أصبح يملك role=dialog وaria-modal وعنوانًا مرتبطًا، مع حبس Tab وإغلاق Escape واستعادة التركيز.
- Input يربط label بالـ id ويوضح aria-invalid وaria-describedby عند الخطأ.
- UserAvatar يعرض رمز مستخدم عامًا حتى تُربط صورة فعلية، وعلامة verified متوقفة افتراضيًا.
- البروفايل يعرض الاسم والبريد والدور وتاريخ الحساب الحقيقيين. سجل النشاط يأتي من أحداث الحساب في API.
- تنسيق العملة يستخدم رمز العملة المطلوب فعليًا في الاتجاهين، والتواريخ القادمة من قاعدة البيانات تُعامل كـ UTC.
- التفعيل ظاهر بحالة غير مفعّل وخيارات شهري/سنوي وحقل سيريال معطّل لحين بناء آلية التحقق.

الجداول السابقة توثّق نقطة التقاط التصميم الأصلية. ملاحظات هذا القسم تصف التغييرات المقصودة في الأساس الحالي. فحص المتصفح النهائي يتم بعد إنشاء حساب أدمن حقيقي ويُسجّل في ملف QA.

## استعادة تصميم تسجيل الدخول

تمت استعادة التصميم من `Travneeds-CRM-old-modules/src/components/auth/LoginPage.tsx` في 18 نوفمبر 2026. الصفحة الحالية تعيد الخلفية المتدرجة والكارت الأصلي بعرض max-w-5xl، وارتفاع لوحة الخريطة 700px على desktop، وDotLottie على desktop والموبايل، والحقول وزر الدخول الدائريين وتأثيراتهما والفوتر الأصلي. الربط بالدخول الحقيقي مستمر.

أزيل زر ملء البيانات التجريبية مع الإبقاء على باقي تركيب صفحة الدخول الأصلي. زر Google يوضح أن التكامل غير مجهّز، واستعادة كلمة المرور توجّه للتواصل مع مسؤول النظام. الترجمة واتجاه RTL مستخدمان مع الحفاظ على تركيب التصميم الأصلي. أي تعديل في تصميم شاشة قائمة يحتاج طلبًا صريحًا من المالك.

## استعادة واجهات الحساب والداشبورد

- Dashboard على / يحتفظ بالبانر والإجراءات السريعة وشبكة الكروت الستة وكارت الرسم بعرض 2/3 وكارت التوزيع بعرض 1/3 وصف التذكيرات والنشاط. يعرض النشاط أحدث الرسائل الواردة من Inbox ويفتح المحادثة عند اختيار الرسالة. تعرض الكفاءة نسبة الحجوزات المؤكدة والمكتملة من الحجوزات غير الملغاة. يعرض الرسم الكوتيشنات والحجوزات حسب الفترة المختارة مع قائمة نصية لقارئات الشاشة. تظهر قيمة الحجوزات المؤكدة والمكتملة للأدمن مجمعة حسب العملة.
- البروفايل مستقل في قائمة الحساب. يعيد نافذة max-w-2xl بخلفية white/dark gray-800 وزوايا rounded-lg وفواصل gray-200/700 وصورة حساب دائرية 80px وحقول عمودين وزري التعديل والحفظ. الصورة تظهر رمز مستخدم حتى توجد صورة فعلية، والحقول تعرض بيانات الحساب المخزّنة.
- الإشعارات على /notifications تعيد البانر والكارت وتابات الكل وغير المقروء وصفوف الرسائل والحالة الفارغة الأصلية. الصفحة وقائمة الجرس تقرآن نفس البيانات، والقراءة والحذف محفوظان لكل صاحب حساب.
- سجل النشاط يعيد نافذة max-w-4xl وقائمة السجلات بالكروت الرمادية والأيقونات والشارات وفلاتر البحث والنوع والفترة. متاح كذلك على /activity من رابط الداشبورد.
- أزيلت صفحة Landing ومراجعها من التنقل. إزالة الداتا التجريبية لا تعني حذف تصميم الصفحة أو استبداله، وأي إعادة تصميم تتطلب طلبًا صريحًا من المالك.

## Restored Finance screens

Financial Controls retains the archived blue heading, five rounded metric cards with watermark icons, search/status/agent/supplier filters and seven-column booking table. Reports retain tabbed overview/profit/agent views and existing chart primitives. Invoice/payment entry and booking details reuse the original white cards, controls and action styles. Arabic RTL, English LTR and light/dark tokens apply throughout. Missing source data displays an explicit connection notice and unavailable metrics; never restore demo values or decorative percentage changes.

## Itemized invoice document

The owner explicitly requests a professional invoice document rather than the previous summary card. Preserve the application shell/banner/forms. The standalone invoice uses white paper in either appearance, a thin blue top rule, company logo/name/contact block, prominent invoice title/number, bill-to details, date/reference metadata, numbered description/quantity/unit-price/amount rows, discount/tax/grand-total breakdown and payment terms/notes. RTL mirrors metadata and numeric alignment; currency values use bidi isolation. Tables scroll within the paper on phones. Print CSS targets A4 with 14mm margins, repeated table headings and row break protection. Browser-generated headers/footers remain controlled by its print dialog.

## Travel and communications screens

Quotation and Booking directories use the existing blue PageHeader, StatCard, responsive filter blocks and premium tables. The quotation editor keeps separate content-language tabs and uses localized inputs and rich text controls inside the existing application shell. Hotel and room cards follow the same field spacing. Inbox uses the same cards and controls for channel/status filters and its conversation layout. Emails uses the standard status badges and table.

The quotation translation button sits alongside the content-language buttons above the builder. Settings controls its visibility. The review dialog allows suggestions to be edited before applying them to the draft.

The Customer File uses the existing module banner, KPI cards, profile card, section navigation and responsive data tables. Payment and invoice sections follow Finance permissions. The timeline opens first and linked records use the original module routes.

Activation uses status and plan badges, a copyable first-issue code, a masked saved code, and a four-part countdown beside the code. Manage License links to the external panel.

The quotation builder uses a compact, connected vertical timeline with a viewport-bounded sticky rail on desktop. The count represents the current position in the workflow. Mobile exposes the sequence through an expandable current-step control. Hotel ratings use five star controls with a clear action. Settings displays its sections in a vertical side panel on desktop. The rich-text surface groups accessible icon controls by block style, emphasis, lists, links, alignment and editing history. The link field opens on demand. Editor direction follows the selected content language independently of the interface language.

The client-facing quotation keeps a travel presentation layout with a hero, media gallery, trip facts, itinerary, hotels, inclusions, pricing and terms. Its responsive and A4 presentation are generated from the same saved revision. The page and PDF set their own language and direction, with an embedded Arabic typeface for document rendering.

## Catalogue

يعرض الـ Sidebar عنوان Catalogue بنفس تنسيق عناوين المجموعات، ويستخدم القوائم المطوية لأنواع الرحلات والإقامة. تستخدم الجداول قائمة الإجراءات المشتركة، وتستخدم صفحات الإضافة والتفاصيل زر الرجوع المدمج في PageHeader للعودة إلى القائمة المرتبطة.

### Saved destinations in the quotation editor

In Basic & Customer, Saved destinations spans the two-column grid and uses the shared searchable select. The separate Add new button sits beside it on wider screens and stacks below it on small screens. The popup uses the shared modal and the Catalogue destination form.

Quotation status badges and status KPI icons share these color families: Draft gray, Ready blue, Shared purple, Accepted teal, Booked green, Expired orange, and Declined red. The status label follows the UI language.
