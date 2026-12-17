import { Printer, BookHeart } from "lucide-react";
import { useListGuests, getListGuestsQueryKey } from "@workspace/api-client-react";
import { PageHead } from "./overview";

export function Dedications() {
  const { data: guests = [], isLoading } = useListGuests(undefined, {
    query: { queryKey: getListGuestsQueryKey() },
  });

  const entries = guests.filter((g) => g.guestMessage && g.guestMessage.trim().length > 0);

  return (
    <div>
      <div className="no-print">
        <PageHead eyebrow="Recuerdo para Manuel" title="Libro de dedicatorias">
          {entries.length > 0 && (
            <button
              className="btn-gold"
              onClick={() => window.print()}
              data-testid="button-print-dedications"
            >
              <Printer size={14} />
              Imprimir / Guardar PDF
            </button>
          )}
        </PageHead>
      </div>

      {/* Print-only keepsake title header */}
      <div className="hidden print:block text-center mb-10">
        <p className="eyebrow">Libro de dedicatorias</p>
        <h1 className="font-display text-5xl mt-2">Manuel Lora · 60 Años</h1>
        <div className="gold-rule w-32 mx-auto mt-4" />
      </div>

      {isLoading ? (
        <div className="grid sm:grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-36 bg-muted animate-pulse rounded-sm" />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <div className="engraved wood p-14 text-center">
          <BookHeart className="mx-auto text-primary" size={28} />
          <p className="font-display text-2xl mt-4">Aún no hay dedicatorias escritas.</p>
          <p className="text-sm text-muted-foreground mt-2 max-w-md mx-auto">
            Cada mensaje que los invitados dejen al confirmar su asistencia aparecerá aquí listo para
            leer, imprimir o guardar como recuerdo para Manuel.
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-5">
          {entries.map((g) => (
            <article
              key={g.id}
              className="engraved wood p-6 sm:p-7 flex flex-col justify-between break-inside-avoid"
              data-testid={`dedication-${g.id}`}
            >
              <p className="font-display italic text-xl sm:text-2xl text-foreground/95 leading-relaxed">
                “{g.guestMessage}”
              </p>
              <div className="mt-6 pt-4 border-t border-primary/20 flex items-baseline justify-between gap-3">
                <span className="font-script text-3xl text-primary">{g.name}</span>
                {g.respondedAt && (
                  <span className="text-[0.65rem] tracking-[0.18em] uppercase text-muted-foreground">
                    {new Date(g.respondedAt).toLocaleDateString("es-DO", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
