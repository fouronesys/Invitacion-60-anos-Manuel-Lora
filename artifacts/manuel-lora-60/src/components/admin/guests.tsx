import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { QRCodeCanvas } from "qrcode.react";
import { Plus, Upload, Download, Search, Copy, MessageCircle, QrCode, Pencil, Trash2, Users, Bell, Check } from "lucide-react";
import {
  useListGuests, getListGuestsQueryKey, getGetAdminSummaryQueryKey, useCreateGuest, useBulkCreateGuests, useUpdateGuest, useDeleteGuest, useMarkGuestInviteSent,
  type Guest, type ListGuestsStatus, type GuestInput,
} from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { errMsg } from "@/lib/event";
import { PageHead } from "./overview";

const FILTERS: { id: ListGuestsStatus; label: string }[] = [
  { id: "all", label: "Todos" },
  { id: "not_sent", label: "Sin enviar" },
  { id: "pending", label: "Pendientes" },
  { id: "confirmed", label: "Confirmados" },
  { id: "declined", label: "Declinados" },
  { id: "checked_in", label: "En puerta" },
];
const STATUS: Record<string, string> = { pending: "Pendiente", confirmed: "Confirmado", declined: "Declinado" };

export const inviteUrl = (g: Guest) => `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}/i/${g.inviteCode}`;
function waLink(g: Guest) {
  const msg = g.preferredLanguage === "en"
    ? `Dear ${g.name}, it would be an honor to have you at Manuel Lora's 60th birthday celebration. Your personal invitation (${g.maxPasses} ${g.maxPasses === 1 ? "pass" : "passes"}) is here: ${inviteUrl(g)}`
    : `Estimado/a ${g.name}, será un honor contar con usted en la celebración de los 60 años de Manuel Lora. Su invitación personal (${g.maxPasses} ${g.maxPasses === 1 ? "pase" : "pases"}) está aquí: ${inviteUrl(g)}`;
  const phone = (g.phone ?? "").replace(/\D/g, "");
  return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
}
function waReminderLink(g: Guest) {
  const msg = g.preferredLanguage === "en"
    ? `Hello ${g.name}, a gentle reminder to kindly confirm your attendance for Manuel Lora's 60th birthday celebration using your personal link: ${inviteUrl(g)}`
    : `Hola ${g.name}, un cariñoso recordatorio para confirmar su asistencia a los 60 años de Manuel Lora en su enlace personal: ${inviteUrl(g)}`;
  const phone = (g.phone ?? "").replace(/\D/g, "");
  return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
}

