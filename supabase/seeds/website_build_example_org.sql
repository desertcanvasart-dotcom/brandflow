-- ============================================================
-- seeds/website_build_example_org.sql
--
-- One tenant's website-build methodology: an org-owned workflow
-- template plus its phase checklists. Split out of migration 031,
-- which now carries only the schema.
--
-- THIS IS NOT A MIGRATION. It is deliberately outside
-- supabase/migrations/ so that `supabase db push` and
-- `supabase start` never run it: it needs a target organization,
-- and there is no correct default. Applying it globally would
-- push one customer's process onto every tenant.
--
-- Onboarding a NEW tenant means running this file again with THAT
-- tenant's slug and their own stages/checklists — copy the data,
-- never rename the machinery (phase_task_templates and
-- seed_phase_tasks are generic and live in 031).
--
-- RUN IT LIKE THIS — the slug is required and never defaulted:
--
--   psql "$DATABASE_URL" \
--        -v org_slug='sarahdigs' \
--        -f supabase/seeds/website_build_example_org.sql
--
-- It RAISES if the slug is missing or unknown rather than falling
-- back to the shared system default. Re-running for the same org
-- is safe: it clears only that org's rows first.
-- ============================================================

\set ON_ERROR_STOP on

-- Default the variable to empty if the operator forgot -v org_slug,
-- so we can raise a friendly error instead of a psql parse failure.
\if :{?org_slug}
\else
  \set org_slug ''
\endif

BEGIN;

-- Stash the slug in a session GUC so the DO block below can read it
-- without psql variable interpolation inside the dollar-quoted body.
SELECT set_config('app.target_org_slug', :'org_slug', false);
-- ------------------------------------------------------------
-- A1 + seed — org-specific data. Resolve the target org at
-- runtime; INSERT an org-owned template; seed the checklist.
-- Everything here is scoped to v_org_id — the shared default and
-- every other tenant are left completely untouched.
-- ------------------------------------------------------------
DO $$
DECLARE
  v_org_slug TEXT := current_setting('app.target_org_slug', true);
  v_org_id   UUID;
