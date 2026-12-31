import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useCart } from "./cart/CartContext";
import { AppointmentFlow } from "./components/AppointmentFlow";
import { MonthlyCampaignBand } from "./components/MonthlyCampaignBand";
import { ChosenStoreNote, PickupChoice } from "./components/PickupChoice";
import { CartUpsellProvider, useCartUpsell } from "./components/CartUpsell";
import { MiniCart } from "./components/MiniCart";
import { MontageOption } from "./components/MontageOption";
import { NewsletterForm, welcomeOfferText } from "./components/NewsletterForm";
import { NewsletterPopup } from "./components/NewsletterPopup";
import { ProductPrice } from "./components/ProductPrice";
import { RentBlock } from "./components/RentBlock";
import { ReviewsStrip } from "./components/Reviews";
import { ShippingProgress } from "./components/ShippingProgress";
import { SitePhoto } from "./components/SitePhoto";
import {
  categoryCardImage,
  categoryTrail,
  childCategories,
  formatPrice,
  getCategory,
  getProduct,
  loadCatalog,
  loadSite,
  productCardImage,
  productGallery,
  productImage,
  productsForCategory,
  rootCategories,
  searchProducts,
  shopProducts,
} from "./data/repository";
import type { BundleConfig, Catalog, Category, Product, SiteContent } from "./data/types";
import { usePickup } from "./pickup/PickupContext";
import { getAccountAdapter } from "./services/account";
import { getAlertAdapter } from "./services/alerts";
import { cartAddOns, cartBundleDiscountCents, cartLineTotalCents, cartTotalCents, frequentlyBoughtTogether } from "./services/merchandising";
import { formatPickupReady, getPickupNoticeAdapter, productInCategories, storeById } from "./services/pickup";
import { activeCampaign, activeMonthlyCampaign, bundleDiscountPercent, bundleOffer, bundleProducts, campaignBySlug, campaignProducts, freeShippingLabel, homeDeliveryCents, monthlyCampaignProducts, salePriceCents } from "./services/promotions";
import { applyPageSeo, seoForLocation } from "./seo";

type Storefront = { catalog: Catalog; site: SiteContent };

function useStorefront() {
  const [data, setData] = useState<Storefront | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    Promise.all([loadCatalog(), loadSite()])
      .then(([catalog, site]) => setData({ catalog, site }))
      .catch((err: Error) => setError(err.message));
  }, []);
  return { data, error };
}

function DocumentMeta({ catalog, site }: Storefront) {
  const location = useLocation();
  useEffect(() => {
    applyPageSeo(site, seoForLocation(catalog, site, location.pathname, location.search), location.pathname, location.search);
  }, [catalog, site, location.pathname, location.search]);
  return null;
}

function ScrollTop() {
  const location = useLocation();
  useEffect(() => {
    if (location.hash) {
      document.querySelector(location.hash)?.scrollIntoView();
      return;
    }
    window.scrollTo(0, 0);
  }, [location.pathname, location.search, location.hash]);
  return null;
}

export default function App() {
  const { data, error } = useStorefront();
  if (error) {
    return (
      <main className="boot">
        <p>De catalogus kon niet geladen worden.</p>
        <p>{error}</p>
      </main>
    );
  }
  if (!data) {
    return (
      <main className="boot">
        <img src="/brand/logo.png" alt="APC" />
        <p>Winkel laden…</p>
      </main>
    );
  }
  return (
    <CartUpsellProvider catalog={data.catalog} site={data.site}>
      <DocumentMeta catalog={data.catalog} site={data.site} />
      <ScrollTop />
      <Header catalog={data.catalog} site={data.site} />
      <Routes>
        <Route path="/" element={<Home catalog={data.catalog} site={data.site} />} />
        <Route path="/shop" element={<ShopPage catalog={data.catalog} site={data.site} />} />
        <Route path="/shop/:slug" element={<ShopSlug catalog={data.catalog} site={data.site} />} />
        <Route path="/zoeken" element={<SearchPage catalog={data.catalog} site={data.site} />} />
        <Route path="/winkelmandje" element={<CartPage catalog={data.catalog} site={data.site} />} />
        <Route path="/login" element={<LoginPage site={data.site} />} />
        <Route path="/account" element={<AccountPage site={data.site} />} />
        <Route path="/pakketten" element={<BundlesPage catalog={data.catalog} site={data.site} />} />
        <Route path="/campagne/:slug" element={<CampaignPage catalog={data.catalog} site={data.site} />} />
        <Route path="/afrekenen" element={<CheckoutPage catalog={data.catalog} site={data.site} />} />
        <Route path="/afspraak" element={<AppointmentFlow catalog={data.catalog} site={data.site} />} />
        <Route path="/contact" element={<ContactPage site={data.site} />} />
        <Route
          path="/over-ons"
          element={
            <TextPage
              title="Over APC"
              text={data.site.pages.about}
              image={data.site.media.aboutPhoto}
              imageSmall={data.site.media.aboutPhotoSmall}
              imageAlt={data.site.media.aboutPhotoAlt}
            />
          }
        />
        <Route path="/verhuur" element={<RentalPage site={data.site} />} />
        <Route path="/levering" element={<TextPage title="Levering aan huis" text={data.site.pages.delivery} />} />
        <Route path="/betaalwijze" element={<TextPage title="Betaalwijze" text={data.site.pages.payment} />} />
        <Route path="/retourneren" element={<ReturnsPage text={data.site.pages.returns} documentHref={data.site.copy.returnsDocument} />} />
        <Route path="/voorwaarden" element={<TextPage title="Algemene voorwaarden" text={data.site.pages.terms} />} />
        <Route path="/privacy" element={<TextPage title="Privacyverklaring" text={data.site.pages.privacy} />} />
        <Route path="*" element={<TextPage title="Pagina niet gevonden" text="Deze pagina bestaat niet. Ga terug naar de shop." />} />
      </Routes>
      <Footer site={data.site} />
      <NewsletterPopup site={data.site} />
    </CartUpsellProvider>
  );
}

