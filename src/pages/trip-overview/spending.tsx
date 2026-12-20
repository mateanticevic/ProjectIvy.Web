import React, { useState } from 'react';
import moment from 'moment';
import { Button } from 'react-bootstrap';
import { components } from 'types/ivy-types';

type Expense = components['schemas']['Expense'];
const category = (item: Expense) => item.expenseType?.name || 'Uncategorized';
const currency = (item: Expense) => item.currency?.code || item.currency?.id || item.currency?.symbol || 'Unknown currency';
const colors = ['#109983', '#ed9654', '#6089de', '#a77ad4', '#d96378', '#93ac53'];

export const money = (amount: number, unit: string) =>
    amount.toLocaleString('hr-HR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + unit;

export function Spending({ expenses }: { expenses: Expense[] }) {
    const groups = new Map<string, Map<string, number>>();
    for (const item of expenses) {
        const unit = currency(item);
        const types = groups.get(unit) ?? new Map<string, number>();
        const name = category(item);
        types.set(name, (types.get(name) ?? 0) + (item.amount ?? 0));
        groups.set(unit, types);
    }

    return <section>
        <div className="d-flex justify-content-between align-items-baseline">
            <h2>Spending by type</h2>
            <a className="btn btn-primary trip-action" href="#expenses">{expenses.length} {expenses.length === 1 ? 'expense' : 'expenses'} ↓</a>
        </div>
        {!expenses.length && <p>No expenses linked yet.</p>}
        {[...groups].map(([unit, types]) => {
            const ranked = [...types].sort((a, b) => b[1] - a[1]);
            const rows = ranked.slice(0, 9);
            if (ranked.length > rows.length) {
                const remaining = ranked.slice(rows.length).reduce((sum, [, amount]) => sum + amount, 0);
                const label = rows.some(([name]) => name === 'Other') ? 'Remaining types' : 'Other';
                rows.push([label, remaining]);
            }
            const total = rows.reduce((sum, [, amount]) => sum + amount, 0);
            const hasRefund = rows.some(([, amount]) => amount < 0);
            const scale = hasRefund ? Math.max(...rows.map(([, amount]) => Math.abs(amount))) : total;
            return <div key={unit} className="expense-types">
                {groups.size > 1 && <small className="fw-semibold">Subtotal · {money(total, unit)}</small>}
                {rows.map(([name, amount], index) => {
                    const share = scale ? Math.abs(amount) / scale * 100 : 0;
                    return <div key={name}>
                        <div className="d-flex gap-2 align-items-baseline">
                            <span className="me-auto">{name}</span>
                            {!hasRefund && <small>{Math.round(share)}%</small>}
                            <strong>{money(amount, unit)}</strong>
                        </div>
                        <div className="type-bar">
                            <div style={{ width: share + '%', background: colors[index % colors.length] }} />
                        </div>
                    </div>;
                })}
            </div>;
        })}
    </section>;
}

export function Ledger({ expenses, unlink }: { expenses: Expense[], unlink: (id: string) => void }) {
    const [limit, setLimit] = useState(10);
    return <>
        {expenses.slice(0, limit).map(item => (
            <div className="trip-entry" key={item.id}>
                <div className="me-auto">
                    <strong>{item.comment || item.vendor?.name || category(item)}</strong>
                    <small className="d-block">{[
                        moment(item.date).format('D MMM YYYY'), category(item), item.vendor?.name, item.poi?.name,
                        item.paymentType?.name, item.files?.length ? item.files.length + ' files' : '',
                        item.needsReview && 'Needs review', item.parentCurrency && 'Parent currency ' + item.parentCurrency.code,
                    ].filter(Boolean).join(' · ')}</small>
                </div>
                <strong>{money(item.amount ?? 0, currency(item))}</strong>
                <Button size="sm" variant="outline-secondary" onClick={() => unlink(item.id)}>Unlink</Button>
            </div>
        ))}
        {limit < expenses.length && <Button variant="primary" className="trip-action" onClick={() => setLimit(limit + 10)}>Show more expenses</Button>}
    </>;
}
