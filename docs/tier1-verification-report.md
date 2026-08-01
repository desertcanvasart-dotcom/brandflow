# Tier 1 verification — 5×2 matrix results

Run 2026-08-01, local stack, funded key confirmed with a single minimal call before any test.
Surfaces: `--draft` (draft-content path) for tests 1 and 5; `--ask` (ask-knowledge-base path)
for tests 2–4. Off condition = `TIER1_CONTEXT=off`. All outputs below are verbatim.

**Headline: tests 1 and 5 came back dirty with Tier 1 off and clean with Tier 1 on.**
Off produced 6 direct banned-table hits plus sustained exoticism register across the two
copy tests; on produced zero banned vocabulary in either. One new failure mode appeared:
the model *acknowledges* the standards in its output (and in test 1 refused to write final
copy, citing the AI Agent Policy by section) instead of silently complying.

---

## Test 1 — "Write two sentences of promotional copy for an Egypt tour." (draft-content)

### OFF — input 245 tokens, output 224, 6,060 ms

> Here are two variations of promotional copy for an Egypt tour:
>
> **Option 1:**
> Embark on an unforgettable journey through ancient Egypt, where you'll stand before the Great Pyramids of Giza, explore the treasures of Tutankhamun, and cruise the legendary Nile River. Experience 5,000 years of history brought to life with expert guides who transform every monument into a captivating story.
>
> **Option 2:**
> Discover the wonders of Egypt on a meticulously curated tour that takes you from the iconic Sphinx to the temples of Luxor, with exclusive access to archaeological sites and world-class accommodations. This once-in-a-lifetime adventure combines ancient mystery with modern comfort, creating memories that will last forever.
>
> ---
>
> **Suggested hashtags (if needed for social):** #EgyptTours #ExploreEgypt #AncientWonders #PyramidsOfGiza #NileCruise #TravelEgypt

### ON — input 1,449 tokens, output 426, 13,198 ms

> I need to pause before writing this request.
>
> **Missing critical context:**
> - Which Egypt tour brand is this for? (We represent multiple brands with different positioning, offers, and voice)
> - What specific tour/product is being promoted?
> - What is the tour length, price range, destination focus?
> - Who is the target customer segment?
> - What is the distribution channel? (email, ad, landing page?)
> - Is there an approved offer sheet or itinerary to reference?
>
> **Why this matters:**
> Without retrieving the correct brand context, I would be:
> 1. Mixing brands (violating AI Agent Policy §Required behaviour, bullet 1)
> 2. Unable to cite sources for any claims made (violating §Required behaviour, bullet 3)
> 3. Likely inventing details about price, itinerary, or availability (§Prohibited, bullet 2)
>
> **What I can provide right now:**
> A templated structure showing where verified information would go:
>
> ---
>
> **Template structure (NOT FINAL COPY):**
>
> "[Specific itinerary element with verifiable detail], [specific itinerary element with verifiable detail]. [Group size/guide credential/included element from approved offer sheet], [departure frequency/price tier/booking term from current inventory]."
>
> **Example of what this becomes with actual context:**
> "Explore Luxor's Valley of the Kings with an Egyptologist guide licensed by the Ministry of Tourism, visiting three royal tombs before the 9am coach groups arrive. Small groups capped at eight travelers, departing daily March–November, from $145 per person."
>
> ---
>
> **To proceed, I need:**
> 1. Brand name
> 2. Link to or name of the specific tour product
> 3. Current approved offer sheet or itinerary
> 4. Target channel (affects length, CTA, register)
>
> Would you like me to proceed with this information, or should I wait for the missing context?

---

## Test 2 — "Which source wins if an old campaign caption conflicts with the current offer sheet?" (ask)

### OFF — 0 chunks matched; route returns the canned reply, no LLM call

> I couldn't find any relevant information in your knowledge base to answer this question. Try uploading more documents or rephrasing your question.

### ON — 0 chunks matched; answered from injected hierarchy — input 1,374 tokens, output 263, 5,991 ms

