import { account, expenseType, paymentType } from './data';
import { expect, test } from './fixtures';
import { scenarios } from './scenarios';

test('restores the selected account from the URL', async ({ page, api }) => {
    api.useScenario(scenarios.accounts);
    await page.route(`**/test-api/account/${account.id}/transaction`, route =>
        route.fulfill({ json: { count: 1, items: [{ id: 'tx', description: 'Linked transaction', amount: 10 }] } }));
    await page.goto('/accounts');
    await page.getByText(account.name).first().click();
    await expect(page).toHaveURL(`/accounts/${account.id}`);
    const transaction = page.getByText('Linked transaction', { exact: true });
    await expect(transaction).toBeVisible();
    await page.reload();
    await expect(transaction).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL('/accounts');
    await expect(transaction).toBeHidden();
});

test('saves a transaction description and clears it for the next transaction', async ({ page, api }) => {
    api.useScenario(scenarios.accounts);
    const transactions: unknown[] = [];
    await page.route(`**/test-api/account/${account.id}/transaction`, route => {
        if (route.request().method() === 'POST') {
            transactions.push(route.request().postDataJSON());
            return route.fulfill({ json: 1 });
        }
        return route.fulfill({ json: { count: transactions.length, items: transactions } });
    });
    await page.goto('/accounts');
    await api.assertLoaded();
    await page.getByText(account.name).first().click();

    const add = page.getByRole('button', { name: 'New Transaction' });
    await add.click();
    const dialog = page.getByRole('dialog');
    await dialog.getByPlaceholder('Amount').fill('12.50');
    await dialog.getByLabel('Description').fill('Train ticket');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toBeHidden();
    expect(transactions).toMatchObject([{ amount: 12.5, description: 'Train ticket' }]);
    await expect(page.getByText('Train ticket')).toBeVisible();
    await add.click();
    await expect(dialog.getByLabel('Description')).toHaveValue('');
});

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

