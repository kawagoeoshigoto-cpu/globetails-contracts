/** Japanese era (和暦) helpers for practical business date entry. */

export type JapaneseEraId = "meiji" | "taisho" | "showa" | "heisei" | "reiwa";

export type JapaneseEra = {
  id: JapaneseEraId;
  label: string;
  short: string;
  /** First day of the era as YYYY-MM-DD (inclusive). */
  start: string;
  /** Last day of the era as YYYY-MM-DD (inclusive). null = ongoing. */
  end: string | null;
  /** westernYear = eraYear + offset (元年 = offset + 1). */
  offset: number;
};

export const JAPANESE_ERAS: readonly JapaneseEra[] = [
  { id: "reiwa", label: "令和", short: "R", start: "2019-05-01", end: null, offset: 2018 },
  { id: "heisei", label: "平成", short: "H", start: "1989-01-08", end: "2019-04-30", offset: 1988 },
  { id: "showa", label: "昭和", short: "S", start: "1926-12-25", end: "1989-01-07", offset: 1925 },
  { id: "taisho", label: "大正", short: "T", start: "1912-07-30", end: "1926-12-24", offset: 1911 },
  { id: "meiji", label: "明治", short: "M", start: "1868-01-25", end: "1912-07-29", offset: 1867 },
] as const;

const ERA_BY_ID = Object.fromEntries(JAPANESE_ERAS.map((e) => [e.id, e])) as Record<
  JapaneseEraId,
  JapaneseEra
>;

const LABEL_TO_ERA = new Map<string, JapaneseEra>([
  ...JAPANESE_ERAS.flatMap((e) => [
    [e.label, e] as const,
    [e.short, e] as const,
    [e.short.toLowerCase(), e] as const,
  ]),
]);

export function getEra(id: JapaneseEraId): JapaneseEra {
  return ERA_BY_ID[id];
}

export function warekiYearToWestern(eraId: JapaneseEraId, eraYear: number): number {
  if (!Number.isInteger(eraYear) || eraYear < 1) {
    throw new Error(`和暦年が不正です: ${eraYear}`);
  }
  return eraYear + ERA_BY_ID[eraId].offset;
}

export function westernPartsToWareki(
  y: number,
  m: number,
  d: number,
): { era: JapaneseEraId; year: number } | null {
  const iso = toIso(y, m, d);
  if (!iso) return null;
  for (const era of JAPANESE_ERAS) {
    if (iso >= era.start && (era.end == null || iso <= era.end)) {
      return { era: era.id, year: y - era.offset };
    }
  }
  return null;
}

/** Build YYYY-MM-DD if the calendar date is valid; otherwise null. */
export function toIso(y: number, m: number, d: number): string | null {
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return null;
  if (y < 1868 || y > 2200) return null;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return null;
  }
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function isoToSlash(iso: string): string {
  return iso.replace(/-/g, "/");
}

export function slashToIso(slash: string): string {
  return slash.replace(/\//g, "-");
}

export type DateParts = { year: number; month: number; day: number };

export function parseIsoOrSlash(input: string): DateParts | null {
  const normalized = input.trim().replace(/\//g, "-");
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(normalized);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (!toIso(y, mo, d)) return null;
  return { year: y, month: mo, day: d };
}

/**
 * Parse practical Japanese date strings into YYYY-MM-DD.
 * Supports e.g. 令和6年4月1日, R6.4.1, H31/4/30, 平成31年4月1日.
 */
export function parseWarekiDateString(input: string): string | null {
  const trimmed = input.trim().replace(/\s+/g, "");
  if (!trimmed) return null;

  // 令和6年4月1日 / 平成31年4月1日 / 昭和64年1月7日
  const kanji = /^(明治|大正|昭和|平成|令和)(\d{1,2}|元)年(?:(\d{1,2})月(?:(\d{1,2})日)?)?$/.exec(
    trimmed,
  );
  if (kanji) {
    const era = LABEL_TO_ERA.get(kanji[1]);
    if (!era) return null;
    const eraYear = kanji[2] === "元" ? 1 : Number(kanji[2]);
    const month = kanji[3] != null ? Number(kanji[3]) : null;
    const day = kanji[4] != null ? Number(kanji[4]) : null;
    if (month == null || day == null) {
      throw new Error(`年月日を指定してください: ${input}`);
    }
    return warekiPartsToIso(era.id, eraYear, month, day, input);
  }

  // R6.4.1 / H31/4/30 / S64-1-7 / r6.4.1
  const abbr = /^([MmTtSsHhRr])(\d{1,2})[./\-](\d{1,2})[./\-](\d{1,2})$/.exec(trimmed);
  if (abbr) {
    const era = LABEL_TO_ERA.get(abbr[1].toUpperCase());
    if (!era) return null;
    return warekiPartsToIso(era.id, Number(abbr[2]), Number(abbr[3]), Number(abbr[4]), input);
  }

  return null;
}

export function warekiPartsToIso(
  eraId: JapaneseEraId,
  eraYear: number,
  month: number,
  day: number,
  labelForError?: string,
): string {
  const western = warekiYearToWestern(eraId, eraYear);
  const iso = toIso(western, month, day);
  if (!iso) {
    throw new Error(`不正な日付です: ${labelForError ?? `${ERA_BY_ID[eraId].label}${eraYear}年${month}月${day}日`}`);
  }
  const era = ERA_BY_ID[eraId];
  if (iso < era.start || (era.end != null && iso > era.end)) {
    throw new Error(
      `${era.label}の期間外です（${era.start.replace(/-/g, "/")}〜${era.end ? era.end.replace(/-/g, "/") : "現在"}）: ${labelForError ?? iso}`,
    );
  }
  return iso;
}

export function formatWarekiLabel(isoOrSlash: string): string | null {
  const parts = parseIsoOrSlash(isoOrSlash);
  if (!parts) return null;
  const w = westernPartsToWareki(parts.year, parts.month, parts.day);
  if (!w) return null;
  const era = ERA_BY_ID[w.era];
  const yearLabel = w.year === 1 ? "元" : String(w.year);
  return `${era.label}${yearLabel}年${parts.month}月${parts.day}日`;
}
