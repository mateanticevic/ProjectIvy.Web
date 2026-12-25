import React from 'react';
import { Card, Col, Container, Form, FormGroup, FormLabel, Row, ToggleButton, ToggleButtonGroup } from 'react-bootstrap';
import { BiRectangle } from 'react-icons/bi';
import { InfoWindow, Marker, Polyline } from '@react-google-maps/api';
import { MdDelete, MdLocationOn, MdToday } from 'react-icons/md';
import { FaPlus, FaRegCalendarAlt } from 'react-icons/fa';
import { Ri24HoursFill, RiDragMove2Fill } from 'react-icons/ri';
import moment from 'moment';
import mtz from 'moment-timezone';
import _ from 'lodash';
import * as geometry from 'spherical-geometry-js';
import ReactSelect from 'react-select';

import { Page } from 'pages/page';
import { DateFormElement, Map, Select } from 'components';
import { UserContext } from 'contexts/user-context';
import { User } from 'types/users';
import { components } from 'types/ivy-types';
import api from 'api/main';
import ButtonWithSpinner from 'components/button-with-spinner';
import { Geohash, Layer } from 'types/location';
import { pointsToLatLng, trackingsToLatLng, trackingToLatLng } from 'utils/gmap-helper';
import { MapMode, NewType } from 'consts/location';
import { getSegments, PolygonLayer, TrackingLayer } from 'models/layers';
import PolylineLayer from './polyline-layer';
import GeohashInfo from './geohash-info';
import { iconUrl } from 'utils/cdn-helper';
import NewTrackingModal from './new-tracking-modal';
import AsyncSelect from 'react-select/async';
import { locationLoader, routeLoader } from 'utils/select-loaders';
import { FaLocationCrosshairs } from 'react-icons/fa6';
import NewLocationModal from './new-location-modal';
import { CgDetailsMore } from 'react-icons/cg';
import { DateMode, LastNDays, PolygonProps, RoutePoints, lastNDaysMapping, lastNDaysOptions, nextPolylineColor } from './constants';
import TrackingPoints from './tracking-points';
import GeohashCard from './geohash-card';
import GeohashSpinner from './geohash-spinner';
import ViewportGeohashes, { GeohashViewport } from './viewport-geohashes';
import { getReactSelectStyles, isDarkTheme } from 'utils/react-select-dark-theme';

type Route = components['schemas']['Route'];
type Tracking = components['schemas']['Tracking'];
type LocationType = components['schemas']['LocationType'];
type LocationBinding = components['schemas']['LocationBinding'];
type TrackingBinding = components['schemas']['TrackingBinding'];

interface Props {
    toast: (title: string, message: string) => void;
}

interface State {
    allYearsOnDate: boolean,
    dateMode: DateMode,
    deleting?: boolean,
    geohashesEnabled: boolean,
    filterDay?: string,
    geohashPrecision: number,
    geohashBounds?: GeohashViewport,
    geohashRefresh: number,
    last?: Tracking,
    lastNDays: LastNDays,
    layers: Layer[],
    locationTypes: LocationType[],
    mapMode: MapMode,
    mapZoom: number,
    newLocationModalOpened: boolean,
    newTrackingModalOpened: boolean,
    newLocation: LocationBinding,
    newTracking: TrackingBinding,
    newType: NewType,
    polygonLayers: PolygonLayer[],
    routePopup?: { layerId: string, position: google.maps.LatLng, timestamp: string },
    requestActive: boolean,
    routes: Route[],
    routePoints: RoutePoints[],
    routeLayers: google.maps.LatLng[],
    selectedGeohashLayers: [],
    selectedGeohashes: string[],
    selectedGeohashItems: Geohash[],
    timezone?: string,
}

