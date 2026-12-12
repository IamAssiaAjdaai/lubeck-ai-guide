import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import DirectionD from './DirectionD';
import '../../brand/system.css';
import '../marketing.css';
import './direction-d.css';
declare const __LANDING_D_LOCAL_PREVIEW__: boolean;
const enabled = typeof __LANDING_D_LOCAL_PREVIEW__ !== 'undefined' && __LANDING_D_LOCAL_PREVIEW__ && location.hostname === '127.0.0.1';
createRoot(document.getElementById('root')!).render(enabled ? <StrictMode><DirectionD /></StrictMode> : <main><h1>Designvorschau deaktiviert</h1><p>Diese Ansicht benötigt den ausdrücklich aktivierten lokalen Vorschau-Server.</p></main>);
