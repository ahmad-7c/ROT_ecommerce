export function PageHeader(props: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="max-w-2xl">
        <h1 className="font-display text-3xl font-extrabold [word-spacing:0.08em] text-balance font-stretch-[88%]">{props.title}</h1>
        {props.description && <p className="mt-1 text-sm text-muted-foreground">{props.description}</p>}
      </div>
      {props.children && <div className="flex flex-wrap gap-2">{props.children}</div>}
    </header>
  );
}