const areLayersEqual = (oldProps: PolygonProps, newProps: PolygonProps) => {
    const oldLayers = oldProps.layers;
    const newLayers = newProps.layers;

    if (oldLayers.length !== newLayers.length || oldLayers.length === 0) {
        return false;
    }

    for (let i = 0; i < oldLayers.length; i++) {
        const oldPolygonLayer = oldLayers[i];
        const newPolygonLayer = newLayers[i];
        if (oldPolygonLayer.showTrackings !== newPolygonLayer.showTrackings
            || oldPolygonLayer.showStops !== newPolygonLayer.showStops
            || oldPolygonLayer.trackings.length !== newPolygonLayer.trackings.length) {
            return false;
        }
    }
    return true;
};

class TrackingPage extends Page<Props, State> {

    map?: google.maps.Map;
    reactSelectStyles = getReactSelectStyles(isDarkTheme());

    state: State = {
        allYearsOnDate: false,
        dateMode: DateMode.Day,
        geohashesEnabled: false,
        filterDay: moment().format('YYYY-MM-DD'),
        geohashPrecision: 1,
        geohashRefresh: 0,
        lastNDays: LastNDays.One,
        layers: [],
        locationTypes: [],
        mapMode: MapMode.Drag,
        mapZoom: 0,
        newLocationModalOpened: false,
        newTrackingModalOpened: false,
        newLocation: {
        },
        newTracking: {
        },
        newType: NewType.Location,
        polygonLayers: [],
        requestActive: false,
        routes: [],
        routePoints: [],
        selectedGeohashLayers: [],
        selectedGeohashes: [],
        selectedGeohashItems: [],
    };

    componentDidMount() {
        api.tracking.getLastLocation()
            .then(response => this.setState({ last: response.tracking }));

        api.location.getTypes()
            .then(locationTypes => this.setState({ locationTypes }));
    };

