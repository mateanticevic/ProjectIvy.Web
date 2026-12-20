import React from 'react';
import moment from 'moment';
import { Card } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';

import { components } from 'types/ivy-types';

type Trip = components['schemas']['Trip'];

interface Props {
    trip: Trip;
    showYear?: boolean;
}

const TripItem = ({ trip, showYear }: Props) => {

    const navigate = useNavigate();
    const start = moment(trip.timestampStart ?? null).startOf('day');
    const end = moment(trip.timestampEnd ?? null).startOf('day');
    const days = end.diff(start, 'days') + 1;

    return (
        <Card className="overflow-hidden cursor-pointer" onClick={() => navigate(`/trips/${trip.id}`)}>
            <Card.Body className="trip-item p-0">
                <div className="px-3 py-2 align-self-center overflow-hidden">
                    <h5 className="fs-6 fw-medium mb-0 text-truncate">{trip.name}</h5>
                    {start.isValid() && (
                        <small className="d-block text-body-secondary text-truncate">
                            {start.format(showYear ? 'MMM YYYY' : 'MMM')}
                            {days > 0 && ` · ${days} ${days === 1 ? 'day' : 'days'}`}
                        </small>
                    )}
                </div>
                <div className="trip-item-flags">
                    {trip.countries?.slice(0, 4).map(country =>
                        <span
                            key={country.id}
                            title={country.name}
                            className={`flag-icon flag-icon-${country.id?.toLowerCase()}`}
                        />
                    )}
                </div>
            </Card.Body>
        </Card>
    );
};

export default TripItem;