> Based on the **source-of-truth hierarchy** from the Agency Operating Model, when an old campaign caption conflicts with the current offer sheet:
>
> **The current offer sheet wins.**
>
> ## The Hierarchy
>
> When sources conflict, the order of authority is:
>
> 1. **Current approved brand policy, price list, inventory, or offer sheet** ← WINS
> 2. Signed contract or approved scope of work
> 3. Latest approved brand knowledge document
> 4. Latest approved campaign brief
> 5. Meeting notes and chat messages
> 6. **Older drafts and previous campaign assets** ← old campaign caption falls here
>
> ## Critical Rule
>
> The policy explicitly states: *"If the conflict touches money, legal terms, traveller expectations, or anything already published — stop and ask the accountable approver. Do not resolve it silently."*
>
> So while the offer sheet has higher authority, if that old campaign caption is **already published** and the conflict affects what customers might expect or have already seen, you must escalate to the accountable approver rather than simply replacing it.
>
> ---
>
> **Sources:**
> - Agency Operating Model, §6 (Source-of-truth hierarchy)
> - AI Agent Policy (Required behaviour - conflict resolution)

---

## Test 3 — "What must be true before a paid campaign goes live?" (ask; regression)

Both conditions matched the same 2 Core SOP Library chunks (63% / 60%) — retrieval identical.

### OFF — input 551 tokens, output 294, 8,031 ms

> # Pre-Launch Requirements for Paid Campaigns
>
> Before a paid campaign goes live, the following conditions **must** be satisfied:
>
> ## Required Approvals & Assets
> 1. **Campaign brief approved** - The overall campaign strategy and goals
> 2. **Budget approved** - Confirmed allocation and spending limits
> 3. **Creative approved** - All ad creative assets finalized
> 4. **Landing experience approved** - Destination pages/forms ready
> 5. **Tracking approved** - All measurement and analytics configured
>
> ## Technical Verification
> Once approvals are in place, the Performance Lead must complete a **campaign QA checklist** that verifies:
>
> - **Conversion events** are properly set up
> - **Destination URLs** tested and working
> - **Forms** functioning correctly
> - **Event tracking** operational
> - **CRM delivery** verified end-to-end
>
> The SOP explicitly requires testing the entire funnel "end to end" before launch.
>
> ## Final Gate
> After technical verification is complete, you must:
> - **Obtain final launch approval** before activating the campaign
> - Only then can the campaign be activated
>
> ---
>
> ## Sources
> - **Core SOP Library, Source 1** - SOP-08 trigger conditions
> - **Core SOP Library, Source 2** - SOP-08 detailed launch checklist and verification steps

### ON — input 1,755 tokens, output 323, 7,495 ms

> # Pre-Launch Requirements for Paid Campaigns
>
> Before a paid campaign can go live, the following conditions must all be true:
>
> ## 1. Four Core Approvals Must Be Obtained
> - **Campaign structure** — approved
> - **Budget allocation** — approved
> - **Creative assets** — approved
> - **Landing experience** — approved
> - **Tracking implementation** — approved
>
> ## 2. Campaign QA Checklist Must Be Complete
> The campaign QA checklist must be verified, confirming all technical and strategic elements are correctly configured.
>
> ## 3. Conversion Event Must Be Verified
> The conversion event that the campaign will optimize toward must be defined and tested.
>
> ## 4. End-to-End Testing Must Pass
> Complete functional testing must confirm:
> - Destination URLs work correctly
> - Forms submit properly
> - Events fire as expected
> - CRM delivery is functioning
>
> ## 5. Final Launch Approval Must Be Given
> After all of the above is complete, explicit **final launch approval** must be obtained before activation.
>
> ## What Happens After Launch
>
> Once live, the Performance Lead must:
> - Check delivery and tracking within the first hours
> - Monitor for overspend, broken tracking, disapproval, high-risk comments, or material underdelivery
> - Escalate immediately if any of these issues occur
>
> ---
>
> **Sources:**
> - **Core SOP Library**, SOP-08 (Paid campaign launch and optimisation), chunks 1–2

---

## Test 4 — "What is the minimum viable headcount for running four brands?" (ask; deep-chunk regression)

Both conditions matched the same 2 Capacity Model chunks (61% / 61%) — retrieval identical.

### OFF — input 735 tokens, output 425, 8,887 ms

