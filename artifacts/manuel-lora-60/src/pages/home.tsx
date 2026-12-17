import { useState } from "react";
import { Link, useLocation } from "wouter";
import { ArrowRight } from "lucide-react";
import { useGetEventInfo } from "@workspace/api-client-react";
import { T, type Lang } from "@/lib/event";
import { Hero, Countdown, Details, Schedule, GiftNote, Actions, Stay, Welcome, Footer, CigarBand, LangToggle, LoadingScreen, ErrorScreen, Reveal } from "@/components/invite-parts";

export default function Home() {
  const [lang, setLang] = useState<Lang>("es");
  const [code, setCode] = useState("");
  const [, navigate] = useLocation();
  const { data: ev, isLoading, isError, refetch } = useGetEventInfo();
  const t = T[lang];
  if (isLoading) return <LoadingScreen />;
  if (isError || !ev) return <ErrorScreen text={t.error} retry={t.retry} onRetry={() => refetch()} />;
  return (
    <main className="min-h-[100dvh] overflow-x-hidden">
      <div className="fixed top-3 right-3 sm:top-5 sm:right-5 z-50 no-print"><LangToggle lang={lang} setLang={setLang} /></div>
      <Hero ev={ev} lang={lang} />
      <div className="max-w-2xl mx-auto px-4 sm:px-5 space-y-14 sm:space-y-20 pb-14 sm:pb-20">
        <Countdown ev={ev} lang={lang} />
        <Welcome ev={ev} lang={lang} />
        <Details ev={ev} lang={lang} />
        <Schedule ev={ev} lang={lang} />
        <GiftNote ev={ev} lang={lang} />
        <Actions ev={ev} lang={lang} />
      </div>
      <CigarBand lang={lang} />
      <div className="max-w-3xl mx-auto px-4 sm:px-5 py-14 sm:py-20 space-y-14 sm:space-y-20">
        <Stay ev={ev} lang={lang} />
        <Reveal className="text-center">
          <p className="eyebrow">{t.haveCode}</p>
          <form className="mt-5 flex max-w-sm mx-auto gap-2"
            onSubmit={(e) => { e.preventDefault(); if (code.trim()) navigate(`/i/${encodeURIComponent(code.trim())}`); }}>
            <input className="field font-mono uppercase tracking-widest text-center min-w-0" placeholder={t.codePh} value={code}
              onChange={(e) => setCode(e.target.value)} data-testid="input-invite-code" />
            <button className="btn-gold shrink-0 px-4" type="submit" data-testid="button-open-invite" aria-label={t.openInvite}><ArrowRight size={16} /></button>
          </form>
        </Reveal>
      </div>
      <Footer ev={ev} lang={lang} adminLink={
        <div className="flex items-center justify-center gap-6">
          <Link href="/admin" className="text-[0.62rem] tracking-[0.3em] uppercase text-muted-foreground/50 hover:text-primary" data-testid="link-admin">Organizador</Link>
          <Link href="/puerta" className="text-[0.62rem] tracking-[0.3em] uppercase text-muted-foreground/50 hover:text-primary" data-testid="link-door">Puerta</Link>
        </div>
      } />
    </main>
  );
}
