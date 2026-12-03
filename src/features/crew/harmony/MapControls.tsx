import { Maximize2, Minimize2, Minus, Plus, ScanSearch } from 'lucide-react';
import { Button } from '../../../ui/Button';
import { cn } from '../../../ui/cn';
import { MAX_ZOOM, MIN_ZOOM, type MapZoom } from './useMapZoom';

const btn = 'inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-2 transition-colors hover:bg-surface-3 hover:text-ink disabled:opacity-40 disabled:hover:bg-transparent';

/** − 100% + : the percentage resets to the whole map. */
export function ZoomControls({ zoom, className }: { zoom: MapZoom; className?: string }) {
  return (
    <div className={cn('inline-flex items-center rounded-xl border border-line bg-surface p-0.5 shadow-card', className)} role="group" aria-label="Zoom the map">
      <button type="button" className={btn} onClick={zoom.zoomOut} disabled={zoom.zoom <= MIN_ZOOM} aria-label="Zoom out" title="Zoom out (−)">
        <Minus size={15} />
      </button>
      <button type="button" onClick={zoom.reset} className="h-8 min-w-14 rounded-lg px-1.5 font-mono text-[12px] font-bold text-ink hover:bg-surface-3" title="Show the whole map (0)" aria-label={`Zoom ${Math.round(zoom.zoom * 100)}%. Show the whole map`}>
        {Math.round(zoom.zoom * 100)}%
      </button>
      <button type="button" className={btn} onClick={zoom.zoomIn} disabled={zoom.zoom >= MAX_ZOOM} aria-label="Zoom in" title="Zoom in (+)">
        <Plus size={15} />
      </button>
    </div>
  );
}

export function FullScreenButton({ full, onToggle }: { full: boolean; onToggle: () => void }) {
  return (
    <Button size="sm" variant={full ? 'secondary' : 'primary'} icon={full ? <Minimize2 size={14} /> : <Maximize2 size={14} />} onClick={onToggle}>
      {full ? 'Exit full screen' : 'Full screen'}
    </Button>
  );
}

/** How to explore, in the corner of the map. */
export function ExploreHint({ full, zoomed }: { full: boolean; zoomed: boolean }) {
  return (
    <div className="pointer-events-none absolute bottom-3 left-3 z-10 inline-flex max-w-[calc(100%-24px)] items-center gap-1.5 rounded-lg border border-line bg-surface/85 px-2.5 py-1 text-[11.5px] font-semibold text-muted backdrop-blur">
      <ScanSearch size={13} aria-hidden="true" />
      {full ? 'Scroll to zoom' : 'Ctrl + scroll or + − to zoom'}
      {zoomed ? ' · drag to move' : ''}
      {full ? ' · Esc to close' : ''}
    </div>
  );
}
