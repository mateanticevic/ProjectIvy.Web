import { Moment } from 'moment';
import type { components } from 'types/ivy-types';

export interface Movement {
    id: string;
    day: string;
    distance: number;
    trackings: Tracking[];
    color: string;
}

export interface Segment {
    from: Moment;
    to?: Moment;
    trackings: Tracking[];
}

export type Tracking = components['schemas']['Tracking'] & {
    lat: number;
    lng: number;
    latitude: number;
    longitude: number;
};