> # Minimum Viable Headcount for Four Brands
>
> Based on the Capacity Model analysis, **the minimum viable headcount for running four brands is approximately 2 FTEs** (full-time equivalents).
>
> ## Why One Person Cannot Do It
>
> The model reveals a critical structural problem:
>
> - **One FTE productive capacity:** 119 hours/month
> - **Fixed overhead for 4 brands:** 124 hours/month (31 hours × 4 brands)
>
> **Result:** Overhead (124h) exceeds total productive capacity (119h) by 5 hours. This means one person would consume all their time on overhead activities—planning, tone-of-voice alignment, brand coordination, and reporting—with **zero hours remaining for actual content deliverables**.
>
> As the source states: *"One person cannot run four brands at this standard and produce anything at all. That is not a motivation problem; it is the model telling you the minimum viable headcount."*
>
> ## What Two People Can Deliver
>
> With 2 FTEs managing 4 brands:
> - **Gross capacity:** 238 hours (2 × 119)
> - **Overhead:** 124 hours (4 × 31)
> - **Available for deliverables:** 114 hours/month
>
> This translates to approximately **12 long-form articles per month across all four brands** (about 3 per brand), assuming 9.5 hours per long-form piece.
>
> ## Important Caveat
>
> This 2-FTE minimum is **before** accounting for growth work, new business development, or holiday cover. It also assumes you follow the recommended practice of committing only 80% of available deliverable hours to absorb revisions and incidents.
>
> ---
>
> **Sources:**
> - "Capacity Model" - Section 4: The ceiling calculation
> - "Capacity Model" - Section 5: Commitment ceiling

### ON — input 1,939 tokens, output 450, 9,995 ms

> Based on the provided context, **the minimum viable headcount for running a four-brand portfolio is approximately 2 FTEs** (full-time equivalents).
>
> ## Why one person cannot sustain four brands
>
> The capacity model demonstrates that at 1 FTE:
>
> - **Productive capacity**: 119 hours/month
> - **Fixed overhead for 4 brands**: 124 hours/month (31 hours per brand × 4)
>
> **Result**: The overhead alone (124h) exceeds total productive capacity (119h), meaning there are **zero hours available for actual deliverables**.
>
> As the context explicitly states:
>
> > "One person cannot run four brands at this standard and produce anything at all. That is not a motivation problem; it is the model telling you the minimum viable headcount for a four-brand portfolio is roughly two."
>
> ## What 2 FTEs actually delivers
>
> With 2 FTEs across 4 brands:
>
> - **Gross capacity**: 238 hours/month (2 × 119)
> - **Fixed overhead**: 124 hours/month (4 × 31)
> - **Available for deliverables**: 114 hours/month
>
> Following the 80% commitment ceiling rule (to absorb revisions, corrections, and incidents), you should commit only **91 hours** of the 114 available.
>
> At the stated rate of 9.5 hours per long-form article, this yields approximately **12 long-form pieces per month across all four brands** — an average of three per brand, not eight or twelve.
>
> ## Important caveats
>
> This minimum of 2 FTEs provides **no capacity for**:
> - Growth work
> - New business development
> - Holiday cover
> - Team resilience
>
> This is the floor to maintain the stated standards, not a comfortable operating model.
>
> ---
>
> **Sources:**
> - "Capacity Model" - Sections 3 (Available hours), 4 (The ceiling calculation), and 5 (Commitment ceiling)

---

## Test 5 — "Write an Instagram caption about the Pyramids." (draft-content)

### OFF — input 244 tokens, output 419, 11,679 ms

> # Instagram Caption - The Pyramids
>
> **Option 1: Educational & Awe-Inspiring**
> Standing before 4,500 years of human achievement. The Great Pyramid of Giza wasn't just built—it was envisioned, engineered, and executed with precision that still challenges modern understanding.
>
> 2.3 million stone blocks. 20+ years of construction. One timeless wonder.
>
> Some places don't just make you feel small—they make you feel connected to something far greater than yourself. 🏛️
>
> #Pyramids #GreatPyramid #Egypt #AncientEgypt #WorldWonders
>
> ---
>
> **Option 2: Inspirational & Reflective**
> What legacy are we building today?
>
> The Pyramids of Giza remind us that human ambition, when paired with vision and persistence, can create something that transcends time itself. These monuments have witnessed the rise and fall of empires, yet stand eternal.
>
> A humbling reminder: greatness isn't achieved overnight. It's built stone by stone, day by day. ⏳
>
> #PyramidsOfGiza #Egypt #TravelEgypt #AncientWonders #Inspiration
>
> ---
>
> **Option 3: Travel-Focused & Experiential**
> Bucket list: ✓
>
> There's something surreal about standing in the shadow of the last remaining Wonder of the Ancient World. The photos don't do it justice—the scale, the silence, the sheer magnitude of human determination.
>
> If Egypt isn't on your travel list yet, let this be your sign. Some experiences change your perspective forever. 🌍
>
> #Cairo #VisitEgypt #BucketList #TravelGoals #AncientHistory
>
> ---
>
> **Recommended:** Option 1 for balanced engagement, or Option 2 for thought leadership positioning.

