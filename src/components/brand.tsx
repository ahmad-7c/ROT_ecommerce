import { ShieldCheck } from 'lucide-react';

export function Brand() {
  return (
    <span className="inline-flex items-center gap-2 font-semibold tracking-tight">
      <span className="grid size-8 place-items-center rounded-md bg-tape text-tape-foreground">
        <ShieldCheck className="size-5" aria-hidden />
      </span>
      RTO Guard
    </span>
  );
}
