import type { IntegrationConfig, NewsletterSource } from "../data/types";
import { recordPreview } from "./previewStore";

export type NewsletterResult = { ok: boolean; message: string };

export interface NewsletterAdapter {
  subscribe(input: { email: string; source: NewsletterSource }): Promise<NewsletterResult>;
}

const previewAdapter: NewsletterAdapter = {
  async subscribe(input) {
    recordPreview("newsletter", input);
    return {
      ok: true,
      message: "Preview: inschrijving bewaard in de browser. Er is nog geen nieuwsbriefdienst gekoppeld.",
    };
  },
};

/**
 * TODO: when integrations.newsletter.provider is "mailchimp" or "brevo",
 * return that adapter here. Keep the same subscribe() shape so forms stay unchanged.
 * API keys must stay on the server, never in site.json or the browser bundle.
 */
export function getNewsletterAdapter(config: IntegrationConfig["newsletter"]): NewsletterAdapter {
  if (config.provider === "mailchimp" || config.provider === "brevo") {
    return {
      async subscribe(input) {
        recordPreview("newsletter-unwired", { provider: config.provider, listId: config.listId, ...input });
        return {
          ok: false,
          message: `Preview: ${config.provider} staat in de configuratie, maar is nog niet gekoppeld.`,
        };
      },
    };
  }
  return previewAdapter;
}
