import '@testing-library/jest-dom/vitest';

// Unit tests run on the demo scenario unless a test switches it off (see test/demoData.ts).
window.localStorage.setItem('flightdeck:demo-data', 'true');

// jsdom does not lay out, so it has no scrolling either.
Element.prototype.scrollTo = () => undefined;
