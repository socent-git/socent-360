/* Operating geography from the directory field "States currently operating".
   Only explicitly named Indian states and union territories are mapped. Cities and districts are never turned into states,
   "Pan India" is kept as its own category, countries outside India are listed separately, and headquarters is never used. */

export const STATES: { code: string; name: string; col: number; row: number }[] = [
  { code: "JK", name: "Jammu and Kashmir", col: 2, row: 0 }, { code: "LA", name: "Ladakh", col: 3, row: 0 },
  { code: "HP", name: "Himachal Pradesh", col: 2, row: 1 }, { code: "PB", name: "Punjab", col: 1, row: 1 }, { code: "CH", name: "Chandigarh", col: 0, row: 1 }, { code: "UK", name: "Uttarakhand", col: 3, row: 1 },
  { code: "HR", name: "Haryana", col: 1, row: 2 }, { code: "DL", name: "Delhi", col: 2, row: 2 }, { code: "UP", name: "Uttar Pradesh", col: 3, row: 2 }, { code: "BR", name: "Bihar", col: 4, row: 2 }, { code: "SK", name: "Sikkim", col: 5, row: 2 }, { code: "AR", name: "Arunachal Pradesh", col: 7, row: 2 },
  { code: "RJ", name: "Rajasthan", col: 0, row: 3 }, { code: "MP", name: "Madhya Pradesh", col: 1, row: 3 }, { code: "CG", name: "Chhattisgarh", col: 2, row: 3 }, { code: "JH", name: "Jharkhand", col: 3, row: 3 }, { code: "WB", name: "West Bengal", col: 4, row: 3 }, { code: "ML", name: "Meghalaya", col: 5, row: 3 }, { code: "AS", name: "Assam", col: 6, row: 3 }, { code: "NL", name: "Nagaland", col: 7, row: 3 },
  { code: "GJ", name: "Gujarat", col: 0, row: 4 }, { code: "MH", name: "Maharashtra", col: 1, row: 4 }, { code: "TS", name: "Telangana", col: 2, row: 4 }, { code: "OD", name: "Odisha", col: 3, row: 4 }, { code: "TR", name: "Tripura", col: 5, row: 4 }, { code: "MZ", name: "Mizoram", col: 6, row: 4 }, { code: "MN", name: "Manipur", col: 7, row: 4 },
  { code: "DH", name: "Dadra and Nagar Haveli and Daman and Diu", col: 0, row: 5 }, { code: "GA", name: "Goa", col: 0, row: 6 }, { code: "KA", name: "Karnataka", col: 1, row: 5 }, { code: "AP", name: "Andhra Pradesh", col: 2, row: 5 },
  { code: "LD", name: "Lakshadweep", col: 0, row: 7 }, { code: "KL", name: "Kerala", col: 1, row: 6 }, { code: "TN", name: "Tamil Nadu", col: 2, row: 6 }, { code: "PY", name: "Puducherry", col: 3, row: 6 }, { code: "AN", name: "Andaman and Nicobar Islands", col: 5, row: 6 }
];
export const STATE_NAME: Record<string, string> = Object.fromEntries(STATES.map(s => [s.code, s.name]));

