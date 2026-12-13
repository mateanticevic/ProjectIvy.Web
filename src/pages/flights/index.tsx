import React, { useState, useEffect } from 'react';
import { Button, Card, Col, Container, Form, Row } from 'react-bootstrap';
import api from 'api/main';
import FlightItem from './flight-item';
import FlightFilterForm, { type FlightFilters } from './flight-filters';
import { components } from 'types/ivy-types';
import FlightModal from './flight-modal';
import type { DistributionDatum } from 'components/distribution-card';
import { DistributionCard, SmartScroll } from 'components';
import { RiPlayListAddLine } from 'react-icons/ri';

type Flight = components['schemas']['Flight'];
type FlightBinding = components['schemas']['FlightBinding'];
type FlightSort = components['schemas']['FlightSort'];
type FlightStats = components['schemas']['FlightStats'];

const statsRows: { key: keyof FlightStats; label: string; unit?: string }[] = [
    { key: 'flightCount', label: 'Flights' },
    { key: 'airportCount', label: 'Airports' },
    { key: 'airlineCount', label: 'Airlines' },
    { key: 'distanceTravelled', label: 'Distance travelled', unit: 'km' },
    { key: 'hoursTravelled', label: 'Time in flight', unit: 'h' },
];

const statsFormatter = new Intl.NumberFormat('hr-HR', { maximumFractionDigits: 2 });
const distanceFormatter = new Intl.NumberFormat('en-US');

interface FlightRequest {
    filters: FlightFilters;
    orderBy: FlightSort;
    page: number;
}

const pageSize = 10;

enum CountByFlights {
    Airline,
    Airport,
}

const countByOptions = [
    { value: CountByFlights.Airline, name: 'Airline' },
    { value: CountByFlights.Airport, name: 'Airport' },
];

const countApiMapping = {
    [CountByFlights.Airline]: api.flight.getCountByAirline,
    [CountByFlights.Airport]: api.flight.getCountByAirport,
};

const getFlightDistributions = (flights: Flight[]) => {
    type Airport = components['schemas']['Airport'];
    type Airline = components['schemas']['Airline'];
    const airlines = new Map<string, { key: Airline; value: number }>();
    const airports = new Map<string, { key: Airport; value: number }>();
    const years = new Map<number, number>();

    for (const { airline, origin, destination, departureLocal } of flights) {
        if (airline?.id) {
            airlines.set(airline.id, { key: airline, value: (airlines.get(airline.id)?.value ?? 0) + 1 });
        }
        for (const airport of [origin, destination]) {
            if (airport?.iata) {
                airports.set(airport.iata, { key: airport, value: (airports.get(airport.iata)?.value ?? 0) + 1 });
            }
        }
        if (departureLocal) {
            const year = Number(departureLocal.slice(0, 4));
            years.set(year, (years.get(year) ?? 0) + 1);
        }
    }

    return {
        [CountByFlights.Airline]: [...airlines.values()].sort((a, b) => b.value - a.value).slice(0, 10),
        [CountByFlights.Airport]: [...airports.values()].sort((a, b) => b.value - a.value).slice(0, 10),
        years: [...years].sort(([a], [b]) => a - b).map(([key, value]) => ({ key, value })),
    };
};

