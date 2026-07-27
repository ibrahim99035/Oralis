type LovableErrorOptions = {
  mechanism?: "manual" | "onerror" | "unhandledrejection" | "react_error_boundary";
  handled?: boolean;
  severity?: "error" | "warning" | "info";
};

type LovableEvents = {
  captureException?: (
    error: unknown,
    context?: Record<string, unknown>,
    options?: LovableErrorOptions,
  ) => void;
};

declare global {
  interface Window {
    __lovableEvents?: LovableEvents;
  }
}

const PHI_KEYS = new Set([
  "full_name",
  "name",
  "dob",
  "phone",
  "medical_alerts",
  "notes",
  "chief_complaint",
  "content",
  "attachments",
  "insurance_member_id",
  "insurance_provider",
  "insurance_group_number",
  "probing_depths",
]);

/**
 * Scrubs PHI data fields recursively from error context objects prior to external dispatch.
 */
export function scrubPHIFromContext(obj: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (PHI_KEYS.has(key.toLowerCase())) {
      clean[key] = "[REDACTED_PHI]";
    } else if (value && typeof value === "object" && !Array.isArray(value)) {
      clean[key] = scrubPHIFromContext(value as Record<string, unknown>);
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

export function reportLovableError(error: unknown, context: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;

  const sanitizedContext = scrubPHIFromContext({
    source: "react_error_boundary",
    route: window.location.pathname,
    ...context,
  });

  window.__lovableEvents?.captureException?.(
    error,
    sanitizedContext,
    {
      mechanism: "react_error_boundary",
      handled: false,
      severity: "error",
    },
  );
}
