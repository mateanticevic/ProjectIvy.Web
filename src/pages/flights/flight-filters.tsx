import React, { useState } from 'react';
import { Form } from 'react-bootstrap';
import AsyncSelect from 'react-select/async';
import { DatetimeInput } from 'components';
import { paths } from 'types/ivy-types';
import { useReactSelectStyles } from 'utils/react-select-dark-theme';
import { airlineLoader, airportLoader } from 'utils/select-loaders';

export type FlightFilters = Pick<NonNullable<paths['/Flight']['get']['parameters']['query']>, 'AirlineId' | 'OriginId' | 'DestinationId' | 'From' | 'To'>;

interface SelectOption {
    value: string;
    label: string;
}

interface Props {
    onChange: (filters: FlightFilters) => void;
}

interface FilterFields {
    airlines: readonly SelectOption[];
    origin: SelectOption | null;
    destination: SelectOption | null;
    from: string;
    to: string;
}

const isInvalidRange = ({ from, to }: FilterFields) => !!(from && to && from > to);

const FlightFilterForm = ({ onChange }: Props) => {
    const [fields, setFields] = useState<FilterFields>({ airlines: [], origin: null, destination: null, from: '', to: '' });
    const selectStyles = useReactSelectStyles<SelectOption, false>();
    const airlineSelectStyles = useReactSelectStyles<SelectOption, true>();

    const updateFields = (changes: Partial<FilterFields>) => {
        const nextFields = { ...fields, ...changes };
        setFields(nextFields);
        if (isInvalidRange(nextFields)) return;
        const { airlines, origin, destination, from, to } = nextFields;
        onChange({
            ...(airlines.length > 0 && { AirlineId: airlines.map(airline => airline.value) }),
            ...(origin && { OriginId: origin.value }),
            ...(destination && { DestinationId: destination.value }),
            ...(from && { From: from }),
            ...(to && { To: `${to}T23:59:59.9999999` }),
        });
    };

    return (
        <fieldset aria-label="Flight filters" className="mt-3 d-grid gap-2">
            <Form.Group controlId="flight-airline-filter">
                <Form.Label>Airline</Form.Label>
                <AsyncSelect
                    inputId="flight-airline-filter"
                    isClearable
                    isMulti
                    loadOptions={airlineLoader}
                    onChange={airlines => updateFields({ airlines })}
                    placeholder="Any airline"
                    styles={airlineSelectStyles}
                    value={fields.airlines}
                />
            </Form.Group>
            <Form.Group controlId="flight-origin-filter">
                <Form.Label>Origin</Form.Label>
                <AsyncSelect
                    inputId="flight-origin-filter"
                    isClearable
                    loadOptions={airportLoader}
                    onChange={origin => updateFields({ origin })}
                    placeholder="Any origin"
                    styles={selectStyles}
                    value={fields.origin}
                />
            </Form.Group>
            <Form.Group controlId="flight-destination-filter">
                <Form.Label>Destination</Form.Label>
                <AsyncSelect
                    inputId="flight-destination-filter"
                    isClearable
                    loadOptions={airportLoader}
                    onChange={destination => updateFields({ destination })}
                    placeholder="Any destination"
                    styles={selectStyles}
                    value={fields.destination}
                />
            </Form.Group>
            <Form.Group controlId="flight-from-filter">
                <Form.Label>Departure from</Form.Label>
                <DatetimeInput inputProps={{ id: 'flight-from-filter' }} value={fields.from} onChange={from => updateFields({ from: from ?? '' })} />
            </Form.Group>
            <Form.Group controlId="flight-to-filter">
                <Form.Label>Departure to</Form.Label>
                <DatetimeInput inputProps={{ id: 'flight-to-filter' }} value={fields.to} onChange={to => updateFields({ to: to ?? '' })} />
            </Form.Group>
            {isInvalidRange(fields) && <div className="text-danger" role="alert">Departure from must be on or before Departure to.</div>}
        </fieldset>
    );
};

export default FlightFilterForm;
