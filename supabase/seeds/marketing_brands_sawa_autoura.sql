-- ============================================================
-- seeds/marketing_brands_sawa_autoura.sql
--
-- Seeds the Brand Strategy for the EXISTING brand slug 'sawa-tours'
-- (updating its description, website and guidelines; platforms are
-- left as set in the UI) and creates the brand 'autoura', for ONE
-- tenant (production org slug: t2e). Follows the same contract as
-- website_build_example_org.sql: not a migration, needs a target
-- organization slug, raises if the slug is missing or unknown,
-- idempotent for the same org (brands are upserted by slug,
-- strategies replaced by brand).
--
-- tone_profiles carries visualRules and localeRules (added with the
-- Brand Strategy fields of the same names); the visual and language
-- items in doList / dontList are kept as well, so nothing was removed.
--
-- RUN IT LIKE THIS:
--
--   psql "$DATABASE_URL" \
--        -v org_slug='t2e' \
--        -f supabase/seeds/marketing_brands_sawa_autoura.sql
--
-- AFTER RUNNING: strategies written by SQL are not embedded (the
-- tRPC upsert path does that). Re-index once as a super admin:
--
--   curl -X POST https://<host>/api/admin/reindex-embeddings \
--        -H 'Cookie: <signed-in super-admin session>' \
--        -H 'Content-Type: application/json' \
--        -d '{"sourceType":"brand_guidelines"}'
--
-- or open each brand in AI Agents → Brand Strategy and press
-- Save Strategy once, which triggers the embedding.
-- ============================================================

\set ON_ERROR_STOP on

\if :{?org_slug}
\else
  \set org_slug ''
\endif

BEGIN;

SELECT set_config('app.target_org_slug', :'org_slug', false);

DO $$
DECLARE
  v_org_slug   TEXT := current_setting('app.target_org_slug', true);
  v_org_id     UUID;
  v_sawa_id    UUID;
  v_autoura_id UUID;