/* spellings seen in the source, each an explicit state name (no city or district names) */
const ALIASES: [RegExp, string][] = [
  [/\bjammu\s*(?:&|and)\s*kashmir\b|\bj\s*(?:&|and)\s*k\b|\bkashmir\b/i, "JK"], [/\bladakh\b/i, "LA"],
  [/\bhimachal\s*pradesh\b/i, "HP"], [/\bpunjab\b/i, "PB"], [/\bchandigarh\b/i, "CH"], [/\buttara?k?hand\b|\buttrakhand\b|\buttaranchal\b/i, "UK"],
  [/\bharyana\b/i, "HR"], [/\b(?:new\s+)?delhi\b/i, "DL"], [/\buttar\s*pradesh\b|\buttrapradesh\b|\bu\.\s?p\b\.?/i, "UP"], [/\bbihar\b/i, "BR"], [/\bsikkim\b/i, "SK"], [/\barunachal\s*pradesh\b/i, "AR"],
  [/\brajasthan\b/i, "RJ"], [/\bmadhya\s*pradesh\b|\bmadhypradesh\b/i, "MP"], [/\bchh?att?[iy]sg(?:arh|adh)\b|\bchatisgadh\b|\bchattisgarh\b/i, "CG"], [/\bjharkhand\b/i, "JH"], [/\bwest\s*bengal\b/i, "WB"],
  [/\bmeghalaya\b/i, "ML"], [/\bassam\b/i, "AS"], [/\bnagaland\b/i, "NL"], [/\bgujarat\b/i, "GJ"], [/\bmahara?s?shtra\b|\bmaharastra\b/i, "MH"], [/\btelangana\b/i, "TS"], [/\bodisha\b|\borissa\b/i, "OD"],
  [/\btripura\b/i, "TR"], [/\bmizoram\b/i, "MZ"], [/\bmanipur\b/i, "MN"], [/\bgoa\b/i, "GA"], [/\bkarnataka\b/i, "KA"], [/\bandhra\s*pradesh\b/i, "AP"], [/\blakshadweep\b/i, "LD"], [/\bkerala\b/i, "KL"],
  [/\btamil\s*nadu\b|\btamilnadu\b/i, "TN"], [/\bpuducherry\b|\bpondicherry\b/i, "PY"], [/\bandaman\b/i, "AN"]
];
const COUNTRIES = ["Kyrgyzstan", "Kenya", "Ethiopia", "South Africa", "Indonesia", "United States", "Cameroon", "Madagascar", "Uganda", "Pakistan", "Jordan", "Bangladesh", "South Sudan", "Brazil", "Ghana", "Sri Lanka", "Colombia", "Nigeria", "Oman", "Democratic Republic of the Congo", "European Union", "Afghanistan", "Nepal"];
const REGIONS = ["Middle East", "North America", "Europe"];

export interface ParsedGeography { states: string[]; panIndia: boolean; indiaUnspecified: boolean; international: string[]; unmapped: boolean }
export function parseOperatingGeography(text: string | null | undefined): ParsedGeography {
  if (!text || !String(text).trim()) return { states: [], panIndia: false, indiaUnspecified: false, international: [], unmapped: false };
  /* lines about mentors' home countries describe people, not where the organisation works */
  const t = String(text).split(/\n+/).filter(l => !/\bmentors?\b/i.test(l)).join("\n");
  const states = ALIASES.filter(([re]) => re.test(t)).map(([, c]) => c);
  /* "Sukma, Dantewada …" etc. are districts and are ignored; "Delhi NCR (Delhi, Gurgaon, Noida)" maps only to Delhi */
  const panIndia = /\bpan[\s-]*india\b|\ball\s+states\s+in\s+india\b/i.test(t);
  const international = [...COUNTRIES.filter(c => new RegExp("\\b" + c.replace(/ /g, "\\s+") + "\\b", "i").test(t)), ...(/\bDRC\b/.test(t) && !/Congo/i.test(t) ? ["Democratic Republic of the Congo"] : []),
    ...REGIONS.filter(r => new RegExp("\\b" + r.replace(/ /g, "\\s+") + "\\b", "i").test(t) && !(r === "Europe" && /European Union/i.test(t)))];
  if (/\bUSA\b|\bUnited States\b/.test(t) && !international.includes("United States")) international.push("United States");
  const uniq = [...new Set(states)];
  const indiaUnspecified = !uniq.length && !panIndia && /\bindia\b/i.test(t);
  return { states: uniq, panIndia, indiaUnspecified, international: [...new Set(international)], unmapped: !uniq.length && !panIndia && !indiaUnspecified && !international.length };
}
