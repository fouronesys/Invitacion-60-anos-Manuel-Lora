import { useState } from "react";
import { Link } from "wouter";
import { Check, MessageCircle, Minus, Plus, X } from "lucide-react";
import { useGetEventInfo, type EventInfo } from "@workspace/api-client-react";
import { T, type Lang } from "@/lib/event";
import {
  Hero,
  Countdown,
  Details,
  Schedule,
  GiftNote,
  Actions,
  Stay,
  Welcome,
  Footer,
  CigarBand,
  LangToggle,
  LoadingScreen,
  ErrorScreen,
  Reveal,
} from "@/components/invite-parts";

function buildQuickWhatsappUrl(
  ev: EventInfo,
  lang: Lang,
  status: "confirmed" | "declined",
  name: string,
  guestsCount: number,
  note: string,
): string {
  const raw = (ev.organizerWhatsappUrl || "").trim();
  const base = raw.includes("wa.me/message/I6RFZJUNKA6RA1")
    ? "https://wa.me/18099432468"
    : raw || "https://wa.me/18099432468";
  const contactName =
    ev.organizerName.replace(/\s+eventos\b/i, "").trim() || ev.organizerName;
  const cleanName = name.trim();
  const cleanNote = note.trim();

  let text = "";
  if (lang === "es") {
    if (status === "confirmed") {
      const details = [
        `*Invitado:* ${cleanName}`,
        `*Personas:* ${guestsCount}`,
        cleanNote ? `*Mensaje:* ${cleanNote}` : "",
      ]
        .filter(Boolean)
        .join("\n");
      text = `Hola ${contactName},\n\nConfirmo mi asistencia a la celebración de los *${ev.milestoneAge} años de ${ev.honoreeName}*.\n\n${details}\n\n¡Nos vemos pronto!`;
    } else {
      const details = [
        `*Invitado:* ${cleanName}`,
        cleanNote ? `*Mensaje:* ${cleanNote}` : "",
      ]
        .filter(Boolean)
        .join("\n");
      text = `Hola ${contactName},\n\nLamentablemente no podré asistir a la celebración de los *${ev.milestoneAge} años de ${ev.honoreeName}*.\n\n${details}\n\n¡Muchas felicidades para ${ev.honoreeName.split(" ")[0]}!`;
    }
  } else {
    if (status === "confirmed") {
      const details = [
        `*Guest:* ${cleanName}`,
        `*Guests:* ${guestsCount}`,
        cleanNote ? `*Message:* ${cleanNote}` : "",
      ]
        .filter(Boolean)
        .join("\n");
      text = `Hello ${contactName},\n\nI am happy to confirm my attendance to *${ev.honoreeName}'s ${ev.milestoneAge}th Birthday* celebration.\n\n${details}\n\nSee you soon!`;
    } else {
      const details = [
        `*Guest:* ${cleanName}`,
        cleanNote ? `*Message:* ${cleanNote}` : "",
      ]
        .filter(Boolean)
        .join("\n");
      text = `Hello ${contactName},\n\nRegretfully I won't be able to attend *${ev.honoreeName}'s ${ev.milestoneAge}th Birthday* celebration.\n\n${details}\n\nWarmest wishes to ${ev.honoreeName.split(" ")[0]}!`;
    }
  }

  try {
    const url = new URL(base);
    url.searchParams.set("text", text);
    return url.toString();
  } catch {
    const sep = base.includes("?") ? "&" : "?";
    return `${base}${sep}text=${encodeURIComponent(text)}`;
  }
}

