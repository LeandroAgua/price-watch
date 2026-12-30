// Photos of homes and cars. They are shown from the address the site gives, never copied.

export const FEW_PHOTOS = 6;

/** The address of a photo at the size of a card, or null when it can't be shown. */
export function cleanPhoto(url) {
  if (typeof url !== "string" || url.length > 1000 || !URL.canParse(url)) return null;
  const { protocol, hostname, href } = new URL(url);
  if (protocol !== "https:") return null;
  if (hostname === "static.piscapisca.pt") return null; // it only shows its photos on its own pages
  if (hostname.endsWith(".apollo.olxcdn.com")) return `${href.replace(/;s=[^/]*$/, "")};s=640x480`; // OLX, Standvirtual and Imovirtual
  if (hostname === "prod-images.custojusto.pt") return href.replace("/gallery/", "/play/");
  if (hostname === "cdn.proppy.app" || hostname === "www.santogal.pt") return href.replace(/width=\d+&height=\d+/, "width=640&height=400"); // ComprarCasa and Santogal
  return href;
}

export const cleanPhotos = (urls) => [...new Set((urls ?? []).map(cleanPhoto).filter(Boolean))].slice(0, FEW_PHOTOS);
