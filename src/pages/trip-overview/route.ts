import { computeDistanceBetween } from 'spherical-geometry-js';
import type { components } from 'types/ivy-types';

type Tracking = components['schemas']['Tracking'];
type Point = { lat: number; lng: number };
type Sample = { point: Point; time: number; speed?: number | null; accuracy?: number | null };
export type TravelMode = 'walk' | 'bicycle' | 'car' | 'metro' | 'train' | 'flight' | 'unknown';
type Segment = { mode: TravelMode; path: Point[] };
type Step = {
    from: Point;
    to: Point;
    meters: number;
    seconds: number;
    kmh: number;
    continuous: boolean;
    mode: TravelMode;
};

export function coordinates(location?: Tracking): Point | undefined {
    const lat = location?.lat ?? location?.latitude;
    const lng = location?.lng ?? location?.longitude;
    if (lat != null && lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
}

const flightGapMeters = 200_000;
const maxSampleSeconds = 120;

function measure(a: Sample, b: Sample): Step {
    const meters = computeDistanceBetween(a.point, b.point);
    const seconds = (b.time - a.time) / 1000;
    const flight = meters > flightGapMeters;
    const accuracy = Math.max(a.accuracy ?? 0, b.accuracy ?? 0);
    let kmh = meters / seconds * 3.6;

    // On short intervals GPS drift can dwarf the actual displacement. Ivy reports speed in m/s.
    if (seconds <= 30 && a.speed != null && b.speed != null && a.speed >= 0 && b.speed >= 0) {
        const reported = (a.speed + b.speed) / 2;
        if (Math.abs(meters - reported * seconds) <= Math.max(10, accuracy * 2)) kmh = reported * 3.6;
    }

    return {
        from: a.point, to: b.point, meters, seconds, kmh,
        continuous: !flight && seconds > 0 && seconds <= maxSampleSeconds && accuracy <= 100 && kmh <= 350,
        mode: flight ? 'flight' : 'unknown',
    };
}

// Median speed resists isolated GPS spikes and brief stops. Never smooth across a recording gap.
function groundMode(steps: Step[], index: number): TravelMode {
    const speeds = [steps[index].kmh];
    for (const direction of [-1, 1]) {
        let elapsed = 0;
        for (let offset = 1; offset <= 5; offset++) {
            const neighbor = steps[index + offset * direction];
            if (!neighbor?.continuous || elapsed + neighbor.seconds > 45) break;
            elapsed += neighbor.seconds;
            speeds.push(neighbor.kmh);
        }
    }
    speeds.sort((a, b) => a - b);
    const speed = speeds[Math.floor(speeds.length / 2)];
    if (speed < 1) return 'unknown';
    if (speed <= 8) return 'walk';
    if (speed <= 28) return 'bicycle';
    return speed < 150 ? 'car' : 'unknown';
}

// A short slowdown between two stretches of the same ride is often a traffic light.
function bridgeSlowdowns(steps: Step[], mode: 'car' | 'bicycle') {
    let last = -1;
    let seconds = 0;
    for (let i = 0; i < steps.length; i++) {
        const step = steps[i];
        if (!step.continuous || step.kmh >= 140 || (mode === 'bicycle' && step.mode === 'car')) {
            last = -1;
        } else if (step.mode === mode) {
            if (last >= 0 && seconds <= 60) {
                for (let j = last + 1; j < i; j++) steps[j].mode = mode;
            }
            last = i;
            seconds = 0;
        } else {
            seconds += step.seconds;
        }
    }
}

function possibleMetro(steps: Step[], index: number): boolean {
    const { seconds, meters, kmh } = steps[index];
    const before = steps[index - 1];
    const after = steps[index + 1];
    // Require a break in otherwise pedestrian tracking, not just a straight line.
    return before?.mode === 'walk' && after?.mode === 'walk'
        && seconds >= Math.max(180, 3 * before.seconds, 3 * after.seconds) && seconds <= 3600
        && meters >= 1000 && meters <= 30_000 && kmh >= 10 && kmh <= 65;
}

function markFastRail(steps: Step[]) {
    // Limit rail guesses to sustained, nearly direct high-speed runs. One GPS jump isn't evidence.
    const fast = (step: Step) => step.continuous && step.kmh >= 140;
    for (let start = 0; start < steps.length;) {
        if (!fast(steps[start])) {
            start++;
            continue;
        }
        let end = start;
        let meters = 0;
        let seconds = 0;
        while (end < steps.length && fast(steps[end])) {
            meters += steps[end].meters;
            seconds += steps[end].seconds;
            end++;
        }
        if (end - start >= 3 && seconds >= 90 && meters >= 4000 && meters / seconds * 3.6 >= 155
            && computeDistanceBetween(steps[start].from, steps[end - 1].to) >= meters * 0.92) {
            for (let i = start; i < end; i++) steps[i].mode = 'train';
        }
        start = end;
    }
}

export function buildRoute(trackings: Tracking[]): Segment[] {
    const samples = trackings.flatMap(item => {
        const point = coordinates(item);
        return point ? [{ point, time: Date.parse(item.timestamp ?? ''), speed: item.speed, accuracy: item.accuracy }] : [];
    });
    if (!samples.length) return [];
    if (samples.length === 1) return [{ mode: 'unknown', path: [samples[0].point] }];

    // Keep API order when timestamps are incomplete so we don't lose intermediate points.
    if (samples.every(sample => Number.isFinite(sample.time))) {
        samples.sort((a, b) => a.time - b.time);
    }

    const steps: Step[] = [];
    for (let i = 1; i < samples.length; i++) steps.push(measure(samples[i - 1], samples[i]));
    steps.forEach((step, index) => {
        if (step.continuous) step.mode = groundMode(steps, index);
    });
    bridgeSlowdowns(steps, 'car');
    bridgeSlowdowns(steps, 'bicycle');
    markFastRail(steps);

    const segments: Segment[] = [];
    steps.forEach((step, index) => {
        const mode = step.mode === 'unknown' && possibleMetro(steps, index) ? 'metro' : step.mode;
        const last = segments.at(-1);
        if (last?.mode === mode) last.path.push(step.to);
        else segments.push({ mode, path: [step.from, step.to] });
    });
    return segments;
}
