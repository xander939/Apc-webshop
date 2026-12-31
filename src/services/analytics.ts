import type { SiteContent } from "../data/types";
import { recordPreview } from "./previewStore";

/**
 * Analytics placeholder. Events stay in the local preview inbox until a provider is connected.
 * TODO: when integrations.analytics.provider is "api", POST the same event to the analytics endpoint.
 */
export function trackEvent(site: SiteContent, name: string, payload: Record<string, unknown> = {}) {
  if (site.integrations.analytics?.provider === "api") {
    // TODO: send `name` and `payload` to the analytics API. Keep keys on the server.
  }
  recordPreview("analytics", { name, ...payload });
}
