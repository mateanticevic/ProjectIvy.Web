import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Spinner, Toast } from 'react-bootstrap';

import { User } from 'types/users';
import api from './api/main';
import { NavigationBar } from './components';
import AccountsPage from 'pages/accounts';
import AccountPage from 'pages/account';
import BeerAdminPage from './pages/beer-admin';
import BeerPage from './pages/beer';
import CalendarDayPage from 'pages/calendar-day';
import CalendarMonthPage from 'pages/calendar-month';
import CallsPage from './pages/calls';
import CarDetailsPage from './pages/car-details';
import CarFuelingPage from 'pages/car-fueling';
import CarTimelinePage from './pages/car-timeline';
import CountriesPage from 'pages/countries';
import CountryPage from 'pages/country';
import DashboardPage from './pages/dashboard';
import ExpenseTypesPage from 'pages/expense-types';
import ExpensesPage from './pages/expenses';
import FlightsPage from 'pages/flights';
import IncomesPage from './pages/incomes';
import InventoryPage from 'pages/inventory';
import JournalPage from 'pages/journal';
import MoviesPage from './pages/movies';
import NetWorthPage from 'pages/net-worth';
import PlacesPage from 'pages/places';
import PoisPage from './pages/pois';
import RoutesPage from 'pages/routes';
import SalaryPage from 'pages/salary';
import TodoPage from 'pages/todo';
import TrackingOldPage from './pages/tracking-old';
import TrackingPage from 'pages/tracking';
import TripDetailsPage from './pages/trip-details';
import TripsPage from './pages/trips';
import { CalendarYearPage } from 'pages/calendar-year';
import { UserContext } from './contexts/user-context';
import { getIdentity } from 'utils/cookie-helper';
import { getAuthCallback, getAuthRedirectUri, redirectToLogin } from 'utils/auth-helper';

interface State {
    error?: string,
    loadingState: LoadingState,
    showToast: boolean;
    theme: 'light' | 'dark';
    toastTitle?: string;
    toastMessage?: string;
    user?: User;
}

enum LoadingState {
    Error,
    Ready,
    Waiting,
}

export default class Root extends React.Component<{}, State> {
    identity = getIdentity();

    public state: State = {
        loadingState: LoadingState.Waiting,
        showToast: false,
        theme: (localStorage.getItem('theme') as 'light' | 'dark') || 'light',
    };