function Header({ catalog, site }: Storefront) {
  const cart = useCart();
  const pickup = usePickup();
  const chosenStore = storeById(site, pickup.storeId);
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const upsell = useCartUpsell();
  const roots = rootCategories(catalog);

  function onSearch(event: FormEvent) {
    event.preventDefault();
    const q = query.trim();
    if (!q) return;
    navigate(`/zoeken?q=${encodeURIComponent(q)}`);
    setMenuOpen(false);
  }

  return (
    <header className="site-header">
      <div className="topbar">
        <div className="wrap topbar-inner">
          <span>
            {site.stores.length} winkels · {site.stores.map((store) => store.name).join(", ")}
          </span>
          <span>
            {chosenStore ? `${site.pickup.headerPrefix} ${chosenStore.name}` : site.copy.pickup}
            {" · "}
            {freeShippingLabel(site)}
          </span>
        </div>
      </div>
      <div className="wrap header-main">
        <button
          className="icon-btn menu-btn"
          aria-label={menuOpen ? "Menu sluiten" : "Menu openen"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
        >
          <span />
          <span />
          <span />
        </button>
        <Link to="/" className="logo-link" aria-label="APC home">
          <img src={site.brand.logo} alt={`${site.brand.name} — ${site.brand.slogan}`} />
        </Link>
        <form className="search" onSubmit={onSearch} role="search">
          <label className="sr-only" htmlFor="site-search">
            {site.copy.searchPlaceholder}
          </label>
          <input
            id="site-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={site.copy.searchPlaceholder}
          />
          <button type="submit">Zoeken</button>
        </form>
        <Link to="/login" className="login-link">
          {site.copy.loginLabel}
        </Link>
        <button
          className="cart-link"
          type="button"
          onClick={() => {
            if (!upsell.requestCart()) setCartOpen(true);
          }}
        >
          Winkelmand
          <span className="cart-count">{cart.count}</span>
        </button>
      </div>
      <MonthlyCampaignBand catalog={catalog} site={site} />
      <MiniCart catalog={catalog} site={site} open={cartOpen} onClose={() => setCartOpen(false)} />
      <nav className={`cat-nav ${menuOpen ? "open" : ""}`} aria-label="Categorieën">
        <div className="wrap cat-nav-inner">
          <NavLink to="/shop" onClick={() => setMenuOpen(false)}>
            Alle producten
          </NavLink>
          <NavLink className="deal-nav" to="/shop?actie=maand" onClick={() => setMenuOpen(false)}>
            Actie van de maand
          </NavLink>
          <NavLink to="/pakketten" onClick={() => setMenuOpen(false)}>
            Pakketten
          </NavLink>
          {roots.map((category) => (
            <NavLink key={category.slug} to={`/shop/${category.slug}`} onClick={() => setMenuOpen(false)}>
              {category.name}
            </NavLink>
          ))}
          <NavLink to="/contact" onClick={() => setMenuOpen(false)}>
            Contact
          </NavLink>
        </div>
      </nav>
    </header>
  );
}

function Footer({ site }: { site: SiteContent }) {
  return (
    <footer className="site-footer">
      <div className="wrap footer-newsletter">
        <div>
          <h2>{site.newsletter.footerTitle}</h2>
          <p>{welcomeOfferText(site)}</p>
        </div>
        <NewsletterForm site={site} source="footer" compact />
      </div>
      <div className="wrap footer-grid">
        <div>
          <img className="footer-logo" src={site.brand.logo} alt={`${site.brand.name} — ${site.brand.slogan}`} />
          <p>{site.brand.slogan}</p>
          <p className="muted">{site.footerNote}</p>
        </div>
        <div>
          <h2>Shop</h2>
          <Link to="/shop">Alle producten</Link>
          <Link to="/levering">Levering aan huis</Link>
          <Link to="/betaalwijze">Betaalwijze</Link>
          <Link to="/retourneren">Retourneren</Link>
          <Link to="/verhuur">Verhuur</Link>
        </div>
        <div>
          <h2>APC</h2>
          <Link to="/over-ons">Over ons</Link>
          <Link to="/account">Account</Link>
          <Link to="/pakketten">Pakketten</Link>
          <Link to="/contact">Contact</Link>
          <Link to="/voorwaarden">Algemene voorwaarden</Link>
          <Link to="/privacy">Privacyverklaring</Link>
          <a href={site.contact.facebook}>Facebook</a>
          <a href={site.contact.instagram}>Instagram</a>
        </div>
        <div>
          <h2>Hoofdzetel</h2>
          <p>
            {site.contact.company}
            <br />
            {site.contact.street}
            <br />
            {site.contact.postalCode} {site.contact.city}
            <br />
            {site.contact.vat}
          </p>
        </div>
      </div>
      <div className="wrap footer-base">
        © {new Date().getFullYear()} {site.brand.legalName}
      </div>
    </footer>
  );
}

function Home({ catalog, site }: Storefront) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const featured = shopProducts(catalog).slice(0, 8);
  const roots = rootCategories(catalog);
  const featuredSlugs = new Set(site.home.featuredCategories.map((item) => item.slug));
  const otherRoots = roots.filter((category) => !featuredSlugs.has(category.slug));
  const deal = site.highlights.find((item) => item.id === site.deal.highlightId) ?? site.highlights[0];
  const dealProduct = deal?.href.startsWith("/shop/") ? getProduct(catalog, deal.href.slice("/shop/".length)) : undefined;
  const dealImage = dealProduct ? productImage(dealProduct) ?? deal?.image : deal?.image;

  function onHeroSearch(event: FormEvent) {
    event.preventDefault();
    const q = query.trim();
    if (!q) return;
    navigate(`/zoeken?q=${encodeURIComponent(q)}`);
  }

  return (
    <main>
      <section className="hero">
        <div className="wrap hero-shell">
          <div className="hero-copy">
            <h1>{site.brand.slogan}</h1>
            <p className="subslogan">{site.brand.subslogan}</p>
            <p className="lead">{site.copy.homeWelcome}</p>
            <form className="hero-search" onSubmit={onHeroSearch} role="search">
              <label className="sr-only" htmlFor="hero-search">
                {site.copy.searchPlaceholder}
              </label>
              <input
                id="hero-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={site.copy.searchPlaceholder}
              />
              <button className="btn btn-primary" type="submit">
                Zoeken
              </button>
            </form>
            <div className="hero-actions">
              <Link className="btn btn-ghost" to="/shop">
                Naar de shop
              </Link>
              <Link className="btn btn-ghost" to="/contact">
                Onze winkels
              </Link>
            </div>
          </div>
          <div className="hero-visual">
            <SitePhoto
              className="hero-photo"
              src={site.media.heroShop}
              srcSmall={site.media.heroShopSmall}
              alt={site.media.heroShopAlt}
              sizes="(max-width: 900px) 92vw, 540px"
            />
          </div>
        </div>
      </section>

      <ReviewsStrip site={site} />

      <section className="wrap section">
        <div className="section-head">
          <h2>Waarvoor komt u langs?</h2>
          <Link to="/shop">Alle categorieën</Link>
        </div>
        <div className="cat-grid cat-grid-featured">
          {site.home.featuredCategories.map((item) => {
            const category = getCategory(catalog, item.slug);
            if (!category) return null;
            const image = categoryCardImage(catalog, category.slug);
            return (
              <Link key={item.slug} to={`/shop/${category.slug}`} className="cat-card cat-card-lg">
                <div className="cat-media">
                  {image ? <img src={image} alt={item.label} /> : <span>{item.label.slice(0, 1)}</span>}
                </div>
                <strong>{item.label}</strong>
                {item.label !== category.name ? <span>{category.name}</span> : null}
              </Link>
            );
          })}
        </div>
        {otherRoots.length > 0 ? (
          <div className="cat-grid cat-grid-more">
            {otherRoots.map((category) => {
              const image = categoryCardImage(catalog, category.slug);
              return (
                <Link key={category.slug} to={`/shop/${category.slug}`} className="cat-card">
                  <div className="cat-media">
                    {image ? <img src={image} alt={category.name} /> : <span>{category.name.slice(0, 1)}</span>}
                  </div>
                  <strong>{category.name}</strong>
                </Link>
              );
            })}
          </div>
        ) : null}
      </section>

      {deal ? (
        <section className="wrap section" id="actie">
          <div className="deal">
            {dealImage ? <img src={dealImage} alt={deal.title} /> : null}
            <div>
              <p className="eyebrow">{site.home.dealTitle}</p>
              <h2>{deal.title}</h2>
              <p>{deal.text}</p>
              <Link className="btn btn-primary" to={deal.href}>
                Bekijken
              </Link>
              <div className="deal-signup">
                <h3>{site.newsletter.dealSignupTitle}</h3>
                <NewsletterForm site={site} source="deal" buttonLabel={site.newsletter.dealSignupButton} />
              </div>
            </div>
          </div>
        </section>
      ) : null}

      <section className="wrap usp-bar" aria-label="Waarom APC">
        {site.home.usps.map((item) => (
          <Link key={item.title} to={item.href} className="usp">
            <strong>{item.title}</strong>
            <span>{item.href === "/levering" ? freeShippingLabel(site) : item.text}</span>
          </Link>
        ))}
      </section>

      <section className="wrap section">
        <div className="section-head">
          <h2>Pakketten</h2>
          <Link to="/pakketten">Alle pakketten</Link>
        </div>
        <BundleGrid catalog={catalog} site={site} bundles={site.bundles} />
      </section>

      <section className="wrap section">
        <div className="section-head">
          <h2>Uit de shop</h2>
          <Link to="/shop">Volledige catalogus</Link>
        </div>
        <ProductGrid catalog={catalog} site={site} products={featured} />
      </section>

      <section className="wrap section">
        <div className="section-head">
          <h2>{site.home.storesTitle}</h2>
          <Link to="/contact">Contact</Link>
        </div>
        <SitePhoto
          className="section-photo"
          src={site.media.storesPhoto}
          srcSmall={site.media.storesPhotoSmall}
          alt={site.media.storesPhotoAlt}
          sizes="(max-width: 900px) 92vw, 1160px"
        />
        <div className="store-grid">
          {site.stores.map((store) => (
            <article key={store.id} className="store-card">
              <h3>{store.name}</h3>
              <p>
                {store.street}
                <br />
                {store.postalCode} {store.city}
              </p>
              {store.note ? <p className="muted">{store.note}</p> : null}
              <p>
                <a href={`tel:${store.phoneHref}`}>{store.phone}</a>
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="wrap section">
        <div
          className="newsletter"
          style={{
            backgroundImage: `linear-gradient(rgba(16, 37, 68, 0.74), rgba(16, 37, 68, 0.82)), image-set(url(${site.media.newsletterPhotoSmall}) 1x, url(${site.media.newsletterPhoto}) 2x)`,
          }}
        >
          <div>
            <h2>{site.newsletter.title}</h2>
            <p>{site.newsletter.text}</p>
            <p className="welcome-offer">{welcomeOfferText(site)}</p>
          </div>
          <NewsletterForm site={site} source="home" />
          <img className="sr-only" src={site.media.newsletterPhoto} alt={site.media.newsletterPhotoAlt} />
        </div>
      </section>
    </main>
  );
}

function ShopPage({ catalog, site }: { catalog: Catalog; site: SiteContent }) {
  const [params] = useSearchParams();
  const campaign = activeMonthlyCampaign(site);
  const campaignFilter = params.get("actie") === "maand" && campaign ? campaign : null;
  const products = campaignFilter ? monthlyCampaignProducts(catalog, campaignFilter) : shopProducts(catalog);
  return (
    <main className="wrap page page-shop">
      <p className="eyebrow">{campaignFilter ? site.monthlyCampaigns.label : "Shop"}</p>
      <h1>{campaignFilter ? campaignFilter.title : "Alle producten"}</h1>
      <p className="lead">
        {campaignFilter
          ? `${campaignFilter.description}. ${products.length} producten.`
          : `${products.length} producten uit de huidige APC-catalogus.`}
      </p>
      <CategoryChips site={site} categories={rootCategories(catalog)} campaignActive={Boolean(campaignFilter)} />
      <ProductBrowser catalog={catalog} site={site} products={products} />
    </main>
  );
}

function ShopSlug({ catalog, site }: { catalog: Catalog; site: SiteContent }) {
  const { slug = "" } = useParams();
  const category = getCategory(catalog, slug);
  const product = getProduct(catalog, slug);
  if (category) return <CategoryPage catalog={catalog} site={site} category={category} />;
  if (product) return <ProductPage catalog={catalog} site={site} product={product} />;
  return <TextPage title="Niet gevonden" text="Dit product of deze categorie staat niet in de catalogus." />;
}

function CategoryPage({ catalog, site, category }: { catalog: Catalog; site: SiteContent; category: Category }) {
  const products = productsForCategory(catalog, category.slug);
  const children = childCategories(catalog, category.slug);
  const trail = categoryTrail(catalog, category.slug);
  return (
    <main className="wrap page">
      <nav className="crumbs" aria-label="Broodkruimel">
        <Link to="/shop">Shop</Link>
        {trail.map((item) => (
          <span key={item.slug}>
            <span>/</span>
            <Link to={`/shop/${item.slug}`}>{item.name}</Link>
          </span>
        ))}
      </nav>
      <h1>{category.name}</h1>
      <p className="lead">{products.length} producten</p>
      <CategoryChips site={site} categories={children} />
      <ProductBrowser catalog={catalog} site={site} products={products} />
    </main>
  );
}

function SearchPage({ catalog, site }: { catalog: Catalog; site: SiteContent }) {
  const [params] = useSearchParams();
  const query = params.get("q") ?? "";
  const products = searchProducts(catalog, query);
  return (
    <main className="wrap page">
      <p className="eyebrow">Zoeken</p>
      <h1>{query ? `Resultaten voor “${query}”` : "Zoeken"}</h1>
      <p className="lead">{products.length} producten</p>
      <ProductBrowser catalog={catalog} site={site} products={products} />
    </main>
  );
}

function CategoryChips({
  site,
  categories,
  campaignActive = false,
}: {
  site: SiteContent;
  categories: Category[];
  campaignActive?: boolean;
}) {
  const campaign = activeMonthlyCampaign(site);
  return (
    <div className="chips">
      {campaign ? (
        <Link className={campaignActive ? "chip active" : "chip chip-campaign"} to="/shop?actie=maand">
          {site.monthlyCampaigns.label}
        </Link>
      ) : null}
      {categories.map((category) => (
        <Link key={category.slug} to={`/shop/${category.slug}`} className="chip">
          {category.name}
        </Link>
      ))}
    </div>
  );
}

function ProductBrowser({ catalog, site, products }: { catalog: Catalog; site: SiteContent; products: Product[] }) {
  const [sort, setSort] = useState("catalog");
  const [page, setPage] = useState(1);
  const pageSize = 24;
  const sorted = useMemo(() => {
    const copy = [...products];
    if (sort === "price-asc") copy.sort((a, b) => salePriceCents(catalog, site, a) - salePriceCents(catalog, site, b));
    if (sort === "price-desc") copy.sort((a, b) => salePriceCents(catalog, site, b) - salePriceCents(catalog, site, a));
    if (sort === "name") copy.sort((a, b) => a.name.localeCompare(b.name, "nl"));
    return copy;
  }, [catalog, products, site, sort]);
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const current = Math.min(page, pages);
  const slice = sorted.slice((current - 1) * pageSize, current * pageSize);

  useEffect(() => {
    setPage(1);
  }, [products, sort]);

  if (products.length === 0) {
    return <p className="empty">Geen producten gevonden.</p>;
  }

  return (
    <>
      <div className="toolbar">
        <label>
          Sorteren
          <select value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="catalog">Catalogusvolgorde</option>
            <option value="name">Naam</option>
            <option value="price-asc">Prijs oplopend</option>
            <option value="price-desc">Prijs aflopend</option>
          </select>
        </label>
      </div>
      <ProductGrid catalog={catalog} site={site} products={slice} />
      {pages > 1 ? (
        <div className="pager">
          <button disabled={current === 1} onClick={() => setPage(current - 1)}>
            Vorige
          </button>
          <span>
            Pagina {current} van {pages}
          </span>
          <button disabled={current === pages} onClick={() => setPage(current + 1)}>
            Volgende
          </button>
        </div>
      ) : null}
    </>
  );
}

function ProductGrid({ catalog, site, products }: { catalog: Catalog; site: SiteContent; products: Product[] }) {
  return (
    <div className="product-grid">
      {products.map((product) => (
        <ProductCard key={product.id} catalog={catalog} site={site} product={product} />
      ))}
    </div>
  );
}

function ProductCard({ catalog, site, product }: { catalog: Catalog; site: SiteContent; product: Product }) {
  const cart = useCart();
  const image = productCardImage(product);
  return (
    <article className="product-card">
      <Link to={`/shop/${product.slug}`} className={product.renderImage ? "product-media has-render" : "product-media"}>
        {image ? <img src={image} alt={product.name} loading="lazy" /> : <span className="placeholder">Foto volgt</span>}
      </Link>
      <div className="product-body">
        <h2>
          <Link to={`/shop/${product.slug}`}>{product.name}</Link>
        </h2>
        <ProductPrice catalog={catalog} site={site} product={product} />
        <button className="btn btn-primary btn-small" onClick={() => cart.add(product)}>
          In winkelmand
        </button>
      </div>
    </article>
  );
}

function ProductPage({ catalog, site, product }: { catalog: Catalog; site: SiteContent; product: Product }) {
  const cart = useCart();
  const [qty, setQty] = useState(1);
  const [active, setActive] = useState(0);
  const [fulfillment, setFulfillment] = useState<"pickup" | "home">("pickup");
  const showRent = productInCategories(catalog, product, site.rental.categorySlugs);
  const showMontage = productInCategories(catalog, product, site.montage.categorySlugs, site.montage.excludeCategorySlugs);
  const companions = frequentlyBoughtTogether(catalog, site, product);
  const gallery = productGallery(product);
  const [failedImages, setFailedImages] = useState<string[]>([]);
  const images = gallery.filter((image) => !failedImages.includes(image.src));
  useEffect(() => {
    setActive(0);
    setFailedImages([]);
  }, [product.slug]);
  const activeImage = images[active] ?? images[0];
  function dropFailedImage(src: string) {
    setFailedImages((current) => (current.includes(src) ? current : [...current, src]));
    setActive(0);
  }
  const related = product.categorySlugs
    .flatMap((slug) => productsForCategory(catalog, slug))
    .filter((item, index, all) => item.slug !== product.slug && all.findIndex((other) => other.slug === item.slug) === index)
    .slice(0, 4);

  return (
    <main className="wrap page">
      <nav className="crumbs" aria-label="Broodkruimel">
        <Link to="/shop">Shop</Link>
        {product.breadcrumb.map((item) => (
          <span key={item.slug}>
            <span>/</span>
            <Link to={`/shop/${item.slug}`}>{item.name}</Link>
          </span>
        ))}
      </nav>
      <div className="detail">
        <div>
          <div className={activeImage && !activeImage.original ? "detail-media has-render" : "detail-media"}>
            {activeImage ? (
              <img
                src={activeImage.src}
                alt={activeImage.alt}
                loading={activeImage.original ? "lazy" : "eager"}
                onError={() => dropFailedImage(activeImage.src)}
              />
            ) : (
              <span className="placeholder">Foto niet beschikbaar</span>
            )}
          </div>
          {images.length > 1 ? (
            <div className="thumbs">
              {images.map((image, index) => (
                <button
                  key={`${image.src}-${index}`}
                  className={index === active ? "active" : ""}
                  onClick={() => setActive(index)}
                  aria-label={image.original ? `Productfoto ${index}` : "Lifestylefoto"}
                  aria-pressed={index === active}
                >
                  <img
                    src={image.thumb}
                    alt={`${product.name}, foto ${index + 1}`}
                    loading="lazy"
                    onError={() => dropFailedImage(image.src)}
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <div className="detail-copy">
          <p className="eyebrow">{product.sku ? `Artikel ${product.sku}` : "APC"}</p>
          <h1>{product.name}</h1>
          <ProductPrice catalog={catalog} site={site} product={product} large />
          <div className="buy-row">
            <label>
              Aantal
              <input
                type="number"
                min={1}
                value={qty}
                onChange={(event) => setQty(Math.max(1, Number(event.target.value) || 1))}
              />
            </label>
            <button className="btn btn-primary" onClick={() => cart.add(product, qty)}>
              In winkelmand
            </button>
          </div>
          <div className="fulfillment">
            <label className={fulfillment === "pickup" ? "fulfillment-option selected" : "fulfillment-option"}>
              <input
                type="radio"
                name="fulfillment"
                checked={fulfillment === "pickup"}
                onChange={() => setFulfillment("pickup")}
              />
              Gratis afhalen
            </label>
            <label className={fulfillment === "home" ? "fulfillment-option selected" : "fulfillment-option"}>
              <input
                type="radio"
                name="fulfillment"
                checked={fulfillment === "home"}
                onChange={() => setFulfillment("home")}
              />
              Levering aan huis
            </label>
          </div>
          {fulfillment === "pickup" ? <PickupChoice site={site} product={product} /> : null}
          {showMontage ? <MontageOption site={site} product={product} /> : null}
          {showRent ? <RentBlock site={site} /> : null}
          <ProductAlerts site={site} product={product} />
          <div className="desc">
            <h2>Beschrijving</h2>
            {product.description.length > 0 ? (
              product.description.map((paragraph) => <p key={paragraph}>{paragraph}</p>)
            ) : (
              <p className="placeholder-note">Voor dit product stond geen beschrijving op de huidige website.</p>
            )}
          </div>
        </div>
      </div>
      {companions.length > 0 ? (
        <section className="section">
          <h2>Vaak samen gekocht</h2>
          <ProductGrid catalog={catalog} site={site} products={companions} />
        </section>
      ) : null}
      {related.length > 0 ? (
        <section className="section">
          <h2>Ook in deze categorie</h2>
          <ProductGrid catalog={catalog} site={site} products={related} />
        </section>
      ) : null}
    </main>
  );
}

function ProductAlerts({ site, product }: { site: SiteContent; product: Product }) {
  return (
    <div className="alerts">
      <AlertForm site={site} product={product} kind="stock" label={site.alerts.stockLabel} />
      <p className="placeholder-note">{site.alerts.stockNote}</p>
      <AlertForm site={site} product={product} kind="price" label={site.alerts.priceLabel} />
    </div>
  );
}

function AlertForm({
  site,
  product,
  kind,
  label,
}: {
  site: SiteContent;
  product: Product;
  kind: "stock" | "price";
  label: string;
}) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  return (
    <form
      className="alert-form"
      onSubmit={(event) => {
        event.preventDefault();
        void getAlertAdapter(site.integrations.alerts)
          .subscribe({ email, productId: product.id, slug: product.slug, kind })
          .then((result) => setMessage(result.message));
      }}
    >
      <label>
        {label}
        <input
          type="email"
          required
          placeholder="Uw e-mailadres"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
      <button className="btn btn-ghost" type="submit">
        Bewaar
      </button>
      {message ? <p className="placeholder-note">{message}</p> : null}
    </form>
  );
}

function CartPage({ catalog, site }: { catalog: Catalog; site: SiteContent }) {
  const cart = useCart();
  const lines = cart.lines
    .map((line) => ({ line, product: catalog.products.find((product) => product.id === line.productId) }))
    .filter((item): item is { line: (typeof cart.lines)[number]; product: Product } => Boolean(item.product));
  const lineTotal = cartLineTotalCents(catalog, cart.lines, site);
  const bundleDiscount = cartBundleDiscountCents(catalog, site, cart.lines, cart.bundles);
  const total = cartTotalCents(catalog, cart.lines, site, cart.bundles);
  const deliveryCents = homeDeliveryCents(site, total);
  const addOns = cartAddOns(
    catalog,
    site,
    cart.lines.map((line) => line.productId),
  );
  const montageProduct = lines.find(({ product }) =>
    productInCategories(catalog, product, site.montage.categorySlugs, site.montage.excludeCategorySlugs),
  )?.product;

  return (
    <main className="wrap page">
      <h1>Winkelmand</h1>
      {lines.length === 0 ? (
        <p className="empty">
          Uw winkelmand is leeg. <Link to="/shop">Verder winkelen</Link>
        </p>
      ) : (
        <div className="cart-layout">
          <ul className="cart-lines">
            {lines.map(({ line, product }) => (
              <li key={product.id}>
                <Link to={`/shop/${product.slug}`}>
                  {productCardImage(product) ? <img src={productCardImage(product)!} alt={product.name} /> : null}
                </Link>
                <div>
                  <Link to={`/shop/${product.slug}`}>{product.name}</Link>
                  <ProductPrice catalog={catalog} site={site} product={product} />
                  <label>
                    Aantal
                    <input
                      type="number"
                      min={1}
                      value={line.quantity}
                      onChange={(event) => cart.setQuantity(product.id, Number(event.target.value) || 1)}
                    />
                  </label>
                  <button className="text-btn" onClick={() => cart.remove(product.id)}>
                    Verwijderen
                  </button>
                </div>
                <strong>{formatPrice(salePriceCents(catalog, site, product) * line.quantity)}</strong>
              </li>
            ))}
          </ul>
          <aside className="cart-summary">
            <h2>Overzicht</h2>
            <ChosenStoreNote site={site} />
            {montageProduct ? <MontageOption site={site} product={montageProduct} /> : null}
            <ShippingProgress site={site} totalCents={total} />
            {bundleDiscount > 0 ? (
              <>
                <p>
                  Subtotaal <strong>{formatPrice(lineTotal)}</strong>
                </p>
                <p>
                  Bundelkorting -{bundleDiscountPercent(site)}% <strong>-{formatPrice(bundleDiscount)}</strong>
                </p>
              </>
            ) : null}
            <p>
              Totaal <strong>{formatPrice(total)}</strong>
            </p>
            <p className="muted">
              incl. btw. Levering aan huis: {deliveryCents === 0 ? "Gratis" : formatPrice(deliveryCents)}.
            </p>
            <Link className="btn btn-primary" to="/afrekenen">
              Bestelling afronden
            </Link>
            <Link to="/shop">Verder winkelen</Link>
          </aside>
        </div>
      )}
      {lines.length > 0 && addOns.length > 0 ? (
        <section className="section">
          <h2>Maak je bestelling compleet</h2>
          <p className="muted">Kleine aanvullingen onder {formatPrice(site.commerce.cartAddOnMaxCents)}.</p>
          <ProductGrid catalog={catalog} site={site} products={addOns} />
        </section>
      ) : null}
    </main>
  );
}

function LoginPage({ site }: { site: SiteContent }) {
  const [sent, setSent] = useState(false);

  return (
    <main className="wrap page">
      <p className="eyebrow">Account</p>
      <h1>{site.login.title}</h1>
      <p className="lead">{site.login.intro}</p>
      <p className="notice">{site.login.previewNote}</p>
      {sent ? (
        <p className="empty">Er is niets verzonden. De login wordt later gekoppeld.</p>
      ) : (
        <form
          className="checkout login-form"
          onSubmit={(event) => {
            event.preventDefault();
            setSent(true);
          }}
        >
          <label>
            E-mailadres
            <input name="email" type="email" required autoComplete="username" />
          </label>
          <label>
            Wachtwoord
            <input name="password" type="password" required autoComplete="current-password" />
          </label>
          <button className="btn btn-primary" type="submit">
            Login
          </button>
        </form>
      )}
    </main>
  );
}

function CheckoutPage({ catalog, site }: Storefront) {
  const cart = useCart();
  const pickup = usePickup();
  const [sent, setSent] = useState(false);
  const [delivery, setDelivery] = useState<"pickup" | "home">("pickup");
  const [storeError, setStoreError] = useState<string | null>(null);
  const [accountNote, setAccountNote] = useState<string | null>(null);
  const [pickupNote, setPickupNote] = useState<string | null>(null);
  const lines = cart.lines
    .map((line) => ({ line, product: catalog.products.find((product) => product.id === line.productId) }))
    .filter((item) => item.product);
  const lineTotal = cartLineTotalCents(catalog, cart.lines, site);
  const bundleDiscount = cartBundleDiscountCents(catalog, site, cart.lines, cart.bundles);
  const subtotal = cartTotalCents(catalog, cart.lines, site, cart.bundles);
  const shipping = delivery === "home" ? homeDeliveryCents(site, subtotal) : 0;
  const total = subtotal + shipping;
  const chosenStore = storeById(site, pickup.storeId);
  const montageProduct = lines.find(
    (item) => item.product && productInCategories(catalog, item.product, site.montage.categorySlugs, site.montage.excludeCategorySlugs),
  )?.product;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (delivery === "pickup" && !chosenStore) {
      setStoreError(site.pickup.chooseStoreHint);
      return;
    }
    setStoreError(null);
    const wantsAccount = form.get("createAccount") === "on";
    if (wantsAccount) {
      void getAccountAdapter(site.integrations.accounts)
        .createFromCheckout({
          email: String(form.get("email") || ""),
          name: String(form.get("name") || ""),
        })
        .then((result) => setAccountNote(result.message));
    }
    if (delivery === "pickup" && chosenStore) {
      void getPickupNoticeAdapter(site.integrations.pickupNotice)
        .notifyReady({
          storeId: chosenStore.id,
          email: String(form.get("email") || ""),
          phone: String(form.get("phone") || ""),
          readyLabel: formatPickupReady(site),
          productIds: lines.map((item) => item.product!.id),
        })
        .then((result) => setPickupNote(result.message));
    }
    setSent(true);
  }

  if (lines.length === 0 && !sent) {
    return (
      <main className="wrap page">
        <h1>Afrekenen</h1>
        <p className="empty">Uw winkelmand is leeg.</p>
      </main>
    );
  }

  if (sent) {
    return (
      <main className="wrap page">
        <h1>Aanvraag genoteerd</h1>
        <p>
          Deze preview neemt nog geen online betaling aan. Bel of mail een winkel om de bestelling te plaatsen, of gebruik
          voorlopig de huidige webshop.
        </p>
        {accountNote ? <p className="notice">{accountNote}</p> : null}
        {pickupNote ? <p className="notice">{pickupNote}</p> : null}
        {delivery === "pickup" && chosenStore ? (
          <p>
            Afhalen in {chosenStore.name}, {chosenStore.street}. {formatPickupReady(site)}.
          </p>
        ) : null}
        <p>
          {(chosenStore ?? site.stores[0]).name}:{" "}
          <a href={`tel:${(chosenStore ?? site.stores[0]).phoneHref}`}>{(chosenStore ?? site.stores[0]).phone}</a>
        </p>
        <Link className="btn btn-primary" to="/contact">
          Naar contact
        </Link>
      </main>
    );
  }

  return (
    <main className="wrap page">
      <h1>Afrekenen</h1>
      <p className="notice">
        Preview: de winkelmand werkt, maar online betalen via Mollie is hier nog niet gekoppeld. Een bestelling wordt niet
        automatisch verwerkt.
      </p>
      <form className="checkout" onSubmit={onSubmit}>
        <label>
          Naam
          <input name="name" required />
        </label>
        <label>
          E-mail
          <input name="email" type="email" required />
        </label>
        <label>
          Telefoon
          <input name="phone" required />
        </label>
        <label>
          Levering
          <select
            name="delivery"
            value={delivery}
            onChange={(event) => setDelivery(event.target.value === "home" ? "home" : "pickup")}
          >
            <option value="pickup">Gratis ophalen in een winkel</option>
            <option value="home">
              Levering aan huis{homeDeliveryCents(site, subtotal) === 0 ? " — gratis" : ` — ${formatPrice(homeDeliveryCents(site, subtotal))}`}
            </option>
          </select>
        </label>
        {delivery === "pickup" ? (
          <>
            <PickupChoice site={site} products={lines.map((item) => item.product!)} />
            {storeError ? <p className="notice">{storeError}</p> : null}
            {montageProduct ? <MontageOption site={site} product={montageProduct} /> : null}
          </>
        ) : null}
        <p>
          Subtotaal <strong>{formatPrice(bundleDiscount > 0 ? lineTotal : subtotal)}</strong> incl. btw
        </p>
        {bundleDiscount > 0 ? (
          <p>
            Bundelkorting -{bundleDiscountPercent(site)}% <strong>-{formatPrice(bundleDiscount)}</strong>
          </p>
        ) : null}
        <p>
          Levering <strong>{shipping === 0 ? "Gratis" : formatPrice(shipping)}</strong>
        </p>
        <p>
          Totaal <strong>{formatPrice(total)}</strong> incl. btw
        </p>
        <label className="account-opt">
          <input name="createAccount" type="checkbox" />
          <span>
            {site.account.checkoutLabel}
            <small>{site.account.benefits.join(" · ")}</small>
          </span>
        </label>
        <button className="btn btn-primary" type="submit">
          Aanvraag versturen
        </button>
      </form>
    </main>
  );
}

function AccountPage({ site }: { site: SiteContent }) {
  return (
    <main className="wrap page">
      <p className="eyebrow">Account</p>
      <h1>{site.account.title}</h1>
      <p className="lead">{site.account.intro}</p>
      <p className="notice">{site.account.previewNote}</p>
      <ul className="benefit-list">
        {site.account.benefits.map((benefit) => (
          <li key={benefit}>{benefit}</li>
        ))}
      </ul>
      <p>
        <Link to="/login">Naar login</Link>
      </p>
    </main>
  );
}

function BundlesPage({ catalog, site }: Storefront) {
  return (
    <main className="wrap page">
      <p className="eyebrow">Pakketten</p>
      <h1>Maak het in één keer compleet</h1>
      <p className="lead">
        Pakketten uit bestaande APC-producten.
        {bundleDiscountPercent(site) ? ` Bundelkorting -${bundleDiscountPercent(site)}%.` : ""}
      </p>
      <BundleGrid catalog={catalog} site={site} bundles={site.bundles} />
    </main>
  );
}

function CampaignPage({ catalog, site }: Storefront) {
  const { slug = "" } = useParams();
  const campaign = campaignBySlug(site, slug);
  if (!campaign) return <TextPage title="Campagne niet gevonden" text="Deze campagne staat niet in de configuratie." />;
  const products = campaignProducts(catalog, campaign);
  const active = activeCampaign(site)?.id === campaign.id;
  const campaignImage = products[0] ? productImage(products[0]) ?? campaign.image : campaign.image;
  return (
    <main className="wrap page">
      <p className="eyebrow">{campaign.season}</p>
      <h1>{campaign.title}</h1>
      <p className="lead">{campaign.text}</p>
      <p className="muted">
        {campaign.startsOn} tot {campaign.endsOn}
        {active ? " · nu actief" : ""}
      </p>
      {campaignImage ? <img className="campaign-hero" src={campaignImage} alt={campaign.title} /> : null}
      <NewsletterForm site={site} source="campaign" buttonLabel={site.newsletter.dealSignupButton} />
      <ProductBrowser catalog={catalog} site={site} products={products} />
    </main>
  );
}

function BundleGrid({ catalog, site, bundles }: { catalog: Catalog; site: SiteContent; bundles: BundleConfig[] }) {
  const cart = useCart();
  return (
    <div className="bundle-grid">
      {bundles.map((bundle) => {
        const products = bundleProducts(catalog, bundle);
        const offer = bundleOffer(catalog, site, bundle);
        const showBundleDiscount =
          offer.discountPercent != null && offer.beforeCents != null && offer.afterCents != null && offer.afterCents < offer.beforeCents;
        return (
          <article key={bundle.id} className="bundle-card">
            <h3>{bundle.title}</h3>
            <p>{bundle.text}</p>
            <ul>
              {products.map((product) => (
                <li key={product.id}>
                  <Link to={`/shop/${product.slug}`}>{product.name}</Link>
                  <span>{formatPrice(salePriceCents(catalog, site, product))}</span>
                </li>
              ))}
            </ul>
            {showBundleDiscount ? (
              <>
                <p className="price">
                  <s className="price-was">{formatPrice(offer.beforeCents)}</s>
                  {formatPrice(offer.afterCents)}
                </p>
                <p className="bundle-discount">Bundelkorting -{offer.discountPercent}%</p>
              </>
            ) : (
              <>
                <p className="price">{formatPrice(offer.afterCents ?? offer.beforeCents)}</p>
                <p className="placeholder-note">{bundle.discountNote}</p>
              </>
            )}
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => cart.addBundle(bundle, products)}
            >
              Pakket in winkelmand
            </button>
          </article>
        );
      })}
    </div>
  );
}

function ContactPage({ site }: { site: SiteContent }) {
  return (
    <main className="wrap page">
      <p className="eyebrow">Contact</p>
      <h1>{site.copy.contactTitle}</h1>
      <SitePhoto
        className="page-photo"
        src={site.media.contactPhoto}
        srcSmall={site.media.contactPhotoSmall}
        alt={site.media.contactPhotoAlt}
        sizes="(max-width: 900px) 92vw, 1160px"
      />
      <div className="store-grid">
        {site.stores.map((store) => (
          <article key={store.id} className="store-card">
            <h2>{store.name}</h2>
            <p>
              {store.street}
              <br />
              {store.postalCode} {store.city}
            </p>
            {store.note ? <p className="muted">{store.note}</p> : null}
            <p>
              <a href={`tel:${store.phoneHref}`}>{store.phone}</a>
              <br />
              <a href={`mailto:${store.email}`}>{store.email}</a>
            </p>
            <ul>
              {store.hours.map((row) => (
                <li key={row.days}>
                  <strong>{row.days}</strong>
                  <span>{row.hours}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </main>
  );
}

function RentalPage({ site }: { site: SiteContent }) {
  return (
    <main className="wrap page prose">
      <h1>Verhuur</h1>
      <Prose text={site.pages.rental} />
      <p>
        <a className="btn btn-primary" href={site.copy.rentalUrl} target="_blank" rel="noopener noreferrer">
          {site.copy.rentalUrl.replace(/^https?:\/\//, "")}
        </a>
      </p>
    </main>
  );
}

function ReturnsPage({ text, documentHref }: { text: string; documentHref: string }) {
  return (
    <main className="wrap page prose">
      <h1>U wenst iets terug te sturen</h1>
      <Prose text={text} />
      <p>
        <a className="btn btn-ghost" href={documentHref}>
          Retourdocument downloaden
        </a>
      </p>
    </main>
  );
}

function TextPage({
  title,
  text,
  image,
  imageSmall,
  imageAlt,
}: {
  title: string;
  text: string;
  image?: string;
  imageSmall?: string;
  imageAlt?: string;
}) {
  return (
    <main className="wrap page prose">
      <h1>{title}</h1>
      {image ? (
        <SitePhoto
          className="page-photo"
          src={image}
          srcSmall={imageSmall}
          alt={imageAlt || title}
          sizes="(max-width: 900px) 92vw, 1160px"
        />
      ) : null}
      <Prose text={text} />
    </main>
  );
}

function Prose({ text }: { text: string }) {
  const blocks = cleanPageText(text);
  return (
    <div className="prose-body">
      {blocks.map((block) => (
        <p key={block}>{block}</p>
      ))}
    </div>
  );
}

function cleanPageText(text: string) {
  const skip = new Set([
    "Shop",
    "Contact",
    "Verhuur",
    "Algemene voorwaarden",
    "Levering aan huis",
    "Betaalwijze",
    "U wenst iets terug te sturen",
    "Privacy verklaring",
    "Privacyverklaring",
    "Home",
    "Log in",
    "<- Terug naar de shop",
    "<- Terug  naar de shop",
  ]);
  return text
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line && !skip.has(line) && !line.startsWith("<- Terug"));
}
