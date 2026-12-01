import { Pause, Play, RotateCcw, StepBack, StepForward } from 'lucide-react';
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { EV } from '../../../domain/missions';
import { useActions } from '../../../store/hooks';
import { Button } from '../../../ui/Button';
import { Card } from '../../../ui/Card';
import { cn } from '../../../ui/cn';
import { PATH_ORDER, PATHS, type PathKey } from './kgSimData';
import { SimHud, SimInspector } from './SimPanels';
import { INITIAL_PLAYER, pathNodeIds, playerReducer, stateAt, STEP_MS, visitedIds } from './simState';
import { StageBoard } from './StageBoard';

/**
 * How the graph stays fresh, played step by step: a merge, the nightly schema scan, a spec
 * update and a failed run. Ported from the architecture page as a flat, keyboard-friendly board.
 */
export function UpdateSimulator() {
  const { emit } = useActions();
  const [p, dispatch] = useReducer(playerReducer, INITIAL_PLAYER);
  const [picked, setPicked] = useState<string>('codecommit');
  const finishedRef = useRef(false);
  const path = PATHS[p.path];
  const step = p.index >= 0 ? path.steps[p.index] : undefined;
  const activeId = step?.[0] ?? null;

  useEffect(() => {
    if (!p.playing) return undefined;
    const t = window.setTimeout(() => dispatch({ type: 'tick' }), STEP_MS / p.speed);
    return () => window.clearTimeout(t);
  }, [p.playing, p.index, p.speed]);

  useEffect(() => {
    if (activeId) setPicked(activeId);
  }, [activeId]);

  useEffect(() => {
    if (p.finished && !finishedRef.current) emit({ type: EV.simPlayed, data: { path: p.path } });
    finishedRef.current = p.finished;
  }, [p.finished, p.path, emit]);

  const hud = useMemo(() => stateAt(p.path, p.index), [p.path, p.index]);
  const inPath = useMemo(() => (p.index >= 0 ? pathNodeIds(p.path) : null), [p.path, p.index]);
  const visited = useMemo(() => visitedIds(p.path, p.index), [p.path, p.index]);
  const atEnd = p.index >= path.steps.length - 1;
  const playLabel = p.playing ? 'Pause' : p.index < 0 ? 'Play' : atEnd ? 'Replay' : 'Resume';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Choose an update to simulate" className="flex flex-wrap gap-1.5">
          {PATH_ORDER.map((key: PathKey) => {
            const on = p.index >= 0 && p.path === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={on}
                onClick={() => dispatch({ type: 'start', path: key })}
                className={cn('inline-flex h-9 items-center gap-2 rounded-xl border border-l-4 px-3 text-[13px] font-semibold transition-colors', on ? 'border-ink bg-ink text-bg' : 'border-line-2 bg-surface text-ink hover:border-ink-2')}
                style={{ borderLeftColor: PATHS[key].color }}
              >
                {PATHS[key].label}
              </button>
            );
          })}
        </div>
        <div role="group" aria-label="Playback" className="ml-auto flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant="secondary" icon={<StepBack size={14} />} onClick={() => dispatch({ type: 'back' })} disabled={p.index <= 0}>
            Back
          </Button>
          <Button size="sm" variant="primary" icon={p.playing ? <Pause size={14} /> : atEnd && p.index >= 0 ? <RotateCcw size={14} /> : <Play size={14} />} onClick={() => (p.index < 0 ? dispatch({ type: 'start', path: p.path }) : dispatch({ type: 'toggle' }))}>
            {playLabel}
          </Button>
          <Button size="sm" variant="secondary" iconRight={<StepForward size={14} />} onClick={() => (p.index < 0 ? dispatch({ type: 'start', path: p.path }) : dispatch({ type: 'next' }))} disabled={p.index >= 0 && atEnd}>
            Next
          </Button>
          <Button size="sm" variant="ghost" onClick={() => dispatch({ type: 'speed' })} aria-label="Change speed">
            Speed {p.speed === 0.5 ? '½' : p.speed}×
          </Button>
        </div>
      </div>

      <div className="rounded-xl border border-line bg-surface px-4 py-2.5 text-[14px] text-muted" aria-live="polite">
        {p.index < 0 && 'Pick an update to send it through the pipeline, or click any block to see what it does.'}
        {p.index >= 0 && !p.finished && step && (
          <>
            <b className="text-ink">
              {path.label}, step {p.index + 1} of {path.steps.length}.
            </b>{' '}
            {step[1]}
          </>
        )}
        {p.finished && step && (
          <>
            <b className="text-ink">
              {path.label}, step {p.index + 1} of {path.steps.length}.
            </b>{' '}
            {step[1]} <span className="text-ink-2">Finished: press Replay, step through with Back and Next, or pick another update.</span>
          </>
        )}
      </div>

      <StageBoard activeId={activeId} selectedId={picked} inPath={inPath} visited={visited} failing={Boolean(step?.[3])} tokenColor={path.color} onPick={(id) => { dispatch({ type: 'pause' }); setPicked(id); }} />

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_400px]">
        <Card>
          <div className="mb-2 font-display text-[16px] font-bold text-ink">Graph state</div>
          <SimHud hud={hud} />
        </Card>
        <SimInspector id={picked} />
      </div>
    </div>
  );
}
