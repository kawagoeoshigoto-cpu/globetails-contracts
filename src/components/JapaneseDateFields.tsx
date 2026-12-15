"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  formatWarekiLabel,
  isoToSlash,
  JAPANESE_ERAS,
  parseIsoOrSlash,
  toIso,
  warekiPartsToIso,
  westernPartsToWareki,
  type JapaneseEraId,
} from "@/lib/wareki";

type CalendarMode = "seireki" | "wareki";

type Props = {
  value: string;
  onChange: (value: string) => void;
  /** Optional id prefix for a11y. */
  id?: string;
  disabled?: boolean;
  /** Compact layout for dense filter grids. */
  compact?: boolean;
};

type Draft = {
  mode: CalendarMode;
  era: JapaneseEraId;
  year: string;
  month: string;
  day: string;
};

function emptyDraft(): Draft {
  return { mode: "seireki", era: "reiwa", year: "", month: "", day: "" };
}

function draftFromValue(value: string, preferMode?: CalendarMode, preferEra?: JapaneseEraId): Draft {
  const trimmed = value.trim();
  if (!trimmed) {
    const empty = emptyDraft();
    if (preferMode) empty.mode = preferMode;
    if (preferEra) empty.era = preferEra;
    return empty;
  }
  const parts = parseIsoOrSlash(trimmed);
  if (!parts) return emptyDraft();
  const wareki = westernPartsToWareki(parts.year, parts.month, parts.day);
  const mode = preferMode ?? "seireki";
  if (mode === "wareki" && wareki) {
    return {
      mode: "wareki",
      era: wareki.era,
      year: String(wareki.year),
      month: String(parts.month),
      day: String(parts.day),
    };
  }
  return {
    mode: "seireki",
    era: wareki?.era ?? preferEra ?? "reiwa",
    year: String(parts.year),
    month: String(parts.month),
    day: String(parts.day),
  };
}

function switchMode(draft: Draft, next: CalendarMode): Draft {
  if (draft.mode === next) return draft;
  const y = Number(draft.year);
  const m = Number(draft.month);
  const d = Number(draft.day);
  const hasFull = draft.year !== "" && draft.month !== "" && draft.day !== "";

  if (next === "wareki") {
    if (hasFull && Number.isInteger(y) && Number.isInteger(m) && Number.isInteger(d)) {
      const w = westernPartsToWareki(y, m, d);
      if (w) {
        return { mode: "wareki", era: w.era, year: String(w.year), month: draft.month, day: draft.day };
      }
    }
    return { ...draft, mode: "wareki" };
  }

  // → 西暦
  if (hasFull && Number.isInteger(y) && y >= 1) {
    try {
      const iso = warekiPartsToIso(draft.era, y, m, d);
      const parts = parseIsoOrSlash(iso)!;
      return {
        mode: "seireki",
        era: draft.era,
        year: String(parts.year),
        month: String(parts.month),
        day: String(parts.day),
      };
    } catch {
      // keep year text; user can fix
    }
  }
  return { ...draft, mode: "seireki" };
}

function commitDraft(draft: Draft): { value: string; error: string | null } {
  const { year, month, day } = draft;
  if (year === "" && month === "" && day === "") {
    return { value: "", error: null };
  }
  if (year === "" || month === "" || day === "") {
    return { value: "", error: "年・月・日をすべて入力するか、すべて空にしてください" };
  }

  const yNum = Number(year);
  const mNum = Number(month);
  const dNum = Number(day);
  if (!Number.isInteger(yNum) || !Number.isInteger(mNum) || !Number.isInteger(dNum)) {
    return { value: "", error: "年・月・日は半角数字で入力してください" };
  }

  try {
    if (draft.mode === "wareki") {
      if (yNum < 1) return { value: "", error: "和暦年は1以上で入力してください" };
      const iso = warekiPartsToIso(draft.era, yNum, mNum, dNum);
      return { value: isoToSlash(iso), error: null };
    }
    const iso = toIso(yNum, mNum, dNum);
    if (!iso) return { value: "", error: `不正な日付です: ${yNum}/${mNum}/${dNum}` };
    return { value: isoToSlash(iso), error: null };
  } catch (e) {
    return { value: "", error: e instanceof Error ? e.message : "不正な日付です" };
  }
}

