import React, { useEffect, useState } from 'react';
import { Alert, Container, Spinner } from 'react-bootstrap';
import { FaCheckCircle } from 'react-icons/fa';
import { Link } from 'react-router-dom';

import api from 'api/main';
import { FlagIcon } from 'components';
import { components } from 'types/ivy-types';

type Country = components['schemas']['Country'];

const CountriesPage = () => {
    const [countries, setCountries] = useState<Country[]>([]);
    const [visitedIds, setVisitedIds] = useState<Set<string>>(new Set());
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    useEffect(() => {
        let active = true;

        Promise.all([api.country.get({ PageAll: true }), api.country.getVisited({})])
            .then(([response, visited]) => {
                if (!active) return;
                setCountries([...(response.items ?? [])].sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '')));
                setVisitedIds(new Set(visited.flatMap(country => country.id ? [country.id.toLowerCase()] : [])));
            })
            .catch(() => {
                if (active) setError(true);
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => { active = false; };
    }, []);

    return (
        <Container>
            <h1>Countries</h1>
            {loading ? <div role="status"><Spinner size="sm" aria-hidden="true" /> Loading countries…</div>
                : error ? <Alert variant="danger">Unable to load countries. Please try again later.</Alert>
                    : countries.length === 0 ? <p className="mb-0">No countries found.</p>
                        : <ul className="countries-grid list-unstyled mb-0">
                            {countries.map(country => (
                                <li key={country.id} className="text-center">
                                    <Link to={`/country/${encodeURIComponent(country.id ?? '')}`} className="d-block text-body">
                                        <div className="countries-flag position-relative mx-auto mb-2">
                                            {country.id && <FlagIcon code={country.id} country={country.name ?? country.id} />}
                                            {country.id && visitedIds.has(country.id.toLowerCase()) &&
                                                <span role="img" aria-label="Visited" className="countries-visited position-absolute top-0 start-100 translate-middle bg-body rounded-circle text-success d-flex">
                                                    <FaCheckCircle aria-hidden="true" />
                                                </span>
                                            }
                                        </div>
                                        <span>{country.name ?? country.id}</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
            }
        </Container>
    );
};

export default CountriesPage;