    componentDidMount() {
        // Apply theme to html element
        document.documentElement.setAttribute('data-bs-theme', this.state.theme);
        
        const urlParams = new URLSearchParams(window.location.search);
        const code = urlParams.get('code');

        if (code) {
            const callback = urlParams.get('callback');
            fetch(`${import.meta.env.VITE_AUTH_URL}/realms/ivy/protocol/openid-connect/token`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded'
                },
                body: new URLSearchParams({
                    grant_type: 'authorization_code',
                    code: code,
                    redirect_uri: getAuthRedirectUri(callback),
                    client_id: 'web',
                }).toString()
            })
                .then(response => {
                    if (!response.ok) {
                        throw new Error('Authentication failed');
                    }
                    return response.json();
                })
                .then(data => {
                    if (!data.access_token) {
                        throw new Error('Authentication failed');
                    }
                    document.cookie = `AccessToken=${data.access_token};path=/;domain=${import.meta.env.VITE_ACCESS_TOKEN_COOKIE_DOMAIN};max-age=${5 * 24 * 60 * 60};`;
                    window.location.replace(getAuthCallback(callback));
                })
                .catch(error => {
                    this.setState({
                        error: error.message,
                        loadingState: LoadingState.Error,
                    });
                });
            return;
        }

        if (this.identity) {
            api.user.get()
                .then(user => {
                    this.setState({
                        loadingState: LoadingState.Ready,
                        user,
                    });
                })
                .catch(error => {
                    this.setState({
                        error: error.message,
                        loadingState: LoadingState.Error,
                    });
                });
        }
        else {
            redirectToLogin();
        }
    }

    public render() {

        switch (this.state.loadingState) {
            case LoadingState.Error: {
                return (
                    <div className="loading-status">
                        <p>API failed with {this.state.error}</p>
                    </div >
                );
            }
            case LoadingState.Ready: {
                return (
                    <UserContext.Provider value={this.state.user!}>
                        <BrowserRouter>
                            <div id="main">
                                {this.identity &&
                                    <NavigationBar 
                                        identity={this.identity} 
                                        theme={this.state.theme}
                                        onThemeToggle={this.toggleTheme}
                                    />
                                }
                            <main className="main-content">
                                <Routes>
                                    <Route path="/" element={<DashboardPage />} />
                                    <Route path="/account" element={<AccountPage />} />
                                    <Route path="/accounts" element={<AccountsPage toast={this.toast} />} />
                                    <Route path="/beer" element={<BeerPage toast={this.toast} />} />
                                    <Route path="/beer/admin" element={<BeerAdminPage />} />
                                    <Route path="/calendar" element={<CalendarYearPage />} />
                                    <Route path="/calendar/:year/:month/:day" element={<CalendarDayPage />} />
                                    <Route path="/calendar/:year/:month" element={<CalendarMonthPage />} />
                                    <Route path="/calendar/:year" element={<CalendarYearPage />} />
                                    <Route path="/calls" element={<CallsPage />} />
                                    <Route path="/countries" element={<CountriesPage />} />
                                    <Route path="/country/:id" element={<CountryPage />} />
                                    <Route path="/car/:id" element={<CarDetailsPage />} />
                                    <Route path="/car/:id/fueling" element={<CarFuelingPage toast={this.toast} />} />
                                    <Route path="/car/:id/timeline" element={<CarTimelinePage />} />
                                    <Route path="/expenses" element={<ExpensesPage toast={this.toast} />} />
                                    <Route path="/expense-types" element={<ExpenseTypesPage />} />
                                    <Route path="/flights" element={<FlightsPage />} />
                                    <Route path="/incomes" element={<IncomesPage />} />
                                    <Route path="/salary" element={<SalaryPage toast={this.toast} />} />
                                    <Route path="/net-worth" element={<NetWorthPage />} />
                                    <Route path="/inventory" element={<InventoryPage />} />
                                    <Route path="/movies" element={<MoviesPage />} />
                                    <Route path="/places" element={<PlacesPage />} />
                                    <Route path="/pois" element={<PoisPage />} />
                                    <Route path="/routes" element={<RoutesPage />} />
                                    <Route path="/tracking" element={<TrackingPage />} />
                                    <Route path="/tracking-old" element={<TrackingOldPage />} />
                                    <Route path="/todo" element={<TodoPage />} />
                                    <Route path="/journal" element={<JournalPage />} />
                                    <Route path="/trips" element={<TripsPage />} />
                                    <Route path="/trips/:id" element={<TripDetailsPage />} />
                                </Routes>
                            </main>
                                <Toast
                                    autohide
                                    delay={5000}
                                    onClose={() => this.setState({ showToast: false })}
                                    show={this.state.showToast}
                                >
                                    <Toast.Header>{this.state.toastTitle}</Toast.Header>
                                    <Toast.Body>{this.state.toastMessage}</Toast.Body>
                                </Toast>
                            </div>
                        </BrowserRouter>
                    </UserContext.Provider>
                );
            }
            case LoadingState.Waiting: {
                return (
                    <div className="loading-status">
                        <p>Connecting to the api...</p >
                        <Spinner
                            as="span"
                            animation="grow"
                            size="sm"
                            role="status"
                            aria-hidden="true"
                            variant="primary"
                        />
                    </div >
                );
            }
            default: {
                return 'error';
            }
        }
    }

    toast = (title: string, message: string) => {
        this.setState({
            showToast: true,
            toastMessage: message,
            toastTitle: title,
        });
    };

    toggleTheme = () => {
        const newTheme = this.state.theme === 'light' ? 'dark' : 'light';
        this.setState({ theme: newTheme });
        localStorage.setItem('theme', newTheme);
        document.documentElement.setAttribute('data-bs-theme', newTheme);
    };
}
