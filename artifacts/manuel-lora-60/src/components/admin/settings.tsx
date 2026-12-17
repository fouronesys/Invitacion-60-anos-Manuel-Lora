import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useGetEventInfo, getGetEventInfoQueryKey, useUpdateEventInfo, useChangeAdminPin, type EventSettingsUpdate } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { errMsg } from "@/lib/event";
import { PageHead } from "./overview";

const FIELDS: { k: keyof EventSettingsUpdate; l: string; area?: boolean }[] = [
  { k: "honoreeName", l: "Homenajeado" }, { k: "eventDateIso", l: "Fecha y hora (ISO)" },
  { k: "venueName", l: "Lugar" }, { k: "venueCity", l: "Ciudad" },
  { k: "venueMapUrl", l: "Enlace del mapa" }, { k: "hotelName", l: "Hotel" },
  { k: "hotelBookingUrl", l: "Enlace de reserva" }, { k: "organizerName", l: "Organizador" },
  { k: "organizerWhatsappUrl", l: "WhatsApp organizador" }, { k: "rsvpDeadline", l: "Fecha límite (ISO, opcional)" },
  { k: "dressCodeEs", l: "Vestimenta (ES)" }, { k: "dressCodeEn", l: "Dress code (EN)" },
  { k: "welcomeMessageEs", l: "Mensaje (ES)", area: true }, { k: "welcomeMessageEn", l: "Message (EN)", area: true },
];

export function SettingsPanel() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: ev, isLoading } = useGetEventInfo();
  const update = useUpdateEventInfo();
  const pin = useChangeAdminPin();
  const [f, setF] = useState<Record<string, string>>({});
  const init = useRef(false);
  const [pins, setPins] = useState({ currentPin: "", newPin: "", confirm: "" });
  useEffect(() => {
    if (ev && !init.current) { init.current = true; const o: Record<string, string> = {}; FIELDS.forEach(({ k }) => (o[k] = String((ev as unknown as Record<string, unknown>)[k] ?? ""))); setF(o); }
  }, [ev]);

  if (isLoading) return <div className="space-y-3">{[0, 1, 2, 3].map((i) => <div key={i} className="h-14 bg-muted animate-pulse" />)}</div>;
  return (
    <div>
      <PageHead eyebrow="Ajustes" title="Evento y seguridad" />
      <form className="engraved wood p-6 sm:p-8 grid sm:grid-cols-2 gap-4" onSubmit={(e) => {
        e.preventDefault();
        const data: EventSettingsUpdate = {};
        FIELDS.forEach(({ k }) => { (data as Record<string, string | null>)[k] = k === "rsvpDeadline" ? (f[k] || null) : f[k]; });
        update.mutate({ data }, {
          onSuccess: (n) => { qc.setQueryData(getGetEventInfoQueryKey(), n); toast({ title: "Detalles del evento guardados" }); },
          onError: (er) => toast({ title: errMsg(er), variant: "destructive" }),
        });
      }}>
        {FIELDS.map(({ k, l, area }) => (
          <label key={k} className={area ? "sm:col-span-2" : ""}>
            <span className="text-[0.65rem] tracking-[0.2em] uppercase text-muted-foreground">{l}</span>
            {area ? <textarea className="field mt-1 min-h-20" value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} data-testid={`input-${k}`} />
              : <input className="field mt-1" value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} data-testid={`input-${k}`} />}
          </label>
        ))}
        <div className="sm:col-span-2 flex justify-end"><button className="btn-gold" disabled={update.isPending} data-testid="button-save-event">{update.isPending ? "Guardando..." : "Guardar evento"}</button></div>
      </form>
      <form className="engraved bg-card p-6 sm:p-8 mt-8 max-w-md" onSubmit={(e) => {
        e.preventDefault();
        if (pins.newPin !== pins.confirm) { toast({ title: "Los PIN no coinciden", variant: "destructive" }); return; }
        pin.mutate({ data: { currentPin: pins.currentPin, newPin: pins.newPin } }, {
          onSuccess: () => { setPins({ currentPin: "", newPin: "", confirm: "" }); toast({ title: "PIN actualizado" }); },
          onError: (er) => toast({ title: errMsg(er), variant: "destructive" }),
        });
      }}>
        <h2 className="font-display text-2xl">Cambiar PIN</h2>
        {(["currentPin", "newPin", "confirm"] as const).map((k) => (
          <label key={k} className="block mt-4"><span className="text-[0.65rem] tracking-[0.2em] uppercase text-muted-foreground">{k === "currentPin" ? "PIN actual" : k === "newPin" ? "PIN nuevo" : "Confirmar PIN"}</span>
            <input type="password" inputMode="numeric" minLength={4} required className="field mt-1 font-mono tracking-[0.4em]" value={pins[k]} onChange={(e) => setPins({ ...pins, [k]: e.target.value })} data-testid={`input-${k}`} /></label>
        ))}
        <button className="btn-gold mt-6" disabled={pin.isPending} data-testid="button-change-pin">Actualizar PIN</button>
      </form>
    </div>
  );
}