export function Guests() {
  const [status, setStatus] = useState<ListGuestsStatus>("all");
  const [search, setSearch] = useState("");
  const params = useMemo(() => ({ status, search: search.trim() || undefined }), [status, search]);
  const { data: guests, isLoading, isError, refetch } = useListGuests(params, { query: { queryKey: getListGuestsQueryKey(params) } });
  const [editing, setEditing] = useState<Guest | "new" | null>(null);
  const [bulk, setBulk] = useState(false);
  const [qr, setQr] = useState<Guest | null>(null);
  const [del, setDel] = useState<Guest | null>(null);
  const { toast } = useToast();
  const qc = useQueryClient();
  const remove = useDeleteGuest();
  const markSent = useMarkGuestInviteSent();

  const handleMarkSent = (g: Guest) => {
    markSent.mutate(
      { id: g.id },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getListGuestsQueryKey() });
        },
      },
    );
  };

  const exportCsv = () => {
    const rows = [["Nombre", "Codigo", "Telefono", "Email", "Pases", "Asistentes", "Estado", "Mesa", "Grupo", "Idioma", "Dieta", "Mensaje", "Llegada", "Enlace"]];
    (guests ?? []).forEach((g) => rows.push([g.name, g.inviteCode, g.phone ?? "", g.email ?? "", String(g.maxPasses), String(g.attendingCount), g.rsvpStatus, g.tableName ?? "", g.groupLabel ?? "", g.preferredLanguage, g.dietaryNotes ?? "", g.guestMessage ?? "", g.checkedInAt ?? "", inviteUrl(g)]));
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv" })); a.download = `invitados-${status}.csv`; a.click();
  };
  const copy = (g: Guest) => { navigator.clipboard.writeText(inviteUrl(g)); toast({ title: "Enlace copiado", description: g.name }); };

  return (
    <div>
      <PageHead eyebrow="Invitados y enlaces" title="El libro de invitados">
        <button className="btn-line" onClick={exportCsv} data-testid="button-export-csv"><Download size={14} />CSV</button>
        <button className="btn-line" onClick={() => setBulk(true)} data-testid="button-bulk-import"><Upload size={14} />Importar</button>
        <button className="btn-gold" onClick={() => setEditing("new")} data-testid="button-add-guest"><Plus size={14} />Invitado</button>
      </PageHead>
      <div className="flex flex-col md:flex-row gap-3 mb-6">
        <div className="relative flex-1"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input className="field !pl-9" placeholder="Buscar por nombre, código, teléfono..." value={search} onChange={(e) => setSearch(e.target.value)} data-testid="input-search" /></div>
        <div className="flex overflow-x-auto border border-border rounded-sm">
          {FILTERS.map((f) => (
            <button key={f.id} onClick={() => setStatus(f.id)} data-testid={`filter-${f.id}`}
              className={`px-3.5 py-2 text-xs whitespace-nowrap ${status === f.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>{f.label}</button>
          ))}
        </div>
      </div>
      {isLoading ? <div className="space-y-2">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-16 bg-muted animate-pulse rounded-sm" />)}</div>
        : isError ? <div className="text-center py-16"><p className="font-display text-xl">No se pudo cargar la lista.</p><button className="btn-gold mt-4" onClick={() => refetch()}>Reintentar</button></div>
        : !guests?.length ? (
          <div className="engraved wood p-14 text-center">
            <Users className="mx-auto text-primary" size={26} />
            <p className="font-display text-2xl mt-4">{search || status !== "all" ? "Nadie coincide con esa búsqueda." : "El libro aún está en blanco."}</p>
            <p className="text-sm text-muted-foreground mt-1">Añada invitados uno a uno o importe una lista completa.</p>
            {!search && status === "all" && <button className="btn-gold mt-6" onClick={() => setEditing("new")} data-testid="button-add-first">Añadir el primero</button>}
          </div>
        ) : (
          <div className="divide-y divide-border border-y border-border">
            {guests.map((g) => (
              <div key={g.id} className="py-4 flex flex-col lg:flex-row lg:items-center gap-3 hover:bg-card/60 px-2 transition-colors" data-testid={`row-guest-${g.id}`}>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="font-display text-xl">{g.name}</span>
                    <span className={`text-[0.6rem] tracking-[0.2em] uppercase px-2 py-0.5 border ${g.checkedInAt ? "border-[hsl(140_35%_45%)] text-[hsl(140_35%_60%)]" : g.rsvpStatus === "confirmed" ? "border-primary text-primary" : g.rsvpStatus === "declined" ? "border-destructive/60 text-destructive" : "border-border text-muted-foreground"}`} data-testid={`status-guest-${g.id}`}>
                      {g.checkedInAt ? `En puerta (${g.checkedInSeats})` : STATUS[g.rsvpStatus]}
                    </span>
                    {g.inviteSentAt ? (
                      <span className="inline-flex items-center gap-1 text-[0.58rem] tracking-[0.18em] uppercase px-2 py-0.5 border border-primary/30 text-primary/80" data-testid={`sent-guest-${g.id}`}>
                        <Check size={10} />Enviada
                      </span>
                    ) : (
                      <span className="text-[0.58rem] tracking-[0.18em] uppercase px-2 py-0.5 border border-border/60 text-muted-foreground/70" data-testid={`unsent-guest-${g.id}`}>
                        Sin enviar
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1 flex flex-wrap gap-x-4">
                    <span className="font-mono text-primary/80">{g.inviteCode}</span>
                    <span>{g.rsvpStatus === "confirmed" ? `${g.attendingCount}/${g.maxPasses}` : g.maxPasses} pases</span>
                    {g.tableName && <span>{g.tableName}</span>}
                    {g.groupLabel && <span>{g.groupLabel}</span>}
                    {g.phone && <span>{g.phone}</span>}
                    <span>{g.preferredLanguage.toUpperCase()}</span>
                  </div>
                  {(g.dietaryNotes || g.guestMessage) && <p className="text-xs italic text-foreground/70 mt-1 truncate">{[g.dietaryNotes, g.guestMessage].filter(Boolean).join(" · ")}</p>}
                </div>
                <div className="flex flex-wrap gap-1">
                  {[
                    { i: Copy, l: "Copiar enlace", f: () => copy(g), id: "copy" },
                    { i: QrCode, l: "Pase QR", f: () => setQr(g), id: "qr" },
                    { i: Pencil, l: "Editar", f: () => setEditing(g), id: "edit" },
                    { i: Trash2, l: "Eliminar", f: () => setDel(g), id: "delete" },
                  ].map(({ i: I, l, f, id }) => (
                    <button key={id} title={l} onClick={f} className="p-2.5 border border-border hover:border-primary hover:text-primary rounded-sm transition-colors" data-testid={`button-${id}-${g.id}`}><I size={14} /></button>
                  ))}
                  {g.inviteSentAt && g.rsvpStatus === "pending" && (
                    <a
                      href={waReminderLink(g)}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => handleMarkSent(g)}
                      className="btn-line !py-2 !px-3"
                      title="Enviar recordatorio por WhatsApp"
                      data-testid={`button-reminder-${g.id}`}
                    >
                      <Bell size={13} />Recordatorio
                    </a>
                  )}
                  <a
                    href={waLink(g)}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => handleMarkSent(g)}
                    className="btn-gold !py-2 !px-3"
                    data-testid={`button-whatsapp-${g.id}`}
                  >
                    <MessageCircle size={14} />{g.inviteSentAt ? "Reenviar" : "Enviar"}
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      {editing && <GuestDialog guest={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      {bulk && <BulkDialog onClose={() => setBulk(false)} />}
      <Dialog open={!!qr} onOpenChange={(o) => !o && setQr(null)}>
        <DialogContent className="bg-card border-primary/30 max-w-sm">
          <DialogHeader><DialogTitle className="font-display text-2xl">{qr?.name}</DialogTitle></DialogHeader>
          {qr && <div className="text-center">
            <div className="inline-block p-4 bg-[hsl(36_40%_90%)]"><QRCodeCanvas value={qr.qrToken} size={220} bgColor="#efe4d0" fgColor="#1f140c" /></div>
            <p className="font-mono tracking-[0.25em] mt-3 text-primary">{qr.inviteCode}</p>
            <p className="text-xs text-muted-foreground mt-1">{qr.checkedInAt ? `Llegó · ${qr.checkedInSeats} asientos` : STATUS[qr.rsvpStatus]}</p>
            <a href={inviteUrl(qr)} target="_blank" rel="noreferrer" className="btn-line mt-4">Abrir invitación</a>
          </div>}
        </DialogContent>
      </Dialog>
      <Dialog open={!!del} onOpenChange={(o) => !o && setDel(null)}>
        <DialogContent className="bg-card border-primary/30 max-w-sm">
          <DialogHeader><DialogTitle className="font-display text-2xl">Eliminar a {del?.name}</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Su enlace personal dejará de funcionar. Esta acción no se puede deshacer.</p>
          <div className="flex justify-end gap-2 mt-4">
            <button className="btn-line" onClick={() => setDel(null)}>Cancelar</button>
            <button className="btn-gold !bg-none !bg-destructive !text-destructive-foreground" disabled={remove.isPending} data-testid="button-confirm-delete"
              onClick={() => del && remove.mutate({ id: del.id }, {
                onSuccess: () => { qc.invalidateQueries({ queryKey: getListGuestsQueryKey() }); qc.invalidateQueries({ queryKey: getGetAdminSummaryQueryKey() }); setDel(null); toast({ title: "Invitado eliminado" }); },
                onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
              })}>Eliminar</button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function GuestDialog({ guest, onClose }: { guest: Guest | null; onClose: () => void }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const create = useCreateGuest();
  const update = useUpdateGuest();
  const [f, setF] = useState({
    name: guest?.name ?? "", phone: guest?.phone ?? "", email: guest?.email ?? "", maxPasses: String(guest?.maxPasses ?? 2),
    preferredLanguage: guest?.preferredLanguage ?? "es", tableName: guest?.tableName ?? "", groupLabel: guest?.groupLabel ?? "", notes: guest?.notes ?? "",
    rsvpStatus: guest?.rsvpStatus ?? "pending", attendingCount: String(guest?.attendingCount ?? 0),
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const done = () => { qc.invalidateQueries({ queryKey: getListGuestsQueryKey() }); qc.invalidateQueries({ queryKey: getGetAdminSummaryQueryKey() }); toast({ title: guest ? "Invitado actualizado" : "Invitado añadido" }); onClose(); };
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const base = { name: f.name.trim(), phone: f.phone || null, email: f.email || null, maxPasses: Number(f.maxPasses), preferredLanguage: f.preferredLanguage as "es" | "en", tableName: f.tableName || null, groupLabel: f.groupLabel || null, notes: f.notes || null };
    const opts = { onSuccess: done, onError: (er: unknown) => toast({ title: errMsg(er), variant: "destructive" as const }) };
    if (guest) update.mutate({ id: guest.id, data: { ...base, rsvpStatus: f.rsvpStatus as Guest["rsvpStatus"], attendingCount: Number(f.attendingCount) } }, opts);
    else create.mutate({ data: base }, opts);
  };
  const L = ({ l, children, wide }: { l: string; children: React.ReactNode; wide?: boolean }) => <label className={`block ${wide ? "col-span-2" : ""}`}><span className="text-[0.65rem] tracking-[0.2em] uppercase text-muted-foreground">{l}</span><div className="mt-1">{children}</div></label>;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-card border-primary/30 max-w-lg max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle className="font-display text-2xl">{guest ? "Editar invitado" : "Nuevo invitado"}</DialogTitle></DialogHeader>
        <form onSubmit={save} className="grid grid-cols-2 gap-4">
          <L l="Nombre" wide><input required className="field" value={f.name} onChange={set("name")} data-testid="input-guest-name" /></L>
          <L l="Teléfono (WhatsApp)"><input className="field" value={f.phone} onChange={set("phone")} placeholder="18095551234" data-testid="input-guest-phone" /></L>
          <L l="Email"><input type="email" className="field" value={f.email} onChange={set("email")} data-testid="input-guest-email" /></L>
          <L l="Pases"><input type="number" min={1} max={20} required className="field" value={f.maxPasses} onChange={set("maxPasses")} data-testid="input-guest-passes" /></L>
          <L l="Idioma"><select className="field" value={f.preferredLanguage} onChange={set("preferredLanguage")} data-testid="select-guest-lang"><option value="es">Español</option><option value="en">English</option></select></L>
          <L l="Mesa"><input className="field" value={f.tableName} onChange={set("tableName")} data-testid="input-guest-table" /></L>
          <L l="Grupo"><input className="field" value={f.groupLabel} onChange={set("groupLabel")} placeholder="Familia, Amigos..." data-testid="input-guest-group" /></L>
          {guest && <>
            <L l="Estado"><select className="field" value={f.rsvpStatus} onChange={set("rsvpStatus")} data-testid="select-guest-status"><option value="pending">Pendiente</option><option value="confirmed">Confirmado</option><option value="declined">Declinado</option></select></L>
            <L l="Asistentes"><input type="number" min={0} className="field" value={f.attendingCount} onChange={set("attendingCount")} data-testid="input-guest-attending" /></L>
          </>}
          <L l="Notas internas" wide><textarea className="field" value={f.notes} onChange={set("notes")} data-testid="input-guest-notes" /></L>
          <div className="col-span-2 flex justify-end gap-2">
            <button type="button" className="btn-line" onClick={onClose}>Cancelar</button>
            <button className="btn-gold" disabled={create.isPending || update.isPending} data-testid="button-save-guest">Guardar</button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function BulkDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const bulk = useBulkCreateGuests();
  const [text, setText] = useState("");
  const parsed: GuestInput[] = text.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const [name, passes, phone, table, lang] = l.split(/[,;\t]/).map((x) => x?.trim());
    return { name, maxPasses: Math.min(20, Math.max(1, Number(passes) || 1)), phone: phone || null, tableName: table || null, preferredLanguage: (lang === "en" ? "en" : "es") as "en" | "es" };
  }).filter((g) => g.name);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-card border-primary/30 max-w-lg">
        <DialogHeader><DialogTitle className="font-display text-2xl">Importar lista</DialogTitle></DialogHeader>
        <p className="text-xs text-muted-foreground">Una persona por línea: <span className="font-mono text-primary">Nombre, Pases, Teléfono, Mesa, Idioma</span></p>
        <textarea className="field min-h-48 font-mono text-sm" value={text} onChange={(e) => setText(e.target.value)} placeholder={"Ramón Espaillat, 2, 18095550142, 4\nCarolina Tavárez, 1, , , en"} data-testid="input-bulk" />
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">{parsed.length} invitados detectados</span>
          <button className="btn-gold" disabled={!parsed.length || bulk.isPending} data-testid="button-bulk-submit"
            onClick={() => bulk.mutate({ data: { guests: parsed } }, {
              onSuccess: (r) => { qc.invalidateQueries({ queryKey: getListGuestsQueryKey() }); qc.invalidateQueries({ queryKey: getGetAdminSummaryQueryKey() }); toast({ title: `${r.count} invitados importados` }); onClose(); },
              onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
            })}>Importar</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
