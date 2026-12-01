import { memo } from 'react';
import { ArrowRight } from 'lucide-react';
import { TechReveal } from '../../../components/RoleHints';
import { fmtDayTime } from '../../../domain/time';
import type { CaseMessage } from '../../../domain/types';
import { ActorAvatar } from '../../../ui/Avatar';
import { CodeBlock, Tip } from '../../../ui/Layout';
import { MSG } from './msgStyles';

export interface MessageItemProps {
  message: CaseMessage;
  names: Record<string, string>;
}

function who(id: string, names: Record<string, string>): string {
  if (id === 'people') return 'people';
  return names[id] ?? id;
}

/** One line of the case file, styled by its readback-protocol type. */
export const MessageItem = memo(function MessageItem({ message: m, names }: MessageItemProps) {
  const style = MSG[m.type];
  const I = style.icon;
  return (
    <li className="relative flex gap-3 pb-4 last:pb-0">
      <span className="absolute top-9 bottom-0 left-3.75 w-px bg-line" aria-hidden="true" />
      <div className="relative shrink-0">
        <ActorAvatar id={m.from} size="sm" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px]">
          <span className="font-semibold text-ink">{who(m.from, names)}</span>
          <ArrowRight size={12} className="text-faint" aria-hidden="true" />
          <span className="text-muted">{who(m.to, names)}</span>
          <Tip text={style.plain}>
            <span className="inline-flex h-5 items-center gap-1 rounded-md px-1.5 text-[11px] font-bold tracking-[0.04em] text-ink uppercase" style={{ background: `color-mix(in srgb, ${style.color} 16%, transparent)` }}>
              <I size={11} style={{ color: style.color }} aria-hidden="true" />
              {style.label}
            </span>
          </Tip>
          <time className="ml-auto text-[11.5px] whitespace-nowrap text-faint" dateTime={new Date(m.at).toISOString()}>
            {fmtDayTime(m.at)}
          </time>
        </div>
        <p className="mt-1 text-[13.5px] leading-relaxed whitespace-pre-wrap text-ink-2">{m.text}</p>
        {m.tech && (
          <TechReveal className="mt-1.5" label="Show the message fields">
            <CodeBlock code={m.tech} title={`${m.type.toLowerCase()}.yaml`} maxHeight={260} />
          </TechReveal>
        )}
      </div>
    </li>
  );
});
