import React, { useEffect, useId, useState } from 'react';
import { MarkerF } from '@react-google-maps/api';
import moment from 'moment';
import { Badge, OverlayTrigger, Popover } from 'react-bootstrap';

import api from 'api/main';
import Map from './map';

function LocationMap({ at }: { at: string }) {
    const [location, setLocation] = useState<google.maps.LatLngLiteral | string>('Loading location…');

    useEffect(() => {
        api.tracking.getLastLocation({ at })
            .then(result => {
                const lat = result?.tracking?.latitude ?? result?.tracking?.lat;
                const lng = result?.tracking?.longitude ?? result?.tracking?.lng;
                setLocation(typeof lat === 'number' && typeof lng === 'number' ? { lat, lng } : 'No location available.');
            })
            .catch(() => setLocation('Could not load location.'));
    }, [at]);

    return typeof location === 'string' ? <span role="status">{location}</span> : (
        <Map defaultCenter={location} onLoad={map => map.setOptions({ cameraControl: false })}>
            <MarkerF position={location} />
        </Map>
    );
}

export default function DatetimeLocationBadge({ dateTime }: { dateTime?: string | null }) {
    const id = useId();
    const date = moment.utc(dateTime, moment.ISO_8601, true);
    if (!dateTime || !date.isValid()) return null;

    const at = date.toISOString();
    const isMidnight = date.hour() === 0 && date.minute() === 0 && date.second() === 0;
    const popover = (
        <Popover id={id}>
            <Popover.Body className="p-1 d-flex align-items-center justify-content-center" style={{ width: 'min(272px, 90vw)', height: 220 }}>
                <LocationMap key={at} at={at} />
            </Popover.Body>
        </Popover>
    );

    return (
        <OverlayTrigger trigger="click" placement="auto" rootClose overlay={popover}>
            <Badge as="button" type="button" bg="secondary" text="white" className="border-0" title="Show location at this time (UTC)">
                <time dateTime={at}>{date.format(isMidnight ? 'D MMM YYYY' : 'D MMM YYYY HH:mm:ss')}</time>
            </Badge>
        </OverlayTrigger>
    );
}
