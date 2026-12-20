import React from 'react';
import { Card } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';

import { components } from 'types/ivy-types';

type Trip = components['schemas']['Trip'];

interface Props {
    trip: Trip;
}

const TripItem = ({ trip }: Props) => {

    const navigate = useNavigate();

    return (
        <Card className="overflow-hidden" onClick={() => navigate(`/trips/${trip.id}`)}>
            <Card.Body className="trip-item p-0">
                <h5 className="p-3 mb-0 align-self-center">
                    {trip.name}
                </h5>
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