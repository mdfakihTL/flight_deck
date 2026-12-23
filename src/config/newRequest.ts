import { DEMO_DATA } from './demoData';

/** Where "New request" goes: the demo's capture screen, or (demo data off) a live request, which the real agents work on. */
export const NEW_REQUEST_PATH = DEMO_DATA ? '/requests/new' : '/delivery/new';