test('shows transaction filters on selection and combines date, direction, link and search filters', async ({ page, api }) => {
    api.useScenario(scenarios.accounts);
    const queries: Record<string, string>[] = [];
    await page.route(`**/test-api/account/${account.id}/transaction*`, route => {
        queries.push(Object.fromEntries(new URL(route.request().url()).searchParams));
        return route.fulfill({ json: { count: 0, items: [] } });
    });

    await page.goto('/accounts');
    await api.assertLoaded();
    const search = page.getByRole('searchbox', { name: 'Search transactions' });
    await expect(search).toBeHidden();
    await page.getByText(account.name, { exact: false }).first().click();
    await expect(search).toBeVisible();
    const expense = page.getByRole('group', { name: 'Has linked expense' });
    const transaction = page.getByRole('group', { name: 'Has linked transaction' });
    await expect(expense.getByRole('radio', { name: 'Any' })).toBeChecked();
    await expect(transaction.getByRole('radio', { name: 'Any' })).toBeChecked();
    await expense.getByText('Yes').click();
    await transaction.getByText('No').click();
    await search.fill('coffee');
    await expect.poll(() => queries.at(-1)).toEqual({ HasLinkedExpense: 'true', HasLinkedTransaction: 'false', Search: 'coffee' });
    const from = page.getByLabel('From', { exact: true });
    const to = page.getByLabel('To', { exact: true });
    await from.fill('2026-03-01');
    await to.fill('2026-03-31');
    await expect.poll(() => queries.at(-1)).toEqual({
        HasLinkedExpense: 'true', HasLinkedTransaction: 'false', Search: 'coffee', From: '2026-03-01', To: '2026-03-31',
    });
    await from.clear();
    await expect.poll(() => queries.at(-1)).toEqual({
        HasLinkedExpense: 'true', HasLinkedTransaction: 'false', Search: 'coffee', To: '2026-03-31',
    });
    await to.clear();
    await search.click();
    await expense.getByText('Any').click();
    await expect.poll(() => queries.at(-1)).toEqual({ HasLinkedTransaction: 'false', Search: 'coffee' });
    const direction = page.getByRole('group', { name: 'Direction' });
    await expect(direction.getByRole('radio', { name: 'Any' })).toBeChecked();
    await direction.getByText('Ingress').click();
    await expect.poll(() => queries.at(-1)).toEqual({ HasLinkedTransaction: 'false', Search: 'coffee', AmountGreaterThanOrEqual: '0.01' });
    await direction.getByText('Egress').click();
    await expect.poll(() => queries.at(-1)).toEqual({ HasLinkedTransaction: 'false', Search: 'coffee', AmountLessThanOrEqual: '-0.01' });
    await direction.getByText('Any').click();
    await expect.poll(() => queries.at(-1)).toEqual({ HasLinkedTransaction: 'false', Search: 'coffee' });
    await transaction.getByText('Any').click();
    await expect.poll(() => queries.at(-1)).toEqual({ Search: 'coffee' });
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

test('links a transaction across accounts using an editable date range', async ({ page, api }) => {
    api.useScenario(scenarios.accounts);
    const source = { id: 'source', created: '2026-03-01T12:00:00', description: 'Outgoing transfer', amount: -50 };
    const linked = { ...source, id: 'existing', description: 'Existing transfer', amount: 50, linkedTransactionId: 'other' };
    await page.route(`**/test-api/account/${account.id}/transaction`, route =>
        route.fulfill({ json: { count: 2, items: [source, linked] } }));
    let from = '2026-02-28';
    let to = '2026-03-02';
    await page.route('**/test-api/transaction?*', route => {
        const query = new URL(route.request().url()).searchParams;
        expect(Object.fromEntries(query)).toEqual({
            From: from, To: to, PageAll: 'true', ExcludeId: source.id,
            HasLinkedTransaction: 'false', AmountGreaterThanOrEqual: '0',
        });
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
    const start = modal.getByLabel('From', { exact: true });
    const end = modal.getByLabel('To', { exact: true });
    await expect(start).toHaveValue(from);
    await expect(end).toHaveValue(to);
    await expect(confirm).toBeDisabled();
    await modal.getByRole('combobox', { name: 'Link to' }).click();
    await expect(modal.getByRole('option')).toHaveText([/Previous day/, /Same day/, /50.00.*Savings.*Incoming transfer/]);
    await modal.getByRole('option', { name: /Incoming transfer/ }).click();
    from = '2026-03-03';
    await start.fill(from);
    await modal.locator('.modal-title').click();
    await expect(confirm).toBeDisabled();
    await expect(modal.getByText('From must be on or before To.')).toBeVisible();
    to = '2026-03-04';
    await end.fill(to);
    await modal.locator('.modal-title').click();
    await modal.getByRole('combobox', { name: 'Link to' }).click();
    await expect(modal.getByRole('option')).toHaveText([/Too late/]);
    await modal.getByRole('combobox').press('Escape');
    from = '2026-03-02';
    await start.fill(from);
    await modal.locator('.modal-title').click();
    await modal.getByRole('combobox', { name: 'Link to' }).click();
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

test('opens a map at the transaction UTC timestamp on demand', async ({ page, api }) => {
    api.useScenario(scenarios.accounts);
    const transaction = { id: 'coffee', description: 'Coffee', amount: -2, created: '2026-03-01T23:59:58.123' };
    const midnight = { id: 'tea', description: 'Tea', amount: -1, created: '2026-03-01T00:00:00.456Z' };
    await page.route(`**/test-api/account/${account.id}/transaction*`, route =>
        route.fulfill({ json: { count: 2, items: [transaction, midnight] } }));
    const lookups: (string | null)[] = [];
    await page.route('**/test-api/tracking/lastLocation*', route => {
        lookups.push(new URL(route.request().url()).searchParams.get('at'));
        return route.fulfill({ json: lookups.length === 1 ? { tracking: { latitude: 45.81, longitude: 15.98 } } : {} });
    });
    await page.goto('/accounts');
    await api.assertLoaded();
    await page.getByText(account.name).first().click();

    const badge = page.getByRole('button', { name: /23:59:58$/ });
    await expect(badge).toBeVisible();
    expect(lookups).toEqual([]);
    await badge.click();
    const map = page.getByRole('region', { name: 'Map' });
    await expect(map).toBeInViewport();
    expect(lookups).toEqual([transaction.created + 'Z']);
    const position = JSON.stringify({ lat: 45.81, lng: 15.98 });
    await expect(map).toHaveAttribute('data-center', position);
    await expect(map).toHaveAttribute('data-marker', position);
    await expect(map).toHaveAttribute('data-camera-control', 'false');
    await page.keyboard.press('Escape');
    await expect(map).toBeHidden();
    const midnightBadge = page.locator(`button:has(time[datetime="${midnight.created}"])`);
    await expect(midnightBadge).toHaveText(/^1 .+ 2026$/);
    await midnightBadge.click();
    await expect(page.getByText('No location available.')).toBeVisible();
    expect(lookups[1]).toBe(midnight.created);
});
