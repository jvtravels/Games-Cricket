/** Countries a player can pick and the currency each shows by default (ISO 3166-1 alpha-2 -> ISO 4217).
 * Same table as the server's backend/app/core/regions.py (a backend test fails if they drift); the server validates.
 * Display only: the purse is one number for everyone and is never converted. */
export const COUNTRY_CURRENCY: Record<string, string> = {
  AD: "EUR", AE: "AED", AF: "AFN", AG: "XCD", AI: "XCD", AL: "ALL", AM: "AMD", AO: "AOA", AR: "ARS", AS: "USD",
  AT: "EUR", AU: "AUD", AW: "AWG", AX: "EUR", AZ: "AZN", BA: "BAM", BB: "BBD", BD: "BDT", BE: "EUR", BF: "XOF",
  BG: "EUR", BH: "BHD", BI: "BIF", BJ: "XOF", BL: "EUR", BM: "BMD", BN: "BND", BO: "BOB", BQ: "USD", BR: "BRL",
  BS: "BSD", BT: "BTN", BW: "BWP", BY: "BYN", BZ: "BZD", CA: "CAD", CC: "AUD", CD: "CDF", CF: "XAF", CG: "XAF",
  CH: "CHF", CI: "XOF", CK: "NZD", CL: "CLP", CM: "XAF", CN: "CNY", CO: "COP", CR: "CRC", CU: "CUP", CV: "CVE",
  CW: "XCG", CX: "AUD", CY: "EUR", CZ: "CZK", DE: "EUR", DJ: "DJF", DK: "DKK", DM: "XCD", DO: "DOP", DZ: "DZD",
  EC: "USD", EE: "EUR", EG: "EGP", EH: "MAD", ER: "ERN", ES: "EUR", ET: "ETB", FI: "EUR", FJ: "FJD", FK: "FKP",
  FM: "USD", FO: "DKK", FR: "EUR", GA: "XAF", GB: "GBP", GD: "XCD", GE: "GEL", GF: "EUR", GG: "GBP", GH: "GHS",
  GI: "GIP", GL: "DKK", GM: "GMD", GN: "GNF", GP: "EUR", GQ: "XAF", GR: "EUR", GT: "GTQ", GU: "USD", GW: "XOF",
  GY: "GYD", HK: "HKD", HN: "HNL", HR: "EUR", HT: "HTG", HU: "HUF", ID: "IDR", IE: "EUR", IL: "ILS", IM: "GBP",
  IN: "INR", IQ: "IQD", IR: "IRR", IS: "ISK", IT: "EUR", JE: "GBP", JM: "JMD", JO: "JOD", JP: "JPY", KE: "KES",
  KG: "KGS", KH: "KHR", KI: "AUD", KM: "KMF", KN: "XCD", KP: "KPW", KR: "KRW", KW: "KWD", KY: "KYD", KZ: "KZT",
  LA: "LAK", LB: "LBP", LC: "XCD", LI: "CHF", LK: "LKR", LR: "LRD", LS: "LSL", LT: "EUR", LU: "EUR", LV: "EUR",
  LY: "LYD", MA: "MAD", MC: "EUR", MD: "MDL", ME: "EUR", MF: "EUR", MG: "MGA", MH: "USD", MK: "MKD", ML: "XOF",
  MM: "MMK", MN: "MNT", MO: "MOP", MP: "USD", MQ: "EUR", MR: "MRU", MS: "XCD", MT: "EUR", MU: "MUR", MV: "MVR",
  MW: "MWK", MX: "MXN", MY: "MYR", MZ: "MZN", NA: "NAD", NC: "XPF", NE: "XOF", NF: "AUD", NG: "NGN", NI: "NIO",
  NL: "EUR", NO: "NOK", NP: "NPR", NR: "AUD", NU: "NZD", NZ: "NZD", OM: "OMR", PA: "USD", PE: "PEN", PF: "XPF",
  PG: "PGK", PH: "PHP", PK: "PKR", PL: "PLN", PM: "EUR", PN: "NZD", PR: "USD", PS: "ILS", PT: "EUR", PW: "USD",
  PY: "PYG", QA: "QAR", RE: "EUR", RO: "RON", RS: "RSD", RU: "RUB", RW: "RWF", SA: "SAR", SB: "SBD", SC: "SCR",
  SD: "SDG", SE: "SEK", SG: "SGD", SH: "SHP", SI: "EUR", SK: "EUR", SL: "SLE", SM: "EUR", SN: "XOF", SO: "SOS",
  SR: "SRD", SS: "SSP", ST: "STN", SV: "USD", SX: "XCG", SY: "SYP", SZ: "SZL", TC: "USD", TD: "XAF", TG: "XOF",
  TH: "THB", TJ: "TJS", TK: "NZD", TL: "USD", TM: "TMT", TN: "TND", TO: "TOP", TR: "TRY", TT: "TTD", TV: "AUD",
  TW: "TWD", TZ: "TZS", UA: "UAH", UG: "UGX", US: "USD", UY: "UYU", UZ: "UZS", VA: "EUR", VC: "XCD", VE: "VES",
  VG: "USD", VI: "USD", VN: "VND", VU: "VUV", WF: "XPF", WS: "WST", XK: "EUR", YE: "YER", YT: "EUR", ZA: "ZAR",
  ZM: "ZMW", ZW: "ZWG",
};

