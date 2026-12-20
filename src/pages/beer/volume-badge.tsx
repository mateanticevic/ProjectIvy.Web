import { formatNumber } from 'utils/format-helper';
import React from 'react';
import { Badge } from 'react-bootstrap';

interface Props {
    volume: number;
}

export const VolumeBadge = ({ volume }: Props) => <Badge bg="primary" title={`${formatNumber(volume / 1000)}L`}>{formatNumber(Math.ceil(volume / 1000))}L</Badge>;