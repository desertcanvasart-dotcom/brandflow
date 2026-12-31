'use client'

import { useState } from 'react'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { trpc } from '@/trpc/client'
import { ContentDrafter } from './content-drafter'
import { BrandContextBanner } from './brand-context-banner'
import { readToneProfile } from '@/lib/brand/tone-profile'

/**
 * Brand-aware wrapper around ContentDrafter.
 *
 * ContentDrafter takes brand guidelines and voice as props, but the /ai
 * workspace mounts prop-less components — which is why it was built and
 * never mounted. This supplies the context the same way the other tools
 * do: pick a brand, read its guidelines and tone profile, pass them down.
 */
export function ContentDrafterTool() {
  const [brandId, setBrandId] = useState('')

  const { data: brands } = trpc.brand.list.useQuery()
  const { data: brand } = trpc.brand.getById.useQuery(
    { id: brandId },
    { enabled: !!brandId },
  )
  const { data: strategy } = trpc.brandStrategy.getByBrand.useQuery(
    { brandId },
    { enabled: !!brandId },
  )

  // The drafter takes free text, so flatten whatever the brand actually
  // has rather than imposing a shape on it.
  const guidelines = brand
    ? [
        brand.description,
        typeof brand.guidelines === 'string'
          ? brand.guidelines
          : brand.guidelines && Object.keys(brand.guidelines).length
            ? JSON.stringify(brand.guidelines)
            : null,
      ]
        .filter(Boolean)
        .join('\n\n')
    : undefined

  const first = readToneProfile(strategy?.tone_profiles)
  const voice = first
    ? [
        first.voice && `Voice: ${first.voice}`,
        first.tone && `Tone: ${first.tone}`,
        first.doList.length && `Do: ${first.doList.join(', ')}`,
        first.dontList.length && `Don't: ${first.dontList.join(', ')}`,
        first.localeRules.trim() && `Language & locale: ${first.localeRules.trim()}`,
      ]
        .filter(Boolean)
        .join('\n')
    : undefined

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>Brand</Label>
        <Select value={brandId} onValueChange={setBrandId}>
          <SelectTrigger className="w-full sm:w-72">
            <SelectValue placeholder="Choose a brand for context" />
          </SelectTrigger>
          <SelectContent>
            {(brands ?? []).map((b: { id: string; name: string }) => (
              <SelectItem key={b.id} value={b.id}>
                {b.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {brandId && <BrandContextBanner brandId={brandId} />}

      <ContentDrafter brandGuidelines={guidelines} brandVoice={voice} />
    </div>
  )
}
