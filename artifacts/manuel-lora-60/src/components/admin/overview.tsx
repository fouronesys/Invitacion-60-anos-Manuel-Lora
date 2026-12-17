import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import { useGetAdminSummary } from "@workspace/api-client-react";

export function PageHead({ eyebrow, title, children }: { eyebrow: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
      <div><p className="eyebrow">{eyebrow}</p><h1 className="font-display text-4xl mt-1">{title}</h1></div>
      <div className="flex gap-2 flex-wrap">{children}</div>
    </div>
  );
}

const DOT: Record<string, string> = { rsvp_confirmed: "bg-primary", rsvp_declined: "bg-destructive", checked_in: "bg-[hsl(140_35%_45%)]", created: "bg-muted-foreground" };
const LABEL: Record<string, string> = { rsvp_confirmed: "Confirmó", rsvp_declined: "Declinó", checked_in: "Llegó", created: "Invitado" };

export function Overview() {
  const { data: s, isLoading, isError, refetch } = useGetAdminSummary({ query: { refetchInterval: 15000 } as never });
  if (isLoading) return <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-32 bg-muted animate-pulse rounded-sm" />)}</div>;
  if (isError || !s) return <div className="text-center py-20"><p className="font-display text-2xl">No se pudo cargar el resumen.</p><button className="btn-gold mt-4" onClick={() => refetch()} data-testid="button-retry-summary">Reintentar</button></div>;
  const pct = s.totalInvitedSeats ? Math.round((s.confirmedSeats / s.totalInvitedSeats) * 1000) / 10 : 0;
  return (
    <div>
      <PageHead eyebrow="Resumen" title="La noche, en cifras" />
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 engraved wood p-8">
          <p className="eyebrow">Asientos confirmados</p>
          <div className="flex items-end gap-3 mt-2">
            <span className="font-display text-8xl gold-text leading-none" data-testid="text-confirmed-seats">{s.confirmedSeats}</span>
            <span className="font-display text-2xl text-muted-foreground mb-2">/ {s.totalInvitedSeats}</span>
          </div>
          <div className="h-1.5 bg-muted mt-6 overflow-hidden"><div className="h-full bg-gradient-to-r from-accent to-primary origin-left transition-transform duration-1000" style={{ transform: `scaleX(${pct / 100})` }} /></div>
          <p className="text-xs text-muted-foreground mt-2">{pct}% de los pases emitidos</p>
        </div>
        <div className="engraved p-8 bg-card">
          <p className="eyebrow">En puerta</p>
          <div className="font-display text-6xl mt-2" data-testid="text-checked-in-seats">{s.checkedInSeats}</div>
          <p className="text-sm text-muted-foreground mt-1">{s.checkedInGuests} invitaciones registradas</p>
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-border mt-4 border border-border">
        {[["Invitaciones", s.totalGuests, ""], ["Confirmadas", s.confirmedGuests, `${s.confirmedSeats} asientos`], ["Pendientes", s.pendingGuests, `${s.pendingSeats} asientos`], ["Declinadas", s.declinedGuests, ""]].map(([l, v, sub]) => (
          <div key={l as string} className="bg-card p-5" data-testid={`stat-${l}`}>
            <p className="text-[0.65rem] tracking-[0.25em] uppercase text-muted-foreground">{l}</p>
            <p className="font-display text-4xl mt-1">{v}</p>
            <p className="text-xs text-muted-foreground h-4">{sub}</p>
          </div>
        ))}
      </div>
      <h2 className="font-display text-2xl mt-12 mb-4">Actividad reciente</h2>
      {s.recentActivity.length === 0 ? (
        <div className="border border-dashed border-border p-10 text-center"><p className="font-display italic text-xl text-muted-foreground">La sala aún está en silencio.</p><p className="text-sm text-muted-foreground mt-1">Las respuestas y llegadas aparecerán aquí.</p></div>
      ) : (
        <ol className="border-l border-primary/25 ml-2">
          {s.recentActivity.map((a) => (
            <li key={a.id} className="relative pl-6 pb-5" data-testid={`activity-${a.id}`}>
              <span className={`absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full ${DOT[a.type]}`} />
              <div className="flex flex-wrap items-baseline gap-x-3">
                <span className="font-display text-lg">{a.guestName}</span>
                <span className="text-[0.65rem] tracking-[0.2em] uppercase text-primary">{LABEL[a.type]}</span>
                <span className="font-mono text-xs text-muted-foreground">{a.guestCode}</span>
              </div>
              <p className="text-sm text-muted-foreground">{a.detail} · {formatDistanceToNow(new Date(a.timestamp), { addSuffix: true, locale: es })}</p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
