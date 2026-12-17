import React, { useEffect, useId, useState } from 'react';
import { MarkerF } from '@react-google-maps/api';
import { FaLocationDot } from 'react-icons/fa6';
import moment from 'moment';
import { Badge, OverlayTrigger, Popover } from 'react-bootstrap';

import api from 'api/main';
import type { components } from 'types/ivy-types';
import Map from './map';

type TrackingLocation = components['schemas']['TrackingLocation'];

function locationLabel(result: TrackingLocation) {
    const { origin, destination } = result.flight ?? {};
    const from = origin?.iata?.trim() || origin?.name?.trim();
    const to = destination?.iata?.trim() || destination?.name?.trim();
    if (from && to) return `${from} → ${to}`;

    return result.location?.name?.trim() || result.city?.name?.trim();
}

function LocationMap({ at, timestamp }: { at: string; timestamp?: string }) {
    const [location, setLocation] = useState<TrackingLocation | string>('Loading location…');

    useEffect(() => {
        api.tracking.getLastLocation({ at })
            .then(result => setLocation(result ?? {}))
            .catch(() => setLocation('Could not load location.'));
    }, [at]);

    const result = typeof location === 'string' ? undefined : location;
    const lat = result?.tracking?.latitude ?? result?.tracking?.lat;
    const lng = result?.tracking?.longitude ?? result?.tracking?.lng;
    const position = typeof lat === 'number' && typeof lng === 'number' ? { lat, lng } : null;
    const label = result && locationLabel(result);

    return (
        <>
            {position ? (
                <Map defaultCenter={position} onLoad={map => map.setOptions({ cameraControl: false })}>
                    <MarkerF position={position} />
                </Map>
            ) : (
                <span role="status">{typeof location === 'string' ? location : label ? 'No coordinates available.' : 'No location available.'}</span>
            )}
            {(label || timestamp) && (
                <div
                    className="position-absolute start-50 translate-middle-x text-center text-break bg-dark bg-opacity-75 text-white fw-semibold rounded px-2 py-1 pe-none"
                    style={{ bottom: 28, width: 'max-content', maxWidth: '95%' }}
                >
                    {label && <div>{label}</div>}
                    {timestamp && <time dateTime={at}>{timestamp}</time>}
                </div>
            )}
        </>
    );
}

interface Props {
    dateTime?: string | null;
}

export default function DatetimeLocationBadge(props: Props) {
    return <DatetimeLocation {...props} variant="badge" />;
}

export function DatetimeLocationMarker(props: Props) {
    return <DatetimeLocation {...props} variant="marker" />;
}

function DatetimeLocation({ dateTime, variant }: Props & { variant: 'badge' | 'marker' }) {
    const id = useId();
    const date = moment.utc(dateTime, moment.ISO_8601, true);
    if (!dateTime || !date.isValid()) return null;

    const at = date.toISOString();
    const timestamp = date.format('D MMM YYYY HH:mm:ss [UTC]');
    const isMidnight = date.hour() === 0 && date.minute() === 0 && date.second() === 0;
    const popover = (
        <Popover id={id}>
            <Popover.Body className="position-relative p-1 d-flex align-items-center justify-content-center" style={{ width: 'min(272px, 90vw)', height: 220 }}>
                <LocationMap key={at} at={at} timestamp={variant === 'marker' ? timestamp : undefined} />
            </Popover.Body>
        </Popover>
    );

    return (
        <OverlayTrigger trigger="click" placement="auto" rootClose overlay={popover}>
            {variant === 'marker' ? (
                <button type="button" className="border-0 bg-transparent p-1 lh-1" style={{ color: 'inherit' }} aria-label={`Show location at ${timestamp}`}>
                    <FaLocationDot aria-hidden="true" />
                </button>
            ) : (
                <Badge as="button" type="button" bg="secondary" text="white" className="border-0" title="Show location at this time (UTC)">
                    <time dateTime={at}>{date.format(isMidnight ? 'D MMM YYYY' : 'D MMM YYYY HH:mm:ss')}</time>
                </Badge>
            )}
        </OverlayTrigger>
    );
}
