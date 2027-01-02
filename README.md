# PriceWatch

A Chrome extension that follows the prices of products, homes, used cars, flights and fuel in Portugal. It keeps the price history and sends alerts on WhatsApp. No server: everything stays in your Chrome.

![PriceWatch following a new product, then showing its price history, a flight and the cheapest fuel nearby](docs/demo.gif)

*Demo with made-up products and prices.*

## Features

- **Products:** paste the address of a product, or click PriceWatch on its page. The same product in several shops becomes one item with the best price.
- **Second-hand:** each product also shows matching ads from Vinted and OLX, apart from its price.
- **Homes and cars:** search several sites at once with filters, follow ads and get alerts of new ones.
- **Flights:** follow routes and dates, in the morning, afternoon or evening, compare the options and see who sells them.
- **Fuel:** find the cheapest stations by town or district and follow their prices. The data is official, from [DGEG](https://precoscombustiveis.dgeg.gov.pt/), for the mainland only.
- **Alerts:** target price, lowest price in a period, back in stock, or cheaper in another shop. By Chrome notification and WhatsApp.
- **By type:** each type of product has its own time between checks and its own alert period, which you can change in the settings.
- **Offline mode:** one switch stops every check and alert until you turn it off.
- **Also:** price graphs, statistics, backup to a file, and Portuguese (default) or English.
- **Sidebar:** everything you follow by type, with a search, so it stays simple with hundreds of types.

## Install

1. Click **Code → Download ZIP** and unzip it somewhere permanent.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the `extension` folder.

To update, replace the files, open PriceWatch and click **Update**. Removing the extension deletes your price history, so save a copy in the settings first.

## Optional services

- **WhatsApp:** uses [CallMeBot](https://www.callmebot.com/blog/free-api-whatsapp-messages/). The settings show how to connect it.
- **Flights:** need a free key from [Ignav](https://ignav.com/), with 1,000 checks included.

## Supported sites

More than 200, listed in the extension and in [`shops/`](extension/lib/shops). Many other shops work too, if their pages have standard product data (JSON-LD).

## Limits

- Prices are checked only while Chrome is open.
- It reads public pages without your cookies, follows each site's `robots.txt` and pauses for 24 hours when a site refuses.
- Check each site's terms before using this for more than personal tracking.

## Development

Plain JavaScript, with no packages to install. Run the tests with `npm test` (Node 20 or later). `npm run check-sites` tries the real shops and says which ones answer; add names to try only some, as in `npm run check-sites worten.pt`.

| Folder in `extension/` | What it has |
| --- | --- |
| `background/` | Checks, alerts and everything that runs by itself |
| `dashboard/` | The main page, one file for each part |
| `ui/` | Buttons, cards, lists and graphs shared by the pages |
| `lib/` | The rules: shops, reading pages, comparing products, searches, flights, fuel and texts |

The sidebar gets its types from `GROUPS` in [`sites.js`](extension/lib/sites.js), so a new type shows up by itself.

To add a shop, add it to its type in [`shops/`](extension/lib/shops) and its address to `host_permissions` in [`manifest.json`](extension/manifest.json). If the shop has its own page format, add a reader to [`readers/`](extension/lib/readers).

## License

[MIT](LICENSE)
