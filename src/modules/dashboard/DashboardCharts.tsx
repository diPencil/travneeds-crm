import { useState } from 'react';
import { Link } from 'react-router-dom';
import ReactApexChart from 'react-apexcharts';
import type { ApexOptions } from 'apexcharts';
import {
  dashboardPeriods,
  type DashboardOverview,
  type DashboardPeriod,
} from '../../../shared/dashboard/dashboard.contracts';
import { formatFinanceMoney } from '../../../shared/finance/money';
import { Card, CardContent } from '../../components/ui/Card';
import { Select } from '../../components/ui/Select';
import { useLocale } from '../../localization/useLocale';
import { getIntlLocale } from '../../localization/config';
import { useBranding } from '../settings/useBranding';
import { useTheme } from '../../hooks/useTheme';
import { crmLabel } from '../crm/crm.labels';

const sourceColors: Record<DashboardOverview['leadSources'][number]['source'], string> = {
  Website: '#2563EB',
  'Social Media': '#10b981',
  Referral: '#8b5cf6',
  Email: '#0e7490',
  'Walk-in': '#b45309',
  'Cold Call': '#F59E0B',
  'Facebook Messenger': '#06B6D4',
  Instagram: '#EC4899',
  WhatsApp: '#16A34A',
};

export function DashboardCharts({ data }: { data: DashboardOverview }) {
  const { t, locale, isRTL } = useLocale();
  const { branding } = useBranding();
  const { theme } = useTheme();
  const [period, setPeriod] = useState<DashboardPeriod>('monthly');
  const trend = data.trend[period];
  const intlLocale = getIntlLocale(locale);
  const dateFormatter = new Intl.DateTimeFormat(intlLocale, {
    timeZone: 'UTC',
    month: 'short',
    ...(period === 'weekly' ? { day: 'numeric' } : { year: '2-digit' }),
  });
  const labels = trend.map((entry) => dateFormatter.format(new Date(entry.date + 'T00:00:00Z')));
  const numbers = new Intl.NumberFormat(intlLocale);
  const brand = branding?.primaryColor ?? '#2563eb';
  const leadColors = data.leadSources.map(({ source }) => sourceColors[source]);
  const maxVal = Math.max(...trend.map((point) => Math.max(point.quotations, point.bookings)), 3);
  const trendOptions: ApexOptions = {
    chart: {
      type: 'area',
      toolbar: { show: false },
      animations: { enabled: true, speed: 800 },
      background: 'transparent',
      fontFamily: 'inherit',
    },
    colors: [brand, '#0d9488'],
    dataLabels: { enabled: false },
    stroke: { curve: 'smooth', width: 3.5 },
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
        lines: {
          show: true,
        },
      },
      yaxis: {
        lines: {
          show: false,
        },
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
      categories: labels,
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: {
        style: {
          colors: '#94a3b8',
          fontSize: '11px',
          fontWeight: 600,
        },
      },
    },
    yaxis: [
      {
        seriesName: t('nav.quotations'),
        min: 0,
        max: maxVal,
        forceNiceScale: true,
        decimalsInFloat: 0,
        title: {
          text: t('nav.quotations'),
          style: {
            color: brand,
            fontSize: '11px',
            fontWeight: 700,
          },
        },
        labels: {
          style: {
            colors: brand,
            fontSize: '11px',
            fontWeight: 600,
          },
          formatter: (value) => (Number.isInteger(value) ? numbers.format(value) : ''),
        },
      },
      {
        seriesName: t('nav.bookings'),
        opposite: true,
        min: 0,
        max: maxVal,
        forceNiceScale: true,
        decimalsInFloat: 0,
        title: {
          text: t('nav.bookings'),
          style: {
            color: '#0d9488',
            fontSize: '11px',
            fontWeight: 700,
          },
        },
        labels: {
          style: {
            colors: '#64748b',
            fontSize: '11px',
            fontWeight: 600,
          },
          formatter: (value) => (Number.isInteger(value) ? numbers.format(value) : ''),
        },
      },
    ],
    tooltip: {
      theme: theme === 'dark' ? 'dark' : 'light',
      shared: true,
      intersect: false,
      style: {
        fontSize: '12px',
        fontFamily: 'inherit',
      },
      y: {
        formatter: (val) => numbers.format(val),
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
  const emptyClass =
    'grid min-h-48 place-items-center px-4 text-center text-sm text-slate-500 dark:text-slate-400';
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="min-w-0 rounded-3xl border-0 shadow-sm lg:col-span-2">
        <CardContent className="p-5 sm:p-6">
          <header className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold tracking-tight">
              {t('dashboard.charts.travelTrend')}
            </h2>
            <div className="min-w-32">
              <Select
                aria-label={t('dashboard.charts.period')}
                value={period}
                onChange={(event) => {
                  const next = dashboardPeriods.find((item) => item === event.target.value);
                  if (next) setPeriod(next);
                }}
              >
                {dashboardPeriods.map((item) => (
                  <option key={item} value={item}>
                    {t(`dashboard.charts.filter.${item}`)}
                  </option>
                ))}
              </Select>
            </div>
          </header>
          {trend.some(({ bookings, quotations }) => bookings || quotations) ? (
            <>
              <div aria-hidden="true">
                <ReactApexChart
                  options={trendOptions}
                  series={[
                    { name: t('nav.quotations'), data: trend.map((point) => point.quotations) },
                    { name: t('nav.bookings'), data: trend.map((point) => point.bookings) },
                  ]}
                  type="area"
                  height={270}
                />
              </div>
              <ul className="sr-only" aria-label={t('dashboard.charts.travelTrend')}>
                {trend.map((point, index) => (
                  <li key={point.date}>
                    {labels[index]} · {t('nav.quotations')} {numbers.format(point.quotations)} ·{' '}
                    {t('nav.bookings')} {numbers.format(point.bookings)}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className={emptyClass}>{t('dashboard.charts.noTravel')}</p>
          )}
          {data.bookedValue !== null && (
            <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <Link
                to="/finance"
                className="rounded text-sm font-semibold text-blue-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 dark:text-blue-300"
              >
                {t('dashboard.bookedValue')}
              </Link>
              {data.bookedValue.length ? (
                <ul className="flex flex-wrap gap-2">
                  {data.bookedValue.map(({ currency, amount }) => (
                    <li
                      key={currency}
                      className="rounded-lg bg-blue-50 px-3 py-1.5 text-sm font-bold text-blue-800 dark:bg-blue-900/30 dark:text-blue-100"
                    >
                      <bdi>{formatFinanceMoney(amount, currency, intlLocale)}</bdi>
                      <span className="ms-1 text-xs font-medium">{currency}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {t('dashboard.noBookedValue')}
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
      <Card className="min-w-0 rounded-3xl border-0 shadow-sm">
        <CardContent className="p-5 sm:p-6">
          <h2 className="mb-3 text-lg font-bold tracking-tight">
            {t('dashboard.charts.leadDistribution')}
          </h2>
          {!data.leadSources.length ? (
            <p className={emptyClass}>{t('dashboard.noLeads')}</p>
          ) : (
            <>
              <div aria-hidden="true">
                <ReactApexChart
                  options={{
                    chart: { type: 'donut', fontFamily: 'inherit', animations: { enabled: false } },
                    labels: data.leadSources.map(({ source }) => crmLabel(source, isRTL)),
                    colors: leadColors,
                    legend: { show: false },
                    tooltip: {
                      theme: theme === 'dark' ? 'dark' : 'light',
                      style: {
                        fontSize: '12px',
                        fontFamily: 'inherit',
                      },
                      y: {
                        formatter: (val: number) => numbers.format(val),
                      },
                    },
                    dataLabels: { enabled: false },
                    stroke: { show: false },
                    plotOptions: {
                      pie: {
                        donut: {
                          size: '75%',
                          labels: {
                            show: true,
                            total: {
                              show: true,
                              showAlways: true,
                              label: t('dashboard.charts.leads'),
                              formatter: () => numbers.format(data.metrics.leads),
                              color: 'currentColor',
                            },
                            value: { color: 'currentColor' },
                          },
                        },
                      },
                    },
                  }}
                  series={data.leadSources.map(({ count }) => count)}
                  type="donut"
                  height={205}
                />
              </div>
              <ul className="space-y-1.5">
                {data.leadSources.map(({ source, count }, index) => (
                  <li key={source} className="flex items-center gap-2 text-sm">
                    <span
                      aria-hidden="true"
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: leadColors[index] }}
                    />
                    <span className="min-w-0 flex-1">{crmLabel(source, isRTL)}</span>
                    <bdi className="font-semibold">{numbers.format(count)}</bdi>
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