export const CURRENCIES: string[] = [...new Set(Object.values(COUNTRY_CURRENCY))].sort();

/** Major cricket cities per country, offered as suggestions. Any other city can be typed. */
export const CITY_HINTS: Record<string, string[]> = {
  AU: ["Adelaide", "Brisbane", "Canberra", "Darwin", "Gold Coast", "Hobart", "Melbourne", "Perth", "Sydney"],
  GB: ["Birmingham", "Bristol", "Cardiff", "Chester-le-Street", "Leeds", "Leicester", "London", "Manchester", "Nottingham", "Southampton", "Taunton", "Glasgow", "Edinburgh"],
  NZ: ["Auckland", "Christchurch", "Dunedin", "Hamilton", "Napier", "Nelson", "Tauranga", "Wellington"],
  ZA: ["Bloemfontein", "Cape Town", "Centurion", "Durban", "East London", "Gqeberha", "Johannesburg", "Paarl", "Pretoria"],
  PK: ["Faisalabad", "Hyderabad", "Islamabad", "Karachi", "Lahore", "Multan", "Peshawar", "Quetta", "Rawalpindi"],
  LK: ["Colombo", "Dambulla", "Galle", "Hambantota", "Jaffna", "Kandy", "Pallekele"],
  BD: ["Bogura", "Chattogram", "Dhaka", "Khulna", "Mirpur", "Rajshahi", "Sylhet"],
  AF: ["Herat", "Jalalabad", "Kabul", "Kandahar", "Khost", "Mazar-i-Sharif"],
  NP: ["Bhairahawa", "Biratnagar", "Kathmandu", "Kirtipur", "Pokhara"],
  AE: ["Abu Dhabi", "Ajman", "Dubai", "Sharjah"],
  IE: ["Belfast", "Cork", "Dublin", "Malahide"],
  ZW: ["Bulawayo", "Harare", "Kwekwe", "Mutare"],
  NL: ["Amstelveen", "Amsterdam", "Rotterdam", "The Hague", "Utrecht"],
  US: ["Atlanta", "Chicago", "Dallas", "Houston", "Lauderhill", "Los Angeles", "New York", "San Francisco", "Seattle", "Washington"],
  CA: ["Brampton", "Calgary", "Edmonton", "King City", "Montreal", "Toronto", "Vancouver"],
  JM: ["Kingston", "Montego Bay"], TT: ["Port of Spain", "Tarouba"], BB: ["Bridgetown"], GY: ["Georgetown", "Providence"],
  AG: ["St John's"], LC: ["Gros Islet"], KN: ["Basseterre"], VC: ["Kingstown"], DM: ["Roseau"], GD: ["St George's"],
  OM: ["Muscat"], NA: ["Windhoek"], SC: ["Victoria"], SG: ["Singapore"], MY: ["Kuala Lumpur"], HK: ["Hong Kong"],
  KE: ["Mombasa", "Nairobi"], UG: ["Entebbe", "Kampala"], PG: ["Port Moresby"], SA: ["Jeddah", "Riyadh"], QA: ["Doha"],
};
