import React, { useEffect, useRef, useState } from 'react';
import { Button } from 'react-bootstrap';
import moment from 'moment';

import { PolygonLayer } from 'models/layers';
import { trackingToLatLng } from 'utils/gmap-helper';

interface Props {
    map: google.maps.Map;
    layers: PolygonLayer[];
    deleting?: boolean;
    onConfirm?(timestamps: Set<number>): void;
}

type Point = { x: number; y: number };
type Box = { start: Point; end: Point };

const position = (event: React.PointerEvent) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
};

export default function TrackingPoints({ map, layers, deleting, onConfirm }: Props) {
    const selectable = !!onConfirm;
    const canvas = useRef<HTMLCanvasElement>(null);
    const [points, setPoints] = useState<(Point & { timestamp: number })[]>([]);
    const [box, setBox] = useState<Box>();
    const [dragging, setDragging] = useState(false);

    useEffect(() => {
        const visibleLayers = selectable ? layers : layers.filter(layer => layer.showTrackings);
        class Projection extends google.maps.OverlayView {
            onAdd() {}
            onRemove() {}
            draw() {
                const projection = this.getProjection();
                const element = canvas.current;
                if (!element) return;
                element.width = element.clientWidth;
                element.height = element.clientHeight;
                setBox(undefined);
                setPoints(visibleLayers.flatMap(layer => layer.trackings.flatMap(tracking => {
                    const pixel = projection.fromLatLngToContainerPixel(trackingToLatLng(tracking));
                    const timestamp = selectable ? moment.utc(tracking.timestamp).valueOf() : 0;
                    if (!pixel || (selectable && (!tracking.timestamp || !Number.isFinite(timestamp)))) return [];
                    return [{ x: pixel.x, y: pixel.y, timestamp }];
                })));
            }
        }
        const overlay = new Projection();
        overlay.setMap(map);
        return () => overlay.setMap(null);
    }, [map, layers, selectable]);

    const selected = new Set<number>();
    const left = box ? Math.min(box.start.x, box.end.x) : 0;
    const top = box ? Math.min(box.start.y, box.end.y) : 0;
    const width = box ? Math.abs(box.end.x - box.start.x) : 0;
    const height = box ? Math.abs(box.end.y - box.start.y) : 0;
    if (box && width && height) {
        for (const { x, y, timestamp } of points) {
            if (x >= left && x <= left + width && y >= top && y <= top + height) {
                selected.add(timestamp);
            }
        }
    }

    useEffect(() => {
        const element = canvas.current;
        const context = element?.getContext('2d');
        if (!element || !context) return;
        context.clearRect(0, 0, element.width, element.height);
        if (box) {
            context.fillStyle = 'rgba(220, 53, 69, 0.15)';
            context.fillRect(left, top, width, height);
            context.strokeStyle = '#dc3545';
            context.strokeRect(left, top, width, height);
        }
        for (const { x, y, timestamp } of points) {
            const active = selected.has(timestamp);
            context.beginPath();
            context.arc(x, y, active ? 5 : 3, 0, 2 * Math.PI);
            context.fillStyle = active ? '#dc3545' : '#212529';
            context.fill();
            context.strokeStyle = 'white';
            context.stroke();
        }
    });

    return (
        <>
            <canvas
                ref={canvas}
                aria-label={selectable ? 'Select tracking points' : 'Tracking points'}
                className="position-absolute top-0 start-0 w-100 h-100"
                style={selectable ? { touchAction: 'none', cursor: deleting ? 'wait' : 'crosshair' } : { pointerEvents: 'none' }}
                onPointerDown={event => {
                    if (!selectable || deleting || !event.isPrimary || event.button !== 0) return;
                    event.currentTarget.setPointerCapture(event.pointerId);
                    const start = position(event);
                    setDragging(true);
                    setBox({ start, end: start });
                }}
                onPointerMove={event => {
                    if (dragging && box && event.isPrimary) setBox({ ...box, end: position(event) });
                }}
                onPointerUp={event => {
                    if (!dragging || !event.isPrimary) return;
                    setDragging(false);
                    if (box) setBox({ ...box, end: position(event) });
                }}
                onPointerCancel={() => {
                    setDragging(false);
                    setBox(undefined);
                }}
            />
            {onConfirm &&
                <div className="position-absolute top-0 start-50 translate-middle-x mt-2 bg-body rounded shadow-sm p-2 text-center pe-none">
                    <span>{!box ? 'Drag a rectangle to select tracking points.' : `${selected.size} selected`}</span>
                    {!dragging && selected.size > 0 &&
                        <div className="d-flex gap-2 mt-1 pe-auto">
                            <Button size="sm" variant="secondary" disabled={deleting} onClick={() => setBox(undefined)}>Cancel</Button>
                            <Button size="sm" variant="danger" disabled={deleting} onClick={() => onConfirm(selected)}>Confirm delete</Button>
                        </div>
                    }
                </div>
            }
        </>
    );
}
