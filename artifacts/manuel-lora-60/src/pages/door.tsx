import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { Html5Qrcode } from "html5-qrcode";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Undo2,
  Search,
  Lock,
  LogOut,
  LayoutDashboard,
  Users,
  X,
  Check,
} from "lucide-react";
import {
  useGetAdminSession,
  getGetAdminSessionQueryKey,
  useLoginAdmin,
  useLogoutAdmin,
  useGetAdminSummary,
  getGetAdminSummaryQueryKey,
  useListGuests,
  getListGuestsQueryKey,
  useCheckInGuest,
  useUndoGuestCheckIn,
  type CheckInResult,
  type Guest,
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { errMsg } from "@/lib/event";

const VERDICT = {
  checked_in: {
    icon: CheckCircle2,
    wrap: "border-[hsl(140_45%_45%)] bg-[hsl(140_35%_14%)]",
    badge: "text-[hsl(140_60%_70%)]",
    title: "Acceso validado · Bienvenido",
  },
  already_checked_in: {
    icon: Clock,
    wrap: "border-primary bg-[hsl(38_40%_14%)]",
    badge: "text-primary",
    title: "Este pase ya fue registrado",
  },
  not_confirmed: {
    icon: AlertTriangle,
    wrap: "border-destructive bg-[hsl(4_45%_14%)]",
    badge: "text-[hsl(4_80%_72%)]",
    title: "Invitado marcado como no asistente",
  },
};

export default function Door() {
  const { data: session, isLoading } = useGetAdminSession();
  if (isLoading) {
    return (
      <div className="min-h-[100dvh] wood flex items-center justify-center">
        <div className="font-display text-7xl gold-text flicker">60</div>
      </div>
    );
  }
  if (!session?.authenticated) return <DoorLogin />;
  return <DoorConsole />;
}

function DoorLogin() {
  const qc = useQueryClient();
  const login = useLoginAdmin();
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    login.mutate(
      { data: { pin } },
      {
        onSuccess: (s) => {
          if (s.authenticated) {
            qc.invalidateQueries({ queryKey: getGetAdminSessionQueryKey() });
          } else {
            setErr("PIN incorrecto");
          }
        },
        onError: (e) => {
          setErr(errMsg(e));
          setPin("");
        },
      },
    );
  };

  return (
    <div className="min-h-[100dvh] wood flex items-center justify-center p-5">
      <form
        onSubmit={submit}
        className="engraved bg-background/80 p-8 sm:p-10 w-full max-w-sm text-center rise"
      >
        <Lock className="mx-auto text-primary" size={22} />
        <p className="eyebrow mt-4">Registro de llegada</p>
        <h1 className="font-display text-3xl mt-2">Manuel Lora · 60</h1>
        <p className="text-xs text-muted-foreground mt-2">
          Ingresa el PIN del organizador para abrir el escáner de puerta.
        </p>
        <div className="gold-rule my-6" />
        <input
          type="password"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          placeholder="PIN"
          className="field text-center font-mono text-2xl tracking-[0.5em]"
          data-testid="input-door-pin"
        />
        {err && (
          <p className="text-destructive text-sm mt-3" data-testid="text-door-login-error">
            {err}
          </p>
        )}
        <button
          className="btn-gold w-full mt-6 min-h-12"
          disabled={pin.length < 4 || login.isPending}
          data-testid="button-door-login"
        >
          {login.isPending ? "Verificando..." : "Abrir puerta"}
        </button>
        <div className="flex justify-center gap-6 mt-6 text-xs text-muted-foreground">
          <Link href="/admin" className="hover:text-primary">
            Panel admin
          </Link>
          <Link href="/" className="hover:text-primary">
            Invitación
          </Link>
        </div>
      </form>
    </div>
  );
}

