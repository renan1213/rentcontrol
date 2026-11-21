type SupabaseErrorFields = {
  message: string;
  code?: string | null;
  details?: string | null;
  hint?: string | null;
};

type SupabaseErrorCause =
  | "not_authenticated"
  | "insufficient_permission"
  | "row_level_security"
  | "record_not_found"
  | "invalid_foreign_key"
  | "missing_column"
  | "invalid_type"
  | "configuration"
  | "connection_failure"
  | "unknown";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readText(fields: Record<string, unknown>, key: "code" | "details" | "hint"): string | null {
  const value = fields[key];
  return typeof value === "string" ? value : null;
}

function normalizeError(error: unknown): SupabaseErrorFields {
  const fields = isRecord(error) ? error : {};
  const message = fields.message;
  return {
    message: typeof message === "string" ? message : String(error),
    code: readText(fields, "code"),
    details: readText(fields, "details"),
    hint: readText(fields, "hint"),
  };
}

function includesAny(text: string, patterns: readonly string[]): boolean {
  return patterns.some((pattern) => text.includes(pattern));
}

function classifyError(error: SupabaseErrorFields): SupabaseErrorCause {
  const code = (error.code ?? "").trim();
  const text = [error.message, error.details, error.hint]
    .filter((field): field is string => typeof field === "string")
    .join(" ")
    .toLowerCase();

  if (
    includesAny(text, [
      "missing supabase environment variables",
      "supabaseurl is required",
      "supabasekey is required",
    ])
  ) {
    return "configuration";
  }
  if (
    includesAny(text, ["fetch failed", "failed to fetch", "econnrefused", "enotfound"]) ||
    code === "PGRST000"
  ) {
    return "connection_failure";
  }
  if (
    includesAny(text, [
      "auth session missing",
      "not authenticated",
      "invalid jwt",
      "jwt expired",
      "jwt malformed",
    ]) ||
    code === "PGRST301"
  ) {
    return "not_authenticated";
  }
  if (code === "42501" && includesAny(text, ["permission denied"])) {
    return "insufficient_permission";
  }
  if (code === "42501" && includesAny(text, ["row-level security"])) {
    return "row_level_security";
  }
  if (code === "PGRST116") {
    return "record_not_found";
  }
  if (code === "23503") {
    return "invalid_foreign_key";
  }
  if (code === "42703") {
    return "missing_column";
  }
  if (code === "22P02" || code === "42804") {
    return "invalid_type";
  }
  return "unknown";
}

/**
 * Server-only Supabase failure recorder: classifies the cause and logs only the
 * PostgREST diagnostic fields. Callers keep returning their public error message.
 */
export function logSupabaseError(operation: string, error: unknown): void {
  const fields = normalizeError(error);
  console.error("supabase: falha em operação", {
    operation,
    cause: classifyError(fields),
    message: fields.message,
    code: fields.code,
    details: fields.details,
    hint: fields.hint,
  });
}
