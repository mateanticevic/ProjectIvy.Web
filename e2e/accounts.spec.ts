import { account, expenseType, paymentType } from './data';
import { expect, test } from './fixtures';
import { scenarios } from './scenarios';

for (const width of [390, 1440]) {
    test(`positions the account menu beside its button at ${width}px`, async ({ page, api }) => {
        await page.setViewportSize({ width, height: 900 });
        api.useScenario(scenarios.accounts);
        await page.goto('/accounts');
        await api.assertLoaded();

        const actions = page.getByRole('button', { name: `Actions for ${account.name}` });
        await actions.click();
        const menu = page.locator('.dropdown-menu').filter({ has: page.getByRole('button', { name: 'Re-link', exact: true }) });
        await expect(menu).toBeInViewport();
        await expect.poll(async () => {
            const toggle = (await actions.boundingBox())!;
            const dropdown = (await menu.boundingBox())!;
            const verticalGap = Math.min(Math.abs(dropdown.y - toggle.y - toggle.height), Math.abs(toggle.y - dropdown.y - dropdown.height));
            const rightEdgeOffset = Math.abs(dropdown.x + dropdown.width - toggle.x - toggle.width);
            return Math.max(verticalGap, rightEdgeOffset);
        }).toBeLessThanOrEqual(8);
    });
}

test('re-links an account and reports the result or failure', async ({ page, api }) => {
    api.useScenario(scenarios.accounts);
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    let requests = 0;
    await page.route(`**/test-api/account/${account.id}/transaction/link`, async route => {
        expect(route.request().method()).toBe('POST');
        expect(route.request().postData()).toBeNull();
        if (++requests === 1) {
            await pending;
            await route.fulfill({ json: { linkedCount: 4, unlinkedCount: 0, totalTransactionCount: 9 } });
        } else {
            await route.fulfill({ status: 500 });
        }
    });
    await page.goto('/accounts');
    await api.assertLoaded();

    const actions = page.getByRole('button', { name: `Actions for ${account.name}` });
    const relink = page.getByRole('button', { name: 'Re-link', exact: true });
    await actions.click();
    await relink.click();
    try {
        await expect(actions).toBeDisabled();
        await expect(page.getByRole('status', { name: 'Re-linking transactions' })).toBeVisible();
    } finally {
        release();
    }
    await expect(page.getByText(`Transactions re-linked for ${account.name}. 4 linked, 0 unlinked, 9 total.`)).toBeVisible();
    await expect(actions).toBeEnabled();

    await actions.click();
    await relink.click();
    await expect(page.getByText(`Failed to re-link transactions for ${account.name}.`)).toBeVisible();
    await expect(actions).toBeEnabled();
    expect(requests).toBe(2);
});

test('debounces transaction search and keeps it when loading more', async ({ page, api }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    api.useScenario(scenarios.accounts);
    const queries: Record<string, string>[] = [];
    await page.route(`**/test-api/account/${account.id}/transaction*`, route => {
        const query = Object.fromEntries(new URL(route.request().url()).searchParams);
        queries.push(query);
        const description = query.Search ? `Coffee ${query.Page ?? 1}` : 'Lunch';
        const items = [{ id: description, description, amount: -5, created: '2026-03-01T12:00:00' }];
        return route.fulfill({ json: { count: query.Search ? 2 : 1, items } });
    });

    await page.goto('/accounts');
    await api.assertLoaded();
    await page.getByText(account.name, { exact: false }).first().click();
    await expect(page.getByText('Lunch')).toBeVisible();
    const search = page.getByRole('searchbox', { name: 'Search transactions' });
    await search.fill('co');
    await search.fill(' coffee ');
    await expect(page.getByText('Coffee 1')).toBeVisible();
    await expect(page.getByText('Lunch')).toBeHidden();
    await page.getByRole('button', { name: 'Load More' }).click();
    await expect(page.getByText('Coffee 2')).toBeVisible();
    await search.clear();
    await expect(page.getByText('Lunch')).toBeVisible();
    expect(queries).toEqual([{}, { Search: 'coffee' }, { Search: 'coffee', Page: '2' }, {}]);
});