export function JapaneseDateFields({
  value,
  onChange,
  id,
  disabled = false,
  compact = false,
}: Props) {
  const autoId = useId();
  const baseId = id ?? autoId;
  const [draft, setDraft] = useState<Draft>(() => draftFromValue(value));
  const [error, setError] = useState<string | null>(null);
  const lastEmitted = useRef(value.trim());

  useEffect(() => {
    const incoming = value.trim();
    if (incoming === lastEmitted.current) return;
    lastEmitted.current = incoming;
    setDraft((prev) => draftFromValue(incoming, prev.mode, prev.era));
    setError(null);
  }, [value]);

  function apply(next: Draft) {
    setDraft(next);
    const { value: out, error: err } = commitDraft(next);
    setError(err);
    if (!err) {
      lastEmitted.current = out;
      onChange(out);
    }
  }

  function clear() {
    const empty = emptyDraft();
    empty.mode = draft.mode;
    empty.era = draft.era;
    setDraft(empty);
    setError(null);
    lastEmitted.current = "";
    onChange("");
  }

  const hint =
    !error && value.trim()
      ? draft.mode === "seireki"
        ? formatWarekiLabel(value)
        : value.trim()
      : null;

  const yearMax = draft.mode === "wareki" ? 99 : 2200;
  const yearPlaceholder = draft.mode === "wareki" ? "6" : "2024";

  return (
    <div className={compact ? "space-y-1" : "space-y-1.5"}>
      <div className={`flex flex-wrap items-center gap-2 ${compact ? "text-xs" : "text-sm"}`}>
        <div
          className="inline-flex rounded-md border border-[var(--gt-border)] bg-[var(--gt-green-soft)]/40 p-0.5"
          role="group"
          aria-label="暦の種類"
        >
          <ModeButton
            active={draft.mode === "seireki"}
            disabled={disabled}
            onClick={() => apply(switchMode(draft, "seireki"))}
          >
            西暦
          </ModeButton>
          <ModeButton
            active={draft.mode === "wareki"}
            disabled={disabled}
            onClick={() => apply(switchMode(draft, "wareki"))}
          >
            和暦
          </ModeButton>
        </div>

        {draft.mode === "wareki" && (
          <select
            id={`${baseId}-era`}
            className="gt-input w-auto min-w-[5.5rem] py-1.5"
            value={draft.era}
            disabled={disabled}
            onChange={(e) => apply({ ...draft, era: e.target.value as JapaneseEraId })}
            aria-label="元号"
          >
            {JAPANESE_ERAS.map((era) => (
              <option key={era.id} value={era.id}>
                {era.label}
              </option>
            ))}
          </select>
        )}

        <div className="flex flex-wrap items-center gap-1">
          <NumField
            id={`${baseId}-year`}
            label={draft.mode === "wareki" ? "和暦年" : "年"}
            value={draft.year}
            disabled={disabled}
            placeholder={yearPlaceholder}
            max={yearMax}
            widthClass={draft.mode === "wareki" ? "w-14" : "w-[4.5rem]"}
            suffix={draft.mode === "wareki" ? "年" : "年"}
            onChange={(v) => apply({ ...draft, year: v })}
          />
          <NumField
            id={`${baseId}-month`}
            label="月"
            value={draft.month}
            disabled={disabled}
            placeholder="4"
            max={12}
            widthClass="w-12"
            suffix="月"
            onChange={(v) => apply({ ...draft, month: v })}
          />
          <NumField
            id={`${baseId}-day`}
            label="日"
            value={draft.day}
            disabled={disabled}
            placeholder="1"
            max={31}
            widthClass="w-12"
            suffix="日"
            onChange={(v) => apply({ ...draft, day: v })}
          />
        </div>

        {(draft.year || draft.month || draft.day) && (
          <button
            type="button"
            className="text-xs text-[var(--gt-muted)] underline-offset-2 hover:text-[var(--gt-green-dark)] hover:underline disabled:opacity-50"
            disabled={disabled}
            onClick={clear}
          >
            クリア
          </button>
        )}
      </div>

      {error && (
        <p className="text-xs text-red-700" role="alert">
          {error}
        </p>
      )}
      {!error && hint && (
        <p className="text-xs text-[var(--gt-muted)]">
          {draft.mode === "seireki" ? `和暦: ${hint}` : `西暦: ${hint}`}
        </p>
      )}
    </div>
  );
}

function ModeButton({
  active,
  disabled,
  onClick,
  children,
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`rounded px-2.5 py-1 text-xs font-medium transition ${
        active
          ? "bg-white text-[var(--gt-green-dark)] shadow-sm"
          : "text-[var(--gt-muted)] hover:text-[var(--gt-ink)]"
      } disabled:opacity-50`}
      aria-pressed={active}
    >
      {children}
    </button>
  );
}

function NumField({
  id,
  label,
  value,
  onChange,
  disabled,
  placeholder,
  max,
  widthClass,
  suffix,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  placeholder: string;
  max: number;
  widthClass: string;
  suffix: string;
}) {
  return (
    <label className="inline-flex items-center gap-0.5" htmlFor={id}>
      <span className="sr-only">{label}</span>
      <input
        id={id}
        className={`gt-input ${widthClass} px-2 py-1.5 text-center tabular-nums`}
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        disabled={disabled}
        placeholder={placeholder}
        value={value}
        maxLength={String(max).length}
        onChange={(e) => {
          const raw = e.target.value.replace(/\D/g, "");
          onChange(raw);
        }}
        aria-label={label}
      />
      <span className="text-xs text-[var(--gt-muted)]" aria-hidden>
        {suffix}
      </span>
    </label>
  );
}
