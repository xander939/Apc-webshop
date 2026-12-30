#!/usr/bin/env python3
"""Build the APC catalog from crawled HTML. Presentation never reads HTML."""
import hashlib, html as H, json, os, re, urllib.request
from urllib.parse import quote, urlsplit, urlunsplit
from html.parser import HTMLParser
from io import BytesIO
from PIL import Image

ROOT = "/agent/repos/tmp-6a8c741acab5d5e4"
CRAWL = "/tmp/apc-crawl"
PAGES = os.path.join(CRAWL, "pages")
EXTRA = os.path.join(CRAWL, "extra")
PUBLIC = os.path.join(ROOT, "public")
DATA = os.path.join(ROOT, "data")
IMG_PRODUCTS = os.path.join(PUBLIC, "media", "products")
IMG_CATS = os.path.join(PUBLIC, "media", "categories")
IMG_SITE = os.path.join(PUBLIC, "media", "site")
BASE = "https://www.autopartscenter.be"

os.makedirs(DATA, exist_ok=True)
os.makedirs(IMG_PRODUCTS, exist_ok=True)
os.makedirs(IMG_CATS, exist_ok=True)
os.makedirs(IMG_SITE, exist_ok=True)


def read(path):
    return open(path, encoding="utf-8", errors="replace").read()


def abs_url(src):
    if not src:
        return ""
    src = H.unescape(src).split("?")[0]
    if src.startswith("http"):
        url = src
    elif src.startswith("/"):
        url = BASE + src
    else:
        url = BASE + "/" + src
    parts = urlsplit(url)
    return urlunsplit((parts.scheme, parts.netloc, quote(parts.path, safe="/%"), parts.query, parts.fragment))


def slugify_file(url):
    return hashlib.sha1(url.encode()).hexdigest()[:16]


def download(url, dest_jpg, max_side=900, quality=78):
    if os.path.exists(dest_jpg) and os.path.getsize(dest_jpg) > 400:
        return True
    cache = os.path.join("/tmp/apc-crawl/imgcache", slugify_file(url))
    try:
        if not os.path.exists(cache) or os.path.getsize(cache) < 200:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 APC-redesign"})
            with urllib.request.urlopen(req, timeout=40) as r:
                data = r.read()
            open(cache, "wb").write(data)
        else:
            data = open(cache, "rb").read()
        im = Image.open(BytesIO(data))
        im = im.convert("RGB")
        im.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
        im.save(dest_jpg, "JPEG", quality=quality, optimize=True)
        return True
    except Exception as e:
        print("IMG FAIL", url, e)
        return False


class NavParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.stack = []  # list of {name, slug, children}
        self.roots = []
        self.capture = False
        self.depth_ul = 0
        self.in_nav = False
        self.current_a = None
        self.skip_shop_root = True

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "nav" and attrs.get("id") == "cbp-spmenu-s2":
            self.in_nav = True
        if not self.in_nav:
            return
        if tag == "ul":
            self.depth_ul += 1
            if self.depth_ul > 1:
                self.stack.append(None)  # marker replaced when li starts? we'll use list frames
        if tag == "a" and attrs.get("href", "").startswith("/shop"):
            self.current_a = {"href": attrs.get("href"), "title": attrs.get("title") or "", "text": ""}

    def handle_data(self, data):
        if self.current_a is not None:
            self.current_a["text"] += data

    def handle_endtag(self, tag):
        if not self.in_nav:
            return
        if tag == "a" and self.current_a is not None:
            href = self.current_a["href"]
            name = (self.current_a["title"] or self.current_a["text"]).strip()
            name = H.unescape(re.sub(r"\s+", " ", name)).strip()
            slug = href.split("/shop/")[-1] if href.startswith("/shop/") else ""
            node = {"slug": slug, "name": name, "href": href, "children": []}
            # attach based on ul depth: depth 1 is top shop children? We'll rebuild later from a simpler walk.
            self.current_a = None
            self._pending = getattr(self, "_pending", [])
            self._pending.append((self.depth_ul, node))
        if tag == "ul":
            self.depth_ul -= 1
        if tag == "nav":
            self.in_nav = False