BEGIN
  IF v_org_slug IS NULL OR v_org_slug = '' THEN
    RAISE EXCEPTION
      'Target org not supplied. Re-run with:  psql ... -v org_slug=''<your-org-slug>'' -f supabase/seeds/marketing_brands_sawa_autoura.sql';
  END IF;

  SELECT id INTO v_org_id FROM organizations WHERE slug = v_org_slug;
  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'No organization with slug "%"', v_org_slug;
  END IF;

  -- ----------------------------------------------------------
  -- Brands (upsert by org + slug; never touch other orgs)
  -- ----------------------------------------------------------
  INSERT INTO brands (organization_id, name, slug, description, website_url, guidelines, colors, fonts, platforms, is_active)
  VALUES (
    v_org_id,
    'Sawa Tours',
    'sawa-tours',
    'Shared-departure marketplace for Egypt. "Sawa" is Arabic for "together": travellers from different countries fly in and travel Egypt in one small group. A date goes ahead at 4 travellers, capped at 8.',
    'https://sawa.tours',
    jsonb_build_object(
      'language', 'British English',
      'signature', 'Islam Hussein, Managing Director, Sawa Tours',
      'contact', 'hello@sawa.tours',
      'social', jsonb_build_object('instagram', 'https://instagram.com/sawatourz', 'facebook', 'https://facebook.com/sawatourz'),
      'mechanics', jsonb_build_array(
        'A date goes ahead (GoAhead) when 4 travellers are in',
        'Maximum 8 travellers per departure in a 14-seat vehicle; spare seats for bags and cameras',
        'Reserving is free, no card; 10% deposit by payment link at GoAhead, balance 2 days before departure; the operator of the date is named before the deposit is due',
        'Full refund more than 48 hours before departure; charged in full under 48 hours; force majeure refunded in full',
        'Prices are per person in EUR',
        'A date that misses 4 is cancelled and another suggested; travellers can start their own date'
      ),
      'licensing', jsonb_build_array(
        'Sawa is a marketplace, not a licensed travel agency',
        'Online Era holds General Sales Agent licence no. 32241 and may be cited publicly',
        'Capital Travel Service may be named as founding operating partner, Ministry of Tourism licence no. 2179',
        'Agencies join free; licence, ETAA registration and insurance required'
      ),
      'hardRules', jsonb_build_array(
        'Apply the House Style Guide (knowledge base) in full: banned vocabulary sweep, verifiable over superlative, conditions visible before the decision',
        'No invented reviews, traveller counts, GoAhead rates, awards or superlatives',
        'No names other than Islam Hussein',
        'Real footage only for reels; no motion graphics, no AI-generated people or places',
        'Do not promise a date will run before it has reached four',
        'Do not run paid traffic before a signed operator, ETAA registration and insurance are recorded'
      )
    ),
    '[]'::jsonb,
    '[]'::jsonb,
    ARRAY['instagram','facebook']::content_platform[],
    TRUE
  )
  ON CONFLICT (organization_id, slug) DO UPDATE SET
    description = EXCLUDED.description,
    website_url = EXCLUDED.website_url,
    guidelines = EXCLUDED.guidelines,
    -- platforms, name, colors and fonts are left as set in the UI
    is_active = TRUE,
    updated_at = NOW()
  RETURNING id INTO v_sawa_id;

  INSERT INTO brands (organization_id, name, slug, description, website_url, guidelines, colors, fonts, platforms, is_active)
  VALUES (
    v_org_id,
    'Autoura',
    'autoura',
    'Operations platform for tour operators and DMCs: enquiry inbox (email, WhatsApp, concierge), AI copilot, itinerary and rate management, dispatch and vouchers, QuickBooks sync. GetAutoura (getautoura.net) is the multi-tenant SaaS; Autoura is the installed version.',
    'https://getautoura.net',
    jsonb_build_object(
      'language', 'English (international)',
      'byline', 'Islam Hussein',
      'firstUser', 'Travel2Egypt (sister company) is disclosed as Autoura''s first user',
      'pricing', jsonb_build_object(
        'getautoura_monthly_usd', jsonb_build_object('solo', 69, 'studio', 189, 'agency', 449),
        'on_premise_installation_usd', 8000,
        'support_per_client_per_year_usd', 1000,
        'onboarding', 'about two weeks'
      ),
      'integrations', jsonb_build_object('quickbooks', 'live', 'xero', 'not available', 'line', 'coming soon', 'wechat', 'coming soon'),
      'productRules', jsonb_build_array(
        'A tour always has one public rate; nationality-based (EU / non-EU) rates are calculated internally; never show two prices for the same tour',
        'Nationality-based pricing applies to hotel and Nile cruise rates, not entrance fees',
        'GetAutoura (multi-tenant) is English only; the installed version is multilingual',
        'Pickup zones are chosen at booking and the price follows'
      ),
      'assets', jsonb_build_object('promoVideo', 'https://youtu.be/aGH-zuV3vJU'),
      'hardRules', jsonb_build_array(
        'Real app screens only; no cream-background phone mockups; no dark caption bars',
        'No big-number comparison cards (e.g. 25% vs 11%)',
        'Do not turn carousels into motion-graphics videos; write the voice-over script first, audio is produced by the founder in ElevenLabs',
        'The per-module explainer series is finished; do not restart it',
        'No generic SaaS vocabulary: streamline, empower, all-in-one, revolutionise',
        'Use the Autoura app colour palette only'
      )
    ),
    '[]'::jsonb,
    '[]'::jsonb,
    ARRAY['linkedin','youtube']::content_platform[],
    TRUE
  )
  ON CONFLICT (organization_id, slug) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    website_url = EXCLUDED.website_url,
    guidelines = EXCLUDED.guidelines,
    platforms = EXCLUDED.platforms,
    is_active = TRUE,
    updated_at = NOW()
  RETURNING id INTO v_autoura_id;

  -- ----------------------------------------------------------
  -- Brand strategies (replace per brand; JSON keys match the
  -- zod schemas in src/trpc/routers/brand-strategy.ts)
  -- ----------------------------------------------------------
  DELETE FROM brand_strategies WHERE organization_id = v_org_id AND brand_id IN (v_sawa_id, v_autoura_id);

  INSERT INTO brand_strategies (organization_id, brand_id, content_pillars, audience_personas, tone_profiles, campaign_objectives, competitive_notes)
  VALUES (
    v_org_id,
    v_sawa_id,
    $j$[{"name": "How pooling works, honestly", "description": "The GoAhead at four, the cap at eight, free reservation with no card, the 10% deposit at GoAhead and balance two days before, the 48-hour refund rule, and what happens when a date does not reach four (it is cancelled and another date suggested). Explained plainly and often, because the model is unusual and the traveller's real fear is a cancelled departure.", "keywords": ["GoAhead", "minimum four", "maximum eight", "free reservation", "deposit", "refund", "how it works"]}, {"name": "Solo travel in Egypt, practically", "description": "For the traveller coming alone: no solo surcharge, who else tends to be on a date, pace, what shared travel involves. Answers the fear of being the only solo person among couples.", "keywords": ["solo traveller", "no single supplement", "join a group", "who else is going", "pace"]}, {"name": "Shared versus private, in numbers", "description": "What a shared departure costs per person against the private alternative, stated with price basis and inclusions. Commercial comparison is the one content class an endpoint owns outright; this pillar also keeps the line between Sawa and AffordEgypt clear: travel style, not price, is the choice.", "keywords": ["cost", "per person", "EUR", "shared vs private", "inclusions"]}, {"name": "The departures themselves", "description": "Route, date and departure specifics: the early start to Fayoum, the Philae boat, lunch at a local restaurant. Real footage from real dates. Product and route content only; general destination writing belongs to Travel2Egypt's reference layer.", "keywords": ["Fayoum", "Luxor", "Aswan", "Giza", "Alexandria", "departure", "real footage"]}, {"name": "Who is accountable", "description": "The operator of each departure is named before the deposit is due. Capital Travel Service (Ministry of Tourism licence no. 2179) is the founding operating partner; Online Era (GSA licence no. 32241) collects payment as agent. Agencies join free but must hold a licence, ETAA registration and insurance. Never a roster count as a trust stat.", "keywords": ["licence", "Ministry of Tourism", "operating partner", "GSA licence", "insurance", "accountable"]}]$j$::jsonb,
    $j$[{"name": "The solo traveller", "demographics": "Travelling alone to Egypt, from Europe, the Americas or East Asia; books online; wants company for at least part of the trip (primary, confidence: observed in T2E traffic)", "painPoints": ["The single supplement", "A departure cancelled after flights are bought", "Being the only solo person among couples", "Not knowing who else will be there"], "goals": ["Know whether it will run", "Know what it costs solo", "Know who else is going"], "preferredPlatforms": ["instagram", "facebook", "youtube"]}, {"name": "The small party wanting company", "demographics": "Two or three travelling together who want a larger group for cost and atmosphere (secondary, confidence: inferred, unverified against booking data)", "painPoints": ["No surprises", "Explaining the choice to the others", "Guide language"], "goals": ["Lower per-person cost", "A clear plan to share"], "preferredPlatforms": ["facebook", "instagram"]}, {"name": "The agency partner", "demographics": "Owner of a small licensed agency, in Egypt or abroad, who sells seats via the embedded widget or operates a date (B2B; not addressed on the traveller-facing accounts)", "painPoints": ["Trust that departures run", "Understanding the pool share", "Licence, ETAA and insurance requirements"], "goals": ["Extra income without extra operations", "Keep the customer on their own site"], "preferredPlatforms": ["linkedin", "email"]}]$j$::jsonb,
    $j${"visualRules": "Real departure footage; phone-shot is fine. Faces only with consent. Logo once and small. Carousels: one idea per slide, large type readable at thumbnail size. No stock photos, no motion-graphics reels, no AI-generated people or places.", "localeRules": "British English. Prices per person in EUR, never USD. At most one exclamation mark per post.", "voice": "A well-travelled friend who happens to be an Egyptologist. Direct, mechanically transparent, warm without over-promising.", "tone": "Plain, confident, a little humour; honest about trade-offs: early starts, heat, long drives, other people's preferences.", "doList": ["British English", "Use we and you", "Specific beats evocative: name the time, the place, the price basis", "Verifiable beats superlative: 'groups capped at eight' not 'small intimate groups'", "Honest beats flattering: state the walk, the early start, the queue", "Prices as 'from EUR 95 per person' with what is included and excluded", "Real seat counts, never framed as pressure", "Message order: hook, value, proof, conditions, action; conditions visible before the decision", "Real departure footage, phone-shot is fine; faces with consent; logo once and small; carousels with one idea per slide and large type at thumbnail size", "Sign long-form as Islam Hussein, Managing Director, Sawa Tours"], "dontList": ["Banned vocabulary (house style §2): hidden gem, off the beaten path, bucket list, must-see, once-in-a-lifetime, unforgettable, magical, breathtaking, stunning, authentic, real Egypt, like a local, world-class, premier, leading, award-winning, nestled, boasts, steeped in history, curated, bespoke, tailor-made, exotic, mystical, timeless, ancient land, stress-free, perfect weather, cheapest, guaranteed", "Manufactured urgency: no 'nearly sold out', 'final chance', 'only 2 seats left' unless literally true and checkable", "Invent reviews, traveller counts, GoAhead rates or awards; a dated, verified figure or nothing", "Claim a roster of operators as a trust stat", "Promise a date will run before it has reached four; 'no cancelled trips' is no longer true", "General destination or history content: that is Travel2Egypt's reference layer", "Prices in USD; Sawa prices per person in EUR", "Stock photos, motion-graphics reels, AI-generated people or places", "More than one exclamation mark per post", "Mention competitors by name"], "samplePhrases": ["Sawa means together.", "The date goes ahead when four of you are in.", "Reserve for free. No card until the date is confirmed; then 10% to hold your seat.", "Eight seats, fourteen in the van. The rest is for bags and cameras.", "Full refund up to 48 hours before. After that we have already paid the driver.", "If a date does not reach four, we tell you early and suggest another."]}$j$::jsonb,
    $j$[{"objective": "Three posts and one reel a week, every week", "kpis": ["Published count per week"], "status": "active"}, {"objective": "Make the how-it-works story self-explaining", "kpis": ["Saves and shares on explainer carousels", "DM questions answered by posts rather than by hand"], "status": "active"}, {"objective": "Reservation-to-confirmation nurture (email)", "kpis": ["Reservation-to-confirmation rate", "Time from reservation to GoAhead"], "status": "paused"}, {"objective": "Fill the first eight departures", "kpis": ["Free reservations per published date", "Dates reaching GoAhead", "Solo share of bookings"], "status": "paused"}]$j$::jsonb,
    'Frame of reference: conventional group tour operators, whose failure mode is the late-cancelled or quietly-merged departure and the single supplement. Sawa''s position: the mechanic, not the roster. Confirmed transparently at four, capped at eight, free to reserve, no solo surcharge, accountable operator named before deposit. Adjacency with AffordEgypt (shared EUR per person vs private day rate): both brands must state that the choice is travel style, not price. Paid traffic: group and solo-qualified terms only; never private, luxury or budget-private terms; and nothing paid before a signed operator, ETAA registration and insurance are recorded. Never name a competitor. The August 2026 ''Claims Correction'' principle stands (no operator-roster trust claims); its replacement copy naming Travel2Egypt as sole executing operator is superseded by the current multi-agency model.'
  );

  INSERT INTO brand_strategies (organization_id, brand_id, content_pillars, audience_personas, tone_profiles, campaign_objectives, competitive_notes)
  VALUES (
    v_org_id,
    v_autoura_id,
    $j$[
      {"name":"The enquiry-to-booking story","description":"WhatsApp or email in, itinerary and price out, confirmed, operated. The founder promo video is the anchor.","keywords":["enquiry","WhatsApp","quote","itinerary","booking","copilot"]},
      {"name":"Rates without spreadsheets","description":"Seasons, nationality bands calculated internally, one public rate published; supplier costs; margins.","keywords":["rates","pricing","seasons","margin","public rate","publish"]},
      {"name":"Running the operation","description":"Drivers, guides, pickups by zone, vouchers, day sheets, QuickBooks sync.","keywords":["operations","dispatch","pickup zones","vouchers","QuickBooks"]},
      {"name":"Built in Egypt, used in Egypt, Jordan and Japan","description":"Proof over claims: real screens, real workflows, customers named only with permission.","keywords":["tour operator","DMC","Egypt","Jordan","Japan","case"]},
      {"name":"Owner's notebook","description":"Short, opinionated observations from 23 years of inbound operation about why operators lose money and time.","keywords":["operator","DMC","inbound","cash flow","response time","lost leads"]}
    ]$j$::jsonb,
    $j$[
      {"name":"The owner-operator","demographics":"Runs an Egyptian inbound operator or DMC with 2-15 staff; quotes from Excel and WhatsApp","painPoints":["Loses leads overnight","Pricing mistakes","No single view of the operation"],"goals":["Reply faster","Stop pricing errors","Control, not a marketplace"],"preferredPlatforms":["linkedin","facebook","whatsapp","youtube"]},
      {"name":"The operations manager","demographics":"Does the day sheets and supplier chasing; judges software by whether it saves her Thursday night","painPoints":["Manual vouchers","Supplier confirmations by phone","Errors on pickups"],"goals":["Fewer errors","Fewer calls"],"preferredPlatforms":["linkedin","youtube"]},
      {"name":"The foreign agency with an Egypt desk","demographics":"Japanese, Jordanian or European agency selling Egypt","painPoints":["No live rates","Slow replies from ground operators","Language"],"goals":["Trust","Speed","English or Japanese interface"],"preferredPlatforms":["linkedin","email"]}
    ]$j$::jsonb,
    $j${
      "visualRules":"Real app screens only, in the Autoura app colour palette. Single-image receipt / cost-sheet and chat-screenshot styles with mixed type weights; bold full-screen colour blocks with large kinetic type for video; show translation visibly where relevant; one idea per visual. No cream-background phone mockups, no dark caption bars, no big-number comparison cards, no carousels turned into motion graphics.",
      "localeRules":"English (international). GetAutoura is English only; the installed version is multilingual. Prices in USD.",
      "voice":"An operator who built the tool he needed. Specific, dry, practical. Peer to peer, never vendor to prospect.",
      "tone":"Confident and understated; numbers only when real; short sentences.",
      "doList":["Show real app screens","Lead with the problem in the operator's words","State prices plainly when asked: Solo USD 69, Studio USD 189, Agency USD 449 per month; on-premise about USD 8,000; support USD 1,000 per client per year","Credit Travel2Egypt as the first user when relevant","Write the voice-over script first; audio is produced by the founder in ElevenLabs","Byline long-form as Islam Hussein","Visuals: the Autoura app colour palette only; single-image receipt / cost-sheet and chat-screenshot styles with mixed type weights; bold full-screen colour blocks with large kinetic type for video; translation shown visibly where relevant; one idea per visual"],
      "dontList":["House style banned vocabulary: hidden gem, off the beaten path, bucket list, must-see, once-in-a-lifetime, unforgettable, magical, breathtaking, stunning, authentic, real Egypt, like a local, world-class, premier, leading, award-winning, nestled, boasts, steeped in history, curated, bespoke, tailor-made, exotic, mystical, timeless, ancient land, stress-free, perfect weather, cheapest, guaranteed","streamline, empower, all-in-one, revolutionise","Big-number comparison cards such as 25% vs 11%","Carousels turned into motion graphics","Cream-background phone mockups and dark caption bars","Feature lists without a story","Two prices for the same tour","Claims that Xero is available or that LINE/WeChat are live","Restarting the per-module explainer series"],
      "samplePhrases":["You answered at 11 pm. The booking came at 7 am. That's the whole product.","One public rate. The nationality maths stays inside.","Pickup zone chosen at booking, price follows.","Built for the operator, not the marketplace."]
    }$j$::jsonb,
    $j$[
      {"objective":"Ten qualified operator demos per month","kpis":["Demo requests from LinkedIn and the site"],"status":"active"},
      {"objective":"Replace the module-explainer series with owner's-notebook and enquiry-to-booking formats","kpis":["Comments and DMs from operators"],"status":"active"},
      {"objective":"Shorter LinkedIn cut of the promo video","kpis":["Published"],"status":"active"}
    ]$j$::jsonb,
    'Positioned against spreadsheet-plus-WhatsApp (the real competitor) and against generic tour-operator software built outside the region. Strengths to repeat: Egypt-specific rate logic, nationality-band handling with one public rate, pickup zones, Arabic-first sibling products, QuickBooks live. Never name a competitor product in content.'
  );

  RAISE NOTICE 'Seeded brands sawa-tours (%) and autoura (%) for org % with strategies', v_sawa_id, v_autoura_id, v_org_slug;
END $$;

COMMIT;
