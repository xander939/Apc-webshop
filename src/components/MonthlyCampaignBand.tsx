import { Link } from "react-router-dom";
import type { Catalog, SiteContent } from "../data/types";
import { activeMonthlyCampaign, monthlyCampaignHref } from "../services/promotions";

export function MonthlyCampaignBand({ catalog, site }: { catalog: Catalog; site: SiteContent }) {
  const campaign = activeMonthlyCampaign(site);
  if (!campaign) return null;

  const config = site.monthlyCampaigns;
  const href = monthlyCampaignHref(catalog, campaign);

  return (
    <aside className="month-band" aria-label={config.label}>
      <div className="wrap month-band-inner">
        <div className="month-band-copy">
          <span className="month-band-head">
            <span className="month-band-label">{config.label}</span>
            <strong className="month-band-title">{campaign.title}</strong>
          </span>
          <span className="month-band-desc">
            {campaign.description}
            {config.discountsAreExamples ? <span className="month-band-note">{config.exampleNote}</span> : null}
          </span>
        </div>
        <Link className="month-band-cta" to={href}>
          {config.ctaLabel}
        </Link>
      </div>
    </aside>
  );
}