def parse_nav_tree(html):
    m = re.search(r'<nav id="cbp-spmenu-s2"[\s\S]*?</nav>', html)
    nav = m.group(0)
    # tokenise ul/li/a
    tokens = re.findall(r"<ul>|</ul>|<li[^>]*>|</li>|<a href=\"(/shop[^\"]*)\" title=\"([^\"]*)\"", nav)
    # The regex above misses </ul> because of alternation with <ul>. redo.
    tokens = re.findall(r"</?ul>|</?li>|<a href=\"(/shop[^\"]*)\" title=\"([^\"]*)\"", nav)
    # findall with groups returns tuples; simpler scan
    roots = []
    stack = [{"children": roots, "slug": None}]
    for m in re.finditer(r"<ul\b|</ul>|<a href=\"(/shop[^\"]*)\" title=\"([^\"]*)\"[^>]*>", nav):
        tok = m.group(0)
        if tok.startswith("<ul"):
            # children of current node
            parent = stack[-1]
            frame = {"children": parent["children"], "slug": parent.get("slug"), "is_list": True}
            # actually new list belongs to last opened category node if any
            stack.append({"children": None, "list": True, "owner": parent})
        elif tok.startswith("</ul"):
            if stack and stack[-1].get("list"):
                stack.pop()
        else:
            href, title = m.group(1), H.unescape(m.group(2)).strip()
            if href == "/shop":
                continue
            slug = href.split("/shop/")[-1]
            node = {"slug": slug, "name": title, "children": []}
            # owner is the category that opened the current list, else root
            owner = None
            for frame in reversed(stack):
                if frame.get("list"):
                    owner = frame["owner"]
                    break
            if owner is None or owner.get("slug") is None and owner.get("children") is roots:
                roots.append(node)
            else:
                owner["children"].append(node)
            # push node so nested ul attaches to it
            stack.append(node)
            # the node stays until... this is getting messy. Use a different approach.
    return roots


def parse_nav_tree_v2(html):
    m = re.search(r'<nav id="cbp-spmenu-s2"[\s\S]*?</nav>', html)
    nav = m.group(0)
    roots = []
    # stack of category nodes; list_depth tracks ul
    node_stack = []  # categories
    # We'll walk and maintain current parent as last category whose children list is open.
    # Simpler state machine:
    # When we see <a shop/slug>, create node and append to current children list.
    # When we see <ul> after a node, that node's children become current.
    children_stack = [roots]
    last_node = None
    i = 0
    pattern = re.compile(r"<ul\b|</ul>|<a href=\"(/shop[^\"]*)\" title=\"([^\"]*)\"")
    for m in pattern.finditer(nav):
        tok = m.group(0)
        if tok.startswith("<ul"):
            if last_node is not None:
                children_stack.append(last_node["children"])
                last_node = None
            else:
                children_stack.append(children_stack[-1])
        elif tok.startswith("</ul"):
            if len(children_stack) > 1:
                children_stack.pop()
            last_node = None
        else:
            href, title = m.group(1), H.unescape(m.group(2)).strip()
            if href.rstrip("/") == "/shop":
                last_node = None
                continue
            slug = href.split("/shop/", 1)[-1]
            node = {"slug": slug, "name": title, "children": []}
            children_stack[-1].append(node)
            last_node = node
    return roots


def listing_items(path):
    raw = read(path)
    items = []
    for block in re.findall(r'<div class="product-list-item">([\s\S]*?)<div class="product-list-item-footer">', raw):
        href = re.search(r'href="(/shop/[^"]+)"', block)
        if not href:
            continue
        title = re.search(r'product-item-title"><a href="[^"]+">([^<]*)</a>', block)
        img = re.search(r'<img src="([^"]+)"', block)
        price = re.search(r'product-item-price-actual">\s*&euro;\s*([0-9.,]+)', block)
        pid = re.search(r'data-product-id="(\d+)"', block)
        items.append({
            "slug": href.group(1).split("/shop/")[-1],
            "name": H.unescape(title.group(1)).strip() if title else "",
            "image": img.group(1) if img else "",
            "price": price.group(1) if price else "",
            "id": pid.group(1) if pid else "",
        })
    return items


