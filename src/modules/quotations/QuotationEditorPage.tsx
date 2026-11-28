import type { CatalogueEntry } from '../../../shared/catalogue/catalogue.contracts';
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Save,
  Eye,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  X,
} from 'lucide-react';
import type {
  QuotationContent,
  QuotationDocument,
  QuotationOptions,
} from '../../../shared/quotations/quotation.contracts';
import { blankQuotation } from '../../../shared/quotations/quotation.contracts';
import { quotationSaveInput } from '../../../shared/quotations/quotation.validation';
import { calculateQuotation } from '../../../shared/quotations/quotation-pricing';
import { formatFinanceMoney } from '../../../shared/finance/money';
import { useApiResource } from '../../lib/http/useApiResource';
import { apiRequest, ApiError } from '../../lib/http/api';
import { useAuth } from '../auth/useAuth';
import { useToastContext } from '../../hooks/useToastContext';
import { Button } from '../../components/ui/Button';
import { PageHeader } from '../../components/ui/PageHeader';
import { DataState } from '../../components/ui/DataState';
import { QuotationBasicTab } from './QuotationBasicTab';
import { QuotationPricingTab } from './QuotationPricingTab';
import { QuotationHotelsTab } from './QuotationHotelsTab';
import {
  QuotationOverviewTab,
  QuotationHighlightsTab,
  QuotationItineraryTab,
  QuotationInclusionsTab,
} from './QuotationNarrativeTabs';
import { QuotationAddOnsTab, QuotationDatePricesTab } from './QuotationCommercialTabs';
import { QuotationMediaTab, QuotationMapTab } from './QuotationMediaTabs';
import { QuotationFrame } from './QuotationFrame';
import { QuotationTranslation } from './QuotationTranslation';
import { QuotationTimeline } from './QuotationTimeline';
import { useQuotationText } from './quotation.labels';
import type { QuotationTabProps } from './quotation-editor.types';

const steps = [
  'basic',
  'pricing',
  'addons',
  'overview',
  'highlights',
  'itinerary',
  'hotels',
  'inclusions',
  'dates',
  'media',
  'map',
  'review',
] as const;
type Step = (typeof steps)[number];
const components: Partial<Record<Step, (props: QuotationTabProps) => React.ReactNode>> = {
  pricing: QuotationPricingTab,
  addons: QuotationAddOnsTab,
  overview: QuotationOverviewTab,
  highlights: QuotationHighlightsTab,
  itinerary: QuotationItineraryTab,
  hotels: QuotationHotelsTab,
  inclusions: QuotationInclusionsTab,
  dates: QuotationDatePricesTab,
  media: QuotationMediaTab,
  map: QuotationMapTab,
};

export function QuotationEditorPage() {
  const { id } = useParams();
  const options = useApiResource<QuotationOptions>('/quotations/options');
  const resource = useApiResource<QuotationDocument>(id ? `/quotations/${id}` : null);
  if (options.loading || resource.loading || options.error || resource.error)
    return (
      <>
        <DataState {...options} retry={options.reload} />
        <DataState {...resource} retry={resource.reload} />
      </>
    );
  if (!options.data) return null;
  return (
    <QuotationEditor
      key={id ?? 'new'}
      options={options.data}
      initial={resource.data ?? undefined}
    />
  );
}

function validateStep(
  currentStep: Step,
  content: QuotationContent,
  _customerId: string,
  text: (en: string, ar: string) => string,
): string | null {
  switch (currentStep) {
    case 'basic': {
      if (!content.title.en.trim() && !content.title.ar.trim()) {
        return text(
          'Please enter a quotation title before proceeding.',
          'لازم تدخل عنوان الكوتيشن الأول عشان تقدر تعدي للخطوة اللي بعدها.',
        );
      }
      return null;
    }

    case 'pricing': {
      if (!content.pricing.currency) {
        return text(
          'Please select a currency before proceeding.',
          'لازم تختار عملة الكوتيشن الأول عشان تقدر تعدي للخطوة اللي بعدها.',
        );
      }
      return null;
    }

    case 'hotels': {
      if (content.hotels.some((stay) => !stay.name.en.trim() && !stay.name.ar.trim())) {
        return text(
          'Please enter a name for added hotels or remove empty ones.',
          'لازم تكتب اسم لكل الفنادق المضافة أو تمسح الفاضي منها.',
        );
      }
      return null;
    }

    default:
      return null;
  }
}

interface QuotationDraftBackup {
  content: QuotationContent;
  customerId: string;
  step: Step;
  language: 'en' | 'ar';
  updatedAt: number;
}

