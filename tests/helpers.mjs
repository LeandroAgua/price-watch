// Made-up pages and items, for more than one file of tests.

export const ld = (data) => `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
export const product = (target = null) => ({ title: "TV", url: "https://x.pt/tv", target, history: [] });
export const read = (price, available = true) => ({ title: "TV", price, currency: "EUR", available });
export const page = (title, more = {}) => ({ title, url: "https://a.pt/p/x", ...more });
export const at = (id, price, more = {}) => ({ id, kind: "product", url: `https://${id}.pt/x`, title: "TV " + id, currency: "EUR", available: true, price, target: null, history: [{ t: 0, p: price }], createdAt: 1, lastChecked: 1, ...more });
