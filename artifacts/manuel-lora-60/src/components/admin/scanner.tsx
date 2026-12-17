import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Html5Qrcode } from "html5-qrcode";
import { Camera, CameraOff, CheckCircle2, AlertTriangle, Clock, Undo2 } from "lucide-react";
import { useCheckInGuest, useUndoGuestCheckIn, getListGuestsQueryKey, getGetAdminSummaryQueryKey, type CheckInResult } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { errMsg } from "@/lib/event";
import { PageHead } from "./overview";

const LOOK = {
  checked_in: { icon: CheckCircle2, cls: "border-[hsl(140_35%_45%)] bg-[hsl(140_35%_45%/.12)] text-[hsl(140_40%_65%)]", title: "Bienvenido" },
  already_checked_in: { icon: Clock, cls: "border-primary bg-primary/10 text-primary", title: "Ya registrado" },
  not_confirmed: { icon: AlertTriangle, cls: "border-destructive bg-destructive/10 text-destructive", title: "Sin confirmar" },
};

export function Scanner() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const checkIn = useCheckInGuest();
  const undo = useUndoGuestCheckIn();
  const [result, setResult] = useState<CheckInResult | null>(null);
  const [manual, setManual] = useState("");
  const [on, setOn] = useState(false);
  const scanner = useRef<Html5Qrcode | null>(null);
  const last = useRef({ v: "", t: 0 });
  const mutateRef = useRef(checkIn.mutate);
  mutateRef.current = checkIn.mutate;

  const refresh = () => { qc.invalidateQueries({ queryKey: getListGuestsQueryKey() }); qc.invalidateQueries({ queryKey: getGetAdminSummaryQueryKey() }); };
  const run = (codeOrToken: string) => {
    mutateRef.current({ data: { codeOrToken } }, {
      onSuccess: (r) => { setResult(r); refresh(); if (navigator.vibrate) navigator.vibrate(r.status === "checked_in" ? 80 : [60, 60, 60]); },
      onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
    });
  };
  const runRef = useRef(run); runRef.current = run;

  useEffect(() => {
    if (!on) return;
    const s = new Html5Qrcode("qr-reader");
    scanner.current = s;
    s.start({ facingMode: "environment" }, { fps: 10, qrbox: { width: 240, height: 240 } }, (text) => {
      const now = Date.now();
      if (text === last.current.v && now - last.current.t < 4000) return;
      last.current = { v: text, t: now };
      runRef.current(text);
    }, () => {}).catch((e) => { toast({ title: "No se pudo abrir la cámara", description: String(e), variant: "destructive" }); setOn(false); });
    return () => { if (s.isScanning) s.stop().catch(() => {}); };
  }, [on, toast]);

  const look = result ? LOOK[result.status] : null;
  return (
    <div>
      <PageHead eyebrow="Puerta" title="Registro de llegada" />
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="engraved wood p-5">
          <div className="aspect-square bg-background/80 relative overflow-hidden flex items-center justify-center">
            <div id="qr-reader" className="w-full" />
            {!on && <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6">
              <div className="w-40 h-40 border border-primary/40 relative"><span className="absolute inset-x-0 top-1/2 gold-rule" /></div>
              <p className="font-display italic text-lg text-muted-foreground mt-6">Cámara en reposo</p>
            </div>}
          </div>
          <button className={`${on ? "btn-line" : "btn-gold"} w-full mt-4`} onClick={() => setOn(!on)} data-testid="button-toggle-camera">
            {on ? <><CameraOff size={14} />Detener cámara</> : <><Camera size={14} />Escanear QR</>}
          </button>
          <form className="flex gap-2 mt-4" onSubmit={(e) => { e.preventDefault(); if (manual.trim()) { run(manual.trim()); setManual(""); } }}>
            <input className="field font-mono uppercase" placeholder="Código o token" value={manual} onChange={(e) => setManual(e.target.value)} data-testid="input-manual-code" />
            <button className="btn-line shrink-0" disabled={checkIn.isPending} data-testid="button-manual-checkin">Registrar</button>
          </form>
        </div>
        <div>
          {!result || !look ? (
            <div className="border border-dashed border-border h-full min-h-64 flex flex-col items-center justify-center text-center p-10">
              <p className="font-display text-3xl">Esperando al primer invitado</p>
              <p className="text-sm text-muted-foreground mt-2">Escanee el pase o escriba el código de la invitación.</p>
            </div>
          ) : (
            <div key={result.guest.id + result.status} className={`border-2 p-8 rise ${look.cls}`} data-testid={`status-checkin-${result.status}`}>
              <look.icon size={36} />
              <p className="text-xs tracking-[0.3em] uppercase mt-4">{look.title}</p>
              <p className="font-display text-5xl text-foreground mt-2" data-testid="text-checkin-name">{result.guest.name}</p>
              <p className="text-foreground/80 mt-3">{result.message}</p>
              <div className="grid grid-cols-3 gap-4 mt-6 text-foreground">
                <div><p className="text-[0.6rem] tracking-[0.2em] uppercase text-muted-foreground">Asientos</p><p className="font-display text-3xl">{result.guest.checkedInSeats || result.guest.attendingCount}</p></div>
                <div><p className="text-[0.6rem] tracking-[0.2em] uppercase text-muted-foreground">Mesa</p><p className="font-display text-3xl">{result.guest.tableName ?? "—"}</p></div>
                <div><p className="text-[0.6rem] tracking-[0.2em] uppercase text-muted-foreground">Código</p><p className="font-mono text-sm mt-2">{result.guest.inviteCode}</p></div>
              </div>
              {result.guest.checkedInAt && (
                <button className="btn-line mt-6" disabled={undo.isPending} data-testid="button-undo-checkin"
                  onClick={() => undo.mutate({ id: result.guest.id }, {
                    onSuccess: (g) => { setResult(null); refresh(); toast({ title: `Registro deshecho: ${g.name}` }); },
                    onError: (e) => toast({ title: errMsg(e), variant: "destructive" }),
                  })}><Undo2 size={14} />Deshacer registro</button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