test('links a transaction across accounts within one calendar day', async ({ page, api }) => {
    api.useScenario(scenarios.accounts);
    const source = { id: 'source', created: '2026-03-01T12:00:00', description: 'Outgoing transfer', amount: -50 };
    const linked = { ...source, id: 'existing', description: 'Existing transfer', linkedTransactionId: 'other' };
    await page.route(`**/test-api/account/${account.id}/transaction`, route =>
        route.fulfill({ json: { count: 2, items: [source, linked] } }));
    await page.route('**/test-api/transaction?*', route => {
        const query = new URL(route.request().url()).searchParams;
        expect(Object.fromEntries(query)).toEqual({ From: '2026-02-28', To: '2026-03-02', PageAll: 'true', ExcludeId: source.id, AmountGreaterThanOrEqual: '0' });
        const items = [
            { ...source, amount: 50 },
            linked,
            { ...source, id: 'zero', amount: 0 },
            { id: 'before', created: '2026-02-28T00:00:00', description: 'Previous day', amount: 0.01 },
            { id: 'same', created: source.created, description: 'Same day', amount: 20 },
            { id: 'target', created: '2026-03-02T23:59:59', description: 'Incoming transfer', amount: 50, account: { name: 'Savings' } },
            { id: 'outside', created: '2026-03-03T00:00:00', description: 'Too late', amount: 50 },
        ];
        return route.fulfill({ json: { count: items.length, items } });
    });
    let requests = 0;
    await page.route('**/test-api/transaction/source/link/target', route => {
        expect(route.request().method()).toBe('PUT');
        expect(route.request().postData()).toBeNull();
        return route.fulfill({ status: ++requests === 1 ? 500 : 200 });
    });

    await page.goto('/accounts');
    await api.assertLoaded();
    await page.getByText(account.name, { exact: false }).first().click();
    const icons = page.getByRole('img', { name: 'Linked', exact: true });
    await expect(icons).toHaveCount(1);
    await page.getByRole('button', { name: 'Actions for Outgoing transfer' }).click();
    await page.getByRole('button', { name: 'Link', exact: true }).click();
    const modal = page.getByRole('dialog');
    const confirm = modal.getByRole('button', { name: 'Link', exact: true });
    await expect(confirm).toBeDisabled();
    await modal.getByRole('combobox', { name: 'Link to' }).click();
    await expect(modal.getByRole('option')).toHaveText([/Previous day/, /Same day/, /50.00.*Savings.*Incoming transfer/]);
    await modal.getByRole('option', { name: /Incoming transfer/ }).click();
    expect(requests).toBe(0);
    await confirm.click();
    await expect(modal.getByText(/Could not link/)).toBeVisible();
    await confirm.click();
    await expect(modal).toBeHidden();
    await expect(page.getByText('Transactions linked.')).toBeVisible();
    await expect(icons).toHaveCount(2);
    expect(requests).toBe(2);
});

test('offers only debits for a credit and disables linking for zero amounts', async ({ page, api }) => {
    api.useScenario(scenarios.accounts);
    const credit = { id: 'credit', created: '2026-03-01T12:00:00', description: 'Credit', amount: 50 };
    const zero = { ...credit, id: 'zero', description: 'Zero', amount: 0 };
    await page.route(`**/test-api/account/${account.id}/transaction`, route =>
        route.fulfill({ json: { count: 2, items: [credit, zero] } }));
    await page.route('**/test-api/transaction?*', route => {
        const query = new URL(route.request().url()).searchParams;
        expect(query.get('AmountLessThanOrEqual')).toBe('0');
        expect(query.has('AmountGreaterThanOrEqual')).toBe(false);
        const items = [zero, { ...credit, id: 'other' }, { ...credit, id: 'debit', description: 'Debit', amount: -0.01 }];
        return route.fulfill({ json: { count: items.length, items } });
    });

    await page.goto('/accounts');
    await api.assertLoaded();
    await page.getByText(account.name, { exact: false }).first().click();
    const link = page.getByRole('button', { name: 'Link', exact: true });
    await page.getByRole('button', { name: 'Actions for Zero' }).click();
    await expect(link).toBeDisabled();
    await page.getByRole('button', { name: 'Actions for Credit' }).click();
    await link.click();
    await page.getByRole('combobox', { name: 'Link to' }).click();
    await expect(page.getByRole('option')).toHaveText([/Debit/]);
});

