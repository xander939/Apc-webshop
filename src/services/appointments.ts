import type { IntegrationConfig, SiteContent, Store } from "../data/types";
import { recordPreview } from "./previewStore";

export type AppointmentRequest = {
  storeId: string;
  date: string;
  time: string;
  name: string;
  phone: string;
  email: string;
  carModel: string;
  productSlug: string | null;
};

export type AppointmentResult = { ok: boolean; message: string };

export interface AppointmentAdapter {
  request(input: AppointmentRequest): Promise<AppointmentResult>;
}

const previewAdapter: AppointmentAdapter = {
  async request(input) {
    recordPreview("appointment", input);
    return {
      ok: true,
      message: "Preview: de afspraak is bewaard in de browser. Er is nog niets naar de winkel verstuurd.",
    };
  },
};

/**
 * TODO: when integrations.appointments.provider is "api", POST to /api/appointments.
 * The shop calendar and confirmation mail stay on the server.
 */
export function getAppointmentAdapter(config: IntegrationConfig["appointments"]): AppointmentAdapter {
  if (config.provider === "api") {
    return {
      async request(input) {
        recordPreview("appointment-unwired", input);
        return {
          ok: false,
          message: "Preview: afspraken staan op api, maar de agenda is nog niet gekoppeld.",
        };
      },
    };
  }
  return previewAdapter;
}

function isoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function appointmentDates(site: SiteContent, now = new Date()): string[] {
  const dates: string[] = [];
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  while (dates.length < site.appointments.daysAhead) {
    if (cursor.getDay() !== 0) dates.push(isoDate(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

export function slotsForDate(site: SiteContent, store: Store, date: string): { time: string; available: boolean }[] {
  const weekday = new Date(`${date}T12:00:00`).getDay();
  const times = weekday === 6 ? site.appointments.saturdaySlots : site.appointments.weekdaySlots;
  return times.map((time) => ({ time, available: slotAvailable(store.id, date, time) }));
}

/** Preview only. A later agenda API replaces this hash with real free slots. */
export function slotAvailable(storeId: string, date: string, time: string): boolean {
  const key = `${storeId}|${date}|${time}`;
  let hash = 0;
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % 4 !== 0;
}

export function formatAppointmentDate(date: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString("nl-BE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}
