import { getStore } from "../data";

export interface Actor { id: string; display_name: string }

export async function audit(actor: Actor, action: string, entity: string, entityId: string | null, before: unknown, after: unknown, competitionId: string | null) {
  await getStore().insert("audit_log", [{
    id: crypto.randomUUID(),
    competition_id: competitionId,
    actor_id: actor.id,
    actor_name: actor.display_name,
    action,
    entity,
    entity_id: entityId,
    before: before ?? null,
    after: after ?? null,
    at: new Date().toISOString(),
  }]);
}
