import moment from 'moment';
import React, { useState, useEffect, useContext } from 'react';
import { Container, Carousel, Button } from 'react-bootstrap';
import { FaPlus } from 'react-icons/fa';
import { Marker, Polyline } from '@react-google-maps/api';
import colorTokens from 'styles/color-tokens.module.scss';
import './styles.scss';
import { buildRoute, coordinates } from './route';
import AsyncSelect from 'react-select/async';
import { useParams } from 'react-router';

import api from 'api/main';
import { Map as RouteMap } from 'components';
import { StayItem } from 'components/stay-item';
import { Ledger, Spending, money } from './spending';
import { getStayTimeline } from '../trip-details/stay-timeline';
import StayModal from '../trips/stay-modal';
import { cityLoader, expenseLoader } from 'utils/select-loaders';
import { UserContext } from 'contexts/user-context';
import { components } from 'types/ivy-types';
import { User } from 'types/users';
import { iconUrl } from 'utils/cdn-helper';
import { getReactSelectStyles, isDarkTheme } from 'utils/react-select-dark-theme';
import '../trip-details/styles.scss';

type Flight = components['schemas']['Flight'];
type Trip = components['schemas']['Trip'];
type Stay = components['schemas']['Stay'];
type Tracking = components['schemas']['Tracking'];

const groundStyle: google.maps.PolylineOptions = { strokeColor: colorTokens.colorPrimary, strokeWeight: 4 };
const flightStyle: google.maps.PolylineOptions = {
    geodesic: false,
    strokeOpacity: 0,
    zIndex: 2,
    icons: [{
        icon: { path: 'M 0,-1 0,1', scale: 4, strokeColor: colorTokens.colorBusinessTrip, strokeOpacity: 1, strokeWeight: 3 },
        offset: '0',
        repeat: '16px',
    }],
};

const TripOverviewPage: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    return id && <TripOverview key={id} id={id} />;
};

