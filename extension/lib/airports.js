import { language } from "./i18n.js";

// The places offered while you type: code, name in Portuguese, name in English.
// Any other airport works too, by its 3-letter code. The first group is whole
// cities, which search all their airports at once.
const LIST = `
LON Londres (todos)|London (all)
PAR Paris (todos)|Paris (all)
MIL Milão (todos)|Milan (all)
ROM Roma (todos)|Rome (all)
NYC Nova Iorque (todos)|New York (all)
TYO Tóquio (todos)|Tokyo (all)
RIO Rio de Janeiro (todos)|Rio de Janeiro (all)
SAO São Paulo (todos)|São Paulo (all)
LIS Lisboa|Lisbon
OPO Porto|Porto
FAO Faro|Faro
FNC Madeira, Funchal|Madeira, Funchal
PXO Porto Santo|Porto Santo
PDL Açores, Ponta Delgada|Azores, Ponta Delgada
TER Açores, Terceira|Azores, Terceira
HOR Açores, Faial|Azores, Faial
MAD Madrid|Madrid
BCN Barcelona|Barcelona
AGP Málaga|Malaga
SVQ Sevilha|Seville
VLC Valência|Valencia
ALC Alicante|Alicante
BIO Bilbau|Bilbao
PMI Palma de Maiorca|Palma de Mallorca
IBZ Ibiza|Ibiza
MAH Menorca|Menorca
TFS Tenerife Sul|Tenerife South
TFN Tenerife Norte|Tenerife North
LPA Gran Canária|Gran Canaria
ACE Lanzarote|Lanzarote
FUE Fuerteventura|Fuerteventura
LHR Londres Heathrow|London Heathrow
LGW Londres Gatwick|London Gatwick
STN Londres Stansted|London Stansted
LTN Londres Luton|London Luton
LCY Londres City|London City
MAN Manchester|Manchester
BHX Birmingham|Birmingham
BRS Bristol|Bristol
LPL Liverpool|Liverpool
EDI Edimburgo|Edinburgh
GLA Glasgow|Glasgow
DUB Dublin|Dublin
CDG Paris Charles de Gaulle|Paris Charles de Gaulle
ORY Paris Orly|Paris Orly
BVA Paris Beauvais|Paris Beauvais
NCE Nice|Nice
LYS Lyon|Lyon
MRS Marselha|Marseille
TLS Toulouse|Toulouse
BOD Bordéus|Bordeaux
NTE Nantes|Nantes
BRU Bruxelas|Brussels
CRL Bruxelas Charleroi|Brussels Charleroi
LUX Luxemburgo|Luxembourg
AMS Amesterdão|Amsterdam
EIN Eindhoven|Eindhoven
RTM Roterdão|Rotterdam
FRA Frankfurt|Frankfurt
MUC Munique|Munich
BER Berlim|Berlin
HAM Hamburgo|Hamburg
DUS Düsseldorf|Düsseldorf
CGN Colónia|Cologne
STR Estugarda|Stuttgart
ZRH Zurique|Zurich
GVA Genebra|Geneva
BSL Basileia|Basel
VIE Viena|Vienna
FCO Roma Fiumicino|Rome Fiumicino
CIA Roma Ciampino|Rome Ciampino
MXP Milão Malpensa|Milan Malpensa
LIN Milão Linate|Milan Linate
BGY Milão Bérgamo|Milan Bergamo
VCE Veneza|Venice
BLQ Bolonha|Bologna
FLR Florença|Florence
PSA Pisa|Pisa
NAP Nápoles|Naples
TRN Turim|Turin
BRI Bari|Bari
CTA Catânia|Catania
PMO Palermo|Palermo
CAG Cagliari|Cagliari
MLA Malta|Malta
ATH Atenas|Athens
SKG Salónica|Thessaloniki
JTR Santorini|Santorini
JMK Mykonos|Mykonos
HER Creta, Heraklion|Crete, Heraklion
RHO Rodes|Rhodes
CFU Corfu|Corfu
LCA Chipre, Larnaca|Cyprus, Larnaca
IST Istambul|Istanbul
SAW Istambul Sabiha|Istanbul Sabiha
AYT Antália|Antalya
CPH Copenhaga|Copenhagen
ARN Estocolmo Arlanda|Stockholm Arlanda
GOT Gotemburgo|Gothenburg
OSL Oslo|Oslo
BGO Bergen|Bergen
TOS Tromsø|Tromsø
HEL Helsínquia|Helsinki
KEF Reiquiavique|Reykjavik
RIX Riga|Riga
TLL Tallinn|Tallinn
VNO Vilnius|Vilnius
WAW Varsóvia|Warsaw
KRK Cracóvia|Krakow
GDN Gdansk|Gdansk
WRO Wroclaw|Wroclaw
PRG Praga|Prague
BUD Budapeste|Budapest
OTP Bucareste|Bucharest
SOF Sófia|Sofia
BEG Belgrado|Belgrade
ZAG Zagreb|Zagreb
SPU Split|Split
DBV Dubrovnik|Dubrovnik
LJU Liubliana|Ljubljana
TIA Tirana|Tirana
RAK Marraquexe|Marrakesh
CMN Casablanca|Casablanca
AGA Agadir|Agadir
FEZ Fez|Fez
TNG Tânger|Tangier
TUN Tunes|Tunis
CAI Cairo|Cairo
HRG Hurghada|Hurghada
SID Cabo Verde, Sal|Cape Verde, Sal
BVC Cabo Verde, Boa Vista|Cape Verde, Boa Vista
RAI Cabo Verde, Praia|Cape Verde, Praia
VXE Cabo Verde, São Vicente|Cape Verde, São Vicente
DSS Dacar|Dakar
OXB Bissau|Bissau
TMS São Tomé|São Tomé
MPM Maputo|Maputo
JNB Joanesburgo|Johannesburg
CPT Cidade do Cabo|Cape Town
NBO Nairobi|Nairobi
ZNZ Zanzibar|Zanzibar
DXB Dubai|Dubai
AUH Abu Dhabi|Abu Dhabi
DOH Doha|Doha
TLV Telavive|Tel Aviv
AMM Amã|Amman
DEL Deli|Delhi
BOM Bombaim|Mumbai
GOI Goa|Goa
MLE Maldivas, Malé|Maldives, Malé
BKK Banguecoque|Bangkok
HKT Phuket|Phuket
SIN Singapura|Singapore
KUL Kuala Lumpur|Kuala Lumpur
DPS Bali|Bali
HAN Hanói|Hanoi
SGN Ho Chi Minh|Ho Chi Minh City
MNL Manila|Manila
HKG Hong Kong|Hong Kong
MFM Macau|Macau
PEK Pequim|Beijing
PVG Xangai|Shanghai
ICN Seul|Seoul
HND Tóquio Haneda|Tokyo Haneda
NRT Tóquio Narita|Tokyo Narita
KIX Osaca|Osaka
SYD Sydney|Sydney
MEL Melbourne|Melbourne
AKL Auckland|Auckland
JFK Nova Iorque JFK|New York JFK
EWR Nova Iorque Newark|New York Newark
BOS Boston|Boston
IAD Washington|Washington
MIA Miami|Miami
MCO Orlando|Orlando
ORD Chicago|Chicago
LAX Los Angeles|Los Angeles
SFO São Francisco|San Francisco
LAS Las Vegas|Las Vegas
YYZ Toronto|Toronto
YUL Montreal|Montreal
CUN Cancún|Cancun
MEX Cidade do México|Mexico City
PUJ Punta Cana|Punta Cana
HAV Havana|Havana
GRU São Paulo Guarulhos|São Paulo Guarulhos
GIG Rio de Janeiro Galeão|Rio de Janeiro Galeão
BSB Brasília|Brasília
SSA Salvador|Salvador
REC Recife|Recife
FOR Fortaleza|Fortaleza
NAT Natal|Natal
BEL Belém|Belém
CNF Belo Horizonte|Belo Horizonte
POA Porto Alegre|Porto Alegre
FLN Florianópolis|Florianópolis
EZE Buenos Aires|Buenos Aires
SCL Santiago do Chile|Santiago
LIM Lima|Lima
BOG Bogotá|Bogota
CTG Cartagena|Cartagena`;

