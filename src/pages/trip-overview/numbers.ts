import { formatAmount } from 'utils/format-helper';
export { formatNumber } from 'utils/format-helper';

export const money = (amount: number, unit: string) => formatAmount(amount) + ' ' + unit;
