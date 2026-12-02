import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import type { Json } from "@/types/database.types";

/**
 * Append an audit_logs row for a privileged action. Best effort by design: an audit
 * write failing must never block or roll back the action itself, but it is logged
 * loudly so it shows up in runtime logs. Never put personal data in `metadata`.
 */
export async function writeAudit(entry: {
  actorId: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, Json | undefined>;
}): Promise<void> {
  try {
    const admin = createServiceRoleClient();
    const { error } = await admin.from("audit_logs").insert({
      actor_id: entry.actorId,
      action: entry.action,
      entity_type: entry.entityType,
      entity_id: entry.entityId ?? null,
      metadata: (entry.metadata ?? {}) as Json,
    });
    if (error) console.error("audit write failed", { action: entry.action, code: error.code });
  } catch (e) {
    console.error("audit write threw", { action: entry.action, message: e instanceof Error ? e.message : "?" });
  }
}
