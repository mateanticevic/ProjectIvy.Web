import React, { useState, useEffect, useCallback } from 'react';
import { Button, Card, Col, Container, Row } from 'react-bootstrap';
import api from 'api/main';
import FlightItem from './flight-item';
import { components } from 'types/ivy-types';
import FlightModal from './flight-modal';
import { DistributionCard, SmartScroll } from 'components';
import { RiPlayListAddLine } from 'react-icons/ri';

type Flight = components['schemas']['Flight'];
type FlightBinding = components['schemas']['FlightBinding'];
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

interface Filter {
    page: number;
    pageSize: number;
}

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

const FlightsPage: React.FC = () => {
    const [count, setCount] = useState(0);
    const [countBy, setCountBy] = useState(CountByFlights.Airline);
    const [countByData, setCountByData] = useState<any>([]);
    const [stats, setStats] = useState<FlightStats | null>();
    const [statsRevision, setStatsRevision] = useState(0);
    const [countByYearData, setCountByYearData] = useState<unknown[] | null>(null);
    const [yearCountError, setYearCountError] = useState(false);
    const [filter, setFilter] = useState<Filter>({ page: 1, pageSize: 10 });
    const [flight, setFlight] = useState<Flight>({} as Flight);
    const [flightBinding, setFlightBinding] = useState<FlightBinding>({} as FlightBinding);
    const [flights, setFlights] = useState<Flight[]>([]);
    const [isModalOpen, setIsModalOpen] = useState(false);

    useEffect(() => {
        fetchData();
    }, [filter]);

    useEffect(() => {
        let cancelled = false;
        api.flight.getStats()
            .then(data => {
                if (!cancelled) setStats(data);
            })
            .catch(error => {
                console.error('Failed to load flight stats:', error);
                if (!cancelled) setStats(null);
            });
        return () => { cancelled = true; };
    }, [statsRevision]);

    useEffect(() => {
        let cancelled = false;
        api.flight.getCountByYear({ PageAll: true })
            .then(data => {
                if (!cancelled) setCountByYearData(data);
            })
            .catch(error => {
                console.error('Failed to load flights per year:', error);
                if (!cancelled) setYearCountError(true);
            });
        return () => { cancelled = true; };
    }, []);

    const fetchData = () => {
        api.flight.get(filter)
            .then(result => {
                setCount(result.count);
                setFlights(prevFlights => prevFlights.concat(result.items));
            });

        countApiMapping[countBy](filter)
            .then(data => setCountByData(data.slice(0, 10)));
    };

    const getNextPage = () => {
        setFilter(prevFilter => ({ ...prevFilter, page: prevFilter.page + 1 }));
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

    const onCountByChange = useCallback((newCountBy?: CountByFlights) => {
        if (newCountBy !== undefined) {
            setCountBy(newCountBy);
        }

        countApiMapping[newCountBy ?? countBy](filter)
            .then(data => setCountByData(data.slice(0, 10)));
    }, [countBy, filter]);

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
                        </Card.Body>
                    </Card>
                </Col>
                <Col lg={6}>
                    <SmartScroll
                        dataLength={flights.length}
                        hasMore={filter.page * filter.pageSize < count}
                        onLoadMore={getNextPage}
                    >
                        {flights.map(flight =>
                            <FlightItem
                                key={flight.departure}
                                flight={flight}
                                onClick={() => onFlightClick(flight)}
                            />
                        )}
                    </SmartScroll>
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
                    <DistributionCard
                        countByOptions={countByOptions}
                        data={countByData}
                        name="Top 10"
                        onGroupByChange={onCountByChange}
                    />
                    {yearCountError ? (
                        <Card>
                            <Card.Header>Flights per year</Card.Header>
                            <Card.Body role="alert">Could not load flights per year.</Card.Body>
                        </Card>
                    ) : (
                        <DistributionCard
                            data={countByYearData?.reverse()}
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
