import { ExternalLink, FolderGit2 } from 'lucide-react';
import type { Crew } from '../../integrations/crewApi';
import { Badge } from '../../ui/Badge';
import { Card, CardHeader } from '../../ui/Card';

/** The projects that began as a request here, with where each one's code lives. All agents know this list. */
export function CrewProjects({ crew }: { crew: Pick<Crew, 'homes' | 'projects'> }) {
  if (crew.homes.length === 0) return null;
  return (
    <Card data-testid="crew-projects">
      <CardHeader icon={<FolderGit2 size={18} />} title="New projects" subtitle="For a new project, POA asks where its code should live. Every agent then knows the place." />
      <ul className="flex flex-wrap gap-2" aria-label="Places for code">
        {crew.homes.map((h) => <li key={h.id}><Badge tone={h.connected ? 'good' : 'neutral'}>{h.name}: {h.connected ? 'connected' : 'not connected'}</Badge></li>)}
      </ul>
      {crew.projects.length === 0 ? (
        <p className="mt-3 text-[13.5px] text-muted">No project has started here yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {crew.projects.map((p) => (
            <li key={p.name} className="py-2.5 text-[13.5px]" data-testid="crew-project">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <strong className="text-ink">{p.name}</strong>
                <span className="text-muted">{p.home}</span>
                {p.url && p.repository && <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-mono text-[12.5px] break-all text-accent hover:underline">{p.repository} <ExternalLink size={11} aria-hidden="true" /></a>}
                {p.inTeamMemory && <Badge tone="memory">In the team’s project memory</Badge>}
              </div>
              {p.about && <p className="mt-0.5 break-words text-ink-2">{p.about}</p>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
