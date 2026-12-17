import { useEffect, useRef, useState } from "react";
import type { EventInfo } from "@workspace/api-client-react";

export type Lang = "es" | "en";

export const T = {
  es: {
    invited: "Está cordialmente invitado a celebrar",
    years: "Años",
    birthday: "Sexagésimo Cumpleaños",
    saturday: "Sábado",
    countdown: "Faltan",
    days: "Días", hours: "Horas", minutes: "Min", seconds: "Seg",
    when: "Cuándo", where: "Dónde", dress: "Código de Vestimenta", theme: "Temática",
    addCal: "Añadir al calendario", map: "Cómo llegar", hotel: "Reservar hotel", whatsapp: "Confirmar asistencia",
    haveCode: "¿Tiene un código personal?", openInvite: "Abrir invitación", codePh: "Código de invitación",
    stay: "Hospedaje", stayText: "Para quienes nos acompañan desde fuera de la ciudad, sugerimos este hotel cercano al evento. Puede gestionar su reserva directamente en el siguiente enlace.",
    schedule: "Itinerario de la velada", gifts: "Obsequios",
    toast: "Una noche de madera, whisky y buena compañía.",
    rsvpBy: "Confirme antes del",
    reserved: "Reservado para", passes: "Pases", pass: "Pase", table: "Mesa",
    rsvp: "Confirmación", willAttend: "Asistiré con gusto", wontAttend: "No podré asistir",
    howMany: "¿Cuántas personas asistirán?", dietary: "Restricciones alimentarias (opcional)",
    message: "Un mensaje para Manuel (opcional)", send: "Enviar respuesta", sending: "Enviando...",
    confirmedTitle: "Su lugar está reservado", declinedTitle: "Lamentamos su ausencia",
    declinedText: "Gracias por avisarnos. Puede cambiar su respuesta en cualquier momento.",
    change: "Cambiar respuesta", yourPass: "Su pase de entrada", presentQr: "Presente este código en la entrada",
    download: "Descargar pase", print: "Imprimir", checkedIn: "Registrado en puerta", notChecked: "Aún no registrado",
    notFound: "Esta invitación no se encuentra en nuestro libro", notFoundText: "Revise el enlace o el código e intente nuevamente.",
    back: "Volver", organizer: "Organiza", seats: "asistentes", contact: "Contacto",
    error: "No pudimos cargar los detalles.", retry: "Reintentar",
  },
  en: {
    invited: "You are cordially invited to celebrate",
    years: "Years",
    birthday: "Sixtieth Birthday",
    saturday: "Saturday",
    countdown: "Remaining",
    days: "Days", hours: "Hours", minutes: "Min", seconds: "Sec",
    when: "When", where: "Where", dress: "Dress Code", theme: "Theme",
    addCal: "Add to calendar", map: "Directions", hotel: "Book hotel", whatsapp: "Confirm attendance",
    haveCode: "Have a personal code?", openInvite: "Open invitation", codePh: "Invitation code",
    stay: "Accommodation", stayText: "For guests traveling from out of town, we recommend this hotel near the venue. You may book your stay directly through the link below.",
    schedule: "Evening Schedule", gifts: "Gifts",
    toast: "An evening of wood, whisky and good company.",
    rsvpBy: "Kindly reply by",
    reserved: "Reserved for", passes: "Passes", pass: "Pass", table: "Table",
    rsvp: "Reply", willAttend: "Joyfully attending", wontAttend: "Regretfully decline",
    howMany: "How many will attend?", dietary: "Dietary notes (optional)",
    message: "A note for Manuel (optional)", send: "Send reply", sending: "Sending...",
    confirmedTitle: "Your seat is reserved", declinedTitle: "You will be missed",
    declinedText: "Thank you for letting us know. You may change your reply at any time.",
    change: "Change reply", yourPass: "Your entry pass", presentQr: "Present this code at the door",
    download: "Download pass", print: "Print", checkedIn: "Checked in at door", notChecked: "Not yet checked in",
    notFound: "This invitation is not in our book", notFoundText: "Please check the link or code and try again.",
    back: "Back", organizer: "Hosted by", seats: "guests", contact: "Contact",
    error: "We could not load the details.", retry: "Retry",
  },
};

export function img(name: string) {
  return `${import.meta.env.BASE_URL}images/${name}`;
}

export function fmtDate(iso: string, lang: Lang) {
  const d = new Date(iso);
  return {
    weekday: d.toLocaleDateString(lang === "es" ? "es-DO" : "en-US", { weekday: "long", timeZone: "America/Santo_Domingo" }),
    day: d.toLocaleDateString("en-US", { day: "2-digit", timeZone: "America/Santo_Domingo" }),
    month: d.toLocaleDateString(lang === "es" ? "es-DO" : "en-US", { month: "long", timeZone: "America/Santo_Domingo" }),
    year: d.toLocaleDateString("en-US", { year: "numeric", timeZone: "America/Santo_Domingo" }),
    time: d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Santo_Domingo" }),
    long: d.toLocaleDateString(lang === "es" ? "es-DO" : "en-US", { dateStyle: "full", timeZone: "America/Santo_Domingo" }),
  };
}

function icsDate(d: Date) {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

export function downloadIcs(ev: EventInfo, lang: Lang) {
  const start = new Date(ev.eventDateIso);
  const end = new Date(start.getTime() + 5 * 3600 * 1000);
  const title = lang === "es" ? `${ev.honoreeName} — ${ev.milestoneAge} Años` : `${ev.honoreeName} — ${ev.milestoneAge}th Birthday`;
  const body = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ManuelLora60//EN", "BEGIN:VEVENT",
    `UID:manuel-lora-60-${start.getTime()}@invite`, `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(start)}`, `DTEND:${icsDate(end)}`, `SUMMARY:${title}`,
    `LOCATION:${ev.venueName}\\, ${ev.venueCity}`,
    `DESCRIPTION:${(lang === "es" ? ev.dressCodeEs : ev.dressCodeEn)} — ${ev.venueMapUrl}`,
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  const url = URL.createObjectURL(new Blob([body], { type: "text/calendar" }));
  const a = document.createElement("a");
  a.href = url; a.download = "manuel-lora-60.ics"; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function useCountdown(iso?: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const diff = Math.max(0, (iso ? new Date(iso).getTime() : 0) - now);
  return { d: Math.floor(diff / 864e5), h: Math.floor(diff / 36e5) % 24, m: Math.floor(diff / 6e4) % 60, s: Math.floor(diff / 1e3) % 60 };
}

export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add("in"); io.disconnect(); } }, { threshold: 0.15 });
    io.observe(el); return () => io.disconnect();
  }, []);
  return ref;
}

export function errMsg(e: unknown) {
  const x = e as { data?: { error?: string }; message?: string } | null;
  return x?.data?.error || x?.message || "Error";
}
