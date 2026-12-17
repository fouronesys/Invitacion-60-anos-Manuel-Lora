import { useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { LayoutDashboard, Users, ScanLine, Settings, LogOut, Lock, ArrowLeft, ExternalLink, BookHeart } from "lucide-react";
import { useGetAdminSession, getGetAdminSessionQueryKey, useLoginAdmin, useLogoutAdmin } from "@workspace/api-client-react";
import { errMsg, img } from "@/lib/event";
import { Overview } from "@/components/admin/overview";
import { Guests } from "@/components/admin/guests";
import { Dedications } from "@/components/admin/dedications";
import { SettingsPanel } from "@/components/admin/settings";

type Tab = "overview" | "guests" | "dedications" | "settings";
const TABS: { id: Tab; label: string; icon: typeof Users }[] = [
  { id: "overview", label: "Resumen", icon: LayoutDashboard },
  { id: "guests", label: "Invitados", icon: Users },
  { id: "dedications", label: "Dedicatorias", icon: BookHeart },
  { id: "settings", label: "Ajustes", icon: Settings },
];

export default function Admin() {
  const { data: session, isLoading } = useGetAdminSession();
  if (isLoading) return <div className="min-h-[100dvh] wood flex items-center justify-center"><div className="font-display text-7xl gold-text flicker">60</div></div>;
  if (!session?.authenticated) return <Login />;
  return <Console />;
}

function Login() {
  const qc = useQueryClient();
  const login = useLoginAdmin();
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");
  const submit = (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    login.mutate({ data: { pin } }, {
      onSuccess: (s) => { if (s.authenticated) qc.invalidateQueries({ queryKey: getGetAdminSessionQueryKey() }); else setErr("PIN incorrecto"); },
      onError: (e) => { setErr(errMsg(e)); setPin(""); },
    });
  };
  return (
    <div className="min-h-[100dvh] grid md:grid-cols-2">
      <div className="relative hidden md:block">
        <img src={img("cigars.jpg")} alt="" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-transparent to-background" />
        <div className="absolute bottom-10 left-10"><p className="eyebrow">Lissette Fermin Eventos</p><p className="font-display text-4xl mt-2">La sala privada</p></div>
      </div>
      <div className="wood flex items-center justify-center p-6">
        <form onSubmit={submit} className="engraved bg-background/70 p-10 w-full max-w-sm text-center rise">
          <Lock className="mx-auto text-primary" size={22} />
          <p className="eyebrow mt-4">Consola del organizador</p>
          <h1 className="font-display text-3xl mt-2">Manuel Lora · 60</h1>
          <div className="gold-rule my-6" />
          <input type="password" inputMode="numeric" autoFocus value={pin} onChange={(e) => setPin(e.target.value)} placeholder="PIN"
            className="field text-center font-mono text-2xl tracking-[0.6em]" data-testid="input-pin" />
          {err && <p className="text-destructive text-sm mt-3" data-testid="text-login-error">{err}</p>}
          <button className="btn-gold w-full mt-6" disabled={pin.length < 4 || login.isPending} data-testid="button-login">{login.isPending ? "Verificando..." : "Entrar"}</button>
          <Link href="/" className="inline-flex items-center gap-1 text-xs text-muted-foreground mt-6 hover:text-primary" data-testid="link-back-invite"><ArrowLeft size={12} />Invitación</Link>
        </form>
      </div>
    </div>
  );
}

function Console() {
  const [tab, setTab] = useState<Tab>("overview");
  const qc = useQueryClient();
  const logout = useLogoutAdmin();
  const doLogout = () => logout.mutate(undefined, { onSuccess: () => qc.invalidateQueries({ queryKey: getGetAdminSessionQueryKey() }) });
  return (
    <div className="min-h-[100dvh] md:flex">
      <aside className="wood md:w-60 md:min-h-[100dvh] md:sticky md:top-0 border-b md:border-b-0 md:border-r border-primary/20 flex md:flex-col">
        <div className="hidden md:block p-6">
          <div className="font-display text-5xl gold-text leading-none">60</div>
          <p className="font-display text-lg mt-2">Manuel Lora</p>
          <p className="eyebrow !text-[0.55rem] mt-1">Lissette Fermin Eventos</p>
        </div>
        <nav className="flex md:flex-col flex-1 md:px-3 overflow-x-auto">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setTab(id)} data-testid={`tab-${id}`}
              className={`flex items-center gap-3 px-4 py-3.5 md:py-3 text-sm whitespace-nowrap transition-colors md:rounded-sm border-b-2 md:border-b-0 md:border-l-2 ${tab === id ? "border-primary text-primary bg-primary/10" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              <Icon size={16} />{label}
            </button>
          ))}
          <a
            href={`${import.meta.env.BASE_URL.replace(/\/$/, "")}/puerta`}
            target="_blank"
            rel="noreferrer"
            data-testid="link-open-door"
            className="flex items-center gap-3 px-4 py-3.5 md:py-3 text-sm whitespace-nowrap transition-colors md:rounded-sm border-b-2 md:border-b-0 md:border-l-2 border-transparent text-primary hover:bg-primary/10"
          >
            <ScanLine size={16} />
            <span>Puerta</span>
            <ExternalLink size={12} className="opacity-70 ml-auto" />
          </a>
        </nav>
        <div className="md:p-3 flex md:flex-col">
          <Link href="/" className="hidden md:flex items-center gap-3 px-4 py-3 text-sm text-muted-foreground hover:text-foreground" data-testid="link-view-invite"><ArrowLeft size={16} />Ver invitación</Link>
          <button onClick={doLogout} className="flex items-center gap-3 px-4 py-3 text-sm text-muted-foreground hover:text-destructive" data-testid="button-logout"><LogOut size={16} /><span className="hidden md:inline">Salir</span></button>
        </div>
      </aside>
      <main className="flex-1 p-4 sm:p-5 md:p-10 max-w-6xl">
        {tab === "overview" && <Overview />}
        {tab === "guests" && <Guests />}
        {tab === "dedications" && <Dedications />}
        {tab === "settings" && <SettingsPanel />}
      </main>
    </div>
  );
}