    render() {
        const { allYearsOnDate, dateMode, geohashesEnabled, filterDay, last, layers, geohashPrecision, mapMode, locationTypes, polygonLayers, requestActive, routePopup, selectedGeohashes, selectedGeohashItems, timezone } = this.state;
        const { newLocation, newTracking, newLocationModalOpened, newTrackingModalOpened } = this.state;

        const routeDate = routePopup && (timezone ? mtz.utc(routePopup.timestamp).tz(timezone) : moment(routePopup.timestamp));
        const isMapReady = !!last;
        const deleteMode = mapMode === MapMode.Delete;

        const timezoneOptions = mtz?.tz?.names()?.map(tz => { return { value: tz, label: tz }; }) ?? [];
        const defaultTimezone = timezoneOptions.find(tz => tz.value == 'Europe/Zagreb');

        if (!this.state.timezone) {
            this.setState({ timezone: defaultTimezone?.value });
        }

        return (
            <Container>
                <Row>
                    <Col lg={3}>
                        <Card>
                            <Card.Header>Draw lines</Card.Header>
                            <Card.Body>
                                <FormGroup>
                                    <FormLabel>Time</FormLabel>
                                    {dateMode == DateMode.Day &&
                                        <DateFormElement value={filterDay} onChange={filterDay => this.setState({ filterDay: filterDay ?? '' })} />
                                    }
                                    {dateMode == DateMode.Last &&
                                        <FormGroup>
                                            <Select
                                                options={lastNDaysOptions}
                                                hideDefaultOption
                                                onChange={lastNDays => this.setState({ lastNDays: lastNDays as LastNDays })}
                                            />
                                        </FormGroup>
                                    }
                                </FormGroup>
                                <FormGroup>
                                    <FormLabel>Mode</FormLabel>
                                    <ToggleButtonGroup
                                        name="time-options"
                                        size="sm"
                                        type="radio"
                                        value={dateMode}
                                        onChange={dateMode => this.setState({ dateMode })}
                                    >
                                        <ToggleButton id="date-mode-day" value={DateMode.Day}><MdToday /> Day</ToggleButton>
                                        <ToggleButton id="date-mode-range" value={DateMode.Range}><FaRegCalendarAlt /> Range</ToggleButton>
                                        <ToggleButton id="date-mode-last" value={DateMode.Last}><Ri24HoursFill /> Last</ToggleButton>
                                    </ToggleButtonGroup>
                                </FormGroup>
                                <FormGroup>
                                    <FormLabel>Timezone</FormLabel>
                                    <ReactSelect
                                        options={timezoneOptions}
                                        onChange={option => this.setState({ timezone: option.value })}
                                        value={defaultTimezone}
                                        styles={this.reactSelectStyles}
                                    />
                                </FormGroup>
                                <FormGroup>
                                    <Form.Check
                                        id="all-years-on-date"
                                        type="checkbox"
                                        label="All years on this date"
                                        checked={allYearsOnDate}
                                        onChange={event => this.setState({ allYearsOnDate: event.target.checked })}
                                    />
                                </FormGroup>
                                <div className="form-grid">
                                    <ButtonWithSpinner
                                        isLoading={requestActive}
                                        onClick={this.draw}
                                    >
                                        Draw
                                    </ButtonWithSpinner>
                                </div>
                            </Card.Body>
                        </Card>
                        <GeohashCard
                            enabled={geohashesEnabled}
                            precision={geohashPrecision}
                            onEnabledChange={geohashesEnabled => this.setState({ geohashesEnabled }, this.onViewportChanged)}
                            onPrecisionChange={geohashPrecision => this.setState({ geohashPrecision })}
                        />
                        <Card>
                            <Card.Header>Layers</Card.Header>
                            <Card.Body>
                                <FormGroup>
                                    <FormLabel>Locations</FormLabel>
                                    <AsyncSelect
                                        loadOptions={locationLoader}
                                        onChange={route => this.onRouteClick(route.value, route.label)}
                                        defaultOptions
                                        styles={this.reactSelectStyles}
                                    />
                                </FormGroup>
                                <FormGroup>
                                    <FormLabel>Routes</FormLabel>
                                    <AsyncSelect
                                        loadOptions={routeLoader}
                                        onChange={route => this.onRouteClick(route.value, route.label)}
                                        defaultOptions
                                        styles={this.reactSelectStyles}
                                    />
                                </FormGroup>
                            </Card.Body>
                        </Card>
                    </Col>
                    <Col lg={9}>
                        <Card>
                            <Card.Body className="padding-0 panel-large position-relative">
                                {isMapReady &&
                                    <Map
                                        defaultZoom={15}
                                        defaultCenter={{ lat: last.latitude, lng: last.longitude }}
                                        onClick={this.onMapClick}
                                        onZoomChanged={() => this.map && this.setState({ mapZoom: this.map.getZoom() })}
                                        onLoad={map => this.map = map}
                                        onIdle={this.onViewportChanged}
                                        onBoundsChanged={this.onViewportChanged}
                                    >
                                        {polygonLayers.map(layer =>
                                            <Polyline
                                                key={layer.id}
                                                path={trackingsToLatLng(layer.trackings)}
                                                options={{ strokeColor: layer.color, strokeWeight: 5, clickable: mapMode === MapMode.Drag || mapMode === MapMode.Details }}
                                                onClick={event => this.onPolylineClick(layer, event.latLng)}
                                            />
                                        )}
                                        {routePopup && routeDate &&
                                            <InfoWindow position={routePopup.position} onCloseClick={this.closeRoutePopup}>
                                                <strong className="text-dark">{routeDate.format('dddd, D MMMM YYYY')}</strong>
                                            </InfoWindow>
                                        }
                                        <this.renderStopsMemoized layers={polygonLayers} />
                                        {layers.filter(layer => layer instanceof TrackingLayer).map(layer => layer as TrackingLayer).map(layer =>
                                            <Marker
                                                key={layer.id}
                                                position={trackingToLatLng(layer.tracking)}
                                            />
                                        )}
                                        {polygonLayers.map(layer =>
                                            <React.Fragment key={layer.id}>
                                                {layer.endTracking !== layer.trackings[layer.trackings.length - 1] &&
                                                    <Marker
                                                        key={`${layer.id}-trim-out`}
                                                        icon={iconUrl('bracket-right')}
                                                        position={trackingToLatLng(layer.endTracking)}
                                                    />
                                                }
                                                {layer.startTracking !== layer.trackings[0] &&
                                                    <Marker
                                                        key={`${layer.id}-trim-in`}
                                                        icon={iconUrl('bracket-left')}
                                                        position={trackingToLatLng(layer.startTracking)}
                                                    />
                                                }
                                            </React.Fragment>
                                        )}
                                        {geohashesEnabled &&
                                            <ViewportGeohashes
                                                key={geohashPrecision}
                                                bounds={this.state.geohashBounds}
                                                precision={geohashPrecision}
                                                refresh={this.state.geohashRefresh}
                                                selected={selectedGeohashes}
                                                onClick={this.onGeohashSegmentClick}
                                            />
                                        }
                                        {this.state.routePoints.map(routePoints =>
                                            <Polyline
                                                key={routePoints.route.id}
                                                path={pointsToLatLng(routePoints.points)}
                                                options={{ strokeColor: '#0a58ca', strokeWeight: 2 }}
                                            />
                                        )}
                                    </Map>
                                }
                                {this.map && (deleteMode || polygonLayers.some(layer => layer.showTrackings)) &&
                                    <TrackingPoints
                                        key={deleteMode ? 'delete' : 'display'}
                                        map={this.map}
                                        layers={polygonLayers}
                                        deleting={this.state.deleting}
                                        onConfirm={deleteMode ? this.deleteTrackings : undefined}
                                    />
                                }
                            </Card.Body>
                            <Card.Footer className="d-flex align-items-center flex-wrap gap-2">
                                <ToggleButtonGroup
                                    type="radio"
                                    name="options"
                                    value={mapMode}
                                    onChange={mapMode => this.setState({ mapMode, routePopup: undefined })}
                                >
                                    <ToggleButton disabled={this.state.deleting} id="map-mode-drag" value={MapMode.Drag}><RiDragMove2Fill /> Drag</ToggleButton>
                                    <ToggleButton disabled={this.state.deleting} id="map-mode-drop" value={MapMode.Drop}><MdLocationOn /> Drop</ToggleButton>
                                    <ToggleButton disabled={this.state.deleting} id="map-mode-select" value={MapMode.Select}><BiRectangle /> Select</ToggleButton>
                                    <ToggleButton disabled={this.state.deleting} id="map-mode-details" value={MapMode.Details}><CgDetailsMore /> Details</ToggleButton>
                                    <ToggleButton disabled={this.state.deleting} id="map-mode-new" value={MapMode.New}><FaPlus /> New</ToggleButton>
                                    <ToggleButton disabled={this.state.deleting} id="map-mode-delete" value={MapMode.Delete} variant="danger"><MdDelete /> Delete</ToggleButton>
                                </ToggleButtonGroup>
                                {mapMode === MapMode.New &&
                                    <ToggleButtonGroup
                                        type="radio"
                                        name="options"
                                        value={mapMode}
                                        onChange={newType => this.setState({ newType })}
                                    >
                                        <ToggleButton id="new-type-location" value={NewType.Location}><MdLocationOn /> Location</ToggleButton>
                                        <ToggleButton id="new-type-tracking" value={NewType.Tracking}><FaLocationCrosshairs /> Tracking</ToggleButton>
                                    </ToggleButtonGroup>
                                }
                                <GeohashSpinner />
                            </Card.Footer>
                        </Card>
                        {polygonLayers.map(layer =>
                            <PolylineLayer
                                key={layer.id}
                                layer={layer}
                                timezone={timezone}
                                onEndMarkerMoved={endTracking => this.onLayerUpdated(layer, { endTracking })}
                                onClip={() => this.onPolygonClip(layer)}
                                onColorChange={color => this.onLayerUpdated(layer, { color })}
                                onRemove={() => this.onRemoveLayer(layer)}
                                onStartMarkerMoved={startTracking => this.onLayerUpdated(layer, { startTracking })}
                                onShowStopsToggle={() => this.onLayerUpdated(layer, { showStops: !layer.showStops })}
                                onShowTrackingsToggle={() => this.onLayerUpdated(layer, { showTrackings: !layer.showTrackings })}
                            />
                        )}
                        {selectedGeohashItems.map(geohash =>
                            <GeohashInfo
                                key={_.uniqueId()}
                                geohash={geohash}
                                onDelete={() => this.onDeleteGeohashTrackings(geohash)}
                                onRemove={() => this.onRemoveGeohashInfo(geohash)}
                            />
                        )}
                    </Col>
                </Row>
                <NewTrackingModal
                    isOpen={newTrackingModalOpened}
                    tracking={newTracking}
                    onChange={this.onNewTrackingChanged}
                    onClose={() => this.setState({ newTrackingModalOpened: false })}
                    onSave={this.onNewTrackingSave}
                />
                <NewLocationModal
                    isOpen={newLocationModalOpened}
                    location={newLocation}
                    types={locationTypes}
                    onChange={this.onNewLocationChanged}
                    onClose={() => this.setState({ newLocationModalOpened: false })}
                    onSave={this.onNewLocationSave}
                />
            </Container>
        );
    };

