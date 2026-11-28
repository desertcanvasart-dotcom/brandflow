import { generateObject } from 'ai'
import { defaultModel } from '@/lib/ai/provider'
import {
  INTAKE_EXTRACTION_PROMPT,
  TASK_GENERATION_SYSTEM_PROMPT,
  getServiceBriefPrompt,
  getTaskGenerationUserPrompt,
} from '@/lib/ai/prompts'
import {
  getServiceBriefSchema,
  intakeExtractionSchema,
  taskGenerationResponseSchema,
  type ServiceType,
} from '@/lib/ai/intake-schemas'

/**
 * The AI steps behind the intake router, called in-process.
 *
 * These used to be /api/ai/extract-intake, /api/ai/extract-brief and
 * /api/ai/generate-tasks, which the intake router reached over HTTP through
 * NEXT_PUBLIC_APP_URL with a hand-built `sb-access-token` cookie. That is not
 * the cookie @supabase/ssr reads, so the route saw no user: in production the
 * middleware redirected the request to /login, and the router reported
 * "Failed to extract intake" / "Failed to generate brief" / "Failed to
 * generate tasks". Same failure as the Knowledge Base uploads (see
 * src/lib/knowledge-base/extract.ts).
 *
 * Callers are tRPC procedures that have already authenticated the user and
 * resolved their org.
 */

type TaskGenerationPromptArgs = Parameters<typeof getTaskGenerationUserPrompt>

/** Structured intake data from a meeting transcript. */
export async function extractIntakeFromTranscript(transcript: string) {
  const result = await generateObject({
    model: defaultModel,
    schema: intakeExtractionSchema,
    system: INTAKE_EXTRACTION_PROMPT,
    prompt: `Extract intake data from the following meeting transcript:\n\n${transcript}`,
  })
  return result.object
}

/** A service brief for one service type, from intake data. */
export async function generateServiceBrief(params: {
  intakeData: unknown
  serviceType: string
  projectContext?: unknown
}) {
  const { intakeData, serviceType, projectContext } = params
  const result = await generateObject({
    model: defaultModel,
    schema: getServiceBriefSchema(serviceType as ServiceType),
    system: getServiceBriefPrompt(serviceType),
    prompt: `Generate a service brief for "${serviceType}" based on this intake data:

${JSON.stringify(intakeData, null, 2)}

${projectContext ? `Project context:\n${JSON.stringify(projectContext, null, 2)}` : ''}`,
  })
  return result.object
}

/** A recommended task list for a brief, chosen from the org's templates. */
export async function generateTasksForBrief(params: {
  serviceType: TaskGenerationPromptArgs[0]
  briefFields: TaskGenerationPromptArgs[1]
  templates: TaskGenerationPromptArgs[2]
}) {
  const result = await generateObject({
    model: defaultModel,
    schema: taskGenerationResponseSchema,
    system: TASK_GENERATION_SYSTEM_PROMPT,
    prompt: getTaskGenerationUserPrompt(params.serviceType, params.briefFields, params.templates),
  })
  return result.object
}
