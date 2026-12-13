import { account } from './data';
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

test('links a transaction across accounts within one calendar day', async ({ page, api }) => {
    api.useScenario(scenarios.accounts);
    const source = { id: 'source', created: '2026-03-01T12:00:00', description: 'Outgoing transfer', amount: -50 };
    const linked = { ...source, id: 'existing', description: 'Existing transfer', linkedTransactionId: 'other' };
    await page.route(`**/test-api/account/${account.id}/transaction`, route =>
        route.fulfill({ json: { count: 2, items: [source, linked] } }));
    await page.route('**/test-api/transaction?*', route => {
        const query = new URL(route.request().url()).searchParams;
        expect(Object.fromEntries(query)).toEqual({ From: '2026-02-28', To: '2026-03-02', PageAll: 'true', ExcludeId: source.id });
        const items = [
            source,
            { id: 'before', created: '2026-02-28T00:00:00', description: 'Previous day' },
            { id: 'same', created: source.created, description: 'Same day' },
            { id: 'target', created: '2026-03-02T23:59:59', description: 'Incoming transfer', amount: 50, account: { name: 'Savings' } },
            { id: 'outside', created: '2026-03-03T00:00:00', description: 'Too late' },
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