    dateFilter = () => {
        const { dateMode, filterDay, lastNDays } = this.state;
        if (dateMode === DateMode.Day && filterDay) {
            return {
                from: filterDay,
                to: moment(filterDay).add(1, 'days').format('YYYY-MM-DD')
            };
        }
        else if (dateMode === DateMode.Last)
            return {
                from: moment().subtract(lastNDaysMapping[lastNDays], 'day').format('YYYY-MM-DD')
            };
        return {

        };
    };

    allYearsDates = () => {
        const { allYearsOnDate, dateMode, filterDay } = this.state;
        const trackingStartDate = (this.context as User).trackingStartDate;

        if (!allYearsOnDate || dateMode !== DateMode.Day || !filterDay || !trackingStartDate) {
            return null;
        }

        const chosen = moment(filterDay, 'YYYY-MM-DD');
        const start = moment(trackingStartDate).startOf('day');
        const month = chosen.month();
        const date = chosen.date();
        const days: string[] = [];

        for (let year = chosen.year(); year >= start.year(); year--) {
            const day = moment({ year, month, date });
            if (day.month() !== month || day.date() !== date) {
                continue;
            }
            if (day.isBefore(start, 'day') || day.isAfter(chosen, 'day')) {
                continue;
            }
            days.push(day.format('YYYY-MM-DD'));
        }

        return days;
    };

