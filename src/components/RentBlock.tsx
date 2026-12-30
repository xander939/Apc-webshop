import type { SiteContent } from "../data/types";

export function RentBlock({ site }: { site: SiteContent }) {
  return (
    <aside className="rent-block">
      <h2>{site.rental.title}</h2>
      <p>{site.rental.text}</p>
      <a className="btn btn-primary" href={site.rental.url} target="_blank" rel="noopener noreferrer">
        {site.rental.button}
      </a>
    </aside>
  );
}
