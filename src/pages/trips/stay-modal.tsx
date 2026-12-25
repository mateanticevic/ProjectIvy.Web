import React from 'react';
import { Modal, Button, FormGroup, FormLabel, FormCheck, Alert } from 'react-bootstrap';
import ReactSelect from 'react-select';
import AsyncSelect from 'react-select/async';
import { DateFormElement } from 'components';
import { cityLoader } from 'utils/select-loaders';
import { components } from 'types/ivy-types';
import moment from 'moment';
import { useReactSelectStyles } from 'utils/react-select-dark-theme';

type Stay = components['schemas']['Stay'];

interface Props {
    buttonIsLoading: boolean;
    error?: string | null;
    isOpen: boolean;
    stay?: Stay | null;
    onClose: () => void;
    onChange: (stay: Partial<Stay>) => void;
    onSave: () => void;
    countries: components['schemas']['Country'][];
}

const StayModal: React.FC<Props> = ({ buttonIsLoading, error, isOpen, stay, onClose, onChange, onSave, countries }) => {
    const reactSelectStyles = useReactSelectStyles();
    const isEditing = !!stay?.id;

    return (
        <Modal show={isOpen} onHide={onClose}>
            <Modal.Header closeButton>
                <Modal.Title>{isEditing ? 'Edit Stay' : 'Add Stay'}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                {error && <Alert variant="danger">{error}</Alert>}
                <DateFormElement
                    label="From"
                    value={moment(stay?.from).format('YYYY-MM-DD')}
                    onChange={from => onChange({ from: from ?? '' })}
                />
                <DateFormElement
                    label="To"
                    value={(stay?.to ? moment(stay.to) : moment().add(1, 'days')).format('YYYY-MM-DD')}
                    onChange={to => onChange({ to: to ?? '' })}
                />
                <FormGroup>
                    <FormLabel>Country</FormLabel>
                    <ReactSelect
                        isDisabled={stay?.city != null}
                        options={countries.map(x => ({ value: x.id, label: x.name }))}
                        value={stay?.country ? { value: stay.country.id, label: stay.country.name } : null}
                        onChange={country => onChange({ country: { id: country?.value, name: country?.label } })}
                        styles={reactSelectStyles}
                    />
                </FormGroup>
                <FormGroup>
                    <FormLabel>City</FormLabel>
                    <AsyncSelect
                        defaultOptions
                        loadOptions={cityLoader}
                        value={stay?.city ? { value: stay.city.id, label: stay.city.name } : null}
                        onChange={city => onChange({ city: { id: city?.value, name: city?.label } })}
                        styles={reactSelectStyles}
                    />
                </FormGroup>
                <FormCheck
                    id="stay-is-booked"
                    label="Booked"
                    checked={stay?.isBooked ?? false}
                    onChange={event => onChange({ isBooked: event.target.checked })}
                />
            </Modal.Body>
            <Modal.Footer>
                <Button variant="secondary" onClick={onClose}>
                    Cancel
                </Button>
                <Button
                    variant="primary"
                    onClick={onSave}
                    disabled={buttonIsLoading}
                >
                    {buttonIsLoading ? 'Saving...' : isEditing ? 'Update Stay' : 'Save Stay'}
                </Button>
            </Modal.Footer>
        </Modal>
    );
};

export default StayModal;
