// Runs only on shops marked `visitOnly` in lib/sites.js: they cannot be read by automatic
// checks, so the price is noted when you open the product page yourself.
// It sends just the product data blocks, never the rest of the page.
(() => {
  // Some pages add the price a little after they open.
  const { pathname } = location;
  const facebook = location.hostname === "www.facebook.com";
  const ad = facebook && pathname.match(/^\/marketplace\/item\/(\d+)/)?.[1];
  if (facebook && !ad) return;

  /** Facebook keeps the ad in its own format, among many others. Only this one's name, price and type are used. */
  const facebookAd = () => {
    const found = {};
    const look = (node) => {
      if (!node || typeof node !== "object") return;
      if (node.id === ad) for (const [key, value] of Object.entries(node)) if (value != null) found[key] = value;
      for (const child of Object.values(node)) look(child);
    };
    for (const { textContent } of document.querySelectorAll('script[type="application/json"]')) {
      if (textContent.includes(ad) && textContent.includes("listing_price")) look(JSON.parse(textContent));
    }
    const { marketplace_listing_title: name, listing_price: price, marketplace_listing_category_id: category } = found;
    if (!name || !price) return "";
    const availability = found.is_sold || found.is_live === false ? "SoldOut" : "InStock";
    const data = { "@type": "Product", name, category, offers: { price: price.amount, priceCurrency: price.currency, availability } };
    return `<script type="application/ld+json">${JSON.stringify(data).replaceAll("<", "\\u003c")}</script>`;
  };

  let tries = 12;
  const send = () => {
    if (location.pathname !== pathname) return;
    const blocks = document.querySelectorAll('script[type="application/ld+json"], meta[property^="product:"], meta[property="og:title"], meta[property="og:image"]');
    const html = ad ? facebookAd() : [...blocks].map((node) => node.outerHTML).join("\n");
    if (/"(price|lowPrice)"|product:price/.test(html)) chrome.runtime.sendMessage({ type: "visit", html }).catch(() => {});
    else if (--tries) setTimeout(send, 1000);
  };
  send();
})();
