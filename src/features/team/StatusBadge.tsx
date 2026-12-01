import { AlertTriangle, CheckCircle2, Code2, Hammer, PencilRuler } from 'lucide-react';
import { BUILD_STATUS, type BuildStatus, type Severity } from '../../domain/teamAgents';
import { Badge, type Tone } from '../../ui/Badge';
import { Tip } from '../../ui/Layout';

const STYLE: Record<BuildStatus, { tone: Tone; icon: typeof CheckCircle2 }> = {
  'live-blocked': { tone: 'warn', icon: AlertTriangle },
  live: { tone: 'good', icon: CheckCircle2 },
  demo: { tone: 'accent', icon: Code2 },
  built: { tone: 'person', icon: Hammer },
  design: { tone: 'neutral', icon: PencilRuler },
};

/** The real-world state of a team build (separate from how the demo shows it). */
export function StatusBadge({ status, plain }: { status: BuildStatus; plain?: boolean }) {
  const s = STYLE[status];
  const I = s.icon;
  const badge = (
    <Badge tone={s.tone} icon={<I size={12} />}>
      {BUILD_STATUS[status].label}
    </Badge>
  );
  return plain ? badge : <Tip text={BUILD_STATUS[status].plain}>{badge}</Tip>;
}

const SEV: Record<Severity, { tone: Tone; label: string }> = {
  high: { tone: 'bad', label: 'High' },
  medium: { tone: 'warn', label: 'Medium' },
  low: { tone: 'neutral', label: 'Low' },
};

export function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <Badge tone={SEV[severity].tone} icon={<AlertTriangle size={12} />}>
      {SEV[severity].label}
    </Badge>
  );
}
