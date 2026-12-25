import { test, expect } from './fixtures';
import { scenarios } from './scenarios';
import { movie, paged } from './data';

test('imports a CSV and refreshes the movies table', async ({ page, api }) => {
    api.useScenario(scenarios.movies);
    await page.goto('/movies');
    await expect(page.getByText(movie.title)).toBeVisible();
    await api.assertLoaded();

    await page.route('**/movie/import', async route => {
        await page.route('**/movie?*', request => request.fulfill({
            json: paged({ ...movie, title: 'Imported movie' }),
        }));
        await route.fulfill({ status: 200, body: '' });
    });
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Import CSV' }).click();
    const upload = page.waitForRequest('**/movie/import');
    await (await chooser).setFiles({ name: 'movies.csv', mimeType: 'text/csv', buffer: Buffer.from('Title\nImported movie') });
    const request = await upload;
    expect(request.method()).toBe('POST');
    expect(request.headers()['content-type']).toContain('multipart/form-data; boundary=');
    expect(request.postData()).toContain('name="file"; filename="movies.csv"');
    await expect(page.getByRole('cell', { name: 'Imported movie' })).toBeVisible();
});
