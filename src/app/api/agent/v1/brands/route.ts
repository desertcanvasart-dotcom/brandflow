import { supabaseAdmin } from '@/lib/supabase/admin'
import { withAgentKey } from '@/lib/agent-api/http'

/**
 * GET /api/agent/v1/brands — scope brand:read
 *
 * The key's org's active brands, with their connected social platforms.
 * Connection rows hold OAuth tokens, so only the platform and its active
 * flag are selected — never token columns.
 */
export const GET = withAgentKey(['brand:read'], async (_req, key) => {
  const { data: brands, error } = await supabaseAdmin
    .from('brands')
    .select('id, name, slug, description, website_url, platforms, colors, fonts, guidelines')
    .eq('organization_id', key.orgId)
    .eq('is_active', true)
    .order('name')
  if (error) throw error

  const brandIds = (brands ?? []).map((b) => b.id)
  const { data: connections } = brandIds.length
    ? await supabaseAdmin
        .from('social_connections')
        .select('brand_id, platform, is_active, platform_page_name')
        .eq('organization_id', key.orgId)
        .in('brand_id', brandIds)
    : { data: [] }

  return Response.json({
    brands: (brands ?? []).map((b) => ({
      id: b.id,
      name: b.name,
      slug: b.slug,
      description: b.description,
      websiteUrl: b.website_url,
      platforms: b.platforms ?? [],
      colors: b.colors,
      fonts: b.fonts,
      guidelines: b.guidelines,
      socialConnections: (connections ?? [])
        .filter((c) => c.brand_id === b.id)
        .map((c) => ({ platform: c.platform, active: c.is_active, pageName: c.platform_page_name })),
    })),
  })
})
