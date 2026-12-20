import { test, expect } from './fixtures';
import { scenarios } from './scenarios';
import { buildRoute } from '../src/pages/trip-overview/route';

// Synthetic GPS traces along the equator. Each pair is displacement in meters and elapsed seconds.
type Step = [number, number];
function trace(...steps: Step[]) {
    let meters = 0;
    let seconds = 0;
    const point = () => ({ lat: 0, lng: meters / 111319.49, timestamp: new Date(seconds * 1000).toISOString() });
    const samples = [point()];
    for (const [distance, duration] of steps) {
        meters += distance;
        seconds += duration;
        samples.push(point());
    }
    return samples;
}

function modes(...steps: Step[]) {
    return buildRoute(trace(...steps)).map(segment => segment.mode);
}

test('orders GPS points and splits flights without drawing a solid line underneath', () => {
    const samples = trace([30, 20], [210000, 3600], [300, 20]);
    const route = buildRoute([...samples].reverse());
    expect(route.map(segment => segment.mode)).toEqual(['walk', 'flight', 'car']);
    expect(route.map(segment => segment.path.map(point => point.lng))).toEqual([
        [samples[0].lng, samples[1].lng], [samples[1].lng, samples[2].lng], [samples[2].lng, samples[3].lng],
    ]);
});

test('only consecutive gaps above 200 km count as flights, even without timestamps', () => {
    const start = { lat: 0, lng: 0 };
    const middle = { lat: 0, lng: 0.5 };
    const end = { lat: 0, lng: 1.8 };
    expect(buildRoute([start, end])).toEqual([{ mode: 'flight', path: [start, end] }]);
    expect(buildRoute([start, middle, end])).toEqual([{ mode: 'unknown', path: [start, middle, end] }]);
    expect(buildRoute([start, { lat: 0, lng: 1.79 }])[0].mode).toBe('unknown');
    expect(buildRoute([])).toEqual([]);
    expect(buildRoute([start])).toEqual([{ mode: 'unknown', path: [start] }]);
});

test('distinguishes sustained walking, cycling and driving while keeping every point', () => {
    const walk: Step = [30, 20];
    const cycle: Step = [100, 20];
    const drive: Step = [300, 20];
    const samples = trace(walk, walk, walk, cycle, cycle, cycle, drive, drive, drive);
    const route = buildRoute(samples);
    expect(route.map(segment => segment.mode)).toEqual(['walk', 'bicycle', 'car']);
    expect(route.flatMap(segment => segment.path.slice(1).map(p => p.lng))).toEqual(samples.slice(1).map(p => p.lng));
});

test('smooths brief stops and spikes, and uses reported speed when GPS drifts', () => {
    expect(modes([150, 10], [150, 10], [0, 10], [150, 10], [150, 10])).toEqual(['car']);
    expect(modes([15, 10], [15, 10], [160, 10], [15, 10], [15, 10])).toEqual(['walk']);
    const noisy = trace([10, 2], [12, 2]).map(point => ({ ...point, speed: 1.4, accuracy: 10 }));
    expect(buildRoute(noisy).map(segment => segment.mode)).toEqual(['walk']);
});

test('requires a city-scale GPS outage between walks to suggest metro', () => {
    expect(modes([30, 20], [5000, 600], [30, 20])).toEqual(['walk', 'metro', 'walk']);
    expect(modes([300, 20], [5000, 600], [300, 20])).toEqual(['car', 'unknown', 'car']);
    expect(modes([5000, 600])).toEqual(['unknown']);
    expect(modes([30, 20], [5000, 36000], [30, 20])).toEqual(['walk', 'unknown', 'walk']);
});

test('only suggests rail for sustained direct high-speed runs', () => {
    expect(modes([1500, 30], [1500, 30], [1500, 30])).toEqual(['train']);
    expect(modes([1500, 30])).toEqual(['unknown']);
    expect(modes([1500, 30], [-1500, 30], [1500, 30])).toEqual(['unknown']);
    expect(modes([1000, 30], [1000, 30], [1000, 30])).toEqual(['car']);
});

test('leaves unreliable speeds unclassified', () => {
    expect(modes([10, 0], [1000, 1])).toEqual(['unknown']);
    const inaccurate = trace([30, 20]).map(point => ({ ...point, accuracy: 200 }));
    expect(buildRoute(inaccurate)[0].mode).toBe('unknown');
});

test('keeps a short slowdown in a car trip but allows sustained mode changes', () => {
    const driving: Step[] = Array.from({ length: 8 }, () => [70, 5]);
    const slowing: Step[] = Array.from({ length: 4 }, () => [20, 5]);
    const stopped: Step[] = Array.from({ length: 4 }, () => [0, 5]);
    expect(modes(...driving, ...slowing, ...stopped, ...slowing, ...driving)).toEqual(['car']);
    expect(modes(...driving, ...slowing, ...slowing, ...slowing, ...slowing, ...driving)).toEqual(['car', 'bicycle', 'car']);
});

test('shows only detected modes once and fits the legend on mobile', async ({ api, page }) => {
    api.useScenario(scenarios.trip);
    const journey = trace(
        [30, 20], [5000, 600], [30, 20], [210000, 3600], [300, 20],
        [0, 600], [100, 20], [0, 600], [1500, 30], [1500, 30], [1500, 30],
    );
    await page.route('**/test-api/tracking?*', route => route.fulfill({ json: journey }));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/trips/trip-1');
    const legend = page.locator('.route-legend');
    await expect(legend.locator('span')).toHaveText([
        'On foot', 'Possible metro', 'Flight', 'Car', 'Unclassified', 'Bicycle', 'Possible train',
    ]);
    await expect(legend.getByText('Possible metro').locator('i')).toHaveCSS('border-top-style', 'dotted');
    await expect(legend.getByText('Flight', { exact: true }).locator('i')).toHaveCSS('border-top-style', 'dashed');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
