import React from 'react';
import { Button, FormLabel, FormControl, FormGroup, InputGroup, Modal, FloatingLabel, Form } from 'react-bootstrap';
import FontAwesome from 'react-fontawesome';

import Select from 'components/select';

import type { components } from 'types/ivy-types';
import type { BeerDraft } from 'types/beer';

interface Props {
    brands: components['schemas']['BeerBrand'][];
    isOpen: boolean;
    styles: components['schemas']['BeerStyle'][];
    onChange: (beer: BeerDraft) => void;
    onClose: () => void;
    onSave: () => void;
}

const BeerModal = ({ brands, isOpen, styles, onChange, onClose, onSave }: Props) => {

    return (
        <Modal
            backdrop="static"
            show={isOpen}
            onHide={onClose}
            size="sm"
        >
            <Modal.Header closeButton>
                <Modal.Title>New beer</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <div className="form-grid">
                    <FloatingLabel label="Name">
                        <Form.Control
                            type="text"
                            placeholder="Name"
                            onChange={x => onChange({ name: x.target.value })}
                        />
                    </FloatingLabel>
                    <FloatingLabel label="Brand">
                        <Select options={brands} onChange={brandId => onChange({ brandId })} />
                    </FloatingLabel>
                    <FloatingLabel label="Style">
                        <Select options={styles} onChange={styleId => onChange({ styleId })} />
                    </FloatingLabel>
                    <FormGroup>
                        <FormLabel>Abv</FormLabel>
                        <InputGroup>
                            <FormControl type="number" onChange={x => onChange({ abv: x.target.value })} />
                            <InputGroup.Text>%</InputGroup.Text>
                        </InputGroup>
                    </FormGroup>
                </div>
            </Modal.Body>
            <Modal.Footer>
                <Button variant="primary" className="w-100" onClick={() => { onSave(); onClose(); }}>
                    <FontAwesome name="save" /> Save
                </Button>
            </Modal.Footer>
        </Modal>
    );
};

export default BeerModal;
