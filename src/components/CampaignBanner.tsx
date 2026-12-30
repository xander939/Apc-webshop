import { Link } from "react-router-dom";
import type { Campaign } from "../data/types";

export function CampaignBanner({ campaign, slim = false }: { campaign: Campaign; slim?: boolean }) {
  return (
    <aside className={slim ? "campaign-banner slim" : "campaign-banner"}>
      {campaign.image && !slim ? <img src={campaign.image} alt={campaign.title} /> : null}
      <div>
        <p className="eyebrow">{campaign.season}</p>
        <h2>{campaign.title}</h2>
        {slim ? null : <p>{campaign.text}</p>}
        <Link className="btn btn-primary" to={`/campagne/${campaign.slug}`}>
          Bekijk de campagne
        </Link>
      </div>
    </aside>
  );
}