const PLACES = LIST.trim().split("\n").map((line) => {
  const [pt, en] = line.slice(4).split("|");
  return { code: line.slice(0, 3), pt, en };
});
const BY_CODE = new Map(PLACES.map((place) => [place.code, place]));

const nameOf = (place) => place[language()] ?? place.en;

/** "Lisboa (LIS)": what the list offers. */
export const placeOptions = () => PLACES.map((place) => `${nameOf(place)} (${place.code})`);

/** "Paris", for the title of a flight. An airport we don't list keeps its code. */
export const placeName = (code) => (BY_CODE.has(code) ? nameOf(BY_CODE.get(code)).replace(/ \(.*/, "") : code);

const plain = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** The code of what was typed: a line from the list, a code, or a name in either language. */
export function placeCode(text) {
  const typed = String(text ?? "").trim();
  const listed = typed.match(/\(([a-z]{3})\)$/i)?.[1];
  if (listed) return listed.toUpperCase();
  const name = plain(typed);
  if (name.length < 3) return null;
  const starts = PLACES.filter((p) => [p.pt, p.en].some((n) => ` ${plain(n)}`.includes(" " + name)));
  const exact = starts.find((p) => [p.pt, p.en].some((n) => plain(n) === name));
  if (/^[a-z]{3}$/i.test(typed) && (BY_CODE.has(typed.toUpperCase()) || !starts.length)) return typed.toUpperCase();
  // Part of a name is enough when it can only be one city.
  const city = exact ?? starts.find((p) => / \(/.test(p.en)) ?? (starts.length === 1 ? starts[0] : null);
  return city?.code ?? null;
}
