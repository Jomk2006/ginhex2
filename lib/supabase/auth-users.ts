import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";

/**
 * auth.admin.listUsers returns one page (max 1000). Walk every page so email lookups
 * stay correct once the platform has more than 1000 accounts. Returns id -> lowercase email.
 */
export async function getAuthEmailMap(
  serviceRole: SupabaseClient<Database>,
  { maxPages = 50 }: { maxPages?: number } = {}
): Promise<Map<string, string>> {
  const perPage = 1000;
  const map = new Map<string, string>();
  for (let page = 1; page <= maxPages; page++) {
    const { data, error } = await serviceRole.auth.admin.listUsers({ page, perPage });
    if (error || !data) break;
    for (const u of data.users) map.set(u.id, (u.email ?? "").toLowerCase());
    if (data.users.length < perPage) break;
  }
  return map;
}
