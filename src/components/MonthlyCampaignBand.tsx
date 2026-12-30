import { useState } from "react";
import { Link } from "react-router-dom";
import type { Catalog, SiteContent } from "../data/types";
import { activeMonthlyCampaign, monthlyCampaignHref } from "../services/promotions";

export function MonthlyCampaignBand({ catalog, site }: { catalog: Catalog; site: SiteContent }) {
  const campaign = activeMonthlyCampaign(site);
  const [open, setOpen] = useState(false);
  if (!campaign) return null;

  const config = site.monthlyCampaigns;
  const href = monthlyCampaignHref(catalog, campaign);

  return (
    <aside className={`month-band ${open ? "open" : ""}`} aria-label={config.label}>
      <div className="wrap month-band-inner">
        <button
          className="month-band-toggle"
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          <span className="month-band-head">
            <span className="month-band-label">{config.label}</span>
            <strong className="month-band-title">{campaign.title}</strong>
          </span>
          <span className="month-band-desc">{campaign.description}</span>
          <span className="month-band-more" aria-hidden="true">
            {open ? "Minder" : "Meer"}
          </span>
        </button>
        {config.discountsAreExamples ? <p className="month-band-note">{config.exampleNote}</p> : null}
        <Link className="month-band-cta" to={href}>
          {config.ctaLabel}
        </Link>
      </div>
    </aside>
  );
}