    draw = async () => {
        this.setState({ requestActive: true });

        const days = this.allYearsDates();
        let results: Tracking[][];
        try {
            results = days
                ? await Promise.all(days.map(day => api.tracking.get(this.dayFilters(day))))
                : [await api.tracking.get(this.drawFilters())];
        } catch {
            this.props.toast('Failed', 'Could not load tracking data.');
            return;
        } finally {
            this.setState({ requestActive: false });
        }

        const trackingsByDay = results.filter(trackings => trackings.length > 0);
        if (trackingsByDay.length === 0) {
            this.props.toast('Tracking', 'No tracking data found for the selected dates.');
            return;
        }

        this.setState(state => {
            const polygonLayers = [...state.polygonLayers];
            trackingsByDay.forEach(trackings => {
                const layer = new PolygonLayer(trackings, state.timezone);
                layer.color = nextPolylineColor(polygonLayers.map(existing => existing.color));
                polygonLayers.push(layer);
            });
            return { polygonLayers };
        });

        const bounds = new google.maps.LatLngBounds();
        trackingsByDay.flat().forEach(tracking => bounds.extend(trackingToLatLng(tracking)));
        if (!bounds.isEmpty()) {
            this.map?.fitBounds(bounds);
        }
    };

    drawFilters = () => {
        const filters = this.dateFilter();
        if (this.state.timezone) {
            filters.from = mtz.tz(filters.from, this.state.timezone).utc().format('YYYY-MM-DD HH:mm');
            filters.to = mtz.tz(filters.to, this.state.timezone).utc().format('YYYY-MM-DD HH:mm');
        }
        return filters;
    };

