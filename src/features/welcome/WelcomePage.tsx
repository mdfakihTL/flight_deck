import { DEMO_DATA } from '../../config/demoData';
import { EvolutionStrip, TourRow } from './EvolutionTour';
import { KeyNumbers } from './KeyNumbers';
import { SeatPicker } from './SeatPicker';
import { StoryBeats } from './StoryBeats';
import { WelcomeHero } from './WelcomeHero';

/** The story in about 60 seconds: what FlightDeck is, why, how it stays safe, and where to sit. */
export function WelcomePage() {
  return (
    <div>
      <WelcomeHero />
      <StoryBeats />
      <KeyNumbers />
      <SeatPicker />
      <EvolutionStrip />
      <TourRow />
      <footer className="mx-auto mt-4 max-w-325 border-t border-line pt-6 text-[12.5px] text-muted">
        {DEMO_DATA && 'Made-up demo data: no real request, person or system is touched. '}Figures marked * are estimates until the Auditor validates them. Delulu Solutions · TLE AIdeathon 2026.
      </footer>
    </div>
  );
}
