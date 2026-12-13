import React from 'react';
import { Button, Col, FormLabel, FormControl, FormGroup, Modal, Row } from 'react-bootstrap';

import Select from 'components/select';
import type { components } from 'types/ivy-types';

type Poi = components['schemas']['Poi'];
type PoiDraft = Pick<Poi, 'name' | 'address'> & {
    latitude?: number | string;
    longitude?: number | string;
    poiCategoryId?: string;
};

interface Props {
    isOpen: boolean;
    categories: components['schemas']['PoiCategory'][];
    onClose: () => void;
    onPoiChange: (poi: PoiDraft) => void;
    onSave: () => void;
    poi: PoiDraft;
}

const PoiModal: React.FC<Props> = ({ categories, isOpen, onClose, onPoiChange, onSave, poi }) => {

    return (
        <Modal show={isOpen} onHide={onClose}>
            <Modal.Header closeButton>
                <Modal.Title>New poi</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <Row>
                    <Col lg={6}>
                        <FormGroup>
                            <FormLabel>Name</FormLabel>
                            <FormControl value={poi.name ?? undefined} type="text" onChange={(x) => onPoiChange({ name: (x.target as HTMLInputElement).value })} />
                        </FormGroup>
                    </Col>
                    <Col lg={6}>
                        <FormGroup>
                            <FormLabel>Category</FormLabel>
                            <Select options={categories} selected={poi.poiCategoryId} onChange={(x) => onPoiChange({ poiCategoryId: x })} hideDefaultOption={true} />
                        </FormGroup>
                    </Col>
                </Row>
                <Row>
                    <Col lg={6}>
                        <FormGroup>
                            <FormLabel>Latitude</FormLabel>
                            <FormControl value={poi.latitude} type="number" onChange={(x) => onPoiChange({ latitude: (x.target as HTMLInputElement).value })} />
                        </FormGroup>
                    </Col>
                    <Col lg={6}>
                        <FormGroup>
                            <FormLabel>Longitude</FormLabel>
                            <FormControl value={poi.longitude} type="number" onChange={(x) => onPoiChange({ longitude: (x.target as HTMLInputElement).value })} />
                        </FormGroup>
                    </Col>
                </Row>
                <Row>
                    <Col lg={12}>
                        <FormGroup>
                            <FormLabel>Address</FormLabel>
                            <FormControl value={poi.address ?? undefined} type="text" onChange={(x) => onPoiChange({ address: (x.target as HTMLInputElement).value })} />
                        </FormGroup>
                    </Col>
                </Row>
            </Modal.Body>
            <Modal.Footer>
                <Button onClick={onSave}>Save</Button>
            </Modal.Footer>
        </Modal>
    );
};

export default PoiModal;
