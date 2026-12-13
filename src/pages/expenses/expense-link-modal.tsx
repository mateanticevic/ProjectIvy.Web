import React from 'react';
import { Button, FormLabel, FormGroup, Modal } from 'react-bootstrap';
import { FaLink } from 'react-icons/fa';
import AsyncSelect from 'react-select/async';

import { tripLoader } from 'utils/select-loaders';
import { useReactSelectStyles } from 'utils/react-select-dark-theme';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    onLink: () => Promise<unknown>;
    onTripChange: (trip: { value: string; label: string } | null) => void;
}

const ExpenseLinkModal = ({ isOpen, onClose, onLink, onTripChange }: Props) => {
    const reactSelectStyles = useReactSelectStyles<{ value: string; label: string }, false>();

    const onLinkClick = () => onLink().then(onClose);

    return (
        <Modal
            backdrop="static"
            show={isOpen}
            onHide={onClose}
            size="sm"
        >
            <Modal.Header closeButton>
                <Modal.Title>Link expense</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <FormGroup>
                    <FormLabel>Trip</FormLabel>
                    <AsyncSelect<{ value: string; label: string }>
                        defaultOptions
                        loadOptions={tripLoader}
                        onChange={onTripChange}
                        styles={reactSelectStyles}
                    />
                </FormGroup>
            </Modal.Body>
            <Modal.Footer>
                <Button variant="primary" onClick={onLinkClick}>
                    <FaLink /> Link
                </Button>
            </Modal.Footer>
        </Modal>
    );
};

export default ExpenseLinkModal;
