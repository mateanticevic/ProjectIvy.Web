import moment from 'moment';
import type { components } from 'types/ivy-types';

type Schema = components['schemas'];
type Point = { lat: number; lng: number };
type Segment = { flight: boolean; path: Point[] };

export function coordinates(location?: Schema['Tracking']): Point | undefined {
    const lat = location?.lat ?? location?.latitude;
    const lng = location?.lng ?? location?.longitude;
    if (lat != null && lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
}

export function buildRoute(trackings: Schema['Tracking'][], flights: Schema['Flight'][]): Segment[] {
    const legs = flights.map(flight => ({
        departure: moment.utc(flight.departure ?? null).valueOf(),
        arrival: moment.utc(flight.arrival ?? null).valueOf(),
        origin: coordinates(flight.origin?.poi?.location),
        destination: coordinates(flight.destination?.poi?.location),
    })).filter(leg => leg.departure < leg.arrival).sort((a, b) => a.departure - b.departure);

    const points = trackings.flatMap(item => {
        const point = coordinates(item);
        return point ? [{ point, time: moment.utc(item.timestamp ?? null).valueOf() }] : [];
    });
    const timed = points.filter(item => Number.isFinite(item.time)).sort((a, b) => a.time - b.time);
    if (!legs.length || (!timed.length && points.length)) {
        return points.length ? [{ flight: false, path: points.map(item => item.point) }] : [];
    }

    const segments: Segment[] = [];
    let ground: Point[] = [];
    let cursor = 0;
    for (const leg of legs) {
        while (cursor < timed.length && timed[cursor].time <= leg.departure) {
            ground.push(timed[cursor++].point);
        }

        // GPS can be silent for the entire flight. Never join the two sides with a ground line.
        const first = cursor;
        while (cursor < timed.length && timed[cursor].time < leg.arrival) cursor++;
        const origin = leg.origin ?? ground.at(-1) ?? (first < cursor ? timed[first].point : undefined);
        const destination = leg.destination ?? timed[cursor]?.point ?? (first < cursor ? timed[cursor - 1].point : undefined);
        if (leg.origin && ground.length) ground.push(leg.origin);
        if (ground.length > 1) segments.push({ flight: false, path: ground });
        if (origin && destination && origin !== destination) {
            segments.push({ flight: true, path: [origin, destination] });
        }
        ground = leg.destination ? [leg.destination] : [];
    }
    for (; cursor < timed.length; cursor++) ground.push(timed[cursor].point);
    if (ground.length > 1) segments.push({ flight: false, path: ground });
    return segments;
}
