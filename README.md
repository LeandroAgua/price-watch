# PriceWatch

A Chrome extension that tracks the price of products by the URL of their page, and of flights by route and dates. For homes and cars it also searches several sites at once, with filters. It keeps the price history and sends alerts on WhatsApp.

## Install

1. Unzip this folder somewhere permanent. Chrome runs the extension from there.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the `extension` folder.
4. Pin PriceWatch from the puzzle icon.

To update, replace the files in the same folder and click the reload icon on `chrome://extensions`. Removing the extension deletes its price history, so save a copy first (see Backup).

## Use

- **By URL:** paste the address of a product on the main page. It works the same on every site.
- **From the page:** open the product or ad and click PriceWatch.
- Both let you set a target price. Car searches from before version 1.9 no longer work: they stay in the list with a message, and you can remove them.
- **Homes and cars:** each has its own tab, **Casas** (Homes) and **Carros** (Cars), with a search over several sites, its own list and its own alerts. See below. They have two views: **Procurar** (Search), and **A seguir** (Following) with the ads you follow, where you can also paste the address of a single ad. An ad pasted in another tab goes to the right one. PriceWatch does not look for the same home on other sites, but you can add its other ads yourself under **Mais opções** (More options).
- **Facebook Marketplace:** Facebook does not allow automatic reading, so the price updates only when you open the ad yourself. If you opened it from inside Facebook, reload the page first.
- **Second-hand and resale:** in Products, what is sold by people or by other shops has the tag **Não é loja oficial** (Not an official store). It is on the second-hand sites, the marketplaces of game keys (Eneba, Kinguin, Gamivo, Driffle, K4G), CeX, Refurbed and Back Market. There is only one of each second-hand ad, so it is never joined to the same product in a shop, unless you do it yourself under **Mais opções** (More options).
- **Em segunda mão** (Second-hand): when you open a product, PriceWatch searches Vinted and OLX for its name and shows the ads that look like it, cheapest first. For a game, the ads that name the console come first. They never change the price or the graph of the item. **Seguir** (Follow) adds an ad as an item of its own. The search is made only when you open the product, and its answer is kept for 3 hours. The title of each ad is checked, to leave out accessories, broken ones and other models, but people write what they like, so look at the ad. There is none for wines, homes, cars, second-hand ads and games only for PC. Wallapop and eBay ask robots not to use their search. The rules are in `extension/lib/secondhand.js`.
- **Vinted prices:** the price is the seller's, without the buyer protection fee and the delivery.
- **Flights:** they have their own tab, **Voos** (Flights), with its own list and alerts. Enter where from, where to and the dates. You can get the price of several flights, compare them and follow as many as you like. See below.
- **Check now:** in every tab, **Verificar tudo** (Check all) checks everything you follow there. In homes and cars it is in the **A seguir** (Following) view. With flights it asks first, because each one uses a check. When some fail, a line says how many, and **Tentar de novo** (Try again) checks all of those again, even in shops that are paused. Up to six shops are read at the same time, with 5 seconds between pages of the same shop. It goes on if you close the page, as long as Chrome is open.
- **Same product, several shops:** when you follow something, PriceWatch looks for it in the other shops and joins them in one item that shows the best price. It looks again every week. You can also add a shop by its address inside the item, under **Mais opções** (More options).
  - It joins by itself only with proof: the same barcode, LEGO number or maker's code or, for a used car, the same exact kilometres, year and model.
  - When only the name matches, it asks you. That is the usual case for clothes, because most shops don't publish a code: brand, model, colour and who it is for (adults or children) have to agree.
- **Remove:** click ✕ next to an item, or **Remover vários** (Remove several) to choose many at once. You can undo it for 30 seconds; after that the price history is gone.
- **Alerts:** you are told when an item reaches your target price, is at least 2% below the lowest price you know about, is back in stock, or is at least 2% cheaper in another shop. Small drops add up: once together they reach 2%, you are told.
- **Backup:** **Definições** (Settings) → **Guardar cópia** (Save a copy) puts your items, price history and preferences in a file. **Repor cópia** (Restore a copy) adds what is missing and changes nothing you already follow, except that older prices are added to its history. Your WhatsApp number and code and your Ignav key are never in the file, so you connect them again on a new computer.
- **WhatsApp:** open the items page from the icon (**Ver tudo** / See all), click **Ligar WhatsApp** (Connect WhatsApp) and follow the three steps. Chrome notifications work without it. The first alert is sent at once; more within 15 minutes are sent together in one message.

