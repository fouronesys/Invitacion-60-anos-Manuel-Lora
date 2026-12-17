import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { QRCodeCanvas } from "qrcode.react";
import { Check, X, Download, Printer, Minus, Plus, MessageCircle } from "lucide-react";
import { useGetInvitationByCode, getGetInvitationByCodeQueryKey, useSubmitGuestRsvp, type EventInfo, type Guest } from "@workspace/api-client-react";
import { T, errMsg, type Lang } from "@/lib/event";
import { Hero, Countdown, Details, Schedule, GiftNote, Actions, Stay, Welcome, Footer, CigarBand, LangToggle, LoadingScreen, Reveal } from "@/components/invite-parts";
import { useToast } from "@/hooks/use-toast";

function fmtTable(tableName: string | null | undefined, label: string) {
  if (!tableName) return "";
  return /^(mesa|table)\b/i.test(tableName.trim()) ? tableName : `${label} ${tableName}`;
}

function buildConfirmWhatsappUrl(ev: EventInfo, g: Guest, lang: Lang): string {
  const raw = (ev.organizerWhatsappUrl || "").trim();
  if (!raw) return "";
  // Upgrade legacy WhatsApp Business short link (which drops ?text= on many phones) to direct number link
  const base = raw.includes("wa.me/message/I6RFZJUNKA6RA1")
    ? "https://wa.me/18099432468"
    : raw;
  const passes = g.attendingCount || g.maxPasses;
  const contactName = ev.organizerName.replace(/\s+eventos\b/i, "").trim() || ev.organizerName;
  const detailsEs = [
    `*Invitado:* ${g.name}`,
    `*Pases confirmados:* ${passes}`,
    g.dietaryNotes ? `*Restricciones alimentarias:* ${g.dietaryNotes}` : "",
    g.guestMessage ? `*Mensaje:* ${g.guestMessage}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  const detailsEn = [
    `*Guest:* ${g.name}`,
    `*Confirmed passes:* ${passes}`,
    g.dietaryNotes ? `*Dietary notes:* ${g.dietaryNotes}` : "",
    g.guestMessage ? `*Message:* ${g.guestMessage}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  const text =
    lang === "es"
      ? `Hola ${contactName},\n\nConfirmo mi asistencia a la celebración de los *${ev.milestoneAge} años de ${ev.honoreeName}*.\n\n${detailsEs}\n\n¡Nos vemos pronto!`
      : `Hello ${contactName},\n\nI am happy to confirm my attendance to *${ev.honoreeName}'s ${ev.milestoneAge}th Birthday* celebration.\n\n${detailsEn}\n\nSee you soon!`;
  try {
    const url = new URL(base);
    url.searchParams.set("text", text);
    return url.toString();
  } catch {
    const sep = base.includes("?") ? "&" : "?";
    return `${base}${sep}text=${encodeURIComponent(text)}`;
  }
}

export default function Invite() {
  const params = useParams<{ code: string }>();
  const code = params.code ?? "";
  const { data, isLoading, isError } = useGetInvitationByCode(code, { query: { enabled: !!code, queryKey: getGetInvitationByCodeQueryKey(code), retry: false } });
  const [lang, setLang] = useState<Lang>("es");
  const init = useRef(false);
  useEffect(() => { if (data && !init.current) { init.current = true; setLang(data.guest.preferredLanguage); } }, [data]);

  if (isLoading) return <LoadingScreen />;
  if (isError || !data) return <InviteNotFound />;
  const { guest, event: ev } = data;
  const t = T[lang];
  return (
    <main className="min-h-[100dvh] overflow-x-hidden">
      <div className="fixed top-3 right-3 sm:top-5 sm:right-5 z-50 no-print"><LangToggle lang={lang} setLang={setLang} /></div>
      <Hero ev={ev} lang={lang} top={
        <div className="mb-6 sm:mb-10 px-2 max-w-full rise">
          <p className="eyebrow">{t.reserved}</p>
          <p className="font-script text-4xl sm:text-6xl text-primary mt-2 break-words" data-testid="text-guest-name">{guest.name}</p>
          <p className="text-[0.7rem] sm:text-xs tracking-[0.22em] sm:tracking-[0.3em] uppercase text-foreground/75 mt-3" data-testid="text-max-passes">
            {guest.maxPasses} {guest.maxPasses === 1 ? t.pass : t.passes}{guest.tableName ? ` · ${fmtTable(guest.tableName, t.table)}` : ""}
          </p>
        </div>
      } />
      <div className="max-w-2xl mx-auto px-4 sm:px-5 space-y-14 sm:space-y-20 pb-14 sm:pb-20">
        <Countdown ev={ev} lang={lang} />
        <Welcome ev={ev} lang={lang} />
        <Details ev={ev} lang={lang} />
        <Schedule ev={ev} lang={lang} />
        <Rsvp guest={guest} ev={ev} lang={lang} code={code} />
        <GiftNote ev={ev} lang={lang} />
        <Actions ev={ev} lang={lang} />
      </div>
      <CigarBand lang={lang} />
      <div className="max-w-3xl mx-auto px-4 sm:px-5 py-14 sm:py-20"><Stay ev={ev} lang={lang} /></div>
      <Footer ev={ev} lang={lang} />
    </main>
  );
}

function Rsvp({ guest, ev, lang, code }: { guest: Guest; ev: EventInfo; lang: Lang; code: string }) {
  const t = T[lang];
  const qc = useQueryClient();
  const { toast } = useToast();
  const submit = useSubmitGuestRsvp();
  const [editing, setEditing] = useState(guest.rsvpStatus === "pending");
  const [status, setStatus] = useState<"confirmed" | "declined">(guest.rsvpStatus === "declined" ? "declined" : "confirmed");
  const [count, setCount] = useState(Math.max(1, guest.attendingCount || guest.maxPasses));
  const [dietary, setDietary] = useState(guest.dietaryNotes ?? "");
  const [msg, setMsg] = useState(guest.guestMessage ?? "");

  const send = () => {
    submit.mutate({ code, data: { status, attendingCount: status === "confirmed" ? count : 0, dietaryNotes: dietary || null, guestMessage: msg || null, preferredLanguage: lang } }, {
      onSuccess: (g) => {
        qc.setQueryData(getGetInvitationByCodeQueryKey(code), (old: { guest: Guest } | undefined) => old ? { ...old, guest: g } : old);
        setEditing(false);
        if (g.rsvpStatus === "confirmed") {
          const waUrl = buildConfirmWhatsappUrl(ev, g, lang);
          if (waUrl) {
            const win = window.open(waUrl, "_blank", "noopener,noreferrer");
            if (!win) {
              window.location.assign(waUrl);
            }
          }
        }
      },
      onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
    });
  };

  if (!editing && guest.rsvpStatus === "confirmed") return <Pass guest={guest} ev={ev} lang={lang} onChange={() => setEditing(true)} />;
  if (!editing && guest.rsvpStatus === "declined") return (
    <Reveal className="engraved wood p-10 text-center">
      <p className="eyebrow">{t.rsvp}</p>
      <h3 className="font-display text-3xl mt-3" data-testid="text-rsvp-declined">{t.declinedTitle}</h3>
      <p className="text-sm text-muted-foreground mt-3">{t.declinedText}</p>
      <button className="btn-line mt-6" onClick={() => setEditing(true)} data-testid="button-change-rsvp">{t.change}</button>
    </Reveal>
  );
  return (
    <Reveal className="engraved wood p-6 sm:p-10">
      <p className="eyebrow text-center">{t.rsvp}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-6">
        {(["confirmed", "declined"] as const).map((s) => (
          <button key={s} onClick={() => setStatus(s)} data-testid={`button-rsvp-${s}`}
            className={`p-4 border rounded-sm text-left transition-all ${status === s ? "border-primary bg-primary/10" : "border-border hover:border-primary/50"}`}>
            {s === "confirmed" ? <Check size={18} className="text-primary" /> : <X size={18} className="text-muted-foreground" />}
            <div className="font-display text-lg mt-2 leading-tight">{s === "confirmed" ? t.willAttend : t.wontAttend}</div>
          </button>
        ))}
      </div>
      {status === "confirmed" && (
        <div className="mt-6">
          <label className="eyebrow">{t.howMany}</label>
          <div className="flex items-center justify-center gap-6 mt-3">
            <button className="btn-line !p-2.5" onClick={() => setCount((c) => Math.max(1, c - 1))} data-testid="button-count-minus"><Minus size={14} /></button>
            <span className="font-display text-5xl w-16 text-center tabular-nums" data-testid="text-attending-count">{count}</span>
            <button className="btn-line !p-2.5" onClick={() => setCount((c) => Math.min(guest.maxPasses, c + 1))} data-testid="button-count-plus"><Plus size={14} /></button>
          </div>
          <p className="text-center text-xs text-muted-foreground mt-2">/ {guest.maxPasses} {t.passes.toLowerCase()}</p>
          <label className="eyebrow block mt-6 mb-2">{t.dietary}</label>
          <input className="field" value={dietary} onChange={(e) => setDietary(e.target.value)} data-testid="input-dietary" />
        </div>
      )}
      <label className="eyebrow block mt-6 mb-2">{t.message}</label>
      <textarea className="field min-h-24" value={msg} onChange={(e) => setMsg(e.target.value)} data-testid="input-guest-message" />
      <button className="btn-gold w-full mt-6" disabled={submit.isPending} onClick={send} data-testid="button-submit-rsvp">{submit.isPending ? t.sending : t.send}</button>
    </Reveal>
  );
}

function Pass({ guest, ev, lang, onChange }: { guest: Guest; ev: EventInfo; lang: Lang; onChange: () => void }) {
  const t = T[lang];
  const wrap = useRef<HTMLDivElement>(null);
  const waConfirmUrl = buildConfirmWhatsappUrl(ev, guest, lang);
  const download = () => {
    const qr = wrap.current?.querySelector("canvas"); if (!qr) return;
    const c = document.createElement("canvas"); c.width = 720; c.height = 1040;
    const x = c.getContext("2d")!;
    x.fillStyle = "#1a120c"; x.fillRect(0, 0, 720, 1040);
    x.strokeStyle = "#c99a46"; x.lineWidth = 2; x.strokeRect(24, 24, 672, 992);
    x.fillStyle = "#c99a46"; x.textAlign = "center";
    x.font = "500 22px Jost, sans-serif"; x.fillText("MANUEL LORA · 60", 360, 100);
    x.font = "italic 48px 'Cormorant Garamond', serif"; x.fillStyle = "#f0e2c6"; x.fillText(guest.name, 360, 180);
    x.fillStyle = "#f3ead8"; x.fillRect(160, 240, 400, 400); x.drawImage(qr, 180, 260, 360, 360);
    x.fillStyle = "#c99a46"; x.font = "500 30px 'DM Mono', monospace"; x.fillText(guest.inviteCode, 360, 710);
    x.font = "400 24px Jost, sans-serif"; x.fillStyle = "#f0e2c6";
    x.fillText(`${guest.attendingCount} ${guest.attendingCount === 1 ? t.pass : t.passes}${guest.tableName ? ` · ${fmtTable(guest.tableName, t.table)}` : ""}`, 360, 770);
    x.fillStyle = "#a08c70"; x.fillText(t.presentQr, 360, 960);
    const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = `pase-${guest.inviteCode}.png`; a.click();
  };
  return (
    <Reveal>
      <div className="text-center mb-6">
        <p className="eyebrow">{t.rsvp}</p>
        <h3 className="font-display text-3xl mt-2" data-testid="text-rsvp-confirmed">{t.confirmedTitle}</h3>
      </div>
      <div className="engraved bg-[hsl(36_40%_90%)] text-[hsl(24_40%_10%)] max-w-sm mx-auto p-6 sm:p-8 text-center relative" data-testid="card-qr-pass">
        <p className="text-[0.62rem] tracking-[0.4em] uppercase text-[hsl(30_50%_35%)]">{t.yourPass}</p>
        <p className="font-script text-3xl sm:text-4xl mt-2 break-words">{guest.name}</p>
        <div ref={wrap} className="mt-5 inline-block p-3 border border-[hsl(30_40%_60%)] max-w-full">
          <QRCodeCanvas value={guest.qrToken} size={196} bgColor="#efe4d0" fgColor="#1f140c" level="M" marginSize={0} className="max-w-full h-auto" />
        </div>
        <p className="font-mono text-base sm:text-lg tracking-[0.2em] sm:tracking-[0.25em] mt-4 break-all" data-testid="text-invite-code">{guest.inviteCode}</p>
        <div className="flex flex-wrap justify-center gap-x-5 gap-y-1 mt-4 text-xs uppercase tracking-[0.2em]">
          <span>{guest.attendingCount} {guest.attendingCount === 1 ? t.pass : t.passes}</span>
          {guest.tableName && <span>{fmtTable(guest.tableName, t.table)}</span>}
        </div>
        <div className={`mt-5 text-[0.65rem] tracking-[0.25em] uppercase py-2 border-t border-dashed border-[hsl(30_40%_60%)] ${guest.checkedInAt ? "text-[hsl(140_35%_30%)]" : "text-[hsl(30_30%_40%)]"}`} data-testid="status-checkin">
          {guest.checkedInAt ? t.checkedIn : t.notChecked}
        </div>
        <p className="text-[0.7rem] italic font-display text-[hsl(30_30%_35%)]">{t.presentQr}</p>
      </div>
      <div className="grid grid-cols-1 sm:flex sm:justify-center gap-2.5 sm:gap-3 mt-6 no-print sm:flex-wrap max-w-sm sm:max-w-none mx-auto">
        {waConfirmUrl && (
          <a
            href={waConfirmUrl}
            target="_blank"
            rel="noreferrer"
            className="btn-gold min-h-11"
            data-testid="link-whatsapp-confirm"
          >
            <MessageCircle size={14} />
            {lang === "es" ? "Confirmar por WhatsApp" : "Confirm via WhatsApp"}
          </a>
        )}
        <button className={waConfirmUrl ? "btn-line min-h-11" : "btn-gold min-h-11"} onClick={download} data-testid="button-download-pass"><Download size={14} />{t.download}</button>
        <button className="btn-line min-h-11" onClick={() => window.print()} data-testid="button-print-pass"><Printer size={14} />{t.print}</button>
        <button className="btn-line min-h-11" onClick={onChange} data-testid="button-change-rsvp">{t.change}</button>
      </div>
    </Reveal>
  );
}

export function InviteNotFound() {
  return (
    <div className="min-h-[100dvh] wood flex flex-col items-center justify-center text-center px-6">
      <div className="engraved p-10 sm:p-14 max-w-md bg-background/60">
        <div className="font-display text-8xl gold-text">60</div>
        <div className="gold-rule my-6" />
        <h1 className="font-display text-2xl">{T.es.notFound}</h1>
        <p className="font-display italic text-muted-foreground mt-1">{T.en.notFound}</p>
        <p className="text-sm text-muted-foreground mt-4">{T.es.notFoundText}</p>
        <Link href="/" className="btn-gold mt-8" data-testid="link-home">{T.es.back} / {T.en.back}</Link>
      </div>
    </div>
  );
}
