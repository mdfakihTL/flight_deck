import { ArrowRight, PartyPopper, Trophy } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { pilotRank, xpOf } from '../../domain/missions';
import { useMyMissions } from '../../store/hooks';
import { useStore } from '../../store/useStore';
import { Badge } from '../../ui/Badge';
import { Button, LinkButton } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { ProgressRing } from '../../ui/Meters';

export function NextMission() {
  const done = useStore((s) => s.missionsDone);
  const navigate = useNavigate();
  const mine = useMyMissions();
  const ownFirst = [...mine].sort((a, b) => Number(a.role === 'everyone') - Number(b.role === 'everyone'));
  const next = ownFirst.find((m) => !done.includes(m.id));
  const doneMine = mine.filter((m) => done.includes(m.id)).length;
  const xp = xpOf(done);
  return (
    <Card className="overflow-hidden">
      <div className="pointer-events-none absolute -top-16 -right-16 h-40 w-40 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--warn)_28%,transparent),transparent_70%)]" aria-hidden="true" />
      <div className="relative flex items-center gap-3">
        <ProgressRing value={mine.length ? doneMine / mine.length : 0} size={52} stroke={5} color="var(--warn)" label={`${doneMine} of ${mine.length} missions done`}>
          <Trophy size={18} className="text-warn-ink" />
        </ProgressRing>
        <div className="min-w-0 flex-1">
          <div className="text-[11.5px] font-bold tracking-widest text-muted uppercase">Next mission</div>
          <div className="text-[13px] text-ink-2">
            {doneMine}/{mine.length} done · {xp} XP · {pilotRank(xp).rank}
          </div>
        </div>
      </div>
      {next ? (
        <div className="relative mt-3">
          <div className="font-display text-[18px] leading-tight font-extrabold text-ink">{next.title}</div>
          <p className="mt-1 text-[13px] text-muted">{next.plain}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button variant="primary" size="sm" iconRight={<ArrowRight size={14} />} onClick={() => navigate(next.route)}>
              Start
            </Button>
            <Badge tone="warn">+{next.xp} XP · “{next.badge}”</Badge>
          </div>
        </div>
      ) : (
        <div className="relative mt-3">
          <div className="flex items-center gap-2 font-display text-[18px] font-extrabold text-ink">
            <PartyPopper size={18} className="text-warn-ink" aria-hidden="true" /> All your missions are done.
          </div>
          <p className="mt-1 text-[13px] text-muted">Take another seat and see FlightDeck through their eyes.</p>
          <LinkButton to="/welcome" size="sm" className="mt-3">
            Pick another seat
          </LinkButton>
        </div>
      )}
    </Card>
  );
}
