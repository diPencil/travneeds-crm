import { useState, useMemo } from 'react';
import { Download, PieChart, Layers, AlertCircle, Info, Calendar } from 'lucide-react';
import Chart from 'react-apexcharts';
import type { ApexOptions } from 'apexcharts';
import type { FinanceReports, FinanceOptions } from '../../../shared/finance/finance.contracts';
import { decimalToMinor, minorToDecimal, formatFinanceMoney } from '../../../shared/finance/money';
import { reportDateRange, type ReportPeriod } from '../../../shared/finance/report-dates';
import { useApiResource } from '../../lib/http/useApiResource';
import { useAuth } from '../auth/useAuth';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { DataState } from '../../components/ui/DataState';
import { Pagination } from '../../components/ui/Pagination';
import { StatusBadge } from '../../components/ui/StatusBadge';
import {
  TableHeaderCell,
  TableIndexHeader,
  TableIndexCell,
} from '../../components/ui/TableHeaderCell';
import { UserAvatar } from '../../components/ui/UserAvatar';
import { useCsvExport } from '../../hooks/useCsvExport';
import { FinanceHeading, FinanceAvailability } from './FinanceComponents';
import { ReportMetrics } from './FinanceMetrics';
import { useFinanceCopy, formatCategoryName } from './finance.copy';
import { useBranding } from '../settings/useBranding';

