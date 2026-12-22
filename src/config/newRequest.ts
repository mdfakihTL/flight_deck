import { DEMO_DATA } from './demoData';

/** Where "New request" goes: the demo's capture screen, or (demo data off) POA, which takes real requests. */
export const NEW_REQUEST_PATH = DEMO_DATA ? '/requests/new' : '/poa/new';
