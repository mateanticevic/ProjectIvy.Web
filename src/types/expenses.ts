import type { components } from 'types/ivy-types';

type Expense = components['schemas']['Expense'];

export type ExpenseDraft = Omit<Expense, 'amount' | 'parentAmount' | 'vendor'> & {
    amount?: Expense['amount'] | string;
    parentAmount?: Expense['parentAmount'] | string;
    vendor?: Expense['vendor'] | null;
};

type ExpenseBinding = components['schemas']['ExpenseBinding'];

export type ExpenseSavePayload = Omit<ExpenseBinding, 'amount' | 'parentAmount'> &
    Pick<ExpenseDraft, 'amount' | 'parentAmount'> &
    Pick<Expense, 'timestamp' | 'modified'>;

export interface ExpenseStats {
    sum: number;
    typeCount: number;
    vendorCount: number;
}

export interface Currency {
    id: string;
    code: string;
    name: string;
    symbol: string;
}

export interface ExpenseFilters {
    from?: string;
    to?: string;
    hasTransactions?: '' | 'true' | 'false';
    page: number;
    pageSize: number;
}

export interface AmountInCurrency {
    key: Currency;
    value: number;
}