function QuotationEditor({
  options,
  initial,
}: {
  options: QuotationOptions;
  initial?: QuotationDocument;
}) {
  const { text, label, isRTL } = useQuotationText();
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const { csrfToken } = useAuth();
  const toast = useToastContext();
  const translation = useApiResource<{ available: boolean }>('/content-translation/status');

  const storageKey = initial
    ? `travneeds_quotation_draft_${initial.id}`
    : 'travneeds_quotation_draft_new';

  const [savedDraft] = useState<QuotationDraftBackup | null>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<QuotationDraftBackup>;
      if (!parsed || typeof parsed !== 'object' || !parsed.content) return null;

      // Discard drafts older than 7 days
      if (parsed.updatedAt && Date.now() - parsed.updatedAt > 7 * 24 * 60 * 60 * 1000) {
        localStorage.removeItem(storageKey);
        return null;
      }

      // If editing an existing quotation, ensure local draft is newer than the saved record
      if (initial?.updatedAt && parsed.updatedAt) {
        const initialTime = new Date(initial.updatedAt).getTime();
        if (parsed.updatedAt < initialTime) {
          localStorage.removeItem(storageKey);
          return null;
        }
      }
      return parsed as QuotationDraftBackup;
    } catch {
      return null;
    }
  });

  const [hasRestoredDraft, setHasRestoredDraft] = useState(() => !!savedDraft);
  const [content, updateContent] = useState<QuotationContent>(() => {
    const base = initial?.content ?? blankQuotation(options.baseCurrency || 'USD');
    if (savedDraft?.content) {
      const merged = { ...base, ...savedDraft.content };
      if (!merged.pricing?.currency) {
        merged.pricing = {
          ...merged.pricing,
          currency: options.baseCurrency || 'USD',
        };
      }
      return merged;
    }
    return base;
  });
  const [customerId, setCustomerId] = useState<string>(() => {
    if (savedDraft?.customerId !== undefined) {
      return savedDraft.customerId;
    }
    return initial?.customerId ?? query.get('customerId') ?? '';
  });
  const [saved, setSaved] = useState(initial);
  const [dirty, setDirty] = useState(() => !!savedDraft);
  const [step, setStep] = useState<Step>(() => {
    if (savedDraft?.step && (steps as readonly string[]).includes(savedDraft.step)) {
      return savedDraft.step as Step;
    }
    return 'basic';
  });
  const [language, setLanguage] = useState<'en' | 'ar'>(() => {
    if (savedDraft?.language === 'en' || savedDraft?.language === 'ar') {
      return savedDraft.language;
    }
    return 'en';
  });
  const [busy, setBusy] = useState(false);
  const [uploads, setUploads] = useState(0);
  const [translating, setTranslating] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [preview, setPreview] = useState<string | null>(null);
  const requestKey = useRef(crypto.randomUUID());
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const focusStep = useRef(false);
  const stepIndex = steps.indexOf(step);
  useEffect(() => {
    if (!focusStep.current || !stepHeading.current) return;
    focusStep.current = false;
    stepHeading.current.focus({ preventScroll: true });
    stepHeading.current.scrollIntoView({ block: 'nearest' });
  }, [step, preview]);
  function goToStep(next: Step) {
    if (next !== step || preview) focusStep.current = true;
    setStep(next);
    setPreview(null);
  }
  function handlePrevious() {
    if (locked || stepIndex === 0) return;
    setFeedback('');
    goToStep(steps[stepIndex - 1]);
  }
  function handleNext() {
    if (locked) return;
    if (step === 'review') {
      void save(true);
      return;
    }
    const error = validateStep(step, content, customerId, text);
    if (error) {
      setFeedback(error);
      toast.error(error);
      stepHeading.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }
    setFeedback('');
    goToStep(steps[stepIndex + 1]);
  }
  function handleTimelineSelect(targetStep: Step) {
    if (locked) return;
    const targetIndex = steps.indexOf(targetStep);
    if (targetIndex <= stepIndex) {
      setFeedback('');
      goToStep(targetStep);
      return;
    }
    for (let i = stepIndex; i < targetIndex; i++) {
      const error = validateStep(steps[i], content, customerId, text);
      if (error) {
        setFeedback(error);
        toast.error(error);
        if (i !== stepIndex) {
          goToStep(steps[i]);
        } else {
          stepHeading.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        return;
      }
    }
    setFeedback('');
    goToStep(targetStep);
  }
  const setContent: Dispatch<SetStateAction<QuotationContent>> = (value) => {
    updateContent(value);
    setDirty(true);
    setPreview(null);
  };
  function discardDraft() {
    try {
      localStorage.removeItem(storageKey);
    } catch {
      /* ignore storage error */
    }
    updateContent(initial?.content ?? blankQuotation(options.baseCurrency));
    setCustomerId(initial?.customerId ?? query.get('customerId') ?? '');
    setStep('basic');
    setDirty(false);
    setHasRestoredDraft(false);
    toast.info(text('Draft discarded.', 'تم تجاهل المسودة والبدء من جديد.'));
  }
  useEffect(() => {
    if (!dirty) return;
    const saveToStorage = () => {
      try {
        localStorage.setItem(
          storageKey,
          JSON.stringify({
            content,
            customerId,
            step,
            language,
            updatedAt: Date.now(),
          }),
        );
      } catch {
        // Ignore quota limits or storage exceptions
      }
    };

    const timer = setTimeout(saveToStorage, 400);

    const guard = (event: BeforeUnloadEvent) => {
      saveToStorage();
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', guard);
    window.addEventListener('pagehide', saveToStorage);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('beforeunload', guard);
      window.removeEventListener('pagehide', saveToStorage);
    };
  }, [dirty, storageKey, content, customerId, step, language]);
  const locked = busy || uploads > 0 || translating;
  const [addedDestinations, setAddedDestinations] = useState<CatalogueEntry[]>([]);
  const destinations = [
    ...options.catalogue.destinations.filter(
      (entry) => !addedDestinations.some((added) => added.id === entry.id),
    ),
    ...addedDestinations,
  ];

  const props: QuotationTabProps = {
    content,
    setContent,
    options,
    language,
    disabled: locked,
    onUploadState: (active) => setUploads((previous) => previous + (active ? 1 : -1)),
  };
  let price: ReturnType<typeof calculateQuotation> | null;
  try {
    price = calculateQuotation(content);
  } catch {
    try {
      price = calculateQuotation({
        ...content,
        pricing: {
          ...content.pricing,
          basePrice: content.pricing.basePrice || '0.00',
        },
        hotels: content.hotels.filter((h) => h.checkIn && h.checkOut),
      });
    } catch {
      price = null;
    }
  }
  async function save(ready = false) {
    if (!csrfToken || locked) return;
    setFeedback('');
    if (ready) {
      const err = validateStep('basic', content, customerId, text);
      if (err) {
        setFeedback(err);
        toast.error(err);
        goToStep('basic');
        return;
      }
    }
    const payload = {
      content,
      customerId,
      version: saved?.version ?? 0,
      requestKey: requestKey.current,
    };
    if (!quotationSaveInput.safeParse(payload).success) {
      setFeedback(
        text(
          'Review the fields: names/text limits, valid dates, image selections, child ages and numeric values.',
          'راجع حدود النصوص، التواريخ، الصور المختارة، أعمار الأطفال والقيم الرقمية.',
        ),
      );
      return;
    }
    setBusy(true);
    let result: QuotationDocument | undefined;
    try {
      result = await apiRequest<QuotationDocument>(
        saved ? `/quotations/${saved.id}` : '/quotations',
        { method: saved ? 'PATCH' : 'POST', csrfToken, body: payload },
      );
      setSaved(result);
      updateContent(result.content);
      setDirty(false);
      try {
        localStorage.removeItem(storageKey);
      } catch {
        /* ignore storage error */
      }
      setHasRestoredDraft(false);
      requestKey.current = crypto.randomUUID();
      if (ready) {
        result = await apiRequest<QuotationDocument>(`/quotations/${result.id}/status`, {
          method: 'POST',
          csrfToken,
          body: { version: result.version, status: 'ready', requestKey: crypto.randomUUID() },
        });
        setSaved(result);
      }
      toast.saved();
      if (!initial) navigate(`/quotations/${result.id}/edit`, { replace: true });
    } catch (error) {
      if (result && ready) {
        toast.warning(
          text('Draft saved. Quotation is not ready.', 'تم حفظ المسودة. العرض لم يجهز بعد.'),
        );
      }
      setFeedback(
        error instanceof ApiError && error.code === 'RECORD_CHANGED'
          ? text(
              'This quotation changed in another session. Reload before saving.',
              'الكوتيشن اتغير من جلسة أخرى. أعد تحميله قبل الحفظ.',
            )
          : result && ready
            ? text(
                'Draft saved. To mark it ready, complete the customer, title, travel date, validity, pricing and hotel/room details.',
                'المسودة اتحفظت. لتجهيز العرض أكمل العميل والعنوان وتاريخ الرحلة والصلاحية والتسعير والفنادق والغرف.',
              )
            : text(
                'Could not save. Your entries are still here. Review the values and retry.',
                'تعذّر الحفظ. بياناتك ما زالت موجودة. راجع القيم وحاول مرة أخرى.',
              ),
      );
    } finally {
      setBusy(false);
    }
  }
  async function showPreview() {
    if (!csrfToken || locked) return;
    setBusy(true);
    setFeedback('');
    try {
      const result = await apiRequest<{ html: string }>('/quotations/preview', {
        method: 'POST',
        csrfToken,
        body: { content, locale: language },
      });
      setPreview(result.html);
    } catch {
      setFeedback(
        text(
          'Could not prepare the preview. Check your content and dates.',
          'تعذّر تجهيز المعاينة. راجع المحتوى والتواريخ.',
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  const Active = components[step];
  return (
    <div className="w-full pb-8 space-y-6">
      <PageHeader
        back={() => {
          if (
            !dirty ||
            window.confirm(
              text('Leave without saving these changes?', 'الخروج بدون حفظ التغييرات؟'),
            )
          )
            navigate('/quotations');
        }}
        backLabel={text('All Quotations', 'كل الكوتيشنات')}
        title={
          saved
            ? `${text('Quotation', 'كوتيشن')} · ${saved.reference}`
            : text('New Quotation', 'كوتيشن جديد')
        }
        description={text(
          'Build a complete customer proposal from the original trip workflow.',
          'ابنِ عرضًا كاملًا للعميل من مسار إنشاء الرحلة الأصلي.',
        )}
        actions={
          <>
            <Button
              type="button"
              className="bg-white/10 text-white hover:bg-white/20"
              disabled={locked}
              onClick={() => void showPreview()}
            >
              <Eye size={16} />
              {text('Preview', 'معاينة')}
            </Button>
            <Button
              type="button"
              className="bg-white text-blue-600 hover:bg-gray-50"
              disabled={locked}
              onClick={() => void save()}
            >
              <Save size={16} />
              {text('Save Draft', 'حفظ المسودة')}
            </Button>
          </>
        }
      />
      <div className="flex flex-wrap justify-end items-center gap-4">
        <div
          role="group"
          aria-label={text('Content language', 'لغة المحتوى')}
          className="flex flex-wrap gap-2 items-center"
        >
          <span className="text-xs text-gray-500">{text('Content language', 'لغة المحتوى')}</span>
          {(['en', 'ar'] as const).map((locale) => (
            <Button
              key={locale}
              type="button"
              variant={language === locale ? 'primary' : 'outline'}
              aria-pressed={language === locale}
              disabled={locked}
              onClick={() => {
                setLanguage(locale);
                setPreview(null);
              }}
            >
              {locale === 'en' ? 'English' : 'العربية'}
            </Button>
          ))}
          {translation.data?.available && !translation.error && !preview && (
            <QuotationTranslation
              content={content}
              section={step}
              language={language}
              disabled={locked}
              onApply={setContent}
              onBusy={setTranslating}
            />
          )}
        </div>
      </div>
      {hasRestoredDraft && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50/90 dark:border-blue-900/40 dark:bg-blue-950/30 p-4 text-sm text-blue-900 dark:text-blue-200 shadow-sm"
        >
          <div className="flex items-center gap-2.5">
            <RotateCcw size={18} className="shrink-0 text-blue-600 dark:text-blue-400" />
            <span className="font-medium">
              {text(
                'Restored your last unsaved quotation progress from this browser.',
                'تم استرجاع آخر تعديلات غير محفوظة تلقائياً من هذا المتصفح.',
              )}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={discardDraft}
              className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30 border-red-200 dark:border-red-900/50"
            >
              {text('Start fresh', 'ابدأ من جديد')}
            </Button>
            <button
              type="button"
              onClick={() => setHasRestoredDraft(false)}
              className="p-1.5 rounded-lg text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-colors"
              aria-label={text('Dismiss', 'إغلاق')}
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}
      {feedback && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-sm text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200 shadow-sm"
        >
          <AlertCircle size={18} className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <div className="flex-1 font-medium leading-relaxed">{feedback}</div>
        </div>
      )}
      <div className="grid gap-6 xl:grid-cols-[222px_minmax(0,1fr)]">
        <QuotationTimeline
          steps={steps}
          current={step}
          locked={locked}
          onSelect={handleTimelineSelect}
        />
        <div className="min-w-0 space-y-6">
          {preview ? (
            <QuotationFrame html={preview} title={text('Quotation preview', 'معاينة الكوتيشن')} />
          ) : (
            <>
              <section className="bg-white dark:bg-gray-900 rounded-3xl p-6 sm:p-8 space-y-6">
                <h2
                  ref={stepHeading}
                  tabIndex={-1}
                  className="scroll-mt-28 text-xl font-bold outline-none"
                >
                  {label(step)}
                </h2>
                <fieldset disabled={locked} className="space-y-6">
                  {step === 'basic' ? (
                    <QuotationBasicTab
                      {...props}
                      customerId={customerId}
                      destinations={destinations}
                      onDestinationSaved={(entry) =>
                        setAddedDestinations((previous) => [...previous, entry])
                      }
                      onCustomer={(id) => {
                        setCustomerId(id);
                        setDirty(true);
                      }}
                    />
                  ) : Active ? (
                    <Active {...props} />
                  ) : (
                    <div className="space-y-6">
                      <dl className="grid sm:grid-cols-2 gap-4">
                        {[
                          [
                            text('Title', 'العنوان'),
                            content.title[language] ||
                              content.title[language === 'en' ? 'ar' : 'en'] ||
                              '—',
                          ],
                          [
                            text('Customer', 'العميل'),
                            options.customers.find((item) => item.id === customerId)?.name ?? '—',
                          ],
                          [text('Trip type', 'نوع الرحلة'), label(content.type)],
                          [text('Hotel stays', 'الإقامات الفندقية'), String(content.hotels.length)],
                          [
                            text('Itinerary items', 'بنود البرنامج'),
                            String(content.itinerary.length),
                          ],
                          [
                            text('Quotation total', 'إجمالي الكوتيشن'),
                            formatFinanceMoney(
                              price?.total ?? (content.pricing.basePrice || '0.00'),
                              content.pricing.currency || options.baseCurrency || 'USD',
                              isRTL ? 'ar-EG' : 'en-US',
                            ),
                          ],
                        ].map(([name, value]) => (
                          <div key={name} className="rounded-xl bg-slate-50 dark:bg-gray-800 p-4">
                            <dt className="text-xs text-gray-500 mb-1">{name}</dt>
                            <dd className="font-bold">
                              <bdi>{value}</bdi>
                            </dd>
                          </div>
                        ))}
                      </dl>
                      <label className="block space-y-2">
                        <span className="font-medium text-sm">
                          {text('Internal notes — private', 'ملاحظات داخلية — خاصة')}
                        </span>
                        <textarea
                          rows={5}
                          className="w-full rounded-xl bg-slate-50 dark:bg-gray-800 p-4"
                          value={content.internalNotes}
                          maxLength={20000}
                          onChange={(event) =>
                            setContent((previous) => ({
                              ...previous,
                              internalNotes: event.target.value,
                            }))
                          }
                        />
                      </label>
                      <p className="text-sm text-gray-500">
                        {text(
                          'Save & Mark Ready marks the quotation proposal ready for the customer. Internal costs and notes never appear in the customer PDF or link.',
                          'حفظ وتجهيز العرض يجهّز الكوتيشن للعميل. التكاليف والملاحظات الداخلية لا تظهر في PDF أو رابط العميل.',
                        )}
                      </p>
                      <Button type="button" onClick={() => void save(true)}>
                        <CheckCircle2 size={16} />
                        {text('Save & Mark Ready', 'حفظ وتجهيز العرض')}
                      </Button>
                    </div>
                  )}
                </fieldset>
              </section>
            </>
          )}
          <div className="flex flex-wrap justify-between gap-3 items-center">
            <p className="font-bold">
              <bdi>
                {formatFinanceMoney(
                  price?.total ?? (content.pricing.basePrice || '0.00'),
                  content.pricing.currency || options.baseCurrency || 'USD',
                  isRTL ? 'ar-EG' : 'en-US',
                )}
              </bdi>
              {dirty && (
                <span className="text-xs font-normal text-gray-500 ms-3">
                  {text('Unsaved changes', 'تغييرات غير محفوظة')}
                </span>
              )}
            </p>
            <div className="flex gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={locked || stepIndex === 0}
                onClick={handlePrevious}
              >
                <ArrowLeft size={16} className={isRTL ? 'rotate-180' : ''} />
                {text('Previous', 'السابق')}
              </Button>
              <Button type="button" disabled={locked} onClick={handleNext}>
                {step === 'review' ? (
                  <>
                    <CheckCircle2 size={16} />
                    {text('Save & Mark Ready', 'حفظ وتجهيز العرض')}
                  </>
                ) : (
                  <>
                    {text('Next', 'التالي')}
                    <ArrowRight size={16} className={isRTL ? 'rotate-180' : ''} />
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