function QuickWhatsappRsvp({ ev, lang }: { ev: EventInfo; lang: Lang }) {
  const t = T[lang];
  const [status, setStatus] = useState<"confirmed" | "declined">("confirmed");
  const [name, setName] = useState("");
  const [count, setCount] = useState(1);
  const [note, setNote] = useState("");

  const canSend = name.trim().length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSend) return;
    const url = buildQuickWhatsappUrl(ev, lang, status, name, count, note);
    const win = window.open(url, "_blank", "noopener,noreferrer");
    if (!win) {
      window.location.assign(url);
    }
  };

  return (
    <Reveal className="engraved wood p-6 sm:p-10" >
      <p className="eyebrow text-center">{t.rsvp}</p>
      <h2 className="font-display text-3xl text-center mt-2 text-foreground">
        {lang === "es" ? "Confirmar asistencia" : "Confirm attendance"}
      </h2>
      <p className="text-xs sm:text-sm text-muted-foreground text-center mt-2 max-w-md mx-auto">
        {lang === "es"
          ? "Completa tus datos y envía tu confirmación directamente por WhatsApp."
          : "Enter your details and send your confirmation directly via WhatsApp."}
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(["confirmed", "declined"] as const).map((s) => (
            <button
              type="button"
              key={s}
              onClick={() => setStatus(s)}
              data-testid={`button-home-rsvp-${s}`}
              className={`p-4 border rounded-sm text-left transition-all ${
                status === s
                  ? "border-primary bg-primary/10"
                  : "border-border hover:border-primary/50"
              }`}
            >
              {s === "confirmed" ? (
                <Check size={18} className="text-primary" />
              ) : (
                <X size={18} className="text-muted-foreground" />
              )}
              <div className="font-display text-lg mt-2 leading-tight">
                {s === "confirmed" ? t.willAttend : t.wontAttend}
              </div>
            </button>
          ))}
        </div>

        <div>
          <label className="eyebrow block mb-2">
            {lang === "es" ? "Nombre completo" : "Full name"}
          </label>
          <input
            className="field"
            required
            placeholder={lang === "es" ? "Ej. Carlos Méndez" : "e.g. Michael Harrison"}
            value={name}
            onChange={(e) => setName(e.target.value)}
            data-testid="input-home-rsvp-name"
          />
        </div>

        {status === "confirmed" && (
          <div>
            <label className="eyebrow block text-center">{t.howMany}</label>
            <div className="flex items-center justify-center gap-6 mt-3">
              <button
                type="button"
                className="btn-line !p-2.5"
                onClick={() => setCount((c) => Math.max(1, c - 1))}
                data-testid="button-home-count-minus"
                aria-label="Restar"
              >
                <Minus size={14} />
              </button>
              <span
                className="font-display text-5xl w-16 text-center tabular-nums"
                data-testid="text-home-attending-count"
              >
                {count}
              </span>
              <button
                type="button"
                className="btn-line !p-2.5"
                onClick={() => setCount((c) => Math.min(10, c + 1))}
                data-testid="button-home-count-plus"
                aria-label="Sumar"
              >
                <Plus size={14} />
              </button>
            </div>
          </div>
        )}

        <div>
          <label className="eyebrow block mb-2">{t.message}</label>
          <textarea
            className="field min-h-20"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            data-testid="input-home-rsvp-note"
          />
        </div>

        <button
          type="submit"
          className="btn-gold w-full min-h-12"
          disabled={!canSend}
          data-testid="button-home-whatsapp-confirm"
        >
          <MessageCircle size={15} />
          {lang === "es" ? "Confirmar por WhatsApp" : "Confirm via WhatsApp"}
        </button>
      </form>
    </Reveal>
  );
}

export default function Home() {
  const [lang, setLang] = useState<Lang>("es");
  const { data: ev, isLoading, isError, refetch } = useGetEventInfo();
  const t = T[lang];
  if (isLoading) return <LoadingScreen />;
  if (isError || !ev)
    return <ErrorScreen text={t.error} retry={t.retry} onRetry={() => refetch()} />;
  return (
    <main className="min-h-[100dvh] overflow-x-hidden">
      <div className="fixed top-3 right-3 sm:top-5 sm:right-5 z-50 no-print">
        <LangToggle lang={lang} setLang={setLang} />
      </div>
      <Hero ev={ev} lang={lang} />
      <div className="max-w-2xl mx-auto px-4 sm:px-5 space-y-14 sm:space-y-20 pb-14 sm:pb-20">
        <Countdown ev={ev} lang={lang} />
        <Welcome ev={ev} lang={lang} />
        <Details ev={ev} lang={lang} />
        <Schedule ev={ev} lang={lang} />
        <QuickWhatsappRsvp ev={ev} lang={lang} />
        <GiftNote ev={ev} lang={lang} />
        <Actions ev={ev} lang={lang} hideWhatsapp />
      </div>
      <CigarBand lang={lang} />
      <div className="max-w-3xl mx-auto px-4 sm:px-5 py-14 sm:py-20">
        <Stay ev={ev} lang={lang} />
      </div>
      <Footer
        ev={ev}
        lang={lang}
        adminLink={
          <div className="flex items-center justify-center gap-6">
            <Link
              href="/admin"
              className="text-[0.62rem] tracking-[0.3em] uppercase text-muted-foreground/50 hover:text-primary"
              data-testid="link-admin"
            >
              Organizador
            </Link>
          </div>
        }
      />
    </main>
  );
}
