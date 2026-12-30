import { useState, type FormEvent } from "react";
import { formatPrice } from "../data/repository";
import type { NewsletterSource, SiteContent } from "../data/types";
import { getNewsletterAdapter } from "../services/newsletter";

export function welcomeOfferText(site: SiteContent): string {
  if (site.newsletter.welcomeDiscountCents == null) return site.newsletter.welcomeMessage;
  return `Welkomstvoordeel: ${formatPrice(site.newsletter.welcomeDiscountCents)}.`;
}

export function NewsletterForm({
  site,
  source,
  compact = false,
  buttonLabel,
}: {
  site: SiteContent;
  source: NewsletterSource;
  compact?: boolean;
  buttonLabel?: string;
}) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await getNewsletterAdapter(site.integrations.newsletter).subscribe({ email, source });
    setMessage(result.message);
    setBusy(false);
  }

  return (
    <form className={compact ? "newsletter-form compact" : "newsletter-form"} onSubmit={onSubmit}>
      <label className="sr-only" htmlFor={`newsletter-${source}`}>
        E-mailadres
      </label>
      <input
        id={`newsletter-${source}`}
        name="email"
        type="email"
        required
        placeholder="Uw e-mailadres"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <button className="btn btn-primary" type="submit" disabled={busy}>
        {buttonLabel ?? site.newsletter.button}
      </button>
      {message ? <p className="placeholder-note">{message}</p> : <p className="placeholder-note">{site.newsletter.previewNote}</p>}
    </form>
  );
}
