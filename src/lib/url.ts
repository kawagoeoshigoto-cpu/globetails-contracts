/** Validate electronic storage URL: https only. Returns normalized href or throws. */
export function validateHttpsUrl(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("保存先URLの形式が不正です");
  }
  if (parsed.protocol !== "https:") {
    throw new Error("保存先URLは https:// で始まる必要があります");
  }
  if (parsed.username || parsed.password) {
    throw new Error("認証情報を含むURLは使用できません");
  }
  return parsed.href;
}

/** Host label for phishing-resistant display next to external links. */
export function httpsHostname(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:") return null;
    return u.hostname;
  } catch {
    return null;
  }
}
