/**
 * Rajkot-specific stop nicknames, common local spellings, and bounded typo matching.
 * Pure module with zero dependencies.
 */

const SPELLING_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\b150\s*ft\b/g, "150 feet"],
  [/\bft\b/g, "feet"],
  [/\b50\s*ft\b/g, "50 feet"],
  [/\b80\s*ft\b/g, "80 feet"],
  [/\bkalawad\b/g, "kalavad"],
  [/\bkuwadwa\b/g, "kuvadava"],
  [/\bkuwadwagam\b/g, "kuvadava gam"],
  [/\bwankaner\b/g, "vakaner"],
  [/\bvankaner\b/g, "vakaner"],
  [/\bmavdi\b/g, "mavadi"],
  [/\bkotharia\b/g, "kothariya"],
  [/\bsorthiya\b/g, "sorathiya"],
  [/\bsorthiyavadi\b/g, "sorathiyawadi"],
  [/\bsorathiyavadi\b/g, "sorathiyawadi"],
  [/\bchawk\b/g, "chowk"],
  [/\bchok\b/g, "chowk"],
  [/\bchokdi\b/g, "chowkdi"],
  [/\bchoki\b/g, "chowki"],
  [/\bgaam\b/g, "gam"],
  [/\bvillage\b/g, "gam"],
  [/\bbaug\b/g, "bag"],
  [/\bbaag\b/g, "bag"],
  [/\bcollage\b/g, "college"],
  [/\bsocity\b/g, "society"],
  [/\bsoci\b/g, "society"],
  [/\bsoc\b/g, "society"],
  [/\brecidency\b/g, "residency"],
  [/\bresi\b/g, "residency"],
  [/\bhights\b/g, "heights"],
  [/\baaji\b/g, "aji"],
  [/\bshital\b/g, "sheetal"],
  [/\bsheetla\b/g, "shitla"],
  [/\bshitalamatajitemple\b/g, "shitla mata temple"],
  [/\bdindayal\b/g, "deendayal"],
  [/\bdindayaal\b/g, "deendayal"],
  [/\bjubilee\b/g, "jubeli"],
  [/\bjuble\b/g, "jubeli"],
  [/\bchrist\b/g, "criste"],
  [/\bsunshine\b/g, "sunsine"],
  [/\bsatellite\b/g, "settelite"],
  [/\bsatelite\b/g, "settelite"],
  [/\bkhanderi\b/g, "khadheri"],
  [/\bmeghani\b/g, "medhani"],
  [/\bzaverchand\b/g, "zawerchand"],
  [/\bbapasitaram\b/g, "bapa sitaram"],
  [/\bramdevpir\b/g, "ramdev pir"],
  [/\bramadevpir\b/g, "ramdev pir"],
  [/\bramadev\b/g, "ramdev"],
  [/\baavas\b/g, "awas"],
  [/\baavash\b/g, "awas"],
  [/\bavash\b/g, "awas"],
  [/\bshavarkar\b/g, "savarkar"],
  [/\bchodhari\b/g, "chaudhari"],
  [/\baims\b/g, "aiims"],
  [/\bquater\b/g, "quarter"],
  [/\bmandir\b/g, "temple"],
  [/\bfullchhab\b/g, "phulchhab"],
  [/\bfulchhab\b/g, "phulchhab"],
  [/\bhosp\b/g, "hospital"],
  [/\brly\b/g, "railway"],
  [/\bstn\b/g, "station"],
  [/\buni\b/g, "university"],
  [/\buniv\b/g, "university"],
  [/\bmorby\b/g, "morbi"],
  [/\bcrosing\b/g, "crossing"],
  [/\baproch\b/g, "approach"],
  [/\bajidam\b/g, "aji dam"],
  [/\bg\s+i\s+d\s+c\b/g, "gidc"],
  [/\bs\s+t\b/g, "st"],
  [/\br\s+t\s+o\b/g, "rto"],
  [/\bk\s+k\s+v\b/g, "kkv"],
  [/\bp\s+d\s+m\b/g, "pdm"],
  [/\bbhavan\b/g, "bhavan"],
  [/\bvavdi\b/g, "vavdee"],
  [/\bgujrat\b/g, "gujarat"],
  [/\bsastrinagar\b/g, "shastri nagar"],
  [/\bshashtri\b/g, "shastri"],
  [/\bparapipaliya\b/g, "para pipaliya"],
  [/\bkrushn\b/g, "krishna"],
  [/\bkrushna\b/g, "krishna"],
  [/\bshri\b/g, "shree"],
  [/\bphulvadi\b/g, "fulwadi"],
  [/\bfulvadi\b/g, "fulwadi"],
  [/\bmauva\b/g, "mava"],
  [/\braiyagam\b/g, "raiya gam"],
  [/\bmavadigam\b/g, "mavadi gam"],
  [/\bkothariyagam\b/g, "kothariya gam"],
];

