const numberLocale = 'en-US';

export const formatNumber = new Intl.NumberFormat(numberLocale).format;
export const formatRounded = new Intl.NumberFormat(numberLocale, { maximumFractionDigits: 2 }).format;
export const formatPreciseAmount = new Intl.NumberFormat(numberLocale, { minimumFractionDigits: 2, maximumFractionDigits: 20 }).format;
const amountFormatter = new Intl.NumberFormat(numberLocale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const formatAmount = amountFormatter.format;
const formatTenths = new Intl.NumberFormat(numberLocale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format;

export function splitAmount(amount: number) {
    const parts = amountFormatter.formatToParts(amount);
    const decimal = parts.findIndex(part => part.type === 'decimal');
    if (decimal < 0) return [formatAmount(amount), ''];

    return [parts.slice(0, decimal), parts.slice(decimal)].map(group => group.map(part => part.value).join(''));
}

export function number(number: number) {
    if (number < 1000) {
        return {
            exponent: '',
            number: Number.isInteger(number) ? formatNumber(number) : formatAmount(number),
        };
    } else if (number < 10000) {
        return {
            exponent: 'k',
            number: formatTenths(number / 1000),
        };
    } else if (number < 1000000) {
        return {
            exponent: 'k',
            number: formatNumber(Math.round(number / 1000)),
        };
    } else {
        return {
            exponent: 'M',
            number: formatTenths(number / 1000000),
        };
    }
}

export function time(seconds) {
    if (seconds >= 3600) {
        const hours = Math.floor(seconds / 3600);
        const secondsLeft = seconds % 3600;

        return secondsLeft > 0 ? `${formatNumber(hours)}h ${time(secondsLeft)}` : `${formatNumber(hours)}h`;
    } else if (seconds >= 60) {
        const minutes = Math.floor(seconds / 60);
        const secondsLeft = seconds % 60;

        return secondsLeft > 0 ? `${minutes}m ${time(secondsLeft)}` : `${minutes}m`;
    }

    return `${seconds}s`;
}
