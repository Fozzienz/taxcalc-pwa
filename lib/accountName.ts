/** A name the person typed. Empty, or longer than 80 characters, is not kept. */
export function cleanAccountName(value: string): string | null {
  const name = value.trim().replace(/\s+/g, " ");
  if (name.length < 1 || name.length > 80) return null;
  return name;
}

export function accountNameFromMetadata(metadata: Record<string, unknown> | undefined): string {
  const full = metadata?.full_name;
  const name = metadata?.name;
  if (typeof full === "string") return cleanAccountName(full) ?? "";
  if (typeof name === "string") return cleanAccountName(name) ?? "";
  return "";
}

/** True after they saved a name, or chose Not now on the first-sign-in question. */
export function namePromptAnswered(metadata: Record<string, unknown> | undefined): boolean {
  return metadata?.name_prompt_seen === true || accountNameFromMetadata(metadata).length > 0;
}
