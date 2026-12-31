import { supabaseAdmin } from '@/lib/supabase/admin'
import { createNotifications } from '@/lib/notifications/create'
import type { AgentKey } from '@/lib/agent-auth'
import type { BatchResult } from './content'

/**
 * Tells every active manager and admin of the key's org that a batch is
 * waiting in In Review. Delivery per person follows their own preferences
 * (in-app, push, Slack, email or digest) through createNotifications.
 *
 * actorId is the agent, not the key's creator: createNotification skips the
 * actor, and the admin who created the key is usually the owner who most
 * needs to hear that a batch has landed. actorId is only ever compared, so a
 * non-user value is safe here.
 *
 * Never throws: a batch that saved must not be reported as failed because a
 * notification could not be sent.
 */
export async function notifyContentBatch(key: AgentKey, batch: BatchResult): Promise<void> {
  try {
    const { data: members, error } = await supabaseAdmin
      .from('organization_members')
      .select('user_id')
      .eq('organization_id', key.orgId)
      .eq('is_active', true)
      .in('role', ['manager', 'admin'])
    if (error) throw error

    const recipientUserIds = (members ?? []).map((m) => m.user_id)
    if (recipientUserIds.length === 0) return

    const n = batch.items.length
    await createNotifications({
      supabase: supabaseAdmin,
      orgId: key.orgId,
      recipientUserIds,
      actorId: `agent-key:${key.keyId}`,
      type: 'content_batch_created',
      title: `New content batch: ${batch.batchLabel}`,
      body: `${n} ${n === 1 ? 'item' : 'items'} for ${batch.brandName} ${n === 1 ? 'is' : 'are'} waiting in In Review`,
      link: `/queue?brand=${batch.brandId}&status=in_review`,
      metadata: {
        batchLabel: batch.batchLabel,
        brandId: batch.brandId,
        brandName: batch.brandName,
        projectId: batch.projectId,
        itemCount: n,
        agentKeyId: key.keyId,
      },
    })
  } catch (err) {
    console.error('[agent-api] batch notification failed:', err)
  }
}