## Flights

Flight sites ask robots not to read their searches, so prices come from [Ignav](https://ignav.com/), a service made for programs. You create a free account there once and paste its key in PriceWatch.

- An account gets 1,000 free checks in total, not per month, and no card is needed. After that Ignav stops answering, unless you add a payment method there ($2 per 1,000 checks in December 2026).
- Each check of a flight uses one. Flights have their own frequency under **Definições** (Settings): every 6 hours by default, or from every 30 minutes to once a day. Settings show how long the free checks will last. Ignav can reuse an answer for up to 30 minutes, so asking more often brings nothing new.
- Each check brings all the options for those dates, with airline, times, stops and price. They show when you get a price and when you click a flight you follow. They cost no extra checks. On busy routes PriceWatch keeps the 40 cheapest and the 5 cheapest of each airline. The alerts follow the cheapest one.
- **Comprar** (Buy) on an option shows the websites that sell that exact flight, the airline first and then agencies. It uses one check, and asking again within 30 minutes is free. You pay on the seller's website; PriceWatch never sees your payment.
- **Datas mais baratas** (Cheaper dates) compares up to 15 days before and after yours, keeping the length of the stay. It uses one check for all the dates, and asking again within 30 minutes is free. Those prices are estimates, and clicking a date gets its exact price, which uses another check.
- Each flight you follow shows a small price graph in the list, with its lowest and highest price. Click the flight for the full graph and every price. It starts on the day you follow the flight, because Ignav does not give older prices, and it follows the cheapest option.
- Changing the alert price of a flight uses no check.
- The price is the cheapest confirmed trip for everyone in the search, in euros. Bags can cost extra. The link opens the same trip on Google Flights, to compare and book.
- Checks stop when the day of departure has passed.
- Ignav receives the route, the dates, the number of adults and your key. The key is kept in Chrome's storage for this extension.

The code is in `extension/lib/flights.js`, and the cities offered while you type are in `extension/lib/airports.js`. Any other airport works by its 3-letter code.

## Search for homes and cars

Choose the filters and PriceWatch asks every site at the same time, then shows one list of cards with photos. The same ad on two sites is one line. **Seguir** (Follow) follows the price of an ad like any other item.

| | Sites | Filters |
|---|---|---|
| Homes | Imovirtual, Supercasa, OLX, CustoJusto, ComprarCasa | buy or rent, apartment or house, place, price, size, bedrooms, new or used, extras |
| Cars | Standvirtual, OLX, CustoJusto, Pisca Pisca, Santogal | make, model, district, price, year, kilometres, fuel, gearbox, type, new or used, extras |

- **Avisar de novos** (Alert me of new ones) saves the search. It is checked every 3 hours, or as often as you chose in the settings, and one message tells you what is new and what got at least 2% cheaper.
- Each site shows its newest ads first, one page at a time. **Mais resultados** (More results) asks for the next page. CustoJusto does not allow this for other pages, so only its first one is read.
- Not every site has every filter. A site that can't apply one is left out, and named under the results. Where the ads have a description or a clear title, only those that mention the extra are shown.
- Photos come straight from the sites and are not kept, only their addresses. OLX, Supercasa, Imovirtual, ComprarCasa and Santogal give several, and the others one. Pisca Pisca only shows its photos on its own pages, so its cars have a drawing instead, and so does any ad without a photo.
- Pisca Pisca and Santogal give no dates, so a saved search only tells you about lower prices there.
- Santogal does not say where each car is, so it is left out when you choose a district. It is also left out when you ask for a manual gearbox or for extras, which it cannot filter.
- Benecar shows its prices only after you sign in, so its cars are not in this search. An ad you add by address uses the price written in the data of its page.
- Casa SAPO, RE/MAX and the other sites of the list do not allow or offer this kind of search. Their ads still work by address.

The sites and their filters are in `extension/lib/search.js`, the photos in `photos.js`, the places in `places.js`, the makes and models in `carlist.js`, and the numbers that ComprarCasa and Santogal give to places and cars in `codes.js`. The parishes come from GEO API PT.

## Shops that work out of the box

- **Pokémon cards:** PokeBox Store, Diver, Biridama, GeekVortex, NeoLenda, PokeStop TCG, Weatherlight, My Pop Mania, Papelinho, Centroxogo, StockPath, Versus Gamecenter and Templar's Arena.
- **LEGO and toys:** LEGO, Continente, El Corte Inglés, Auchan, PCDIGA, G Studs, Toys R Us, Playmobil, Eurekakids, Chicco and Philibert.
- **Games:** Steam, PlayStation Store, Xbox, Epic Games, GOG, Green Man Gaming, Gamesplanet, Allyouplay, Loaded (CDKeys), Instant Gaming, Eneba, Kinguin, Gamivo, Driffle, K4G and Fanatical for downloads and keys; Press Start, xtralife, GAME (Spain) and CeX (used) for physical games.
- **Books:** Wook, Bertrand, Almedina, LeYa, Presença, Penguin Livros, Planeta, Relógio D'Água, Gradiva, Saída de Emergência, Antígona, Alma dos Livros, Book Cover, Livros Horizonte, Livraria Snob, Kingpin Books, Mundo Fantasma, BdMania, Casa del Libro and Kobo (ebooks).
- **Clothes and shoes:** About You, Nike, JD Sports, Foot Locker, Decathlon, Sprinter (Sport Zone), Under Armour, Salsa, Tiffosi, MO, Zippy, Parfois, Gant, Sacoor Brothers, Quebramar, Loja das Meias, Women'secret, Springfield, Cortefiel, Puma, Skechers, Timberland, Lacoste, Tommy Hilfiger, Calvin Klein, Guess, Pepe Jeans, Desigual, Lanidor, Calzedonia, Intimissimi, Zara, Pull&Bear, Massimo Dutti, Bershka, Stradivarius, Oysho, Lefties, H&M, Uniqlo, Zalando, Adidas, Kiabi, Jack & Jones, The North Face, Reebok, Billabong, Quiksilver, Roxy, Lion of Porches, Decénio, Bimba y Lola, Mayoral, Benetton, Seaside, Aldo, Geox, Camper, Crocs, Dr. Martens and Snipes.
- **Used cars:** Standvirtual, OLX, CustoJusto, Pisca Pisca, AutoUncle, SAPO Auto, Carmine, Auto.pt, Moto.pt Auto, Santogal and Benecar.
- **Houses and apartments:** Imovirtual, Casa SAPO, Supercasa, RE/MAX, ERA, KW, iad, Decisões e Soluções, Casa Yes, Homelusa, Porta da Frente, ComprarCasa, OLX, CustoJusto and Facebook Marketplace; Uniplaces and Spotahome to rent.
- **Tech:** Darty, Globaldata, Novo Atalho, Chip7, Rádio Popular, PcComponentes, Worten, Fnac, Euronics, Mauser, PCBEM, Clickfiel, Aquário, iServices, Refurbed (recondicionados), Back Market (recondicionados) and Dyson.
- **Perfume and beauty:** Notino, Perfumes & Companhia, Druni, Wells, Douglas, Primor, Atida, KIKO Milano, Rituals, Sephora, SweetCare, Skin.pt, Perfume's Club, Maquibeauty, Yves Rocher and Farmácias Portuguesas.
- **Home:** Conforama, IKEA, Kave Home, JYSK, JOM, Brico Depôt, Zara Home, Leroy Merlin, Maxmat, Sklum, Westwing, Gato Preto, Area, vidaXL, Le Creuset and Tefal.
- **Sports and supplements:** Prozis, Myprotein, Tradeinn, Deporvillage, Barrabes, Fútbol Emotion, Padel Nuestro and Bikezone.
- **Jewellery, watches and glasses:** Pandora, Swarovski, Tous, Portugal Jewels, Boutique dos Relógios, MultiOpticas and Alensa.
- **Musical instruments:** Salão Musical, Egitana and Ludimusic.
- **Wine and drinks:** Garrafeira Nacional, Garrafeira Soares and Portugal Vineyards.
- **Pets:** Tiendanimal, Zooplus, Kiwoko, Goldpet, Miscota and Pet Outlet.
- **Second-hand and resale:** Vinted, OLX, CustoJusto, Wallapop, eBay (.es and .com), Micolet, Wethenew (sneakers) and Facebook Marketplace.
- **Other:** Staples.

Being listed means the prices can be read, not that the shop was vetted. These cannot be checked automatically: Fnac, Zara, Pull&Bear, Massimo Dutti, Bershka, Stradivarius, Oysho, Lefties, Zara Home, H&M, Uniqlo, Zalando, Adidas, Kiabi, Leroy Merlin, K4G, Fanatical, CeX, Planeta, Casa SAPO, eBay and Facebook Marketplace. Their prices update only when you open the product page. For clothes, a product counts as available while any size is.

## Where it looks for the same item

It uses the list of products that each shop publishes for robots, downloaded once a week, because most shops ask robots not to use their search. These shops publish no usable list, so an item can be followed there but is not found there by itself: Worten, Zooplus, Sephora, Steam, PlayStation Store, Xbox, Epic Games, GOG, Kinguin, Gamivo, Driffle, Wook, Almedina, LeYa, Mundo Fantasma, Casa del Libro, Kobo, Staples, Geox, Aquário, Refurbed, Back Market, vidaXL, Tradeinn, Ludimusic, Standvirtual, OLX, Pisca Pisca, AutoUncle and the shops that cannot be checked automatically. For PcComponentes it looks only in the most common types of product.

What is looked for depends on the item: clothes in shops with clothes, used cars in car sites, and so on. Books are matched by ISBN. Game keys have no barcode, so when the name, the platform and the region agree PriceWatch asks you. Eneba, Kinguin, Gamivo, Driffle and K4G are marketplaces: check the region and the seller before you buy. When the kind is not clear, it looks in all shops with everyday things. Shops that only sell their own brand (Nike, Salsa, Gant…) are used only for that brand.

## Long lists

With more than 8 items the main page groups them by status, shop or type, and only draws what is open. Shops are grouped by type. To add a type, add it to `GROUPS` in `extension/lib/sites.js` and its name to `i18n.js`.

## Statistics

The **Estatísticas** (Statistics) tab shows what PriceWatch asks the internet, for today, 7 days or 30 days:

- what it is asking now, when the next check is, and the sites that are paused because they refused;
- how many requests it made, how many were answered, the data read and the time at work. Requests made at the same time count as the same time. The data is the size of the pages once opened, so what is really downloaded is smaller, because sites compress their pages;
- what the requests were for, and the same numbers for each site;
- the space used in this Chrome. The product lists of the shops are often the biggest part. They are downloaded again every week, to find the same item in other shops.

Counting starts with version 1.33.0. The numbers stay in this Chrome for 30 days, and are not part of the backup file. The photos the page shows are not counted. The code is in `extension/lib/meter.js` (counts), `stats.js` (adds up) and `statsview.js` (draws).

## Price colors

- **Red:** dearer than 30 days ago (or than when you started, if later).
- **Yellow:** same price, within 1%.
- **Green:** cheaper.
- **Gold:** the lowest price seen, once an item has been followed for two weeks.

## Language

Portuguese by default. Switch to English under **Definições**; alerts follow the same choice. All texts are in `extension/lib/i18n.js`.

## Add or change a site

Most shops need no code. Open a product there, click PriceWatch and allow the site. It works when the shop publishes standard product data (JSON-LD) and accepts the request.

To list a shop in the extension, add an entry to `extension/lib/sites.js`, with the `group` it is shown under, and its address to `host_permissions` in `manifest.json`. Edit the entry to change its defaults. For a site with its own format, add a reader to `extension/lib/readers.js` and name it in that entry. To have items looked for there, add `list` to the entry: where its sitemap is and what it sells. To use another WhatsApp provider, change `extension/lib/whatsapp.js` and the host in `manifest.json`.

## Limits

- Prices are checked only while Chrome is open. How often is one setting for every shop, car and home site, under **Definições** (Settings); the automatic choice is every 12 hours for shops and every 1 to 3 hours for cars. Standvirtual is only checked from 8:00 to 23:00.
- It reads public pages without your cookies, follows each site's robots.txt and pauses for 24 hours when a site refuses.
- Check each site's terms before using this for more than personal tracking.

## Tests

`npm test` (Node 20 or later, no packages to install).