BEGIN
  IF v_org_slug IS NULL OR v_org_slug = '' THEN
    RAISE EXCEPTION
      'Target org not supplied. Re-run with:  psql ... -v org_slug=''<your-org-slug>'' -f 031_website_build_workflow.sql';
  END IF;

  SELECT id INTO v_org_id FROM organizations WHERE slug = v_org_slug;
  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'No organization found with slug "%". Refusing to fall back to the system default.', v_org_slug;
  END IF;

  -- A1: org-owned web_build template (INSERT, never UPDATE the default).
  -- Idempotent + org-scoped: clear only THIS org's prior web_build default.
  DELETE FROM workflow_templates
   WHERE organization_id = v_org_id
     AND project_type = 'web_build'
     AND is_default = TRUE;

  INSERT INTO workflow_templates
    (organization_id, name, project_type, is_default, stages, transitions)
  VALUES (
    v_org_id,
    'Website Studio Workflow',        -- neutral product name; content below is the example org's methodology
    'web_build',
    TRUE,
    '[
      {"name": "Onboarding", "order": 0, "color": "#6B7280", "status": "not_started",
       "description": "Gate to Dig: questionnaire submitted + assets received + kickoff call held."},
      {"name": "Dig",        "order": 1, "color": "#8B5A2B", "status": "not_started",
       "description": "Research & strategy. Gate to Design: written approval of the Dig Brief (sitemap + content outline). Approved sitemap = frozen scope."},
      {"name": "Design",     "order": 2, "color": "#8B5CF6", "status": "not_started",
       "description": "Two revision rounds included. Gate to Build: written approval of all page designs. Later changes are change orders."},
      {"name": "Build",      "order": 3, "color": "#F59E0B", "status": "not_started",
       "description": "No design decisions in this phase. Gate to Launch: written launch approval + final invoice paid."},
      {"name": "Launch",     "order": 4, "color": "#10B981", "status": "not_started",
       "description": "Single scheduled day, Tue-Thu morning only. Never launch on a Friday."},
      {"name": "Optimize",   "order": 5, "color": "#06B6D4", "status": "not_started",
       "description": "30-day post-launch window: monitoring, handoff, testimonial ask, care plan offer."}
    ]'::jsonb,
    '[
      {"from": "not_started", "to": "in_progress", "requires_role": ["manager", "admin"]},
      {"from": "in_progress", "to": "completed",   "requires_role": ["manager", "admin"]},
      {"from": "completed",   "to": "in_progress", "requires_role": ["manager", "admin"]}
    ]'::jsonb
  );

  -- A2 seed: org-scoped idempotency — DELETE this org's rows only, never TRUNCATE.
  DELETE FROM phase_task_templates WHERE organization_id = v_org_id;

  INSERT INTO phase_task_templates
    (organization_id, phase_name, title, description, sort_order, is_gate)
  SELECT v_org_id, x.phase_name, x.title, x.description, x.sort_order, x.is_gate
  FROM (VALUES
    -- ONBOARDING ------------------------------------------------
    ('Onboarding','Send welcome email + process roadmap','Templated: process overview, communication rules (portal only), revision policy (2 rounds/phase), links to questionnaire + asset folder.',0,FALSE),
    ('Onboarding','Client: complete onboarding questionnaire','Brand, audience, competitors, goals, likes/dislikes, must-haves. Kickoff not scheduled until submitted.',1,FALSE),
    ('Onboarding','Client: upload brand assets','Logo files, brand guide, photos, existing copy.',2,FALSE),
    ('Onboarding','Collect access credentials','Domain registrar, hosting, Analytics/Search Console if they exist.',3,FALSE),
    ('Onboarding','Hold kickoff call (record in app)','Recording feeds the Dig Brief later.',4,FALSE),
    ('Onboarding','GATE — questionnaire + assets received, kickoff held','Client stall here auto-pauses the timeline.',5,TRUE),
    -- DIG -------------------------------------------------------
    ('Dig','Competitor scan (3-5)','Positioning, messaging, site structure.',0,FALSE),
    ('Dig','Search landscape review (Google + AI search)','Feeds the AEO/GEO promise.',1,FALSE),
    ('Dig','Define conversion goals','1 primary, 2-3 secondary.',2,FALSE),
    ('Dig','Draft the Dig Brief','From kickoff summary; positioning, audience, sitemap, page-by-page outline, keyword/topic targets.',3,FALSE),
    ('Dig','Present Dig Brief (call or Loom)',NULL,4,FALSE),
    ('Dig','GATE — written approval of Dig Brief in portal','Approved sitemap freezes scope; new pages are change orders.',5,TRUE),
    -- DESIGN ----------------------------------------------------
    ('Design','Moodboard / style direction','One page: type, color, imagery mood. Approve before layout.',0,FALSE),
    ('Design','Homepage design → present → approve','Homepage first and alone; it sets the language.',1,FALSE),
    ('Design','Design remaining pages (one batch)',NULL,2,FALSE),
    ('Design','Revision round 1','Portal annotations only, consolidated.',3,FALSE),
    ('Design','Revision round 2 (final included round)','Extra rounds billed hourly.',4,FALSE),
    ('Design','GATE — written approval of all page designs','Later changes are change orders.',5,TRUE),
    -- BUILD -----------------------------------------------------
    ('Build','Develop from approved designs','No design decisions here.',0,FALSE),
    ('Build','Load final content and imagery',NULL,1,FALSE),
    ('Build','SEO/AEO technical checklist','Metadata, schema, headings, alt text, speed, mobile, analytics + Search Console, AI-search-friendly structure.',2,FALSE),
    ('Build','Internal QA','Links, forms, 3 breakpoints, cross-browser.',3,FALSE),
    ('Build','Client staging review — round 1','Portal only.',4,FALSE),
    ('Build','Client staging review — round 2 (final included round)',NULL,5,FALSE),
    ('Build','GATE — written launch approval + final invoice paid','No launch before payment clears.',6,TRUE),
    -- LAUNCH ----------------------------------------------------
    ('Launch','Pre-launch checklist','DNS/domain, SSL, redirects, forms live, analytics verified, sitemap submitted.',0,FALSE),
    ('Launch','Go live (Tue-Thu morning only)','Never Friday.',1,FALSE),
    ('Launch','Send "we''re live" email','Same day, includes monitoring plan.',2,FALSE),
    -- OPTIMIZE --------------------------------------------------
    ('Optimize','30-day monitoring window','Indexing, search appearance, form submissions, bug fixes.',0,FALSE),
    ('Optimize','Handoff package','Loom walkthrough, credentials doc, included-vs-not.',1,FALSE),
    ('Optimize','Day-30 close-out email','Results snapshot + testimonial request + care-plan offer.',2,FALSE),
    ('Optimize','Retro: log actuals vs estimates','Improve the template each cycle.',3,FALSE),
    ('Optimize','GATE — archive project',NULL,4,TRUE)
  ) AS x(phase_name, title, description, sort_order, is_gate);

  RAISE NOTICE 'Website-build workflow seeded for org "%" (%): 1 template + % checklist rows.',
    v_org_slug, v_org_id,
    (SELECT count(*) FROM phase_task_templates WHERE organization_id = v_org_id);
END $$;
COMMIT;