/**
 * Fold common Gujarati/English transliteration spelling variants so riders find
 * the official GTFS stop even when spelling differs (e.g. "kalawad", "150 ft", "uni").
 */
export function foldSpelling(normalized: string): string {
  if (!normalized) return "";
  let s = normalized;
  for (const [pattern, replacement] of SPELLING_REPLACEMENTS) {
    s = s.replace(pattern, replacement);
  }
  return s.replace(/\s+/g, " ").trim();
}

interface AliasRule {
  /** Substring(s) matched against the stop's normalized name. */
  stopSubstrings: string[];
  /** Extra nickname/shortcut tokens attached to matching stops. */
  aliases: string[];
}

const STOP_ALIAS_RULES: AliasRule[] = [
  { stopSubstrings: ["s t bus stand"], aliases: ["bus stand", "st", "st stand", "st bus", "central bus stand", "gsrtc"] },
  { stopSubstrings: ["junction railway station"], aliases: ["railway", "railway station", "station", "junction", "train", "train station", "rly"] },
  { stopSubstrings: ["saurashtra university"], aliases: ["uni", "university", "sau uni", "su"] },
  { stopSubstrings: ["atmiya university"], aliases: ["uni", "atmiya", "central school"] },
  { stopSubstrings: ["r k university"], aliases: ["uni", "rku", "rk university"] },
  { stopSubstrings: ["trikon baug"], aliases: ["tb", "trikon", "trikon bag", "trikonbaug"] },
  { stopSubstrings: ["aiims hospital"], aliases: ["aiims", "aims", "ems"] },
  { stopSubstrings: ["pandit dindayaal civil hospital"], aliases: ["civil", "civil hospital", "pdu", "pdu hospital", "sarkari hospital"] },
  { stopSubstrings: ["150 feet"], aliases: ["150 ft", "150ft", "ring road", "150 ring road"] },
  { stopSubstrings: ["kalawad road", "kalavad road"], aliases: ["kalawad", "kalavad"] },
  { stopSubstrings: ["gondal chowk"], aliases: ["gondal", "gondal chokdi", "gondal chowkdi"] },
  { stopSubstrings: ["bhomeshwer crossing airport"], aliases: ["airport", "old airport"] },
  { stopSubstrings: ["khanderi cricket stadium"], aliases: ["stadium", "cricket", "cricket stadium", "sca", "niranjan shah"] },
  { stopSubstrings: ["khadherigam cross road"], aliases: ["khanderi", "stadium"] },
  { stopSubstrings: ["district and sessions court"], aliases: ["court", "sessions court", "district court"] },
  { stopSubstrings: ["bahumadi bhavan"], aliases: ["bahumali", "bahumadi", "collector"] },
  { stopSubstrings: ["g t sheth hospital collector office"], aliases: ["collector", "collector office", "gt sheth"] },
  { stopSubstrings: ["swaminarayan temple mahila college"], aliases: ["mahila", "mahila college"] },
  { stopSubstrings: ["indubai mahasatiji chowk kotecha chowk"], aliases: ["kotecha", "kotecha chowk", "indubai"] },
  { stopSubstrings: ["government engineering college"], aliases: ["gec", "gec rajkot"] },
  { stopSubstrings: ["government polytechnic"], aliases: ["gp", "polytechnic"] },
  { stopSubstrings: ["dharmendrasinhji college"], aliases: ["dh college", "dh", "dharmendrasinhji"] },
  { stopSubstrings: ["marwadi college"], aliases: ["marwadi", "mu", "marwadi university"] },
  { stopSubstrings: ["v v p engineering college"], aliases: ["vvp", "vvp college"] },
  { stopSubstrings: ["criste collage"], aliases: ["christ", "christ college"] },
  { stopSubstrings: ["kanta stri vikas gruh"], aliases: ["kanta stri", "ksv"] },
  { stopSubstrings: ["lakheshwar society r t o office"], aliases: ["rto", "rto office"] },
  { stopSubstrings: ["rto khokhadadad"], aliases: ["rto", "khokhadadad rto"] },
  { stopSubstrings: ["marketing yard"], aliases: ["yard", "apmc", "market yard"] },
  { stopSubstrings: ["bedi marketing yard"], aliases: ["yard", "bedi yard", "apmc"] },
  { stopSubstrings: ["popatpara central jail"], aliases: ["jail", "central jail"] },
  { stopSubstrings: ["regional science centre"], aliases: ["science", "science center", "science museum"] },
  { stopSubstrings: ["kkv chowk", "k k v hall"], aliases: ["kkv", "kkv hall", "kkv circle"] },
  { stopSubstrings: ["indira circle"], aliases: ["indira", "indira chowk"] },
  { stopSubstrings: ["jubeli baug"], aliases: ["jubilee", "jubilee garden", "jubeli"] },
  { stopSubstrings: ["ajidam"], aliases: ["aji dam", "ajidam"] },
  { stopSubstrings: ["greenland chowk"], aliases: ["greenland", "green land"] },
  { stopSubstrings: ["madhapar chowk"], aliases: ["madhapar", "madhapar circle"] },
  { stopSubstrings: ["atal sarovar"], aliases: ["atal", "atal lake"] },
  { stopSubstrings: ["jamtower chowk"], aliases: ["jam tower", "jamtower"] },
  { stopSubstrings: ["shapar veraval"], aliases: ["shapar", "veraval", "shapar gidc"] },
  { stopSubstrings: ["metoda gam", "metoda crossing"], aliases: ["metoda", "metoda gidc"] },
  { stopSubstrings: ["bapa sitaram chowk", "bapasitaram chowk"], aliases: ["bapa sitaram", "bapasitaram"] },
  { stopSubstrings: ["grand central mall"], aliases: ["mall", "central mall"] },
  { stopSubstrings: ["crystal mall"], aliases: ["mall", "crystal"] },
  { stopSubstrings: ["raiya chowk"], aliases: ["raiya", "raiya circle"] },
  { stopSubstrings: ["nana mava"], aliases: ["nana mava", "nanamava", "nana mauva"] },
  { stopSubstrings: ["mavdi chowk", "mavdi chokdi"], aliases: ["mavdi", "mavadi", "mavdi circle"] },
  { stopSubstrings: ["limda chowk"], aliases: ["limda", "limbda"] },
  { stopSubstrings: ["fullchhab chowk"], aliases: ["phulchhab", "fulchhab", "fulchab"] },
  { stopSubstrings: ["bhaktinagar station"], aliases: ["bhaktinagar railway", "bhakti nagar station"] },
  { stopSubstrings: ["bhaktinagar circle"], aliases: ["bhaktinagar", "bhakti nagar"] },
  { stopSubstrings: ["west zone office rmc"], aliases: ["rmc west", "rmc office"] },
  { stopSubstrings: ["rmc east zone office"], aliases: ["rmc east", "rmc office"] },
];

