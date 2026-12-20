/// <reference types="vite/client" />

interface ImportMetaEnv {
    readonly VITE_API_URL: string;
    readonly VITE_AUTH_URL: string;
    readonly VITE_APP_URL: string;
    readonly VITE_ACCESS_TOKEN_COOKIE_DOMAIN: string;
    readonly VITE_CDN_URL: string;
    readonly VITE_HUB_URL: string;
    readonly VITE_OAUTH_CLIENT_ID: string;
    readonly VITE_GOOGLE_MAPS_COUNTRY_MAP_ID?: string;
}
