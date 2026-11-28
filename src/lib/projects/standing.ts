import type { SupabaseClient } from '@supabase/supabase-js'
import { nanoid } from 'nanoid'
import { slugify } from '@/lib/utils'
import type { Database } from '@/types/database'
import { provisionProject, resolveWorkflowTemplate } from './provision'

type ProjectRow = Database['public']['Tables']['projects']['Row']

/** Name of the partial unique index from migration 047. */
const ONE_STANDING_PER_BRAND = 'projects_one_standing_per_brand'

export class StandingProjectError extends Error {
  constructor(
    public readonly code: 'BRAND_NOT_FOUND' | 'CREATE_FAILED',
    message: string,
  ) {
    super(message)
  }
}

async function findStanding(
  supabase: SupabaseClient<Database>,
  orgId: string,
  brandId: string,
): Promise<ProjectRow | null> {
  const { data } = await supabase
    .from('projects')
    .select('*')
    .eq('organization_id', orgId)
    .eq('brand_id', brandId)
    .eq('is_standing', true)
    .maybeSingle<ProjectRow>()
  return data ?? null
}

/**
 * Returns the brand's standing project — its permanent home for recurring
 * content — creating it if it does not exist yet.
 *
 * Tenant boundary: `orgId` must come from the caller's session or agent key,
 * never from a request body. The brand is looked up inside that org, so a
 * brand id belonging to another organization is reported as not found rather
 * than given a project.
 *
 * Race-safe: two concurrent first calls for one brand both try to insert;
 * the partial unique index from 047 lets exactly one win, and the loser
 * re-reads the winner's row.
 *
 * `actorId` becomes `created_by` and the roster lead, so it must be a member
 * of `orgId`.
 */
export async function ensureStandingProject(
  supabase: SupabaseClient<Database>,
  params: { orgId: string; brandId: string; actorId: string },
): Promise<{ project: ProjectRow; created: boolean }> {
  const { orgId, brandId, actorId } = params

  const existing = await findStanding(supabase, orgId, brandId)
  if (existing) return { project: existing, created: false }

  const { data: brand } = await supabase
    .from('brands')
    .select('id, name, slug')
    .eq('id', brandId)
    .eq('organization_id', orgId)
    .maybeSingle<{ id: string; name: string; slug: string }>()

  if (!brand) {
    throw new StandingProjectError('BRAND_NOT_FOUND', 'Brand not found')
  }

  const template = await resolveWorkflowTemplate(supabase, orgId, 'content_ops')
  const name = `${brand.name} — Ongoing content`
  const baseSlug = slugify(`${brand.slug || brand.name}-ongoing-content`)

  // projects has UNIQUE(organization_id, slug). If someone already made an
  // ordinary project with this slug, take a suffixed one rather than fail.
  for (const slug of [baseSlug, `${baseSlug}-${nanoid(6).toLowerCase()}`]) {
    const { data: project, error } = await supabase
      .from('projects')
      .insert({
        organization_id: orgId,
        brand_id: brand.id,
        workflow_template_id: template?.id ?? null,
        type: 'content_ops',
        name,
        slug,
        description: 'Permanent home for this brand’s recurring content. Always active.',
        status: 'active',
        is_standing: true,
        created_by: actorId,
      })
      .select()
      .single<ProjectRow>()

    if (project) {
      await provisionProject(supabase, { orgId, actorId, project })
      return { project, created: true }
    }

    if (error?.code === '23505' && error.message.includes(ONE_STANDING_PER_BRAND)) {
      // Lost a race with a concurrent first call: the winner's row is there now.
      const winner = await findStanding(supabase, orgId, brandId)
      if (winner) return { project: winner, created: false }
    }

    if (error?.code !== '23505') {
      throw new StandingProjectError('CREATE_FAILED', error?.message ?? 'Failed to create standing project')
    }
    // Otherwise a slug collision: loop once more with the suffixed slug.
  }

  throw new StandingProjectError('CREATE_FAILED', 'Failed to create standing project')
}