/** Build normalized nickname/alias list for a stop's normalized GTFS name. */
export function buildStopAliases(norm: string): string[] {
  const result = new Set<string>();
  for (const rule of STOP_ALIAS_RULES) {
    if (rule.stopSubstrings.some((sub) => sub.length >= 3 && norm.includes(sub))) {
      for (const alias of rule.aliases) {
        result.add(alias);
      }
    }
  }
  return Array.from(result);
}

/**
 * Bounded Damerau-Levenshtein distance (returns maxDist + 1 if exceeded).
 * Used as a lowest-rank typo fallback for queries length >= 4.
 */
export function withinEditDistance(a: string, b: string, maxDist: number): boolean {
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > maxDist) return false;
  if (a === b) return true;

  const prev2 = new Array<number>(lb + 1).fill(0);
  const prev = new Array<number>(lb + 1);
  const curr = new Array<number>(lb + 1);
  for (let j = 0; j <= lb; j++) prev[j] = j;

  for (let i = 1; i <= la; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, prev2[j - 2] + 1);
      }
      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return false;
    for (let j = 0; j <= lb; j++) {
      prev2[j] = prev[j];
      prev[j] = curr[j];
    }
  }
  return prev[lb] <= maxDist;
}

/**
 * Check whether every query word fuzzy-matches some word in the target text.
 * Only activates for single/multi-word Latin queries with tokens length >= 4.
 */
export function matchesFuzzyTokens(queryNorm: string, targetTokens: string[]): boolean {
  const qTokens = queryNorm.split(" ").filter((t) => t.length >= 4);
  if (qTokens.length === 0) return false;
  return qTokens.every((qt) => {
    const maxDist = qt.length >= 7 ? 2 : 1;
    return targetTokens.some((tt) => {
      if (tt.startsWith(qt)) return true;
      if (tt.length < 3) return false;
      // Compare against full token or same-length prefix for compound words
      if (withinEditDistance(qt, tt, maxDist)) return true;
      if (tt.length > qt.length + 1 && withinEditDistance(qt, tt.slice(0, qt.length), 1)) {
        return true;
      }
      return false;
    });
  });
}