    dayFilters = (day: string) => {
        const filters = {
            from: day,
            to: moment(day).add(1, 'days').format('YYYY-MM-DD'),
        };

        if (this.state.timezone) {
            return {
                from: mtz.tz(filters.from, this.state.timezone).utc().format('YYYY-MM-DD HH:mm'),
                to: mtz.tz(filters.to, this.state.timezone).utc().format('YYYY-MM-DD HH:mm'),
            };
        }

        return filters;
    };

    onViewportChanged = () => {
        const bounds = this.map?.getBounds()?.toJSON();
        if (bounds && JSON.stringify(bounds) !== JSON.stringify(this.state.geohashBounds)) {
            this.setState({ geohashBounds: bounds });
        }
    };

    onDeleteGeohashTrackings = (geohash: Geohash) => {
        api.geohash.delTrackings(geohash.id)
            .then(() => {
                this.setState({
                    selectedGeohashItems: this.state.selectedGeohashItems.filter(x => x.id != geohash.id),
                    geohashRefresh: this.state.geohashRefresh + 1,
                });
            });
    };

    onRemoveGeohashInfo = (geohash: Geohash) => {
        this.setState({
            selectedGeohashItems: this.state.selectedGeohashItems.filter(x => x.id != geohash.id)
        });
    };

    onGeohashSegmentClick = (geohashId: string) => {

        if (this.state.mapMode === MapMode.Select) {
            this.onSelectGeohash(geohashId);
            return;
        }

        if (this.state.mapMode === MapMode.Details) {
            api.geohash.getSingle(geohashId)
                .then(geohash => {
                    this.setState({
                        selectedGeohashItems: [
                            ...this.state.selectedGeohashItems,
                            {
                                ...geohash,
                                id: geohashId
                            }
                        ]
                    });
                });
            return;
        }
    };

    onLayerUpdated = (layer: PolygonLayer, updated: Partial<PolygonLayer>) => {
        const updatedLayer = {
            ...layer,
            ...updated,
        } as PolygonLayer;

        const polygonLayers = [...this.state.polygonLayers];
        polygonLayers.splice(polygonLayers.indexOf(layer), 1, updatedLayer);

        this.setState({ polygonLayers });
    };

    onPolylineClick = (layer: PolygonLayer, position: google.maps.LatLng) => {
        if (!position) return;

        const nearest = _.minBy(layer.trackings, tracking => geometry.computeDistanceBetween(position, trackingToLatLng(tracking)));
        if (nearest) {
            this.setState({ routePopup: { layerId: layer.id, position, timestamp: nearest.timestamp } });
        }
    };

    closeRoutePopup = () => this.setState({ routePopup: undefined });

    onMapClick = (event: google.maps.MapMouseEvent | google.maps.IconMouseEvent) => {
        if (this.state.routePopup) this.closeRoutePopup();
        const { mapMode, newType } = this.state;

        api.country.getSingle(event.latLng.lat(), event.latLng.lng())
            .then();

        if (mapMode === MapMode.New) {
            if (newType === NewType.Location) {
                this.setState({
                    newLocationModalOpened: true,
                    newLocation: {
                        latitude: event.latLng.lat(),
                        longitude: event.latLng.lng(),
                    }
                });
            } else if (newType === NewType.Tracking) {
                this.setState({
                    newTrackingModalOpened: true,
                    newTracking: {
                        latitude: event.latLng.lat(),
                        longitude: event.latLng.lng(),
                    }
                });
            }
        }

        if (mapMode === MapMode.Drop && event.latLng) {
            const layer = new TrackingLayer({ latitude: event.latLng.lat(), longitude: event.latLng.lng() });
            this.setState({
                layers: [
                    ...this.state.layers,
                    layer,
                ],
            });
        }
    };

