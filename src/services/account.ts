import type { IntegrationConfig } from "../data/types";
import { recordPreview } from "./previewStore";

export interface AccountAdapter {
  createFromCheckout(input: { email: string; name: string }): Promise<{ ok: boolean; message: string }>;
}

/**
 * TODO: wire this to the future account and orders backend
 * when integrations.accounts.provider or integrations.orders.provider becomes "api".
 * The checkout checkbox and /account page already call this interface.
 */
export function getAccountAdapter(config: IntegrationConfig["accounts"]): AccountAdapter {
  return {
    async createFromCheckout(input) {
      recordPreview("account", { provider: config.provider, ...input });
      if (config.provider !== "preview") {
        return { ok: false, message: "Preview: accounts zijn nog niet aan een backend gekoppeld." };
      }
      return { ok: true, message: "Preview: accountaanvraag bewaard in de browser. Er is nog geen login aangemaakt." };
    },
  };
}
