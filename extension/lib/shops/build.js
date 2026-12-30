// How a shop is described. One entry per site, in the file of its type. Shops that
// publish standard product data (JSON-LD) work without an entry: they use GENERIC.
// Add one to list the shop in the extension, to change the defaults, or to use a
// different reader (see readers/). Its address also has to be in manifest.json.
//
// `list` is the list of products the shop publishes for robots (see web/catalog.js):
//   where it starts, which files and addresses matter, and what the shop sells (the
//   kinds in match/kinds.js). `brand` is for shops that only sell their own, and
//   `page` changes an address of the list into the one to read.
//   A shop that lets us use its search has `search` instead: where to ask, and how to
//   read the names and addresses in the answer.
// `lookThere` is the search of a shop we can't look in, by name or by ISBN: you open it yourself.
// `ad` is what the address of a single ad looks like, so a results page is never
//   read as one.
// `homes` is where a site that sells more than homes keeps them. With `asTold`,
//   the ad does not always say it is a home, so the tab you added it in counts.
// `goods` is where a site of cars sells everything else.
// `resale` marks the sites where people or other shops sell, so they are shown with
//   a tag: not an official store.
// `source` is where the data of a page is, when it is not in the page.
// `visitOnly` sites refuse automatic checks: they are read when you open them.
// `keepQuery` and `dropQuery` say what matters after the "?" of an address.

export const GENERIC = { reader: "jsonld", intervalMinutes: 720 };
// What a shop with a bit of everything sells, besides what is named.
export const EVERYDAY = ["tech", "home", "beauty", "pets", "toys"];

/** Gives the function that describes the shops of one type. */
export const shopsOf = (group) => (domain, name, home, more) => ({ ...GENERIC, domain, name, home, group, ...more });