    deleteTrackings = async (timestamps: Set<number>) => {
        this.setState({ deleting: true });
        try {
            await api.tracking.del([...timestamps]);
            const keep = (tracking: Tracking) => !timestamps.has(moment.utc(tracking.timestamp).valueOf());
            this.setState(state => ({
                polygonLayers: state.polygonLayers.flatMap(layer => {
                    const trackings = layer.trackings.filter(keep);
                    if (!trackings.length) return [];
                    if (trackings.length === layer.trackings.length) return [layer];

                    return [{
                        ...layer,
                        trackings,
                        segments: getSegments(trackings, layer.timezone),
                        startTracking: trackings.includes(layer.startTracking) ? layer.startTracking : trackings[0],
                        endTracking: trackings.includes(layer.endTracking) ? layer.endTracking : trackings[trackings.length - 1],
                    }];
                }),
                layers: state.layers.filter(layer => !(layer instanceof TrackingLayer) || !layer.tracking.timestamp || keep(layer.tracking)),
                geohashRefresh: state.geohashRefresh + 1,
            }));
        } catch {
            this.props.toast('Tracking', 'Could not delete the selected points.');
        } finally {
            this.setState({ deleting: false });
        }
    };

    onNewLocationChanged = (changed: Partial<LocationBinding>) => {
        this.setState({
            newLocation: {
                ...this.state.newLocation,
                ...changed,
            }
        });
    };

    onNewLocationSave = () => {
        api.location.post(this.state.newLocation)
            .then(() => this.setState({ newLocationModalOpened: false }));
    };

    onNewTrackingChanged = (changed: Partial<TrackingBinding>) => {
        this.setState({
            newTracking: {
                ...this.state.newTracking,
                ...changed,
            }
        });
    };

    onNewTrackingSave = () => {
        api.tracking.post(this.state.newTracking)
            .then(() => this.setState({ newTrackingModalOpened: false }));
    };

    onPolygonClip = (layer: PolygonLayer) => {
        const updatedLayer = {
            ...layer,
            trackings: layer.trackings.slice(layer.trackings.indexOf(layer.startTracking), layer.trackings.indexOf(layer.endTracking)),
        } as PolygonLayer;

        this.onLayerUpdated(layer, updatedLayer);
    };

    onRemoveLayer = (layer: PolygonLayer) => {
        const updatedLayers = this.state.polygonLayers.filter(x => x.id != layer.id);
        this.setState({
            routePopup: this.state.routePopup?.layerId === layer.id ? undefined : this.state.routePopup,
            polygonLayers: updatedLayers
        });
    };

    onRouteClick = (id: string, routeName: string) => {
        api.route.getPoints(id)
            .then(routePoints => {
                this.setState({
                    routePoints: [
                        ...this.state.routePoints,
                        {
                            route: {
                                id,
                                name: routeName,
                            },
                            points: routePoints,
                        }
                    ]
                });
            });
    };

    onSelectGeohash = async (id: string) => {
        this.setState({
            selectedGeohashes: [
                ...this.state.selectedGeohashes,
                id,
            ]
        });
    };

    onSelectTracking = (tracking: Tracking) => {
        const layer = new TrackingLayer(tracking);
        this.setState({
            layers: [
                ...this.state.layers,
                layer,
            ]
        });
    };

    renderStops = ({ layers }: PolygonProps) =>
        <React.Fragment>
            {layers.filter(layer => layer.showStops)
                .map(layer => {
                    return layer.segments.map(segment => {

                        let anchor;

                        return (
                            <Marker
                                key={_.uniqueId()}
                                icon={iconUrl('visit-marker')}
                                position={trackingToLatLng(layer.trackings[segment.startIndex])}
                                ref={ref => anchor = ref}
                            >
                                <InfoWindow anchor={anchor}>
                                    <h1>Window</h1>
                                </InfoWindow>
                            </Marker>
                        );
                    }
                    );
                })}
        </React.Fragment>;

    renderStopsMemoized = React.memo(this.renderStops, areLayersEqual);
}

TrackingPage.contextType = UserContext;

export default TrackingPage;