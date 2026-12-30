export type ProductImage = {
  src: string;
  alt: string;
  role: "primary" | "gallery";
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  sku: string;
  priceCents: number | null;
  compareAtPriceCents: number | null;
  currency: "EUR";
  vatIncluded: boolean;
  description: string[];
  images: ProductImage[];
  imageStatus: "migrated" | "missing";
  /** Phase 2: replace the catalog photo with an AI product render. */
  renderImage: string | null;
  categorySlugs: string[];
  breadcrumb: { name: string; slug: string }[];
  shopPosition: number;
  sourceUrl: string;
};

export type Category = {
  slug: string;
  name: string;
  parentSlug: string | null;
  childSlugs: string[];
  productSlugs: string[];
  image: string | null;
  inNavigation: boolean;
};

export type Catalog = {
  schemaVersion: number;
  generatedFrom: string;
  currency: "EUR";
  locale: "nl-BE";
  categories: Category[];
  products: Product[];
  shopOrder: string[];
};

export type Store = {
  id: string;
  name: string;
  street: string;
  postalCode: string;
  city: string;
  note?: string;
  phone: string;
  phoneHref: string;
  email: string;
  hours: { days: string; hours: string }[];
};

export type SiteContent = {
  schemaVersion: number;
  brand: {
    name: string;
    legalName: string;
    slogan: string;
    tagline: string;
    vat: string;
    logo: string;
  };
  contact: {
    company: string;
    street: string;
    postalCode: string;
    city: string;
    vat: string;
    facebook: string;
    instagram: string;
    apiNetwork: string;
  };
  stores: Store[];
  highlights: {
    id: string;
    title: string;
    text: string;
    href: string;
    image: string | null;
  }[];
  promises: { title: string; href: string }[];
  footerNote: string;
  copy: {
    homeLead: string;
    homeWelcome: string;
    searchPlaceholder: string;
    specialism: string;
    pickup: string;
    contactTitle: string;
    rentalUrl: string;
    returnsDocument: string;
    loginLabel: string;
  };
  home: {
    usps: { title: string; text: string; href: string }[];
    featuredCategories: { slug: string; label: string }[];
    dealTitle: string;
    storesTitle: string;
    newsletter: {
      title: string;
      text: string;
      button: string;
      note: string;
    };
  };
  commerce: {
    freeShippingFromCents: number;
    freeShippingConfigurable: boolean;
    freeShippingNote: string;
  };
  login: {
    title: string;
    intro: string;
    previewNote: string;
  };
  pages: Record<string, string>;
  media: Record<string, string>;
  migration: {
    productCount: number;
    categoryCount: number;
    productsWithoutImage: string[];
    productsWithoutDescription: string[];
    notes: string[];
  };
};

export type CartLine = {
  productId: string;
  slug: string;
  quantity: number;
};