function DoorConsole() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const logout = useLogoutAdmin();
  const checkIn = useCheckInGuest();
  const undo = useUndoGuestCheckIn();
  const { data: summary } = useGetAdminSummary({
    query: { refetchInterval: 15000, queryKey: getGetAdminSummaryQueryKey() },
  });
  const { data: guests = [] } = useListGuests(undefined, {
    query: { refetchInterval: 20000, queryKey: getListGuestsQueryKey() },
  });

  const [cameraOn, setCameraOn] = useState(false);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<CheckInResult | null>(null);
  const lastScan = useRef({ value: "", time: 0 });
  const mutateRef = useRef(checkIn.mutate);
  mutateRef.current = checkIn.mutate;

  const refresh = () => {
    qc.invalidateQueries({ queryKey: getListGuestsQueryKey() });
    qc.invalidateQueries({ queryKey: getGetAdminSummaryQueryKey() });
  };

  const runCheckIn = (codeOrToken: string, checkedInSeats?: number) => {
    mutateRef.current(
      { data: { codeOrToken, ...(checkedInSeats ? { checkedInSeats } : {}) } },
      {
        onSuccess: (r) => {
          setResult(r);
          refresh();
          if (navigator.vibrate) {
            navigator.vibrate(r.status === "checked_in" ? 90 : [70, 50, 70]);
          }
        },
        onError: (e) => {
          toast({ title: errMsg(e), variant: "destructive" });
        },
      },
    );
  };

  const runRef = useRef(runCheckIn);
  runRef.current = runCheckIn;

  useEffect(() => {
    if (!cameraOn) return;
    const reader = new Html5Qrcode("door-qr-reader");
    reader
      .start(
        { facingMode: "environment" },
        { fps: 12, qrbox: { width: 230, height: 230 } },
        (decodedText) => {
          const now = Date.now();
          if (decodedText === lastScan.current.value && now - lastScan.current.time < 3500) {
            return;
          }
          lastScan.current = { value: decodedText, time: now };
          runRef.current(decodedText);
        },
        () => {},
      )
      .catch((e) => {
        toast({
          title: "No se pudo abrir la cámara",
          description: String(e),
          variant: "destructive",
        });
        setCameraOn(false);
      });

    return () => {
      if (reader.isScanning) {
        reader.stop().catch(() => {});
      }
    };
  }, [cameraOn, toast]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return guests
      .filter((g) => {
        const hay = `${g.name} ${g.inviteCode} ${g.tableName ?? ""} ${g.phone ?? ""}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 8);
  }, [guests, query]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    // If there's an exact single match by name or code, check them in directly
    if (matches.length === 1 && matches[0]) {
      runCheckIn(matches[0].inviteCode);
      setQuery("");
      return;
    }
    runCheckIn(trimmed);
    setQuery("");
  };

  const verdict = result ? VERDICT[result.status] : null;

  return (
    <div className="min-h-[100dvh] wood flex flex-col">
      {/* Compact sticky top bar */}
      <header className="sticky top-0 z-30 bg-background/90 backdrop-blur-md border-b border-primary/20 px-4 py-3">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-display text-3xl gold-text leading-none">60</span>
            <div className="min-w-0">
              <p className="text-[0.6rem] tracking-[0.28em] uppercase text-primary">Puerta · Check-in</p>
              <p className="text-xs text-foreground/80 truncate flex items-center gap-1.5" data-testid="text-door-occupancy">
                <Users size={12} className="text-primary shrink-0" />
                <span>
                  <strong className="text-foreground">{summary?.checkedInSeats ?? 0}</strong> /{" "}
                  {summary?.confirmedSeats ?? 0} en sala
                </span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/admin"
              className="btn-line !py-2 !px-3 !text-[0.65rem]"
              data-testid="link-door-admin"
            >
              <LayoutDashboard size={13} />
              <span className="hidden sm:inline">Admin</span>
            </Link>
            <button
              onClick={() =>
                logout.mutate(undefined, {
                  onSuccess: () =>
                    qc.invalidateQueries({ queryKey: getGetAdminSessionQueryKey() }),
                })
              }
              className="p-2 text-muted-foreground hover:text-destructive transition-colors"
              aria-label="Cerrar sesión"
              data-testid="button-door-logout"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      {/* Main single-column fast mobile workspace */}
      <main className="flex-1 w-full max-w-lg mx-auto px-4 py-5 space-y-5">
        {/* Instant Verdict Card (shown right at top when a scan/check-in completes) */}
        {result && verdict && (
          <section
            key={`${result.guest.id}-${result.status}-${result.guest.checkedInAt ?? ""}`}
            className={`border-2 p-5 sm:p-6 rounded-sm rise ${verdict.wrap}`}
            data-testid={`door-verdict-${result.status}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <verdict.icon size={26} className={verdict.badge} />
                <span className={`text-xs tracking-[0.22em] uppercase font-medium ${verdict.badge}`}>
                  {verdict.title}
                </span>
              </div>
              <button
                onClick={() => setResult(null)}
                className="p-1 text-foreground/60 hover:text-foreground"
                aria-label="Cerrar resultado"
              >
                <X size={18} />
              </button>
            </div>

            <p
              className="font-display text-3xl sm:text-4xl text-foreground mt-3 leading-tight break-words"
              data-testid="text-door-guest-name"
            >
              {result.guest.name}
            </p>
            <p className="text-xs sm:text-sm text-foreground/80 mt-1.5">{result.message}</p>

            <div className="grid grid-cols-3 gap-3 mt-4 pt-4 border-t border-foreground/15 text-center">
              <div>
                <p className="text-[0.58rem] tracking-[0.2em] uppercase text-foreground/60">En sala</p>
                <p className="font-display text-2xl text-foreground mt-0.5">
                  {result.guest.checkedInSeats}/{result.guest.attendingCount || result.guest.maxPasses}
                </p>
              </div>
              <div className="border-x border-foreground/15 px-1">
                <p className="text-[0.58rem] tracking-[0.2em] uppercase text-foreground/60">Mesa</p>
                <p className="font-display text-lg text-foreground mt-1 truncate">
                  {result.guest.tableName ?? "—"}
                </p>
              </div>
              <div>
                <p className="text-[0.58rem] tracking-[0.2em] uppercase text-foreground/60">Faltan</p>
                <p className="font-display text-2xl text-primary mt-0.5">
                  {result.remainingSeats}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5 mt-5">
              <button
                className="btn-gold flex-1 min-h-11"
                onClick={() => setResult(null)}
                data-testid="button-door-next"
              >
                <Check size={15} />
                Listo · Siguiente
              </button>
              {result.remainingSeats > 0 && (
                <button
                  className="btn-line min-h-11"
                  disabled={checkIn.isPending}
                  onClick={() => runCheckIn(result.guest.inviteCode, 1)}
                  data-testid="button-door-add-one"
                >
                  +1 acompañante
                </button>
              )}
              {result.guest.checkedInAt && (
                <button
                  className="btn-line min-h-11"
                  disabled={undo.isPending}
                  data-testid="button-door-undo"
                  onClick={() =>
                    undo.mutate(
                      { id: result.guest.id },
                      {
                        onSuccess: (g) => {
                          setResult(null);
                          refresh();
                          toast({ title: `Registro deshecho: ${g.name}` });
                        },
                        onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
                      },
                    )
                  }
                >
                  <Undo2 size={14} />
                  Deshacer
                </button>
              )}
            </div>
          </section>
        )}

        {/* Primary 1-tap QR Camera Scanner */}
        <section className="engraved bg-background/60 p-4 rounded-sm">
          {cameraOn ? (
            <div className="aspect-square max-h-80 w-full mx-auto bg-black/80 relative overflow-hidden rounded-sm mb-3 flex items-center justify-center">
              <div id="door-qr-reader" className="w-full" />
            </div>
          ) : (
            <div className="py-5 text-center">
              <p className="font-display text-2xl text-foreground">Escáner QR de puerta</p>
              <p className="text-xs text-muted-foreground mt-1">
                Apunta al código QR del invitado para validar su entrada al instante.
              </p>
            </div>
          )}
          <button
            className={`${cameraOn ? "btn-line" : "btn-gold"} w-full min-h-13 text-sm`}
            onClick={() => setCameraOn((prev) => !prev)}
            data-testid="button-door-camera"
          >
            {cameraOn ? (
              <>
                <CameraOff size={16} />
                Detener cámara
              </>
            ) : (
              <>
                <Camera size={16} />
                Activar cámara QR
              </>
            )}
          </button>
        </section>

        {/* Fast Search by Name or Code */}
        <section className="engraved bg-background/60 p-4 rounded-sm space-y-3">
          <p className="eyebrow !text-[0.62rem]">Buscar por nombre o código</p>
          <form onSubmit={handleManualSubmit} className="flex gap-2">
            <div className="relative flex-1 min-w-0">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
              />
              <input
                className="field !pl-9 min-h-12"
                placeholder="Nombre o código de invitación..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                data-testid="input-door-search"
              />
            </div>
            <button
              type="submit"
              className="btn-gold shrink-0 px-4 min-h-12"
              disabled={!query.trim() || checkIn.isPending}
              data-testid="button-door-manual"
            >
              Validar
            </button>
          </form>

          {query.trim().length > 0 && (
            <div className="divide-y divide-border/60 border-t border-border/60 pt-1">
              {matches.length === 0 ? (
                <p className="text-xs text-muted-foreground py-3 text-center">
                  Sin coincidencias en la lista. Pulsa Validar si es un token QR.
                </p>
              ) : (
                matches.map((g: Guest) => {
                  const expected = g.attendingCount || g.maxPasses;
                  const remaining = Math.max(0, expected - (g.checkedInSeats || 0));
                  return (
                    <div
                      key={g.id}
                      className="py-3 flex items-center justify-between gap-2"
                      data-testid={`door-match-${g.id}`}
                    >
                      <div className="min-w-0">
                        <p className="font-display text-lg text-foreground truncate">{g.name}</p>
                        <p className="text-[0.7rem] text-muted-foreground truncate">
                          {g.checkedInSeats}/{expected} en sala
                          {g.tableName ? ` · ${g.tableName}` : ""} ·{" "}
                          <span className="font-mono">{g.inviteCode}</span>
                        </p>
                      </div>
                      {remaining === 0 ? (
                        <span className="shrink-0 text-[0.65rem] tracking-[0.18em] uppercase px-2.5 py-1.5 rounded-sm bg-[hsl(140_35%_45%/.15)] text-[hsl(140_45%_68%)] border border-[hsl(140_35%_45%/.4)]">
                          Completo
                        </span>
                      ) : (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {remaining > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                runCheckIn(g.inviteCode, 1);
                                setQuery("");
                              }}
                              disabled={checkIn.isPending}
                              className="btn-line !py-2 !px-2.5"
                              title="Registrar solo 1 acompañante"
                              data-testid={`button-door-quick-one-${g.id}`}
                            >
                              +1
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              runCheckIn(g.inviteCode, remaining);
                              setQuery("");
                            }}
                            disabled={checkIn.isPending}
                            className="btn-gold !py-2 !px-3"
                            data-testid={`button-door-quick-${g.id}`}
                          >
                            {remaining > 1 ? `Todos (${remaining})` : "Registrar"}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
