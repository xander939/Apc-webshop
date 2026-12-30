import type { IntegrationConfig } from "../data/types";
import { recordPreview } from "./previewStore";

export type AlertKind = "stock" | "price";

export interface AlertAdapter {
  subscribe(input: { email: string; productId: string; slug: string; kind: AlertKind }): Promise<{ ok: boolean; message: string }>;
}

/**
 * TODO: replace the preview adapter with the account/orders API
 * when integrations.alerts.provider becomes "api".
 * Stock itself is not in the migrated catalog yet, so the shop does not claim a product is unavailable.
 */
export function getAlertAdapter(config: IntegrationConfig["alerts"]): AlertAdapter {
  return {
    async subscribe(input) {
      recordPreview("alert", { provider: config.provider, ...input });
      if (config.provider !== "preview") {
        return { ok: false, message: "Preview: de voorraad- en prijsalerts zijn nog niet aan een backend gekoppeld." };
      }
      return { ok: true, message: "Preview: melding bewaard in de browser. Er wordt nog geen e-mail verstuurd." };
    },
  };
}
