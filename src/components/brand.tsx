import { ShieldCheck } from 'lucide-react';

export function Brand() {
  return (
    <span className="inline-flex items-center gap-2 font-semibold tracking-tight">
      <span className="grid size-8 place-items-center rounded-lg bg-emerald-400 text-emerald-950">
        <ShieldCheck className="size-5" aria-hidden />
      </span>
      RTO Guard
    </span>
  );
}
