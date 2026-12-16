// Prices are shown in Indian rupees. Change the currency here if you need to.
const moneyFormat = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const numberFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

const dateTimeFormat = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

export const formatMoney = (value) => moneyFormat.format(Number(value) || 0);

export const formatNumber = (value) => numberFormat.format(Number(value) || 0);

export const formatQty = (value, unit) => `${numberFormat.format(Number(value) || 0)} ${unit || ''}`.trim();

export const formatDateTime = (iso) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '—' : dateTimeFormat.format(date);
};

/** Signed change for a stock movement: +12, -4, ±0 */
export const formatDelta = (delta) => {
  const value = Number(delta) || 0;
  if (value === 0) return '±0';
  return `${value > 0 ? '+' : '−'}${numberFormat.format(Math.abs(value))}`;
};
