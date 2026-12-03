import { ShieldCheck } from 'lucide-react';

export function Brand({ onTape }: { onTape?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 font-semibold tracking-tight">
      <span className={`grid size-8 place-items-center rounded-md ${onTape ? 'bg-sidebar text-tape' : 'bg-tape text-tape-foreground'}`}>
        <ShieldCheck className="size-5" aria-hidden />
      </span>
      RTO Guard
    </span>
  );
}
