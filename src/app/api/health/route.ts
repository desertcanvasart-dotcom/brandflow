import { NextResponse } from 'next/server'
import { checkSchemaVersion } from '@/lib/schema-version'
import { publisherStatus } from '@/lib/social/publisher'

/**
 * Railway's health check target.
 *
 * Returns 503 when the database is behind this build, which stops Railway
 * promoting the deployment — the previous one keeps serving. That is the
 * point: a deploy whose migration has not been applied should never take
 * traffic. It failed twice before this existed, once by hand after the fact
 * and once one check away from an outage.
 *
 * The landing page was the previous health target. It is static, so it stayed
 * green while the app was broken underneath it — a health check that cannot
 * fail is not one.
 *
 * `publisher` is information only and never fails the check: restarting the app
 * would not repair a database or platform outage. Unlike the schema result,
 * which is cached once good, its lastSuccessAt goes stale when the database
 * stops answering.
 */
export const dynamic = 'force-dynamic'

export async function GET() {
  const schema = await checkSchemaVersion()

  if (!schema.ok) {
    console.error('[health] Refusing traffic:', schema.detail)
    return NextResponse.json(
      { status: 'unhealthy', schema },
      { status: 503 },
    )
  }

  // The error text stays in the logs; this endpoint is public.
  const { running, lastRunAt, lastSuccessAt, lastError } = publisherStatus()
  return NextResponse.json({
    status: 'ok',
    schema,
    publisher: { running, lastRunAt, lastSuccessAt, failing: lastError !== null },
  })
}