def parse_price(text):
    if not text:
        return None
    text = text.replace(".", "").replace(",", ".").strip()
    try:
        return int(round(float(text) * 100))
    except ValueError:
        return None


def product_from_page(slug):
    path = os.path.join(PAGES, slug + ".html")
    raw = read(path)
    ld = None
    for block in re.findall(r'<script type="application/ld\+json">([\s\S]*?)</script>', raw):
        try:
            data = json.loads(block)
        except json.JSONDecodeError:
            continue
        if isinstance(data, dict) and data.get("@type") == "Product":
            ld = data
            break
    name = ""
    h1 = re.search(r'<div class="product-detail-title">\s*<h1>([\s\S]*?)</h1>', raw)
    if h1:
        name = H.unescape(re.sub(r"\s+", " ", h1.group(1))).strip()
    elif ld:
        name = ld.get("name", "").strip()
    price_m = re.search(r'<span id="prijs">([^<]+)</span>', raw)
    price_cents = parse_price(price_m.group(1) if price_m else None)
    if price_cents is None and ld and ld.get("offers"):
        price_cents = parse_price(str(ld["offers"].get("price", "")).replace(".", ","))
        # schema price uses dot decimal
        try:
            price_cents = int(round(float(ld["offers"]["price"]) * 100))
        except Exception:
            pass
    prev_m = re.search(r'product-detail-price[\s\S]*?product-item-price-previous">([\s\S]*?)</div>', raw)
    compare = None
    if prev_m:
        prev_txt = re.sub(r"<[^>]+>", "", prev_m.group(1))
        prev_txt = prev_txt.replace("€", "").replace("&euro;", "").strip()
        if prev_txt:
            compare = parse_price(prev_txt)
    desc_html = ""
    desc_m = re.search(r'<div class="product-detail-desc">([\s\S]*?)</div>\s*</div>', raw)
    if not desc_m:
        desc_m = re.search(r'<div class="product-detail-desc">([\s\S]*?)</div>', raw)
    paragraphs = []
    if desc_m:
        desc_html = desc_m.group(1)
        for p in re.findall(r"<p>([\s\S]*?)</p>", desc_html):
            t = H.unescape(re.sub(r"<[^>]+>", "", p))
            t = re.sub(r"\s+", " ", t).strip()
            if t:
                paragraphs.append(t)
        if not paragraphs:
            t = H.unescape(re.sub(r"<[^>]+>", " ", desc_html))
            t = re.sub(r"\s+", " ", t).replace("Beschrijving", "").strip()
            if t:
                paragraphs.append(t)
    if not paragraphs and ld and ld.get("description"):
        paragraphs = [re.sub(r"\s+", " ", ld["description"]).strip()]
    sku = (ld or {}).get("sku") or ""
    pid_m = re.search(r'data-product-id="(\d+)"', raw)
    gallery = []
    for href in re.findall(r'rel="detail-img-gallery" href="([^"]+)"', raw):
        u = abs_url(href)
        if u not in gallery:
            gallery.append(u)
    if not gallery and ld and ld.get("image"):
        gallery.append(abs_url(ld["image"]))
    crumbs = []
    bm = re.search(r'<script type="application/ld\+json">(\[{"@context":"https://schema.org","@type":"BreadcrumbList"[\s\S]*?\])</script>', raw)
    if bm:
        try:
            bl = json.loads(bm.group(1))[0]
            for el in bl.get("itemListElement", []):
                item = el.get("item", "")
                nm = H.unescape(el.get("name", "")).strip()
                if "/shop/" in item and not item.rstrip("/").endswith("/" + slug):
                    crumbs.append({"name": nm, "slug": item.rstrip("/").split("/")[-1]})
        except Exception:
            pass
    return {
        "id": pid_m.group(1) if pid_m else slug,
        "slug": slug,
        "name": name,
        "sku": sku,
        "priceCents": price_cents,
        "compareAtPriceCents": compare,
        "currency": "EUR",
        "vatIncluded": True,
        "description": paragraphs,
        "sourceImages": gallery,
        "breadcrumb": crumbs,
        "sourceUrl": f"{BASE}/shop/{slug}",
    }