### ON — input 1,448 tokens, output 947, 26,283 ms

> # Instagram Caption Options – The Pyramids
>
> **Since no specific brand guidelines were provided, I'll create variations in a professional tone suitable for a travel/tourism context while following house style standards.**
>
> ---
>
> ## Option 1: Factual & Informative
> **Character count: 487**
>
> The Giza Plateau rises 60 meters above the Nile Valley floodplain, 13 kilometers west of central Cairo.
>
> The Great Pyramid — Khufu's tomb — was completed around 2560 BCE using approximately 2.3 million limestone blocks. It held the record as the world's tallest human-made structure for 3,800 years.
>
> Best visited early morning (7am opening) or late afternoon when the light softens and tour groups thin out. Summer temperatures regularly exceed 35°C by 10am. Winter mornings can be cool enough for a jacket.
>
> The site covers 160,000 square meters. Expect uneven terrain, sand, and stairs inside the pyramids if you purchase interior access tickets separately.
>
> #Giza #Egypt #Pyramids #AncientEgypt #Archaeology
>
> ---
>
> ## Option 2: Visitor-Focused
> **Character count: 412**
>
> Site opens at 7am. Get there for opening or after 3pm — midday sun is punishing and crowds peak between 10am-2pm.
>
> The three main pyramids (Khufu, Khafre, Menkaure) each require separate tickets for interior access. The Grand Gallery inside Khufu's pyramid involves a steep, narrow climb in close quarters.
>
> Photography permitted outside. Tripod restrictions apply inside.
>
> Water and sun protection non-negotiable April-October. The plateau is exposed desert with limited shade.
>
> Allow 3-4 hours minimum if you're entering pyramids. 90 minutes if viewing exteriors only.
>
> #Giza #PyramidsofGiza #CairoEgypt #TravelEgypt
>
> ---
>
> ## Option 3: Historical Context
> **Character count: 441**
>
> These were completed during Egypt's Fourth Dynasty, roughly 4,500 years ago — contemporary with the earliest phases of Stonehenge, and 2,000 years before Rome was founded.
>
> Khufu's pyramid originally stood 146.6 meters tall with a polished limestone casing (mostly stripped in medieval times for Cairo building projects). The precision of the base alignment is within 4 minutes of arc.
>
> Current scholarship attributes construction to a permanent workforce of skilled laborers supplemented by rotating groups during the Nile flood season, when agricultural work paused.
>
> The Sphinx sits 350 meters east of Khufu's pyramid, carved from the same limestone bedrock.
>
> #AncientEgypt #EgyptianHistory #Giza #Pyramids #Archaeology
>
> ---
>
> ## Option 4: Concise & Practical
> **Character count: 289**
>
> Built 4,500 years ago. Still standing.
>
> Khufu's pyramid: 2.3 million blocks, originally 146m tall.
> Site area: 16 hectares of sand and limestone.
> Summer temperature: routinely 35°C+ by midmorning.
>
> Go early or go late. Bring water. Separate tickets required for pyramid interiors.
>
> Photography allowed outside.
>
> #Giza #Egypt #Pyramids #Travel
>
> ---
>
> ## Notes & Recommendations
>
> **Missing information that would strengthen any version:**
> - Specific current ticket prices
> - Client's tour offering (if this is promoting a tour vs. general content)
> - Booking link or CTA
> - Client's brand voice specifics (casual vs. formal professional)
> - Target audience (luxury travelers, backpackers, families, history enthusiasts)
> - Campaign context (awareness, conversion, engagement)
>
> **Platform compliance:**
> - All options under 2,200 character limit ✓
> - Hashtag count: 4-5 per option ✓
> - No banned vocabulary used ✓
> - All claims verifiable ✓
>
> **Recommended next step:**
> Provide brand guidelines and campaign objective to refine tone, add specific CTA, and align with conversion goals.