test('creates an expense linked to the selected debit', async ({ page, api }) => {
    api.useScenario(scenarios.accounts);
    const debit = { id: 'debit', created: '2026-03-01T18:35:00', description: 'Lunch', amount: -12.5 };
    const linked = { ...debit, id: 'linked', description: 'Dinner', linkedExpenseId: 'expense-2' };
    const credit = { ...debit, id: 'credit', description: 'Refund', amount: 12.5 };
    await page.route(`**/test-api/account/${account.id}/transaction`, route =>
        route.fulfill({ json: { count: 3, items: [debit, linked, credit] } }));
    await page.route('**/test-api/expenseType', route => route.fulfill({ json: [expenseType] }));
    await page.route('**/test-api/common/paymentType', route => route.fulfill({ json: [paymentType] }));
    await page.route('**/test-api/vendor?*', route => route.fulfill({ json: { items: [{ id: 'cafe', name: 'Cafe' }] } }));
    const requests: unknown[] = [];
    await page.route('**/test-api/expense', route => {
        expect(route.request().method()).toBe('POST');
        requests.push(route.request().postDataJSON());
        return requests.length === 1 ? route.fulfill({ status: 500 }) : route.fulfill({ json: 'expense-1' });
    });

    await page.goto('/accounts');
    await api.assertLoaded();
    await page.getByText(account.name).first().click();
    const expectNoCreateExpense = async (description: string) => {
        await page.getByRole('button', { name: `Actions for ${description}` }).click();
        await expect(page.getByRole('button', { name: 'Link', exact: true })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Create expense' })).toBeHidden();
        await page.keyboard.press('Escape');
    };
    await expectNoCreateExpense('Dinner');
    await expectNoCreateExpense('Refund');
    await page.getByRole('button', { name: 'Actions for Lunch' }).click();
    await page.getByRole('button', { name: 'Create expense' }).click();
    const modal = page.getByRole('dialog');
    await expect(modal.getByText(/2026-03-01.*12.50 EUR/)).toBeVisible();
    await expect(modal.getByLabel('Comment')).toHaveValue(debit.description);
    await modal.getByLabel('Comment').fill('Lunch at the cafe');
    const confirm = modal.getByRole('button', { name: 'Create expense' });
    await expect(confirm).toBeDisabled();
    await modal.getByLabel('Expense type').selectOption(expenseType.id);
    await modal.getByLabel('Vendor').click();
    await modal.getByRole('option', { name: 'Cafe' }).click();
    await modal.getByLabel('Payment type').selectOption(paymentType.id);
    expect(requests).toHaveLength(0);
    await confirm.click();
    await expect(modal.getByText(/Could not create/)).toBeVisible();
    await confirm.click();
    await expect(modal).toBeHidden();
    await expect(page.getByText('Expense created and linked to the transaction.')).toBeVisible();
    await expectNoCreateExpense('Lunch');
    const payload = {
        date: '2026-03-01', datePaid: '2026-03-01', currencyId: account.currency.id, amount: 12.5,
        expenseTypeId: expenseType.id, paymentTypeId: paymentType.id, vendorId: 'cafe', comment: 'Lunch at the cafe', transactionIds: [debit.id],
    };
    expect(requests).toEqual([payload, payload]);
});
