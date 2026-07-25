import { supabaseAdmin } from '@/lib/supabase/admin'
import type { Database } from '@/types/database'

export async function trackEvent(
  notificationId: string,
  channel: string,
  event: string,
  metadata?: Record<string, unknown>
): Promise<void> {
  try {
    await supabaseAdmin.from('notification_events').insert({
      notification_id: notificationId,
      channel,
      event,
      metadata: (metadata ?? {}) as Database['public']['Tables']['notification_events']['Insert']['metadata'],
    })
  } catch (error) {
    console.error('[notification-analytics] Failed to track event:', error)
  }
}
