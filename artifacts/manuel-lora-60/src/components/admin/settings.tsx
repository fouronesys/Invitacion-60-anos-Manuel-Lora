import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import {
  useGetEventInfo,
  getGetEventInfoQueryKey,
  useUpdateEventInfo,
  useChangeAdminPin,
  type EventSettingsUpdate,
  type ScheduleItem,
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { errMsg } from "@/lib/event";
import { PageHead } from "./overview";

const NULLABLE_KEYS = new Set<keyof EventSettingsUpdate>([
  "rsvpDeadline",
  "rsvpNoteEs",
  "rsvpNoteEn",
  "dressCodeNoteEs",
  "dressCodeNoteEn",
  "giftNoteEs",
  "giftNoteEn",
]);

const FIELDS: { k: keyof EventSettingsUpdate; l: string; area?: boolean }[] = [
  { k: "honoreeName", l: "Homenajeado" },
  { k: "eventDateIso", l: "Fecha y hora (ISO)" },
  { k: "venueName", l: "Lugar" },
  { k: "venueCity", l: "Ciudad" },
  { k: "venueMapUrl", l: "Enlace de Google Maps" },
  { k: "hotelName", l: "Hotel" },
  { k: "hotelBookingUrl", l: "Enlace de reserva" },
  { k: "organizerName", l: "Organizador" },
  { k: "organizerWhatsappUrl", l: "WhatsApp organizador" },
  { k: "rsvpNoteEs", l: "Texto RSVP (ES, dejar vacío para ocultar)" },
  { k: "rsvpNoteEn", l: "RSVP text (EN, leave blank to hide)" },
  { k: "dressCodeEs", l: "Vestimenta (ES)" },
  { k: "dressCodeEn", l: "Dress code (EN)" },
  { k: "dressCodeNoteEs", l: "Nota de vestimenta (ES, opcional)", area: true },
  { k: "dressCodeNoteEn", l: "Dress code note (EN, optional)", area: true },
  { k: "themeEs", l: "Temática (ES, dejar vacío para ocultar)" },
  { k: "themeEn", l: "Theme (EN, leave blank to hide)" },
  { k: "giftNoteEs", l: "Nota de obsequios (ES, dejar vacío para ocultar)", area: true },
  { k: "giftNoteEn", l: "Gift note (EN, leave blank to hide)", area: true },
  { k: "welcomeMessageEs", l: "Mensaje de bienvenida (ES)", area: true },
  { k: "welcomeMessageEn", l: "Welcome message (EN)", area: true },
];

export function SettingsPanel() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: ev, isLoading } = useGetEventInfo();
  const update = useUpdateEventInfo();
  const pin = useChangeAdminPin();
  const [f, setF] = useState<Record<string, string>>({});
  const [schedule, setSchedule] = useState<ScheduleItem[]>([]);
  const init = useRef(false);
  const [pins, setPins] = useState({ currentPin: "", newPin: "", confirm: "" });

  useEffect(() => {
    if (ev && !init.current) {
      init.current = true;
      const o: Record<string, string> = {};
      FIELDS.forEach(({ k }) => {
        o[k] = String((ev as unknown as Record<string, unknown>)[k] ?? "");
      });
      setF(o);
      setSchedule(ev.schedule ?? []);
    }
  }, [ev]);

  const updateItem = (idx: number, patch: Partial<ScheduleItem>) => {
    setSchedule((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const addScheduleItem = () => {
    setSchedule((prev) => [
      ...prev,
      { time: "", titleEs: "", titleEn: "", detailEs: null, detailEn: null },
    ]);
  };

  const removeScheduleItem = (idx: number) => {
    setSchedule((prev) => prev.filter((_, i) => i !== idx));
  };

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-14 bg-muted animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div>
      <PageHead eyebrow="Ajustes" title="Evento, itinerario y seguridad" />
      <form
        className="engraved wood p-6 sm:p-8 grid sm:grid-cols-2 gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const data: EventSettingsUpdate = {};
          FIELDS.forEach(({ k }) => {
            const val = (f[k] ?? "").trim();
            (data as Record<string, string | null>)[k] = NULLABLE_KEYS.has(k)
              ? val || null
              : val;
          });
          data.schedule = schedule
            .filter((s) => s.time.trim() && s.titleEs.trim())
            .map((s) => ({
              time: s.time.trim(),
              titleEs: s.titleEs.trim(),
              titleEn: (s.titleEn || s.titleEs).trim(),
              detailEs: s.detailEs?.trim() || null,
              detailEn: s.detailEn?.trim() || null,
            }));
          update.mutate(
            { data },
            {
              onSuccess: (n) => {
                qc.setQueryData(getGetEventInfoQueryKey(), n);
                setSchedule(n.schedule ?? []);
                toast({ title: "Detalles del evento guardados" });
              },
              onError: (er) => toast({ title: errMsg(er), variant: "destructive" }),
            },
          );
        }}
      >
        {FIELDS.map(({ k, l, area }) => (
          <label key={k} className={area ? "sm:col-span-2" : ""}>
            <span className="text-[0.65rem] tracking-[0.2em] uppercase text-muted-foreground">
              {l}
            </span>
            {area ? (
              <textarea
                className="field mt-1 min-h-20"
                value={f[k] ?? ""}
                onChange={(e) => setF({ ...f, [k]: e.target.value })}
                data-testid={`input-${k}`}
              />
            ) : (
              <input
                className="field mt-1"
                value={f[k] ?? ""}
                onChange={(e) => setF({ ...f, [k]: e.target.value })}
                data-testid={`input-${k}`}
              />
            )}
          </label>
        ))}

        {/* Evening schedule editor */}
        <div className="sm:col-span-2 pt-6 mt-2 border-t border-primary/20 space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h2 className="font-display text-2xl">Itinerario de la velada</h2>
              <p className="text-xs text-muted-foreground">
                Si dejas la lista vacía, la sección de itinerario se ocultará en la invitación.
              </p>
            </div>
            <button
              type="button"
              className="btn-line"
              onClick={addScheduleItem}
              data-testid="button-add-schedule"
            >
              <Plus size={14} />
              Añadir momento
            </button>
          </div>

          {schedule.length === 0 ? (
            <p className="text-xs text-muted-foreground italic py-3">
              Sin momentos configurados.
            </p>
          ) : (
            <div className="space-y-4">
              {schedule.map((item, idx) => (
                <div
                  key={idx}
                  className="p-4 border border-border bg-background/40 rounded-sm grid sm:grid-cols-2 gap-3 relative"
                >
                  <div className="sm:col-span-2 flex items-center justify-between gap-2">
                    <input
                      className="field max-w-44 font-mono text-xs uppercase"
                      placeholder="7:30 P.M."
                      value={item.time}
                      onChange={(e) => updateItem(idx, { time: e.target.value })}
                      data-testid={`input-schedule-time-${idx}`}
                    />
                    <button
                      type="button"
                      onClick={() => removeScheduleItem(idx)}
                      className="p-2 text-muted-foreground hover:text-destructive"
                      aria-label="Eliminar momento"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <input
                    className="field"
                    placeholder="Título (ES)"
                    value={item.titleEs}
                    onChange={(e) => updateItem(idx, { titleEs: e.target.value })}
                  />
                  <input
                    className="field"
                    placeholder="Title (EN)"
                    value={item.titleEn}
                    onChange={(e) => updateItem(idx, { titleEn: e.target.value })}
                  />
                  <input
                    className="field text-sm"
                    placeholder="Detalle breve (ES, opcional)"
                    value={item.detailEs ?? ""}
                    onChange={(e) => updateItem(idx, { detailEs: e.target.value || null })}
                  />
                  <input
                    className="field text-sm"
                    placeholder="Short detail (EN, optional)"
                    value={item.detailEn ?? ""}
                    onChange={(e) => updateItem(idx, { detailEn: e.target.value || null })}
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="sm:col-span-2 flex justify-end pt-2">
          <button
            className="btn-gold"
            disabled={update.isPending}
            data-testid="button-save-event"
          >
            {update.isPending ? "Guardando..." : "Guardar evento"}
          </button>
        </div>
      </form>

      <form
        className="engraved bg-card p-6 sm:p-8 mt-8 max-w-md"
        onSubmit={(e) => {
          e.preventDefault();
          if (pins.newPin !== pins.confirm) {
            toast({ title: "Los PIN no coinciden", variant: "destructive" });
            return;
          }
          pin.mutate(
            { data: { currentPin: pins.currentPin, newPin: pins.newPin } },
            {
              onSuccess: () => {
                setPins({ currentPin: "", newPin: "", confirm: "" });
                toast({ title: "PIN actualizado" });
              },
              onError: (er) => toast({ title: errMsg(er), variant: "destructive" }),
            },
          );
        }}
      >
        <h2 className="font-display text-2xl">Cambiar PIN</h2>
        {(["currentPin", "newPin", "confirm"] as const).map((k) => (
          <label key={k} className="block mt-4">
            <span className="text-[0.65rem] tracking-[0.2em] uppercase text-muted-foreground">
              {k === "currentPin"
                ? "PIN actual"
                : k === "newPin"
                  ? "PIN nuevo"
                  : "Confirmar PIN"}
            </span>
            <input
              type="password"
              inputMode="numeric"
              minLength={4}
              required
              className="field mt-1 font-mono tracking-[0.4em]"
              value={pins[k]}
              onChange={(e) => setPins({ ...pins, [k]: e.target.value })}
              data-testid={`input-${k}`}
            />
          </label>
        ))}
        <button
          className="btn-gold mt-6"
          disabled={pin.isPending}
          data-testid="button-change-pin"
        >
          Actualizar PIN
        </button>
      </form>
    </div>
  );
}
