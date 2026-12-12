import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import LandingD2 from './LandingD2';
import '../../brand/system.css';
import '../marketing.css';
import './landing-d2.css';
declare const __LANDING_D2_LOCAL_PREVIEW__: boolean;
const enabled = typeof __LANDING_D2_LOCAL_PREVIEW__ !== 'undefined' && __LANDING_D2_LOCAL_PREVIEW__ && location.hostname === '127.0.0.1';
createRoot(document.getElementById('root')!).render(enabled ? <StrictMode><LandingD2 /></StrictMode> : <main><h1>Designvorschau deaktiviert</h1><p>D2 ist nur im ausdrücklich aktivierten lokalen Vorschau-Server verfügbar.</p></main>);