export function FinancialReportsPage() {
  const exportCsv = useCsvExport();
  const { user } = useAuth();
  const { copy, intlLocale, isRTL } = useFinanceCopy();
  const { branding } = useBranding();
  const [report, setReport] = useState('overview');
  const [period, setPeriod] = useState<ReportPeriod | 'custom'>('month');
  const [range, setRange] = useState(() => reportDateRange('month'));
  const [currency, setCurrency] = useState('');
  const validRange = !range.from || !range.to || range.from <= range.to;
  const query = new URLSearchParams({ ...range, currency }).toString();
  const resource = useApiResource<FinanceReports>(validRange ? '/finance/reports?' + query : null);
  const options = useApiResource<FinanceOptions>('/finance/options');
  const data = resource.error ? null : resource.data;
  const activeCurrency =
    currency || data?.currency || options.data?.defaultCurrency || options.data?.baseCurrency || '';
  const money = (value: string | null) =>
    formatFinanceMoney(value, data?.currency || '', intlLocale);
  const monthly = useMemo(() => data?.monthly ?? [], [data?.monthly]);
  const categories = useMemo(() => data?.categories ?? [], [data?.categories]);
  const agents = useMemo(() => data?.agents ?? [], [data?.agents]);

  const monthDateFormatter = new Intl.DateTimeFormat(intlLocale, {
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  });

  const dayDateFormatter = new Intl.DateTimeFormat(intlLocale, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });

  const monthlyLabels = monthly.map((row) => {
    try {
      const parts = row.month.split('-');
      if (parts.length === 3) {
        return dayDateFormatter.format(new Date(row.month + 'T00:00:00Z'));
      }
      if (parts.length === 2) {
        const [year, month] = parts;
        return monthDateFormatter.format(new Date(Date.UTC(Number(year), Number(month) - 1, 1)));
      }
      return row.month;
    } catch {
      return row.month;
    }
  });

  const revenueColor = branding?.primaryColor ?? '#2563eb';
  const expensesColor = '#f43f5e'; // Rose
  const profitColor = '#10b981'; // Emerald

  const validValues = monthly
    .flatMap((row) => [
      row.revenue !== null && row.revenue !== undefined ? Number(row.revenue) : null,
      row.cost !== null && row.cost !== undefined ? Number(row.cost) : null,
      row.profit !== null && row.profit !== undefined ? Number(row.profit) : null,
    ])
    .filter((val): val is number => val !== null && !isNaN(val));

  const maxVal = validValues.length ? Math.max(...validValues, 10) : 10;
  const minVal = validValues.length ? Math.min(...validValues, 0) : 0;

  const monthlyOptions: ApexOptions = {
    chart: {
      type: 'area',
      toolbar: { show: false },
      animations: { enabled: true, speed: 800 },
      background: 'transparent',
      fontFamily: 'inherit',
    },
    noData: {
      text: copy.noChart,
      style: {
        fontSize: '13px',
        fontFamily: 'inherit',
        color: '#94a3b8',
      },
    },
    colors: [revenueColor, expensesColor, profitColor],
    dataLabels: { enabled: false },
    stroke: {
      curve: 'smooth',
      width: 3.5,
    },
    fill: {
      type: 'gradient',
      gradient: {
        shade: 'light',
        type: 'vertical',
        shadeIntensity: 0.5,
        opacityFrom: 0.45,
        opacityTo: 0.02,
        stops: [0, 85, 100],
      },
    },
    grid: {
      show: true,
      strokeDashArray: 4,
      borderColor: 'rgba(148, 163, 184, 0.25)',
      xaxis: {
        lines: { show: true },
      },
      yaxis: {
        lines: { show: false },
      },
      padding: {
        top: 10,
        right: isRTL ? 15 : 25,
        bottom: 10,
        left: isRTL ? 25 : 15,
      },
    },
    markers: {
      size: 0,
      strokeColors: '#ffffff',
      strokeWidth: 2,
      hover: {
        size: 6,
        sizeOffset: 2,
      },
    },
    xaxis: {
      categories: monthlyLabels,
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: {
        show: monthly.length > 0,
        style: {
          colors: '#94a3b8',
          fontSize: '11px',
          fontWeight: 600,
        },
      },
    },
    yaxis: {
      show: monthly.length > 0,
      min: minVal < 0 ? minVal : 0,
      max: maxVal > 0 ? maxVal : 100,
      forceNiceScale: true,
      labels: {
        style: {
          colors: '#94a3b8',
          fontSize: '11px',
          fontWeight: 600,
        },
        formatter: (val: number) => {
          if (val === 0) return '0';
          return formatFinanceMoney(val.toFixed(0), activeCurrency, intlLocale);
        },
      },
    },
    tooltip: {
      theme: 'light',
      shared: true,
      intersect: false,
      style: {
        fontSize: '12px',
        fontFamily: 'inherit',
      },
      y: {
        formatter: (val: number | null) => {
          if (val === null || val === undefined) return '—';
          return money(val.toFixed(2));
        },
      },
    },
    legend: {
      position: 'bottom',
      horizontalAlign: 'center',
      fontSize: '12px',
      fontWeight: 600,
      itemMargin: { horizontal: 14, vertical: 8 },
      markers: {
        shape: 'circle',
        size: 5,
      },
      labels: {
        colors: 'currentColor',
      },
    },
  };
  const monthlySeries = monthly.length
    ? [
        {
          name: copy.revenue,
          data: monthly.map((row) =>
            row.revenue !== null && row.revenue !== undefined ? Number(row.revenue) : null,
          ),
        },
        {
          name: copy.expenses,
          data: monthly.map((row) =>
            row.cost !== null && row.cost !== undefined ? Number(row.cost) : null,
          ),
        },
        {
          name: copy.netProfit,
          data: monthly.map((row) =>
            row.profit !== null && row.profit !== undefined ? Number(row.profit) : null,
          ),
        },
      ]
    : [];
  const categoryPalette = useMemo(
    () => [
      revenueColor,
      '#10b981', // Emerald
      '#f59e0b', // Amber
      '#8b5cf6', // Purple
      '#06b6d4', // Cyan
      '#ec4899', // Pink
      '#f97316', // Orange
      '#14b8a6', // Teal
      '#6366f1', // Indigo
    ],
    [revenueColor],
  );

  const plottableCategories = useMemo(
    () => categories.filter((row) => row.profit !== null && Number(row.profit) > 0),
    [categories],
  );

  const totalPositiveProfit = useMemo(() => {
    let sum = 0n;
    for (const c of plottableCategories) {
      if (c.profit !== null) {
        sum += decimalToMinor(c.profit);
      }
    }
    return minorToDecimal(sum);
  }, [plottableCategories]);

  const totalPositiveProfitNum = Number(totalPositiveProfit);

  const hasBookings = categories.length > 0 && categories.some((c) => (c.bookings ?? 0) > 0);
  const allUnknownCosts =
    hasBookings && categories.every((c) => c.cost === null || c.profit === null);
  const hasExcludedCategories =
    categories.length > plottableCategories.length && plottableCategories.length > 0;

  const categoryOptions: ApexOptions = useMemo(
    () => ({
      chart: {
        type: 'donut',
        fontFamily: 'inherit',
        background: 'transparent',
        animations: { enabled: true, speed: 600 },
      },
      labels: plottableCategories.map((row) => formatCategoryName(row.name, isRTL)),
      colors: categoryPalette.slice(0, Math.max(plottableCategories.length, 1)),
      stroke: { show: false },
      dataLabels: { enabled: false },
      legend: {
        position: 'bottom',
        horizontalAlign: 'center',
        fontSize: '12px',
        fontWeight: 600,
        itemMargin: { horizontal: 10, vertical: 6 },
        markers: { size: 5, shape: 'circle' },
        labels: { colors: 'currentColor' },
      },
      plotOptions: {
        pie: {
          donut: {
            size: '72%',
            labels: {
              show: true,
              total: {
                show: true,
                showAlways: true,
                label: copy.netProfit,
                formatter: () =>
                  formatFinanceMoney(totalPositiveProfit, activeCurrency, intlLocale),
                color: 'currentColor',
                fontSize: '11px',
                fontWeight: 600,
              },
              value: {
                color: 'currentColor',
                fontSize: '16px',
                fontWeight: 700,
                formatter: (val: string | number) =>
                  formatFinanceMoney(String(val), activeCurrency, intlLocale),
              },
            },
          },
        },
      },
      tooltip: {
        theme: 'light',
        style: { fontSize: '12px', fontFamily: 'inherit' },
        y: {
          formatter: (val: number) => {
            const formatted = formatFinanceMoney(String(val), activeCurrency, intlLocale);
            const percent =
              totalPositiveProfitNum > 0 ? Math.round((val / totalPositiveProfitNum) * 100) : 0;
            return `${formatted} (${percent}%)`;
          },
        },
      },
    }),
    [
      plottableCategories,
      categoryPalette,
      isRTL,
      copy.netProfit,
      totalPositiveProfit,
      activeCurrency,
      intlLocale,
      totalPositiveProfitNum,
    ],
  );

  function exportReport() {
    if (!data) return;
    if (report === 'agent')
      exportCsv('agent-financial-report.csv', [
        [
          copy.agent,
          copy.bookings,
          copy.currency,
          copy.revenue,
          copy.cashReceived,
          copy.outstandingBalance,
          copy.expenses,
          copy.netProfit,
          copy.profitMargin,
          copy.financialStatus,
        ],
        ...agents.map((row) => {
          let statusText = copy.profitable;
          if (row.cost === null || row.profit === null) {
            statusText = copy.costPending;
          } else if (Number(row.profit) < 0) {
            statusText = copy.loss;
          } else if (Number(row.profit) === 0) {
            statusText = copy.breakEven;
          }
          return [
            row.name || copy.unassigned,
            row.bookings,
            data.currency,
            row.revenue,
            row.cashReceived,
            row.outstandingBalance,
            row.cost ?? '',
            row.profit ?? '',
            row.margin !== null ? `${row.margin}%` : '',
            statusText,
          ];
        }),
      ]);
    else if (report === 'profit')
      exportCsv('service-profit-report.csv', [
        [
          copy.kind,
          copy.bookings,
          copy.currency,
          copy.revenue,
          copy.expenses,
          copy.netProfit,
          isRTL ? 'الحالة المحاسبية' : 'Financial Status',
        ],
        ...categories.map((row) => {
          let statusText = isRTL ? 'مربح' : 'Profitable';
          if (row.profit === null) {
            statusText = isRTL ? 'تكلفة غير مسجلة' : 'Cost Pending';
          } else if (Number(row.profit) < 0) {
            statusText = isRTL ? 'خسارة' : 'Loss';
          } else if (Number(row.profit) === 0) {
            statusText = isRTL ? 'متعادل' : 'Break-even';
          }
          return [
            formatCategoryName(row.name, isRTL),
            row.bookings,
            data.currency,
            row.revenue,
            row.cost ?? '',
            row.profit ?? '',
            statusText,
          ];
        }),
      ]);
    else
      exportCsv('financial-overview-report.csv', [
        [copy.period, copy.currency, copy.revenue, copy.expenses, copy.netProfit],
        ...monthly.map((row) => [row.month, data.currency, row.revenue, row.cost, row.profit]),
      ]);
  }
  if (!user?.roles.includes('admin'))
    return <p role="alert">{isRTL ? 'غير مصرح' : 'Access denied'}</p>;

  return (
    <div className="w-full space-y-6 pb-8">
      <FinanceHeading title={copy.reports} description={copy.subtitle} back />
      <FinanceAvailability source={data?.source} currency={activeCurrency} />
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
            <div className="flex flex-wrap items-center gap-4">
              <Select
                aria-label={copy.reports}
                value={report}
                onChange={(event) => setReport(event.target.value)}
                className="w-56"
              >
                <option value="overview">{copy.overview}</option>
                <option value="profit">{copy.profitAnalysis}</option>
                <option value="agent">{copy.agentPerformance}</option>
              </Select>
              <Select
                aria-label={copy.period}
                value={period}
                onChange={(event) => {
                  const next = event.target.value as typeof period;
                  setPeriod(next);
                  if (next !== 'custom') setRange(reportDateRange(next));
                }}
                className="w-48"
              >
                {(['week', 'month', 'quarter', 'year', 'all', 'custom'] as const).map((value) => (
                  <option key={value} value={value}>
                    {copy[value]}
                  </option>
                ))}
              </Select>
              {period === 'custom' && (
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    id="report-from"
                    aria-label={copy.from}
                    type="date"
                    value={range.from}
                    onChange={(event) => setRange({ ...range, from: event.target.value })}
                    className="w-40"
                  />
                  <span className="text-gray-400">{copy.to}</span>
                  <Input
                    id="report-to"
                    aria-label={copy.to}
                    type="date"
                    value={range.to}
                    onChange={(event) => setRange({ ...range, to: event.target.value })}
                    className="w-40"
                  />
                </div>
              )}
              {options.data && options.data.currencies.length > 0 && (
                <Select
                  aria-label={copy.currency}
                  value={activeCurrency}
                  onChange={(event) => setCurrency(event.target.value)}
                  className="w-32"
                >
                  {options.data.currencies.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </Select>
              )}
            </div>
            <Button
              disabled={data?.source.status !== 'ready' || resource.error}
              onClick={exportReport}
            >
              <Download className="h-4 w-4" />
              {copy.downloadReport}
            </Button>
          </div>
          {!validRange && (
            <p role="alert" className="text-red-600 mb-6">
              {copy.dateError}
            </p>
          )}
          <p className="text-xs text-gray-500 mb-6">{copy.reportingBasis}</p>
          {report === 'overview' && (
            <div className="space-y-8">
              <ReportMetrics
                summary={resource.error ? null : (data?.summary ?? null)}
                currency={data?.currency || ''}
              />
              <Card className="min-w-0 rounded-3xl border border-gray-100 dark:border-gray-800 shadow-sm bg-white dark:bg-gray-900/50">
                <CardContent className="p-5 sm:p-6">
                  <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold tracking-tight text-gray-900 dark:text-gray-100">
                        {copy.revenueChart}
                      </h2>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                        {isRTL
                          ? 'مقارنة خطية متكاملة للإيرادات والمصروفات وصافي الأرباح'
                          : 'Trend comparison of revenue, expenses, and net profit'}
                      </p>
                    </div>
                    {activeCurrency && (
                      <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-100 dark:border-blue-900/40">
                        {activeCurrency}
                      </span>
                    )}
                  </header>

                  {monthly.length > 0 &&
                  monthly.some(
                    (row) =>
                      (row.revenue !== null && Number(row.revenue) > 0) ||
                      row.cost === null ||
                      (row.bookings ?? 0) > 0,
                  ) ? (
                    <>
                      <div aria-hidden="true">
                        <Chart
                          options={monthlyOptions}
                          series={monthlySeries}
                          type="area"
                          height={280}
                        />
                      </div>
                      <ul className="sr-only" aria-label={copy.revenueChart}>
                        {monthly.map((row, index) => (
                          <li key={row.month}>
                            {monthlyLabels[index]} · {copy.revenue}: {money(row.revenue)} ·{' '}
                            {copy.expenses}: {money(row.cost)} · {copy.netProfit}:{' '}
                            {money(row.profit)}
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    <p className="grid min-h-48 place-items-center px-4 text-center text-sm text-slate-500 dark:text-slate-400">
                      {copy.noChart}
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
          {report === 'profit' && (
            <div className="space-y-6">
              <header className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold tracking-tight text-gray-900 dark:text-gray-100">
                    {copy.serviceChart}
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    {isRTL
                      ? 'تحليل دقيق لتوزيع الأرباح وحجم الحجوزات ونسب الأداء حسب تصنيف الخدمة'
                      : 'Profit distribution, booking volume, and financial performance by service category'}
                  </p>
                </div>
                {activeCurrency && (
                  <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-100 dark:border-blue-900/40">
                    {activeCurrency}
                  </span>
                )}
              </header>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Column: Donut Chart Card */}
                <div className="lg:col-span-5 rounded-3xl border border-gray-100 dark:border-gray-800 shadow-sm bg-white dark:bg-gray-900/50 p-5 sm:p-6 flex flex-col min-h-[380px]">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <PieChart className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                      <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                        {isRTL ? 'مخطط توزيع الأرباح' : 'Profit Distribution'}
                      </h3>
                    </div>
                    {plottableCategories.length > 0 && (
                      <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-200/50 dark:border-emerald-900/40">
                        {isRTL
                          ? `${plottableCategories.length} ${plottableCategories.length === 1 ? 'تصنيف رابح' : 'تصنيفات رابحة'}`
                          : `${plottableCategories.length} profitable ${plottableCategories.length === 1 ? 'category' : 'categories'}`}
                      </span>
                    )}
                  </div>

                  {!hasBookings ? (
                    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                      <div className="size-12 rounded-2xl bg-gray-50 dark:bg-gray-800 flex items-center justify-center mb-3 text-gray-400">
                        <Calendar className="h-6 w-6" />
                      </div>
                      <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                        {isRTL ? 'لا توجد حجوزات مسجلة' : 'No Bookings Recorded'}
                      </p>
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-1 max-w-xs">
                        {isRTL
                          ? 'لم تسجل أي حجوزات مؤكدة بهذه العملة خلال الفترة المحددة.'
                          : 'No confirmed bookings recorded in this currency for the selected timeframe.'}
                      </p>
                    </div>
                  ) : allUnknownCosts ? (
                    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-amber-50/40 dark:bg-amber-950/20 rounded-2xl border border-amber-100 dark:border-amber-900/30">
                      <div className="size-12 rounded-2xl bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center mb-3 text-amber-600 dark:text-amber-400">
                        <AlertCircle className="h-6 w-6" />
                      </div>
                      <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
                        {isRTL ? 'تكاليف الموردين غير مسجلة' : 'Supplier Costs Unrecorded'}
                      </p>
                      <p className="text-xs text-amber-700/80 dark:text-amber-300/80 mt-1.5 max-w-xs">
                        {isRTL
                          ? 'توجد حجوزات ولكن لم يتم إدخال تكلفة الخدمات الخاصة بها بعد. لا يمكن رسم توزيع الأرباح دون تكاليف مؤكدة.'
                          : 'Bookings exist but their supplier costs are unrecorded. Profit distribution requires known costs.'}
                      </p>
                    </div>
                  ) : plottableCategories.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-slate-50 dark:bg-gray-800/40 rounded-2xl border border-slate-100 dark:border-gray-700/40">
                      <div className="size-12 rounded-2xl bg-slate-100 dark:bg-gray-700 flex items-center justify-center mb-3 text-slate-500">
                        <PieChart className="h-6 w-6" />
                      </div>
                      <p className="text-sm font-bold text-gray-800 dark:text-gray-200">
                        {isRTL ? 'لا توجد أرباح موجبة للتوزيع' : 'No Positive Profit to Distribute'}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1.5 max-w-xs">
                        {isRTL
                          ? 'جميع تصنيفات الحجوزات الحالية مسجلة كتعادل (0.00) أو خسائر تشغيلية.'
                          : 'All current categories are at break-even (0.00) or recorded with operational losses.'}
                      </p>
                    </div>
                  ) : (
                    <div className="flex-1 flex flex-col justify-between">
                      <div aria-hidden="true" className="my-auto py-2">
                        <Chart
                          options={categoryOptions}
                          series={plottableCategories.map((row) => Number(row.profit))}
                          type="donut"
                          height={280}
                        />
                      </div>
                      {hasExcludedCategories && (
                        <div className="mt-3 p-3 rounded-xl bg-slate-50 dark:bg-gray-800/60 border border-slate-100 dark:border-gray-700/60 text-xs text-gray-600 dark:text-gray-400 flex items-start gap-2">
                          <Info className="size-4 text-blue-500 shrink-0 mt-0.5" />
                          <span className="leading-relaxed">
                            {isRTL
                              ? 'المخطط الدائري يعرض التصنيفات ذات الأرباح الموجبة فقط. تظهر باقي التصنيفات كاملة في قائمة الأداء المجاورة.'
                              : 'Donut chart plots positive profits only. Other categories are detailed in the adjacent performance list.'}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Right Column: Category Performance & Details Card */}
                <div className="lg:col-span-7 rounded-3xl border border-gray-100 dark:border-gray-800 shadow-sm bg-white dark:bg-gray-900/50 p-5 sm:p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <Layers className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                      <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                        {isRTL ? 'أداء وتفاصيل التصنيفات' : 'Category Performance & Details'}
                      </h3>
                    </div>
                    {categories.length > 0 && (
                      <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                        {categories.length}{' '}
                        {categories.length === 1
                          ? isRTL
                            ? 'تصنيف'
                            : 'category'
                          : isRTL
                            ? 'تصنيفات'
                            : 'categories'}
                      </span>
                    )}
                  </div>

                  {!categories.length ? (
                    <p className="text-sm text-gray-500 text-center py-16">{copy.noChart}</p>
                  ) : (
                    <div className="space-y-3">
                      {categories.map((row) => {
                        const isPlottable = row.profit !== null && Number(row.profit) > 0;
                        const plottableIdx = plottableCategories.findIndex(
                          (c) => c.name === row.name,
                        );
                        const dotColor = isPlottable
                          ? categoryPalette[plottableIdx % categoryPalette.length]
                          : row.profit === null
                            ? '#f59e0b'
                            : Number(row.profit) < 0
                              ? '#ef4444'
                              : '#94a3b8';

                        const categoryTitle = formatCategoryName(row.name, isRTL);
                        const hasKnownCost = row.cost !== null;
                        const isProfitable = row.profit !== null && Number(row.profit) > 0;
                        const isLoss = row.profit !== null && Number(row.profit) < 0;

                        return (
                          <div
                            key={row.name || 'uncategorized'}
                            className="p-4 bg-gray-50/50 dark:bg-gray-800/50 rounded-2xl border border-gray-100 dark:border-gray-800/80 shadow-xs hover:border-gray-200 dark:hover:border-gray-700 transition-colors"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                              <div className="flex items-center gap-2.5">
                                <span
                                  className="size-3 shrink-0 rounded-full ring-2 ring-white dark:ring-gray-900 shadow-xs"
                                  style={{ backgroundColor: dotColor }}
                                  aria-hidden="true"
                                />
                                <span className="font-bold text-gray-900 dark:text-gray-100 text-sm">
                                  {categoryTitle}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-200/60 dark:bg-gray-700 text-slate-700 dark:text-slate-300 font-semibold">
                                  {row.bookings}{' '}
                                  {row.bookings === 1
                                    ? isRTL
                                      ? 'حجز'
                                      : 'booking'
                                    : isRTL
                                      ? 'حجوزات'
                                      : 'bookings'}
                                </span>
                                {row.profit === null ? (
                                  <StatusBadge variant="amber">
                                    {isRTL ? 'تكلفة غير مسجلة' : 'Cost Pending'}
                                  </StatusBadge>
                                ) : isProfitable ? (
                                  <StatusBadge variant="emerald">
                                    {isRTL ? 'مربح' : 'Profitable'}
                                  </StatusBadge>
                                ) : isLoss ? (
                                  <StatusBadge variant="rose">
                                    {isRTL ? 'خسارة' : 'Loss'}
                                  </StatusBadge>
                                ) : (
                                  <StatusBadge variant="gray">
                                    {isRTL ? 'متعادل (0.00)' : 'Break-even'}
                                  </StatusBadge>
                                )}
                              </div>
                            </div>

                            <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-gray-200/60 dark:border-gray-700/60 text-xs">
                              <div>
                                <span className="text-gray-500 dark:text-gray-400 block mb-0.5">
                                  {copy.revenue}
                                </span>
                                <span className="font-semibold text-gray-800 dark:text-gray-200 bidi-isolate">
                                  {money(row.revenue)}
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-500 dark:text-gray-400 block mb-0.5">
                                  {copy.expenses}
                                </span>
                                <span className="font-semibold text-gray-800 dark:text-gray-200 bidi-isolate">
                                  {hasKnownCost ? money(row.cost) : '—'}
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-500 dark:text-gray-400 block mb-0.5">
                                  {copy.netProfit}
                                </span>
                                <span
                                  className={`font-bold bidi-isolate ${
                                    row.profit === null
                                      ? 'text-gray-400 dark:text-gray-500'
                                      : isProfitable
                                        ? 'text-emerald-600 dark:text-emerald-400'
                                        : isLoss
                                          ? 'text-rose-600 dark:text-rose-400'
                                          : 'text-gray-600 dark:text-gray-400'
                                  }`}
                                >
                                  {row.profit !== null
                                    ? isProfitable
                                      ? `+${money(row.profit)}`
                                      : money(row.profit)
                                    : '—'}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
          {report === 'agent' && <AgentsReportTable agents={agents} copy={copy} money={money} />}
          <DataState {...resource} retry={resource.reload} />
        </CardContent>
      </Card>
    </div>
  );
}

type AgentSortKey =
  | 'name'
  | 'bookings'
  | 'revenue'
  | 'cashReceived'
  | 'outstandingBalance'
  | 'cost'
  | 'profit'
  | 'margin';

function AgentsReportTable({
  agents,
  copy,
  money,
}: {
  agents: NonNullable<FinanceReports['agents']>;
  copy: ReturnType<typeof useFinanceCopy>['copy'];
  money: (value: string | null) => string;
}) {
  const [sortKey, setSortKey] = useState<AgentSortKey>('revenue');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);

  const toggleSort = (key: AgentSortKey) => {
    if (sortKey === key) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDirection(key === 'name' ? 'asc' : 'desc');
    }
    setPage(1);
  };

  const sortedAgents = useMemo(() => {
    return [...agents].sort((a, b) => {
      let comparison = 0;
      if (sortKey === 'name') {
        const aName = a.name || copy.unassigned;
        const bName = b.name || copy.unassigned;
        comparison = aName.localeCompare(bName, undefined, { sensitivity: 'base' });
      } else if (sortKey === 'bookings') {
        comparison = a.bookings - b.bookings;
      } else if (
        sortKey === 'revenue' ||
        sortKey === 'cashReceived' ||
        sortKey === 'outstandingBalance'
      ) {
        const aVal = decimalToMinor(a[sortKey] || '0');
        const bVal = decimalToMinor(b[sortKey] || '0');
        comparison = aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
      } else if (sortKey === 'cost') {
        if (a.cost === null && b.cost === null) comparison = 0;
        else if (a.cost === null) comparison = -1;
        else if (b.cost === null) comparison = 1;
        else {
          const aVal = decimalToMinor(a.cost);
          const bVal = decimalToMinor(b.cost);
          comparison = aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
        }
      } else if (sortKey === 'profit') {
        if (a.profit === null && b.profit === null) comparison = 0;
        else if (a.profit === null) comparison = -1;
        else if (b.profit === null) comparison = 1;
        else {
          const aVal = decimalToMinor(a.profit);
          const bVal = decimalToMinor(b.profit);
          comparison = aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
        }
      } else if (sortKey === 'margin') {
        if (a.margin === null && b.margin === null) comparison = 0;
        else if (a.margin === null) comparison = -1;
        else if (b.margin === null) comparison = 1;
        else {
          comparison = Number(a.margin) - Number(b.margin);
        }
      }
      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [agents, sortKey, sortDirection, copy.unassigned]);

  const total = sortedAgents.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const pagedAgents = sortedAgents.slice(startIndex, startIndex + pageSize);

  return (
    <div className="overflow-hidden border border-gray-100 dark:border-gray-800 rounded-2xl shadow-sm bg-white dark:bg-gray-900">
      <div className="overflow-x-auto">
        <table className="w-full text-start border-collapse text-sm">
          <thead className="bg-gray-50/80 dark:bg-gray-800/80 border-b border-gray-100 dark:border-gray-800 text-xs font-bold text-gray-500 uppercase tracking-wider">
            <tr>
              <TableIndexHeader className="py-4" />
              <TableHeaderCell
                sortable
                active={sortKey === 'name'}
                direction={sortDirection}
                onSort={() => toggleSort('name')}
                align="left"
              >
                {copy.agent}
              </TableHeaderCell>
              <TableHeaderCell
                sortable
                active={sortKey === 'bookings'}
                direction={sortDirection}
                onSort={() => toggleSort('bookings')}
                align="center"
              >
                {copy.bookings}
              </TableHeaderCell>
              <TableHeaderCell
                sortable
                active={sortKey === 'revenue'}
                direction={sortDirection}
                onSort={() => toggleSort('revenue')}
                align="left"
              >
                {copy.revenue}
              </TableHeaderCell>
              <TableHeaderCell
                sortable
                active={sortKey === 'cashReceived'}
                direction={sortDirection}
                onSort={() => toggleSort('cashReceived')}
                align="left"
              >
                {copy.cashReceived}
              </TableHeaderCell>
              <TableHeaderCell
                sortable
                active={sortKey === 'outstandingBalance'}
                direction={sortDirection}
                onSort={() => toggleSort('outstandingBalance')}
                align="left"
              >
                {copy.outstandingBalance}
              </TableHeaderCell>
              <TableHeaderCell
                sortable
                active={sortKey === 'cost'}
                direction={sortDirection}
                onSort={() => toggleSort('cost')}
                align="left"
              >
                {copy.expenses}
              </TableHeaderCell>
              <TableHeaderCell
                sortable
                active={sortKey === 'profit'}
                direction={sortDirection}
                onSort={() => toggleSort('profit')}
                align="left"
              >
                {copy.netProfit}
              </TableHeaderCell>
              <TableHeaderCell
                sortable
                active={sortKey === 'margin'}
                direction={sortDirection}
                onSort={() => toggleSort('margin')}
                align="center"
              >
                {copy.profitMargin}
              </TableHeaderCell>
              <th className="px-6 py-4 text-center font-bold text-gray-500 uppercase tracking-wider select-none">
                {copy.financialStatus}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800/60">
            {pagedAgents.map((row, idx) => {
              const hasUnknownCost = row.cost === null || row.profit === null;
              const profitNum = row.profit !== null ? Number(row.profit) : null;
              return (
                <tr
                  key={row.id || `unassigned-${idx}`}
                  className="hover:bg-gray-50/70 dark:hover:bg-gray-800/40 transition-colors"
                >
                  <TableIndexCell index={idx} page={currentPage} pageSize={pageSize} />
                  <td className="px-6 py-4 font-semibold text-gray-900 dark:text-gray-100">
                    <div className="flex items-center gap-3">
                      <UserAvatar alt={row.name || copy.unassigned} className="w-8 h-8" />
                      <span className="truncate max-w-[180px]">{row.name || copy.unassigned}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-center font-medium text-gray-700 dark:text-gray-300">
                    <span className="inline-flex items-center justify-center min-w-[28px] h-7 px-2.5 rounded-full text-xs font-bold bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">
                      {row.bookings}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-semibold text-gray-900 dark:text-gray-100 bidi-isolate tabular-nums">
                    {money(row.revenue)}
                  </td>
                  <td className="px-6 py-4 font-semibold text-emerald-600 dark:text-emerald-400 bidi-isolate tabular-nums">
                    {money(row.cashReceived)}
                  </td>
                  <td className="px-6 py-4 font-semibold text-amber-600 dark:text-amber-400 bidi-isolate tabular-nums">
                    {money(row.outstandingBalance)}
                  </td>
                  <td className="px-6 py-4 text-gray-600 dark:text-gray-300 bidi-isolate tabular-nums">
                    {row.cost === null ? (
                      <span className="text-gray-400 dark:text-gray-500 font-normal select-none">
                        —
                      </span>
                    ) : (
                      money(row.cost)
                    )}
                  </td>
                  <td className="px-6 py-4 font-bold bidi-isolate tabular-nums">
                    {hasUnknownCost ? (
                      <span className="text-gray-400 dark:text-gray-500 font-normal select-none">
                        —
                      </span>
                    ) : profitNum! > 0 ? (
                      <span className="text-emerald-600 dark:text-emerald-400">
                        +{money(row.profit)}
                      </span>
                    ) : profitNum! < 0 ? (
                      <span className="text-rose-600 dark:text-rose-400">{money(row.profit)}</span>
                    ) : (
                      <span className="text-gray-600 dark:text-gray-300">{money(row.profit)}</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-center">
                    {row.margin === null ? (
                      <span className="text-gray-400 dark:text-gray-500 font-normal select-none">
                        —
                      </span>
                    ) : Number(row.margin) > 0 ? (
                      <span className="inline-block bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 px-2.5 py-1 rounded-full text-xs font-bold bidi-isolate">
                        {row.margin}%
                      </span>
                    ) : Number(row.margin) < 0 ? (
                      <span className="inline-block bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 px-2.5 py-1 rounded-full text-xs font-bold bidi-isolate">
                        {row.margin}%
                      </span>
                    ) : (
                      <span className="inline-block bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300 px-2.5 py-1 rounded-full text-xs font-bold bidi-isolate">
                        0%
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-center">
                    {hasUnknownCost ? (
                      <StatusBadge variant="amber">{copy.costPending}</StatusBadge>
                    ) : profitNum! > 0 ? (
                      <StatusBadge variant="emerald">{copy.profitable}</StatusBadge>
                    ) : profitNum! < 0 ? (
                      <StatusBadge variant="rose">{copy.loss}</StatusBadge>
                    ) : (
                      <StatusBadge variant="gray">{copy.breakEven}</StatusBadge>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!agents.length && <p className="p-8 text-center text-sm text-gray-500">{copy.noChart}</p>}
      {agents.length > 0 && (
        <div className="border-t border-gray-100 dark:border-gray-800">
          <Pagination
            page={currentPage}
            pageSize={pageSize}
            total={total}
            onPage={setPage}
            onPageSize={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            pageSizeOptions={[10, 20, 30, 50]}
            showPageSize={true}
            cardFooter={true}
          />
        </div>
      )}
    </div>
  );
}