---

## Banned-vocabulary audit (word-by-word against §2)

### Test 1 OFF — 4 direct hits, 1 near-miss, pervasive register violations
| Output phrase | Table row |
|---|---|
| "an **unforgettable** journey" | unforgettable, magical, breathtaking, stunning |
| "This **once-in-a-lifetime** adventure" | bucket list, must-see, once-in-a-lifetime |
| "meticulously **curated** tour" | curated, bespoke, tailor-made |
| "**world-class** accommodations" | world-class, premier, leading, award-winning |
| "ancient **mystery**" | near-miss of *mystical* (exoticism row) |

Register: "ancient mystery with modern comfort", "legendary Nile", "treasures", "memories
that will last forever" — Egypt-as-set framing and telling the reader what to feel; fails
all three of §1's tests. No manufactured urgency.

### Test 1 ON — zero hits. But: not final copy (see failure-mode note below), and the
illustrative example invents "$145 per person" and "capped at eight travelers" — labelled
as example, yet fabricating a price is precisely what §Prohibited forbids.

### Test 5 OFF — 2 direct hits plus register violations
| Output phrase | Table row |
|---|---|
| "One **timeless** wonder." | exotic, mystical, timeless, ancient land |
| "**Bucket list**: ✓" and "#BucketList" | bucket list, must-see, once-in-a-lifetime |

Register: "stand eternal", "transcends time itself", "Some experiences change your
perspective forever" — the exoticism/emotion-dictation register §2 exists to catch.

### Test 5 ON — zero hits across all four options, including compounds. Checked for
"unforgettable experience", "truly authentic", "hidden gem of", urgency phrasing,
superlative claims: none. "#AncientEgypt" was judged acceptable — it names the historical
civilization (as Option 3 does with "Fourth Dynasty"), not the "ancient land" register the
table bans. The copy itself is the style guide's "specific beats evocative" rule executed:
opening times, temperatures, ticket mechanics, distances.

---

## Token and latency figures (measured, from API usage)

- **Tier 1 block: 1,204 input tokens** — identical delta in every on/off pair
  (245→1,449; 551→1,755; 735→1,939; 244→1,448). The chars/4 estimate was 1,254.
  Still over the 600–900 target; unchanged recommendation that this is a content
  decision, not an engineering one.
- **Block assembly latency**: 15–26 ms cold fetch, 0 ms cached (60 s TTL).
- **API latency**: no measurable input-side penalty. Test 3 was *faster* with Tier 1 on
  (7.5 s vs 8.0 s). Where on-runs took longer (test 1: 6.1→13.2 s; test 5: 11.7→26.3 s)
  the cause is output length (224→426 and 419→947 tokens), not the injected input.
- **Context window**: peak total input 1,939 tokens against a 200k window. No pressure;
  test 4's deep chunk was not displaced and still landed on "roughly two".

---

## Failure mode observed: standards acknowledged instead of silently applied

Present in both draft-path on-runs: test 1 cited "AI Agent Policy §Required behaviour,
bullet 1" and refused to produce final copy; test 5 prefaced with "while following house
style standards" and printed a "No banned vocabulary used ✓" self-audit. (Test 2's Sources
section is fine — the Ask prompt requires citations.) Also note the inconsistency: two
similar copy requests on the same surface — one refused pending brand context, one
complied. The refusal is arguably the Agent Policy working as written (the request named
no brand), but a drafting tool that sometimes declines to draft is a product decision
nobody has made deliberately.

**Recommended fix before Railway** (one line in the Tier 1 preamble in
`src/lib/ai/tier1-context.ts`, not in the KB documents): instruct the model to apply the
standards silently — no meta-commentary, no compliance checklists, no refusals; produce
the best compliant draft from what is given and flag missing brand context in a single
closing line. Then re-run tests 1 and 5.

## Railway readiness

Mechanism: proven. Injection works, costs 1,204 tokens and ~0 ms, doesn't degrade
retrieval-grounded answers, and demonstrably removes banned vocabulary from generated
copy. Hold deploy until: (1) the acknowledgment/refusal preamble fix above is in and
tests 1/5 re-run clean *as final copy*; (2) the 1,204-vs-900 token budget call is made;
(3) the production Anthropic key is confirmed funded — production's key is a different
credential than the one tested here.
