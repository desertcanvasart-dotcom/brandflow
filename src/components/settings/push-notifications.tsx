'use client'

import { BellRing } from 'lucide-react'
import { toast } from 'sonner'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { usePushSubscription } from '@/hooks/use-push-subscription'

/**
 * Turns push on for this browser.
 *
 * The per-type Push column in Notification Preferences only records that you
 * want push for that event — it cannot deliver anything until the browser
 * itself is subscribed, which needs a permission prompt and a service worker
 * registration. This is where that happens, and it is deliberately a manual
 * toggle: asking for notification permission on page load gets denied and,
 * in some browsers, permanently blocked.
 */
export function PushNotifications() {
  const { isSupported, isSubscribed, isLoading, permission, subscribe, unsubscribe } =
    usePushSubscription()

  async function handleToggle(next: boolean) {
    if (next) {
      const ok = await subscribe()
      toast[ok ? 'success' : 'error'](
        ok
          ? 'Push notifications enabled on this browser'
          : permission === 'denied'
            ? 'Your browser is blocking notifications for this site'
            : 'Could not enable push notifications',
      )
      return
    }

    const ok = await unsubscribe()
    toast[ok ? 'success' : 'error'](
      ok ? 'Push notifications disabled on this browser' : 'Could not disable push notifications',
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <BellRing className="h-4 w-4" />
          Push notifications
        </CardTitle>
        <CardDescription>
          Push has to be enabled separately on every browser and device you use.
          Until you turn it on here, the Push column in Notification Preferences
          has nothing to deliver to.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!isSupported ? (
          <p className="text-sm text-muted-foreground">
            This browser does not support push notifications, or the app is not
            configured for them.
          </p>
        ) : permission === 'denied' ? (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              This site is blocked from sending notifications. Allow them in your
              browser&apos;s site settings, then reload this page.
            </p>
            <Button variant="outline" size="sm" disabled>
              Blocked by browser
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-4">
            <Label htmlFor="push-toggle" className="font-normal">
              {isSubscribed
                ? 'This browser is receiving push notifications'
                : 'Enable push notifications on this browser'}
            </Label>
            <Switch
              id="push-toggle"
              checked={isSubscribed}
              disabled={isLoading}
              onCheckedChange={handleToggle}
            />
          </div>
        )}
      </CardContent>
    </Card>
  )
}
