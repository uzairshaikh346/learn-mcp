export interface LogEvent {
  traceId: string;
  orgId?: string;
  method: string;
  path: string;
  status: number;
  durationMs: number;
}

/**
 * Emit a structured JSON log line without secrets or PII.
 */
export function logRequest(event: LogEvent): void {
  console.log(
    JSON.stringify({
      ts: new Date().toISOString(),
      ...event,
    }),
  );
}
