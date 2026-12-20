const locale = 'en-US';
export const formatNumber = new Intl.NumberFormat(locale).format;
const formatAmount = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format;

export const money = (amount: number, unit: string) => formatAmount(amount) + ' ' + unit;
