import { Map as MapIcon } from 'lucide-react';
import { DEMO_DATA } from '../../config/demoData';
import { PageHeader, Section } from '../../ui/Layout';
import { CoverageMap, DepartmentRecipes } from './CoverageDepartments';
import { DiscoveryHeatmap } from './Discovery';
import { GapsFilled } from './GapsFilled';
import { PhaseTimeline } from './PhaseTimeline';
import { Retirement } from './Retirement';

/** From pilot to one app: phases, coverage, retiring TDRF and JIRA, other departments, discovery and the gaps filled. */
export function RoadmapPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Roadmap"
        icon={<MapIcon size={14} />}
        title="From pilot to one app"
        lede={`Seven agents in the Tech pilot, thirteen across all of TDRF, about forty across the company — and in the end, one app for the whole lifecycle.${DEMO_DATA ? ' Jump to any phase to see the floor as it will be.' : ''}`}
      />
      <Section title="Four phases" subtitle="The crew grows phase by phase; how FlightDeck relates to TDRF and JIRA changes with it.">
        <PhaseTimeline />
      </Section>
      <Section title="Retiring TDRF and JIRA" subtitle="The logical end state: the whole agentic SDLC in one pipeline application.">
        <Retirement />
      </Section>
      <Section detail title="Coverage of the whole lifecycle">
        <CoverageMap />
      </Section>
      <Section title="Same recipe, any department" subtitle="Capture, Prepare, Decide, Do, Check. Each department’s pipeline is measured before its value is counted.">
        <DepartmentRecipes />
      </Section>
      <Section title="What comes after the backlog" subtitle="Instead of waiting for requests, find where people lose time — and let Mochi be a front door.">
        <DiscoveryHeatmap />
      </Section>
      <Section detail id="gaps" title="Gaps we filled in this version" subtitle="Each one was missing or unclear in the earlier designs. Each is now part of FlightDeck.">
        <GapsFilled />
      </Section>
    </div>
  );
}