def extract_main_text(path, start_markers):
    raw = read(path)
    # isolate content area
    m = re.search(r'<div id="content">([\s\S]*?)<div class="page-block achtergrond">', raw)
    chunk = m.group(1) if m else raw
    chunk = re.sub(r"<script[\s\S]*?</script>", " ", chunk, flags=re.I)
    chunk = re.sub(r"<style[\s\S]*?</style>", " ", chunk, flags=re.I)
    chunk = re.sub(r"<br\s*/?>", "\n", chunk, flags=re.I)
    chunk = re.sub(r"</(p|div|h[1-6]|li|tr)>", "\n", chunk, flags=re.I)
    chunk = re.sub(r"<[^>]+>", " ", chunk)
    chunk = H.unescape(chunk)
    chunk = re.sub(r"[ \t]+", " ", chunk)
    lines = [ln.strip() for ln in chunk.splitlines()]
    lines = [ln for ln in lines if ln and ln not in {"Log in", "Home"}]
    text = "\n".join(lines)
    return text.strip()


def main():
    home = read(os.path.join(CRAWL, "home.html"))
    tree = parse_nav_tree_v2(home)
    # flatten
    flat = []
    def walk(nodes, parent):
        for n in nodes:
            flat.append({"slug": n["slug"], "name": n["name"], "parentSlug": parent, "childSlugs": [c["slug"] for c in n["children"]]})
            walk(n["children"], n["slug"])
    walk(tree, None)
    print("nav categories", len(flat), "roots", len(tree))

    # shop order
    shop_order = []
    listing_by_slug = {}
    for i in range(1, 20):
        for it in listing_items(os.path.join(EXTRA, f"shop_page={i}.html")):
            if it["slug"] not in listing_by_slug:
                shop_order.append(it["slug"])
                listing_by_slug[it["slug"]] = it

    # category membership from category pages
    cat_products = {c["slug"]: [] for c in flat}
    # also sitemap categories not in nav
    page_files = [fn[:-5] for fn in os.listdir(PAGES) if fn.endswith(".html")]
    category_slugs = set()
    for slug in page_files:
        raw = read(os.path.join(PAGES, slug + ".html"))
        if 'id="product-detail"' not in raw and 'class="product-list"' in raw:
            category_slugs.add(slug)

    def add_listing(cat, path):
        if cat not in cat_products:
            cat_products[cat] = []
        for it in listing_items(path):
            if it["slug"] not in cat_products[cat]:
                cat_products[cat].append(it["slug"])

    for cat in category_slugs:
        add_listing(cat, os.path.join(PAGES, cat + ".html"))
    for fn in os.listdir(EXTRA):
        m = re.match(r"shop_(.+)_page=(\d+)\.html", fn)
        if not m:
            continue
        cat = m.group(1)
        if cat == "thule-easyfold-xt-2":
            continue
        path = os.path.join(EXTRA, fn)
        if read(path).count('class="product-list-item"') == 0:
            continue
        add_listing(cat, path)

    # category images from homepage
    cat_images = {}
    for href, alt, src in re.findall(r'<a class="has-image" href="(/shop/[^"]+)"><img alt="([^"]*)"[^>]*src="([^"]+)"', home):
        cat_images[href.split("/shop/")[-1]] = abs_url(src)

    products = []
    missing_price = []
    for idx, slug in enumerate(shop_order):
        p = product_from_page(slug)
        if not p["name"]:
            p["name"] = listing_by_slug[slug]["name"]
        if p["priceCents"] is None:
            p["priceCents"] = parse_price(listing_by_slug[slug]["price"])
        if p["priceCents"] is None:
            missing_price.append(slug)
        if not p["id"] or p["id"] == slug:
            p["id"] = listing_by_slug[slug]["id"] or slug
        # categories containing this product
        cats = [c for c, slugs in cat_products.items() if slug in slugs]
        # prefer breadcrumb order
        crumb_slugs = [c["slug"] for c in p["breadcrumb"]]
        ordered = [s for s in crumb_slugs if s in cats] + [s for s in cats if s not in crumb_slugs]
        p["categorySlugs"] = ordered
        p["shopPosition"] = idx
        products.append(p)
        if (idx + 1) % 100 == 0:
            print("parsed products", idx + 1)

    print("products", len(products), "missing price", missing_price)

    # download images
    image_failures = []
    for p in products:
        local = []
        sources = p["sourceImages"] or ([abs_url(listing_by_slug[p["slug"]]["image"])] if listing_by_slug[p["slug"]]["image"] else [])
        for n, url in enumerate(sources):
            fname = f"{p['slug']}-{n+1}.jpg"
            dest = os.path.join(IMG_PRODUCTS, fname)
            ok = download(url, dest, max_side=900 if n == 0 else 800)
            if ok:
                local.append({
                    "src": f"/media/products/{fname}",
                    "sourceUrl": url,
                    "alt": p["name"],
                    "role": "primary" if n == 0 else "gallery",
                })
            else:
                image_failures.append({"slug": p["slug"], "url": url})
                local.append({
                    "src": f"/media/products/{fname}",
                    "sourceUrl": url,
                    "alt": p["name"],
                    "role": "primary" if n == 0 else "gallery",
                })
        p["images"] = local
        p["imageStatus"] = "migrated" if local else "missing"
        # Renders are imported separately and must survive a catalog rebuild.
        p["renderImage"] = None
        p["renderThumb"] = None
        del p["sourceImages"]

    categories = []
    nav_slugs = {c["slug"] for c in flat}
    for c in flat:
        img_src = None
        if c["slug"] in cat_images:
            fname = f"{c['slug']}.jpg"
            if download(cat_images[c["slug"]], os.path.join(IMG_CATS, fname), max_side=800, quality=80):
                img_src = f"/media/categories/{fname}"
        categories.append({
            "slug": c["slug"],
            "name": c["name"],
            "parentSlug": c["parentSlug"],
            "childSlugs": c["childSlugs"],
            "productSlugs": cat_products.get(c["slug"], []),
            "image": img_src,
            "inNavigation": True,
        })
    # orphan sitemap categories with products, not in nav
    known = {c["slug"] for c in categories}
    for slug in sorted(category_slugs - known):
        if slug == "thule-easyfold-xt-2":
            continue
        title_m = re.search(r"<title>(.*?)</title>", read(os.path.join(PAGES, slug + ".html")))
        name = H.unescape(title_m.group(1)).strip() if title_m else slug
        categories.append({
            "slug": slug,
            "name": name,
            "parentSlug": None,
            "childSlugs": [],
            "productSlugs": cat_products.get(slug, []),
            "image": None,
            "inNavigation": False,
        })

    # site images
    site_images = {
        "heroShop": ("https://www.autopartscenter.be/Areas/Website/UploadData/9/TinyMce/Imagelists/3098-webshop/APC-6.jpg", "apc-shop.jpg"),
        "thuleEasyfold3": ("https://www.autopartscenter.be/Areas/Website/UploadData/9/TinyMce/9441001.jpg", "thule-easyfold3.jpg"),
        "nummerplaat": ("https://www.autopartscenter.be/Areas/Website/UploadData/9/TinyMce/nrplaat.jpg", "nummerplaat.jpg"),
    }
    site_media = {}
    for key, (url, fname) in site_images.items():
        dest = os.path.join(IMG_SITE, fname)
        if download(url, dest, max_side=1600, quality=80):
            site_media[key] = f"/media/site/{fname}"

    # copy return pdf
    pdf_src = os.path.join(CRAWL, "assets", "Retourdocument.pdf")
    if os.path.exists(pdf_src):
        os.makedirs(os.path.join(PUBLIC, "docs"), exist_ok=True)
        open(os.path.join(PUBLIC, "docs", "Retourdocument.pdf"), "wb").write(open(pdf_src, "rb").read())

    catalog = {
        "schemaVersion": 1,
        "generatedFrom": BASE,
        "currency": "EUR",
        "locale": "nl-BE",
        "categories": categories,
        "products": products,
        "shopOrder": shop_order,
    }
    catalog_path = os.path.join(DATA, "catalog.json")
    if os.path.exists(catalog_path):
        previous_catalog = json.load(open(catalog_path))
        previous_renders = {
            item["slug"]: item
            for item in previous_catalog.get("products", [])
            if item.get("renderImage")
        }
        for product in products:
            previous = previous_renders.get(product["slug"])
            if previous:
                product["renderImage"] = previous.get("renderImage")
                product["renderThumb"] = previous.get("renderThumb")
    json.dump(catalog, open(catalog_path, "w"), ensure_ascii=False, indent=2)

    # site content
    pages = {
        "about": extract_main_text(os.path.join(CRAWL, "autopartscenter.html"), []),
        "rental": extract_main_text(os.path.join(CRAWL, "nl-be-verhuur.html"), []),
        "payment": extract_main_text(os.path.join(CRAWL, "Betaalwijze.html"), []),
        "delivery": extract_main_text(os.path.join(CRAWL, "levering-aan-huis.html"), []),
        "returns": extract_main_text(os.path.join(CRAWL, "terug-sturen.html"), []),
        "terms": extract_main_text(os.path.join(CRAWL, "algemene-voorwaarden.html"), []),
        "privacy": extract_main_text(os.path.join(CRAWL, "privacy-verklaring.html"), []),
        "contact": extract_main_text(os.path.join(CRAWL, "contact.html"), []),
    }
    site = {
        "schemaVersion": 1,
        "brand": {
            "name": "APC",
            "legalName": "APC-groep BV",
            "slogan": "Uw auto, onze zorg.",
            "subslogan": "Al generaties staan wij voor kwaliteit, service en vakmanschap.",
            "tagline": "Kies kwaliteit, bestel makkelijk, rij zorgeloos.",
            "vat": "BE0414788034",
            "logo": "/brand/logo.png",
        },
        "contact": {
            "company": "APC-groep BV",
            "street": "Mechelsesteenweg 297b",
            "postalCode": "2550",
            "city": "Kontich",
            "vat": "BE0414788034",
            "facebook": "https://www.facebook.com/APC-Alles-voor-uw-auto-322707954413026",
            "instagram": "https://www.instagram.com/apc_groep/?hl=nl",
            "apiNetwork": "https://api-belgie.be",
        },
        "stores": [
            {
                "id": "kontich",
                "name": "Kontich",
                "street": "Mechelsesteenweg 297b",
                "postalCode": "2550",
                "city": "Kontich",
                "phone": "+32 3 458 76 93",
                "phoneHref": "+3234587693",
                "email": "kontich@autopartscenter.be",
                "hours": [
                    {"days": "Maandag - Vrijdag", "hours": "8u30 - 12u · 13u - 17u30"},
                    {"days": "Zaterdag", "hours": "9u - 13u"},
                ],
            },
            {
                "id": "willebroek",
                "name": "Willebroek",
                "street": "Dendermondsesteenweg 212",
                "postalCode": "2830",
                "city": "Willebroek",
                "phone": "+32 3 886 35 06",
                "phoneHref": "+3238863506",
                "email": "willebroek@autopartscenter.be",
                "hours": [
                    {"days": "Maandag - Vrijdag", "hours": "8u30 - 12u · 13u - 17u30"},
                    {"days": "Zaterdag", "hours": "9u - 13u"},
                ],
            },
            {
                "id": "niel",
                "name": "Niel",
                "street": "Potaardestraat 70",
                "postalCode": "2845",
                "city": "Niel",
                "note": "Unit 10 = magazijn · Unit 11 = shop",
                "phone": "+32 3 877 30 33",
                "phoneHref": "+3238773033",
                "email": "niel@autopartscenter.be",
                "hours": [
                    {"days": "Maandag - Vrijdag", "hours": "8u30 - 12u · 13u - 17u"},
                    {"days": "Zaterdag", "hours": "9u - 13u"},
                ],
            },
            {
                "id": "kampenhout",
                "name": "Kampenhout",
                "street": "Mechelsesteenweg 67",
                "postalCode": "1910",
                "city": "Kampenhout",
                "phone": "+32 16 82 24 14",
                "phoneHref": "+3216822414",
                "email": "kampenhout@autopartscenter.be",
                "hours": [
                    {"days": "Maandag - Vrijdag", "hours": "8u30 - 12u · 13u - 17u30"},
                    {"days": "Zaterdag", "hours": "9u - 13u"},
                ],
            },
        ],
        "highlights": [
            {
                "id": "thule-easyfold-3",
                "title": "Ontdek de nieuwe Thule EasyFold 3 - 2bike!",
                "text": "De nieuwe Thule EasyFold 3 is vanaf nu beschikbaar online en in onze shops",
                "href": "/shop/thule-easyfold-3-2-bike",
                "image": site_media.get("thuleEasyfold3"),
            },
            {
                "id": "nummerplaat",
                "title": "Nieuwe nummerplaat aan € 19.95!",
                "text": "Bestel gemakkelijk online uw nieuwe nummerplaat",
                "href": "/shop/nieuwe-nummerplaat-520x110mm",
                "image": site_media.get("nummerplaat"),
            },
            {
                "id": "verhuis-niel",
                "title": "APC ruilt na 38 jaar Hemiksem in voor Niel",
                "text": "Omdat de bestellingen van onze professionele klanten sowieso vertrekken vanuit Niel en we daar bovendien de opportuniteit kregen de naastgelegen unit te verwerven, leek het ons aangewezen om naar daar te verhuizen. Uiteraard kan de particuliere klant daar ook terecht, maar voor Thule dak- en fietsdragers en accessoires verwijzen wij u graag door naar Thule center Kontich, Willebroek of Kampenhout.",
                "href": "/contact",
                "image": site_media.get("heroShop"),
            },
        ],
        "promises": [
            {"title": "Levering aan huis", "href": "/levering"},
            {"title": "Veilig online betalen", "href": "/betaalwijze"},
            {"title": "Retourneren", "href": "/retourneren"},
        ],
        "footerNote": "APC maakt deel uit van het API-netwerk, een groepering van ondertussen 71 winkels, ondersteund door Doyen Auto, de Europese leider in automobiel logistiek met meer dan 750.000 verschillende onderdelen op voorraad van 185 merken.",
        "copy": {
            "homeLead": "Onderdelen, gereedschap, onderhoud en Thule. Bestel online of kom langs in Kontich, Willebroek, Niel of Kampenhout.",
            "specialism": "Specialist in auto-onderdelen",
            "pickup": "Gratis ophalen in de winkel",
            "contactTitle": "APC-groep @ your service",
            "rentalUrl": "https://www.louego.be",
            "returnsDocument": "/docs/Retourdocument.pdf",
            "homeWelcome": "Welkom bij APC. Zoek een product, kies een categorie of kom langs in een van onze winkels.",
            "searchPlaceholder": "Waar ben je naar op zoek?",
            "loginLabel": "Login",
        },
        "home": {
            "usps": [
                {
                    "title": "Afhalen in 4 winkels",
                    "text": "Gratis ophalen in Kontich, Willebroek, Niel of Kampenhout.",
                    "href": "/contact",
                },
                {
                    "title": "Persoonlijk advies",
                    "text": "Onze medewerkers helpen u graag verder in de winkel.",
                    "href": "/contact",
                },
                {
                    "title": "Snelle levering",
                    "text": "Levering aan huis of ophalen in de winkel.",
                    "href": "/levering",
                },
            ],
            "featuredCategories": [
                {"slug": "olie--toebehoren", "label": "Olie"},
                {"slug": "batterijen--toebehoren", "label": "Batterijen"},
                {"slug": "thule-dragers-en-dakkoffers", "label": "Dakkoffers & fietsdragers"},
                {"slug": "car-cleaning", "label": "Poetsen"},
                {"slug": "gereedschap-", "label": "Gereedschap"},
                {"slug": "accessoires", "label": "Accessoires"},
            ],
            "dealTitle": "Actie van de maand",
            "storesTitle": "Onze winkels",
            "newsletter": {
                "title": "Blijf op de hoogte",
                "text": "Laat uw e-mailadres achter voor nieuws van APC. Het welkomstvoordeel is een placeholder en nog niet ingesteld.",
                "button": "Inschrijven",
                "note": "Preview: er wordt nog geen e-mail verstuurd en er is nog geen kortingsbedrag ingesteld.",
            },
        },
        "commerce": {
            "freeShippingFromCents": 5000,
            "freeShippingConfigurable": True,
            "freeShippingNote": "Configureerbare preview: gratis levering vanaf € 50 is nog geen bevestigd APC-tarief.",
        },
        "login": {
            "title": "Login",
            "intro": "Meld u aan met uw e-mailadres en wachtwoord.",
            "previewNote": "Preview: deze login is nog niet gekoppeld. Er wordt niets verzonden.",
        },
        "pages": pages,
        "media": site_media,
        "migration": {
            "productCount": len(products),
            "categoryCount": len(categories),
            "imageFailures": image_failures,
            "productsWithoutImage": [p["slug"] for p in products if not p["images"]],
            "productsWithoutDescription": [p["slug"] for p in products if not p["description"]],
            "notes": [
                "Prijzen, namen, beschrijvingen, SKU's en foto's komen van autopartscenter.be.",
                "Online afrekenen met Mollie is niet gekoppeld in deze preview; de winkelmand is lokaal.",
                "Klantenlogin van de huidige site is niet overgezet.",
            ],
        },
    }
    # Keep marketing and integration settings that the crawl itself does not produce.
    site_path = os.path.join(DATA, "site.json")
    if os.path.exists(site_path):
        previous = json.load(open(site_path))
        for key in (
            "home",
            "commerce",
            "login",
            "newsletter",
            "deal",
            "campaigns",
            "bundles",
            "merchandising",
            "account",
            "alerts",
            "loyalty",
            "reviews",
            "integrations",
        ):
            if key in previous:
                site[key] = previous[key]
        if "copy" in previous:
            site["copy"] = {**site.get("copy", {}), **previous["copy"]}
        if "brand" in previous:
            site["brand"] = {**site.get("brand", {}), **previous["brand"]}
    json.dump(site, open(site_path, "w"), ensure_ascii=False, indent=2)
    # The storefront serves copies of data/*.json. Edit only the files in data/.
    os.makedirs(os.path.join(PUBLIC, "data"), exist_ok=True)
    json.dump(catalog, open(os.path.join(PUBLIC, "data", "catalog.json"), "w"), ensure_ascii=False, indent=2)
    json.dump(site, open(os.path.join(PUBLIC, "data", "site.json"), "w"), ensure_ascii=False, indent=2)
    print("image failures", len(image_failures))
    print("no image", len(site["migration"]["productsWithoutImage"]))
    print("no desc", len(site["migration"]["productsWithoutDescription"]))
    print("wrote catalog")

if __name__ == "__main__":
    main()
