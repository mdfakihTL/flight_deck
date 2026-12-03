import { SimpleFold } from '../../components/SimpleFold';
import { Greeting } from './Greeting';
import { LiveFeed, LiveFloor } from './LiveFloor';
import { NextMission } from './NextMission';
import { RoleKpis } from './RoleKpis';
import { RolePanel } from './RolePanel';
import { WaitingForYou } from './WaitingForYou';
import { WhileAway } from './WhileAway';

/** "My deck": what waits for me, what happened overnight, my role's view and the live floor. */
export function HomePage() {
  return (
    <div>
      <Greeting />
      <div className="grid gap-4 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-8">
          <WaitingForYou />
          <RolePanel />
        </div>
        <div className="space-y-4 xl:col-span-4">
          <NextMission />
          <WhileAway />
        </div>
      </div>
      <SimpleFold className="mt-6" title="See the agents at work" summary="Your numbers, the live floor of every request, and what just happened.">
        <div className="mt-6">
          <RoleKpis />
        </div>
        <div className="mt-6 grid gap-4 xl:grid-cols-12">
          <div className="xl:col-span-8">
            <LiveFloor />
          </div>
          <div className="xl:col-span-4">
            <LiveFeed />
          </div>
        </div>
      </SimpleFold>
    </div>
  );
}
