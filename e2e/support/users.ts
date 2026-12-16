import { randomUUID } from "node:crypto";

/** A username no other journey or earlier run has used. */
export function uniqueUsername(journey: string): string {
  return `e2e-${journey}-${randomUUID().slice(0, 8)}`;
}