const FlightsPage: React.FC = () => {
    const [count, setCount] = useState(0);
    const [countBy, setCountBy] = useState(CountByFlights.Airline);
    const [countByData, setCountByData] = useState<DistributionDatum[]>([]);
    const [stats, setStats] = useState<FlightStats | null>();
    const [statsRevision, setStatsRevision] = useState(0);
    const [countByYearData, setCountByYearData] = useState<DistributionDatum[] | null>(null);
    const [yearCountError, setYearCountError] = useState(false);
    const [request, setRequest] = useState<FlightRequest>({ filters: {}, orderBy: 'departure', page: 1 });
    const [distributions, setDistributions] = useState<ReturnType<typeof getFlightDistributions> | null>(null);
    const [distributionError, setDistributionError] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const [flight, setFlight] = useState<Flight>({} as Flight);
    const [flightBinding, setFlightBinding] = useState<FlightBinding>({} as FlightBinding);
    const [flights, setFlights] = useState<Flight[]>([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const { filters } = request;
    const isFiltered = Object.keys(filters).length > 0;

    useEffect(() => {
        let cancelled = false;
        const { filters, orderBy, page } = request;
        api.flight.get({
            ...filters,
            ...(orderBy === 'distance' && { OrderBy: orderBy }),
            Page: page,
            PageSize: pageSize,
        })
            .then(result => {
                if (cancelled) return;
                const items = result.items ?? [];
                setCount(result.count ?? 0);
                setFlights(previous => page === 1 ? items : previous.concat(items));
            })
            .catch(error => {
                console.error('Failed to load flights:', error);
                if (!cancelled) setLoadError(true);
            })
            .finally(() => {
                if (!cancelled) setIsLoading(false);
            });
        return () => { cancelled = true; };
    }, [request]);

    useEffect(() => {
        if (isFiltered) return;
        let cancelled = false;
        countApiMapping[countBy]()
            .then(data => {
                if (!cancelled) setCountByData(data.slice(0, 10));
            })
            .catch(error => {
                console.error('Failed to load flight counts:', error);
                if (!cancelled) setCountByData([]);
            });
        return () => { cancelled = true; };
    }, [countBy, isFiltered]);

    useEffect(() => {
        let cancelled = false;
        setStats(undefined);
        api.flight.getStats(isFiltered ? filters : undefined)
            .then(data => {
                if (!cancelled) setStats(data);
            })
            .catch(error => {
                console.error('Failed to load flight stats:', error);
                if (!cancelled) setStats(null);
            });
        return () => { cancelled = true; };
    }, [filters, isFiltered, statsRevision]);

    useEffect(() => {
        if (isFiltered) return;
        let cancelled = false;
        setYearCountError(false);
        api.flight.getCountByYear({ PageAll: true })
            .then(data => {
                if (!cancelled) setCountByYearData([...data].reverse());
            })
            .catch(error => {
                console.error('Failed to load flights per year:', error);
                if (!cancelled) setYearCountError(true);
            });
        return () => { cancelled = true; };
    }, [isFiltered]);

    useEffect(() => {
        if (!isFiltered) return;
        let cancelled = false;
        setDistributions(null);
        setDistributionError(false);
        // The count endpoints do not support all flight filters.
        api.flight.get({ ...filters, PageAll: true })
            .then(result => {
                if (!cancelled) setDistributions(getFlightDistributions(result.items ?? []));
            })
            .catch(error => {
                console.error('Failed to load filtered flight counts:', error);
                if (!cancelled) setDistributionError(true);
            });
        return () => { cancelled = true; };
    }, [filters, isFiltered, statsRevision]);

    const changeRequest = (changes: Partial<Pick<FlightRequest, 'filters' | 'orderBy'>>) => {
        setFlights([]);
        setCount(0);
        setLoadError(false);
        setIsLoading(true);
        setRequest(previous => ({ ...previous, ...changes, page: 1 }));
    };

    const getNextPage = () => {
        if (isLoading) return;
        setIsLoading(true);
        setRequest({ ...request, page: request.page + 1 });
    };

    const retryFlights = () => {
        setLoadError(false);
        setIsLoading(true);
        setRequest({ ...request });
    };

    const onCountByChange = (option?: CountByFlights) => {
        if (option !== undefined) setCountBy(option);
    };

    const onFlightClick = (flight: Flight) => {
        setFlight(flight);
        setFlightBinding({
            airlineId: flight.airline?.id,
            arrival: flight.arrival,
            arrivalLocal: flight.arrivalLocal,
            departure: flight.departure,
            departureLocal: flight.departureLocal,
            number: flight.number,
            originId: flight.origin?.iata,
            destinationId: flight.destination?.iata,
        });
        setIsModalOpen(true);
    };

    const onFlightChanged = (changed: Partial<Flight>) => {
        setFlightBinding(prevBinding => ({ ...prevBinding, ...changed }));
    };

    const onFlightSave = () => {
        const save = flight.id ? api.flight.put(flight.id, flightBinding) : api.flight.post(flightBinding);
        save.then(() => {
            setIsModalOpen(false);
            setStatsRevision(revision => revision + 1);
        });
    };

    return (
        <Container>
            <Row>
                <Col lg={3}>
                    <Card>
                        <Card.Body>
                            <div className="form-grid">
                                <Button onClick={() => setIsModalOpen(true)}>
                                    <RiPlayListAddLine /> New flight
                                </Button>
                            </div>
                            <FlightFilterForm onChange={filters => changeRequest({ filters })} />
                            <Form.Group controlId="flight-order" className="mt-2">
                                <Form.Label>Order by</Form.Label>
                                <Form.Select
                                    value={request.orderBy}
                                    onChange={event => changeRequest({ orderBy: event.target.value as FlightSort })}
                                >
                                    <option value="departure">Departure time</option>
                                    <option value="distance">Distance</option>
                                </Form.Select>
                            </Form.Group>
                        </Card.Body>
                    </Card>
                </Col>
                <Col lg={6}>
                    <SmartScroll
                        dataLength={flights.length}
                        hasMore={!loadError && request.page * pageSize < count}
                        isLoading={isLoading}
                        onLoadMore={getNextPage}
                    >
                        {flights.map(flight =>
                            <FlightItem
                                key={flight.id ?? flight.departure}
                                flight={flight}
                                onClick={() => onFlightClick(flight)}
                            />
                        )}
                    </SmartScroll>
                    {loadError && (
                        <div role="alert" className="d-flex align-items-center gap-2">
                            Could not load flights.
                            <Button variant="outline-secondary" onClick={retryFlights}>Retry</Button>
                        </div>
                    )}
                    {isLoading && flights.length === 0 && <div role="status">Loading flights…</div>}
                    {!isLoading && !loadError && flights.length === 0 && <p>No flights found.</p>}
                </Col>
                <Col lg={3}>
                    <Card>
                        <Card.Header>Flight stats</Card.Header>
                        <Card.Body>
                            {stats === undefined && <div role="status">Loading flight stats…</div>}
                            {stats === null && <div role="alert">Could not load flight stats.</div>}
                            {stats && (
                                <dl className="mb-0">
                                    {statsRows.map(({ key, label, unit }) => {
                                        const value = stats[key];
                                        const displayValue = key === 'hoursTravelled' && value !== undefined ? Math.ceil(value) : value;
                                        const formatter = key === 'distanceTravelled' ? distanceFormatter : statsFormatter;
                                        return (
                                            <div key={key} className="d-flex justify-content-between gap-2">
                                                <dt className="fw-normal">{label}</dt>
                                                <dd className="mb-0 text-nowrap">
                                                    {displayValue === undefined ? '—' : `${formatter.format(displayValue)}${unit ? ` ${unit}` : ''}`}
                                                </dd>
                                            </div>
                                        );
                                    })}
                                </dl>
                            )}
                        </Card.Body>
                    </Card>
                    {isFiltered && distributionError ? (
                        <Card>
                            <Card.Header>Top 10</Card.Header>
                            <Card.Body role="alert">Could not load flight counts.</Card.Body>
                        </Card>
                    ) : (
                        <DistributionCard
                            countByOptions={countByOptions}
                            data={isFiltered ? distributions?.[countBy] : countByData}
                            name="Top 10"
                            onGroupByChange={onCountByChange}
                        />
                    )}
                    {(isFiltered ? distributionError : yearCountError) ? (
                        <Card>
                            <Card.Header>Flights per year</Card.Header>
                            <Card.Body role="alert">Could not load flights per year.</Card.Body>
                        </Card>
                    ) : (
                        <DistributionCard
                            data={isFiltered ? distributions?.years : countByYearData}
                            name="Flights per year"
                        />
                    )}
                </Col>
            </Row>
            <FlightModal
                flight={flight}
                flightBinding={flightBinding}
                isOpen={isModalOpen}
                onChange={onFlightChanged}
                onClose={() => setIsModalOpen(false)}
                onSave={onFlightSave}
            />
        </Container>
    );
};

export default FlightsPage;
