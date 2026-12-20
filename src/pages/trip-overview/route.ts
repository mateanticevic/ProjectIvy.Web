import { computeDistanceBetween } from 'spherical-geometry-js';
import type { components } from 'types/ivy-types';

type Schema = components['schemas'];
type Point = { lat: number; lng: number };
type Segment = { flight: boolean; path: Point[] };

export function coordinates(location?: Schema['Tracking']): Point | undefined {
    const lat = location?.lat ?? location?.latitude;
    const lng = location?.lng ?? location?.longitude;
    if (lat != null && lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
}

const flightGapMeters = 100_000;

export function buildRoute(trackings: Schema['Tracking'][]): Segment[] {
    const samples = trackings.flatMap(item => {
        const point = coordinates(item);
        return point ? [{ point, time: Date.parse(item.timestamp ?? '') }] : [];
    });
    if (!samples.length) return [];

    // Keep API order when timestamps are incomplete so we don't lose intermediate points.
    if (samples.every(sample => Number.isFinite(sample.time))) {
        samples.sort((a, b) => a.time - b.time);
    }

    const segments: Segment[] = [];
    let previous = samples[0].point;
    for (let i = 1; i < samples.length; i++) {
        const current = samples[i].point;
        const flight = computeDistanceBetween(previous, current) > flightGapMeters;
        const last = segments.at(-1);
        if (last?.flight === flight) {
            last.path.push(current);
        } else {
            segments.push({ flight, path: [previous, current] });
        }
        previous = current;
    }
    return segments.length ? segments : [{ flight: false, path: [previous] }];
}