const TripOverview = ({ id }: { id: string }) => {
    const user = useContext(UserContext) as User;
    const [map, setMap] = useState<google.maps.Map>();
    const reactSelectStyles = getReactSelectStyles<{ value: string; label: string }, false>(isDarkTheme());

    const [beerSum, setBeerSum] = useState<number>();
    const [isExpenseSelectOpen, setIsExpenseSelectOpen] = useState(false);
    const [error, setError] = useState('');
    const [editingCities, setEditingCities] = useState(false);
    const [flights, setFlights] = useState<Flight[]>([]);
    const [isStayModalOpen, setIsStayModalOpen] = useState<boolean>(false);
    const [selectedStay, setSelectedStay] = useState<Stay | null>(null);
    const [isStaySaving, setIsStaySaving] = useState(false);
    const [staySaveError, setStaySaveError] = useState<string | null>(null);
    const [trip, setTrip] = useState<Trip>();
    const [trackings, setTrackings] = useState<Tracking[]>([]);

    useEffect(() => {
        let active = true;
        const failed = () => {
            if (active) setError('Some trip data could not be loaded.');
        };
        api.trip.getById(id).then(data => {
            if (!active) return;
            setTrip(data);
            const filters = { from: data.timestampStart, to: data.timestampEnd };
            api.consumation.getSum(filters).then(sum => active && setBeerSum(sum)).catch(failed);
            api.flight.get({ ...filters, PageAll: true }).then(result => active && setFlights(result.items ?? [])).catch(failed);
            api.tracking.get(filters).then(result => active && setTrackings(result)).catch(failed);
        }).catch(failed);
        return () => { active = false; };
    }, [id]);

    const route = React.useMemo(() => buildRoute(trackings, flights), [trackings, flights]);
    const places = React.useMemo(() => (trip?.pois ?? []).flatMap(poi => {
        const position = coordinates(poi.location ?? poi);
        return position ? [{ poi, position }] : [];
    }), [trip]);

    useEffect(() => {
        if (!map || !trip) return;
        const bounds = new google.maps.LatLngBounds();
        route.forEach(segment => segment.path.forEach(point => bounds.extend(point)));
        trip.cities?.forEach(({ lat, lng }) => {
            if (lat != null && lng != null) bounds.extend({ lat, lng });
        });
        places.forEach(({ position }) => bounds.extend(position));
        if (route.length || trip.cities?.length || places.length) map.fitBounds(bounds);
    }, [map, route, places, trip]);

    if (!trip) return <Container>{error || 'Loading trip…'}</Container>;

    const updateLinks = async (request: Promise<number>) => {
        setError('');
        try {
            await request;
            setTrip(await api.trip.getById(id));
            setIsExpenseSelectOpen(false);
            setEditingCities(false);
        } catch {
            setError('Could not update the trip. Please reload and try again.');
        }
    };

    const onEditStay = (stay: Stay) => {
        setStaySaveError(null);
        setSelectedStay(stay);
        setIsStayModalOpen(true);
    };

    const onAddStay = (from: string, to: string) => {
        setStaySaveError(null);
        setSelectedStay({ from, to });
        setIsStayModalOpen(true);
    };

    const onStayChange = (changed: Partial<Stay>) => {
        setSelectedStay({
            ...selectedStay,
            ...changed,
        } as Stay);
    };

    const onStaySave = () => {
        if (!selectedStay || isStaySaving) return;

        const stayBinding = {
            from: selectedStay.from,
            to: selectedStay.to,
            cityId: selectedStay.city?.id,
            countryId: selectedStay.city?.country?.id ?? selectedStay.country?.id,
            isBooked: selectedStay.isBooked ?? false,
        };

        setIsStaySaving(true);
        setStaySaveError(null);
        const save = selectedStay.id
            ? api.stay.put(String(selectedStay.id), stayBinding)
            : api.stay.post(stayBinding);
        save
            .then(() => api.trip.getById(trip.id!))
            .then(updatedTrip => {
                setTrip(updatedTrip);
                setIsStayModalOpen(false);
                setSelectedStay(null);
            })
            .catch(() => setStaySaveError('Could not save the stay. Please try again.'))
            .finally(() => setIsStaySaving(false));
    };

    const start = moment(trip.timestampStart);
    const end = moment(trip.timestampEnd);
    const days = end.clone().startOf('day').diff(start.clone().startOf('day'), 'days') + 1;
    const cities = trip.cities ?? [];
    const countries = trip.countries ?? [];
    const expenses = trip.expenses ?? [];
    const unit = user.defaultCurrency.symbol;
    const stats = [
        ['Days', days],
        ['Distance', Math.round((trip.distance ?? 0) / 1000).toLocaleString('hr-HR') + ' km'],
        ['Cities', cities.length],
        ['Countries', countries.length],
        ['Beer', beerSum == null ? '—' : Math.ceil(beerSum / 1000).toLocaleString('hr-HR') + ' L'],
        ['Per day', money((trip.totalSpent ?? 0) / days, unit)],
    ];

    return (
        <Container className="trip-overview">
            {error && <div role="alert" className="alert alert-danger">{error}</div>}
            <section className="trip-cover">
                <div className="trip-scene">
                    {!!trip.files?.length &&
                        <Carousel indicators={trip.files.length > 1} controls={trip.files.length > 1}>
                            {trip.files.map((file, index) =>
                                <Carousel.Item key={file.id}>
                                    <img src={`/api/file/${file.id}`} alt={`${trip.name} · ${index + 1}`} />
                                </Carousel.Item>
                            )}
                        </Carousel>}
                    <div className="trip-title">
                        <div>
                            <div className="trip-countries">{countries.map(country => country.name).join(' • ')}</div>
                            <h1>{trip.name}</h1>
                            {start.format('D MMM YYYY')} – {end.format('D MMM YYYY')}
                        </div>
                        <div>Total spent<div className="fs-2 fw-semibold">{money(trip.totalSpent ?? 0, unit)}</div></div>
                    </div>
                </div>
                <div className="trip-stats">
                    {stats.map(([label, value]) => <div key={label}><small>{label}</small><strong>{value}</strong></div>)}
                </div>
            </section>
            <div className="trip-columns">
                <Spending expenses={expenses} />
                <div className="trip-route-column">
                    <section>
                        <div className="d-flex justify-content-between align-items-baseline">
                            <h2>Route</h2>
                            <Button variant="primary" className="trip-action" onClick={() => setEditingCities(!editingCities)}>
                                {editingCities ? 'Done' : 'Edit cities'}
                            </Button>
                        </div>
                        <div className="trip-map">
                            <RouteMap onLoad={setMap}>
                                {cities.map(city =>
                                    <Marker key={city.id} icon={iconUrl('location-small')}
                                        position={{ lat: city.lat, lng: city.lng }} title={city.name} />
                                )}
                                {places.map(({ poi, position }) =>
                                    <Marker key={poi.id} position={position} title={poi.name} />
                                )}
                                {route.map(({ flight, path }, index) => path.length > 1 &&
                                    <Polyline key={`${flight}-${index}`} path={path} options={flight ? flightStyle : groundStyle} />
                                )}
                            </RouteMap>
                        </div>
                        {route.some(segment => segment.flight) &&
                            <div className="route-legend">
                                <span>Ground</span>
                                <span>Flight</span>
                            </div>}
                        <div className="d-flex flex-wrap gap-2 mt-3">
                            {cities.map(city => editingCities ?
                                <Button key={city.id} size="sm" variant="outline-danger"
                                    aria-label={`Remove ${city.name}`} onClick={() => updateLinks(api.trip.deleteCity(id, city.id))}>
                                    {city.name} ×
                                </Button> : <span className="city-chip" key={city.id}>{city.name}</span>)}
                        </div>
                        {editingCities && <AsyncSelect<{ value: string; label: string }>
                            className="mt-2" aria-label="Add city" placeholder="Add city…" loadOptions={cityLoader}
                            onChange={city => city && updateLinks(api.trip.postCity(id, city.value))}
                            defaultOptions styles={reactSelectStyles}
                        />}
                        {!!trip.pois?.length && <p className="mt-2 mb-0">Places · {trip.pois.map(poi => poi.name).join(', ')}</p>}
                    </section>
                    <section>
                        <h2>Flights</h2>
                        {!flights.length && <p className="text-muted mb-0">No flights recorded for this trip.</p>}
                        {flights.map(flight => <div key={flight.id} className="trip-entry">
                            <strong>{flight.origin?.iata} → {flight.destination?.iata}</strong>
                            {flight.airline?.name} {flight.number}
                            <small>{moment(flight.departure).format('D MMM HH:mm')} – {moment(flight.arrival).format('D MMM HH:mm')}</small>
                        </div>)}
                    </section>
                </div>
            </div>
            <section>
                <h2>Stays</h2>
                {!trip.stays?.length && <p className="text-muted">No stays recorded for this trip.</p>}
                <div className="stays-container align-items-center">
                    {getStayTimeline(trip.stays || [], trip.timestampStart, trip.timestampEnd).map((item, index) => (
                        'stay' in item ? (
                            <StayItem
                                key={`stay-${item.stay.id ?? index}`}
                                stay={item.stay}
                                onEdit={onEditStay}
                            />
                        ) : (
                            <Button
                                key={`gap-${item.from}-${item.to}`}
                                variant="outline-secondary"
                                aria-label={`Add stay from ${item.from} to ${item.to}`}
                                title={`Add stay from ${item.from} to ${item.to}`}
                                onClick={() => onAddStay(item.from, item.to)}
                            >
                                <FaPlus />
                            </Button>
                        )
                    ))}
                </div>
            </section>
            <StayModal
                buttonIsLoading={isStaySaving}
                error={staySaveError}
                isOpen={isStayModalOpen}
                stay={selectedStay}
                onClose={() => {
                    setIsStayModalOpen(false);
                    setSelectedStay(null);
                }}
                onChange={onStayChange}
                onSave={onStaySave}
                countries={trip.countries || []}
            />
            <section id="expenses">
                <div className="d-flex justify-content-between">
                    <h2>Expenses ({expenses.length})</h2>
                    <Button variant="primary" className="trip-action" onClick={() => setIsExpenseSelectOpen(!isExpenseSelectOpen)}>
                        {isExpenseSelectOpen ? 'Cancel' : '+ Link expense'}
                    </Button>
                </div>
                {isExpenseSelectOpen && <AsyncSelect<{ value: string; label: string }>
                    aria-label="Expense to link to trip" loadOptions={expenseLoader}
                    onChange={expense => expense && updateLinks(api.trip.postExpense(id, expense.value))}
                    defaultOptions styles={reactSelectStyles}
                />}
                <Ledger expenses={expenses} unlink={expenseId => updateLinks(api.trip.deleteExpense(id, expenseId))} />
            </section>
        </Container>
    );
};

export default TripOverviewPage;
