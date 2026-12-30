import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import type { SiteContent } from "../data/types";
import { NewsletterForm, welcomeOfferText } from "./NewsletterForm";

export function NewsletterPopup({ site }: { site: SiteContent }) {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const popup = site.newsletter.popup;
  const blocked = location.pathname.startsWith("/afrekenen");

  useEffect(() => {
    if (!popup.enabled || blocked) return;
    if (localStorage.getItem(popup.storageKey)) return;

    const show = () => {
      if (localStorage.getItem(popup.storageKey)) return;
      localStorage.setItem(popup.storageKey, "seen");
      setOpen(true);
    };

    const timer = window.setTimeout(show, popup.delayMs);
    const onLeave = (event: MouseEvent) => {
      if (!popup.exitIntent) return;
      if (event.clientY <= 0) show();
    };
    document.addEventListener("mouseout", onLeave);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("mouseout", onLeave);
    };
  }, [blocked, popup.delayMs, popup.enabled, popup.exitIntent, popup.storageKey]);

  if (!open || blocked) return null;

  return (
    <div className="popup-backdrop" role="presentation" onClick={() => setOpen(false)}>
      <div
        className="popup"
        role="dialog"
        aria-modal="true"
        aria-labelledby="newsletter-popup-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button className="popup-close" type="button" onClick={() => setOpen(false)} aria-label="Sluiten">
          Sluiten
        </button>
        <p className="eyebrow">Nieuwsbrief</p>
        <h2 id="newsletter-popup-title">{popup.title}</h2>
        <p>{popup.text}</p>
        <p className="welcome-offer">{welcomeOfferText(site)}</p>
        <NewsletterForm site={site} source="popup" />
      </div>
    </div>
  );
}
