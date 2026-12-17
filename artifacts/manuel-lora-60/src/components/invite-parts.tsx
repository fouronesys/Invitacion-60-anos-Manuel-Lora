import type { ReactNode } from "react";
import { CalendarPlus, MapPin, Hotel, MessageCircle } from "lucide-react";
import type { EventInfo } from "@workspace/api-client-react";
import { T, fmtDate, downloadIcs, useCountdown, useReveal, img, type Lang } from "@/lib/event";

export function LangToggle({ lang, setLang }: { lang: Lang; setLang: (l: Lang) => void }) {
  return (
    <div className="inline-flex border border-primary/40 bg-background/70 backdrop-blur-sm rounded-sm overflow-hidden text-[0.68rem] tracking-[0.25em]" data-testid="toggle-lang">
      {(["es", "en"] as Lang[]).map((l) => (
        <button key={l} onClick={() => setLang(l)} data-testid={`button-lang-${l}`}
          className={`px-3 py-1.5 transition-colors ${lang === l ? "bg-primary text-primary-foreground" : "text-primary/80 hover:bg-primary/10"}`}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

export function Reveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useReveal<HTMLDivElement>();
  return <div ref={ref} className={`reveal ${className}`}>{children}</div>;
}

export function Hero({ ev, lang, top }: { ev: EventInfo; lang: Lang; top?: ReactNode }) {
  const t = T[lang];
  const parts = ev.honoreeName.split(" ");
  return (
    <section className="relative min-h-[100dvh] flex flex-col justify-center overflow-hidden">
      <img src={img("hero.jpg")} alt="" className="absolute inset-0 w-full h-full object-cover scale-105" />
      <div className="absolute inset-0 bg-gradient-to-b from-[hsl(24_30%_5%/.88)] via-[hsl(24_30%_5%/.42)] to-[hsl(24_30%_7%)]" />
      <div className="absolute inset-2.5 sm:inset-6 border border-primary/30 pointer-events-none" />
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center px-5 sm:px-6 pt-16 pb-12 sm:pt-20 sm:pb-16">
        {top}
        <p className="eyebrow !text-[0.62rem] sm:!text-[0.68rem] !tracking-[0.28em] sm:!tracking-[0.38em] rise" style={{ animationDelay: ".1s" }}>{t.invited}</p>
        <div className="gold-rule w-20 sm:w-24 my-4 sm:my-6 rise" style={{ animationDelay: ".2s" }} />
        <h1 className="font-display text-3xl sm:text-6xl tracking-[0.1em] sm:tracking-[0.12em] uppercase gold-text rise" style={{ animationDelay: ".3s" }} data-testid="text-honoree">
          {parts[0]} <span className="font-display">{parts.slice(1).join(" ")}</span>
        </h1>
        <div className="relative inline-block px-4 sm:px-8 rise" style={{ animationDelay: ".5s" }}>
          <span className="font-display font-medium leading-none gold-text block" style={{ fontSize: "clamp(7rem,28vw,16rem)" }}>{ev.milestoneAge}</span>
          <span className="font-script text-3xl sm:text-5xl text-primary absolute -bottom-1 right-1 sm:right-0 sm:translate-x-1/4 -rotate-6">{t.years}</span>
        </div>
        <p className="font-display italic text-lg sm:text-2xl text-foreground/85 mt-6 sm:mt-8 max-w-md rise" style={{ animationDelay: ".7s" }}>{t.toast}</p>
      </div>
    </section>
  );
}

export function Countdown({ ev, lang }: { ev: EventInfo; lang: Lang }) {
  const t = T[lang];
  const c = useCountdown(ev.eventDateIso);
  const cells: [number, string][] = [[c.d, t.days], [c.h, t.hours], [c.m, t.minutes], [c.s, t.seconds]];
  return (
    <Reveal className="text-center">
      <p className="eyebrow mb-4 sm:mb-5">{t.countdown}</p>
      <div className="grid grid-cols-4 max-w-md mx-auto divide-x divide-primary/25 border-y border-primary/25" data-testid="countdown">
        {cells.map(([v, l]) => (
          <div key={l} className="py-3 sm:py-4 px-1">
            <div className="font-display text-3xl sm:text-5xl text-foreground tabular-nums">{String(v).padStart(2, "0")}</div>
            <div className="text-[0.55rem] sm:text-[0.62rem] tracking-[0.18em] sm:tracking-[0.3em] uppercase text-muted-foreground mt-1">{l}</div>
          </div>
        ))}
      </div>
    </Reveal>
  );
}

export function Details({ ev, lang }: { ev: EventInfo; lang: Lang }) {
  const t = T[lang];
  const f = fmtDate(ev.eventDateIso, lang);
  return (
    <Reveal>
      <div className="engraved wood px-5 py-8 sm:px-12 sm:py-10 text-center">
        <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-6 sm:gap-0">
          <div>
            <div className="eyebrow !tracking-[0.25em] capitalize">{f.weekday}</div>
            <div className="font-display text-5xl text-foreground my-1" data-testid="text-day">{f.day}</div>
            <div className="eyebrow !tracking-[0.25em] capitalize">{f.month} {f.year}</div>
          </div>
          <div className="border-y sm:border-y-0 sm:border-x border-primary/30 py-5 sm:py-2">
            <div className="font-display text-4xl text-foreground" data-testid="text-time">{f.time.replace(/ ?[AP]M/, "")}</div>
            <div className="eyebrow mt-1">{f.time.includes("PM") ? "P.M." : "A.M."}</div>
          </div>
          <div className="px-2">
            <div className="font-display text-xl uppercase leading-snug text-foreground" data-testid="text-venue">{ev.venueName}</div>
            <div className="eyebrow mt-1.5">{ev.venueCity}</div>
          </div>
        </div>
        <div className="gold-rule my-7 sm:my-8" />
        <div className="eyebrow">{t.dress}</div>
        <div className="font-display italic text-2xl text-foreground mt-1" data-testid="text-dress">{lang === "es" ? ev.dressCodeEs : ev.dressCodeEn}</div>
        {(lang === "es" ? ev.dressCodeNoteEs : ev.dressCodeNoteEn) && (
          <p className="text-xs sm:text-sm text-muted-foreground mt-2 max-w-md mx-auto leading-relaxed">
            {lang === "es" ? ev.dressCodeNoteEs : ev.dressCodeNoteEn}
          </p>
        )}
        {(lang === "es" ? ev.themeEs : ev.themeEn).trim() && (
          <>
            <div className="eyebrow mt-6">{t.theme}</div>
            <div className="font-display italic text-xl text-foreground/85 mt-1" data-testid="text-theme">
              {lang === "es" ? ev.themeEs : ev.themeEn}
            </div>
          </>
        )}
        {(lang === "es" ? ev.rsvpNoteEs : ev.rsvpNoteEn)?.trim() && (
          <div className="mt-6" data-testid="text-rsvp-note">
            <div className="eyebrow">RSVP</div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1.5 tracking-wide">
              {lang === "es" ? ev.rsvpNoteEs : ev.rsvpNoteEn}
            </p>
          </div>
        )}
      </div>
    </Reveal>
  );
}

export function Actions({ ev, lang, hideWhatsapp = false }: { ev: EventInfo; lang: Lang; hideWhatsapp?: boolean }) {
  const t = T[lang];
  return (
    <Reveal className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <button className="btn-gold sm:col-span-2 min-h-12" onClick={() => downloadIcs(ev, lang)} data-testid="button-add-calendar"><CalendarPlus size={15} />{t.addCal}</button>
      <a className="btn-line min-h-12" href={ev.venueMapUrl} target="_blank" rel="noreferrer" data-testid="link-map"><MapPin size={14} />{t.map}</a>
      <a className="btn-line min-h-12" href={ev.hotelBookingUrl} target="_blank" rel="noreferrer" data-testid="link-hotel"><Hotel size={14} />{t.hotel}</a>
      {!hideWhatsapp && (
        <a className="btn-line sm:col-span-2 min-h-12 text-center" href={ev.organizerWhatsappUrl} target="_blank" rel="noreferrer" data-testid="link-whatsapp"><MessageCircle size={14} className="shrink-0" /><span>{t.whatsapp}</span></a>
      )}
    </Reveal>
  );
}

export function Stay({ ev, lang }: { ev: EventInfo; lang: Lang }) {
  const t = T[lang];
  return (
    <Reveal className="grid sm:grid-cols-2 gap-0 engraved overflow-hidden">
      <img src={img("hotel.jpg")} alt={ev.hotelName} className="h-52 sm:h-full w-full object-cover" />
      <div className="p-6 sm:p-8 wood">
        <p className="eyebrow">{t.stay}</p>
        <h3 className="font-display text-3xl mt-2 text-foreground">{ev.hotelName}</h3>
        <p className="text-sm text-muted-foreground mt-3 leading-relaxed">{t.stayText}</p>
        <a className="btn-line mt-6 w-full sm:w-auto min-h-11" href={ev.hotelBookingUrl} target="_blank" rel="noreferrer" data-testid="link-hotel-2"><Hotel size={14} />{t.hotel}</a>
      </div>
    </Reveal>
  );
}

export function Schedule({ ev, lang }: { ev: EventInfo; lang: Lang }) {
  if (!ev.schedule || ev.schedule.length === 0) return null;
  const t = T[lang];
  return (
    <Reveal>
      <div className="text-center mb-8">
        <p className="eyebrow">{t.schedule}</p>
        <div className="gold-rule w-20 mx-auto mt-4" />
      </div>
      <div className="engraved wood p-6 sm:p-10">
        <ol className="relative border-l border-primary/30 ml-3 sm:ml-4 space-y-7">
          {ev.schedule.map((item, idx) => {
            const title = lang === "es" ? item.titleEs : item.titleEn;
            const detail = lang === "es" ? item.detailEs : item.detailEn;
            return (
              <li key={`${item.time}-${idx}`} className="pl-6 sm:pl-8 relative">
                <span className="absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full bg-primary ring-4 ring-background" />
                <p className="font-mono text-xs tracking-[0.22em] uppercase text-primary">{item.time}</p>
                <h3 className="font-display text-2xl text-foreground mt-1">{title}</h3>
                {detail && <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{detail}</p>}
              </li>
            );
          })}
        </ol>
      </div>
    </Reveal>
  );
}

export function GiftNote({ ev, lang }: { ev: EventInfo; lang: Lang }) {
  const note = lang === "es" ? ev.giftNoteEs : ev.giftNoteEn;
  if (!note || !note.trim()) return null;
  const t = T[lang];
  return (
    <Reveal className="engraved wood px-6 py-8 sm:px-10 text-center max-w-xl mx-auto">
      <p className="eyebrow">{t.gifts}</p>
      <div className="gold-rule w-16 mx-auto my-4" />
      <p className="font-display italic text-xl sm:text-2xl text-foreground/90 leading-relaxed">{note}</p>
    </Reveal>
  );
}

export function Welcome({ ev, lang }: { ev: EventInfo; lang: Lang }) {
  return (
    <Reveal className="text-center max-w-xl mx-auto">
      <div className="font-script text-5xl text-primary mb-4">M L</div>
      <p className="font-display text-2xl sm:text-3xl leading-snug text-foreground/90 italic">
        {lang === "es" ? ev.welcomeMessageEs : ev.welcomeMessageEn}
      </p>
    </Reveal>
  );
}

export function Footer({ ev, lang, adminLink }: { ev: EventInfo; lang: Lang; adminLink?: ReactNode }) {
  return (
    <footer className="text-center py-14 px-6 border-t border-primary/15">
      <p className="eyebrow">{T[lang].organizer}</p>
      <p className="font-display text-xl mt-2">{ev.organizerName}</p>
      <div className="mt-6">{adminLink}</div>
    </footer>
  );
}

export function CigarBand({ lang }: { lang: Lang }) {
  return (
    <Reveal className="relative h-64 sm:h-80 overflow-hidden">
      <img src={img("cigars.jpg")} alt="" className="absolute inset-0 w-full h-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-r from-background via-background/30 to-background" />
      <div className="relative h-full flex items-center justify-center">
        <p className="font-display italic text-3xl sm:text-5xl text-foreground text-center px-6">
          {lang === "es" ? "Sesenta años, bien añejados." : "Sixty years, well aged."}
        </p>
      </div>
    </Reveal>
  );
}

export function LoadingScreen() {
  return (
    <div className="min-h-[100dvh] wood flex flex-col items-center justify-center gap-6">
      <div className="font-display text-8xl gold-text flicker">60</div>
      <div className="gold-rule w-40" />
      <div className="h-3 w-48 bg-muted animate-pulse rounded-sm" />
    </div>
  );
}

export function ErrorScreen({ text, onRetry, retry }: { text: string; onRetry: () => void; retry: string }) {
  return (
    <div className="min-h-[100dvh] wood flex flex-col items-center justify-center gap-6 text-center px-6">
      <div className="font-display text-7xl gold-text">60</div>
      <p className="font-display text-2xl">{text}</p>
      <button className="btn-gold" onClick={onRetry} data-testid="button-retry">{retry}</button>
    </div>
  );
}
