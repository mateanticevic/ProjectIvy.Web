import { formatNumber } from 'utils/format-helper';
import moment from 'moment';
import React from 'react';
import { Card } from 'react-bootstrap';

import { components } from 'types/ivy-types';
import { vendorUrl } from 'utils/cdn-helper';

type Flight = components['schemas']['Flight'];

interface Props {
    flight: Flight,
    onClick(): void,
}

const FlightItem = ({ flight, onClick }: Props) => {
    const { airline } = flight;
    return (
        <Card className="overflow-hidden cursor-pointer" onClick={onClick}>
            <Card.Body className="flight-item p-0">
                <div className="px-3 py-2 overflow-hidden">
                    <h5 className="fs-6 fw-medium mb-0 text-truncate">
                        {flight.origin?.iata} → {flight.destination?.iata}
                    </h5>
                    <small className="d-block text-body-secondary text-truncate">
                        {moment(flight.departureLocal).format('MMMM Do YYYY')}
                        {flight.distanceInKm != null && (
                            <> · <span className="flight-item-distance">{formatNumber(flight.distanceInKm)} km</span></>
                        )}
                    </small>
                </div>
                {airline?.id && (
                    <img className="position-absolute end-0 top-0" src={vendorUrl(airline.id)} alt={airline.name ?? ''} />
                )}
            </Card.Body>
        </Card>
    );
};

export default FlightItem;
