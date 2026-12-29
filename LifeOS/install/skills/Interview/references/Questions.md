# LifeOS interview prompts

Generated from the LifeOS 10.0.311.1 InterviewScan registry and the Interview intent templates. Use a single matching question verbatim. Substitute the chosen assistant name for the DA name token. These are templates, never evidence. First-run prompts live in SKILL.md.

## Phase 0 · Full setup only

### DA_IDENTITY

- What's your DA's name?
- Full name and a one-line origin story?
- Display color in hex (e.g. #3B82F6)?
- One-paragraph personality summary — direct, peer, opinionated, etc.?

### PRINCIPAL_IDENTITY/setup

- Your name (with pronunciation if uncommon)?
- Location and timezone (city/region plus IANA zone, e.g. Lisbon, Europe/Lisbon)?
- One-line role / what you do?
- One-line focus — what you're working on right now?

### LIFEOS_CONFIG.toml/voice

- Main DA voice — an ElevenLabs voice id (voice_id), or no voice for now?
- Want voice notifications on by default?

### .env/credentials

- Any other API keys you want stored (Stripe, OpenAI, etc.)?

### PROJECTS/setup

- At least one project so routing works — name, local path, public URL (or blank), deploy command, stack?
- What aliases would you use to refer to it conversationally? (e.g. "my blog", "the site")

### WORK/work_repo

- Work repo — GitHub repo (owner/name) for issue-based work tracking?

## Phase 1 · Foundational TELOS

### Mission

- What's your north-star mission — the single sentence that captures why you're building all of this?
- Any secondary missions that serve the north star but deserve their own articulation?
- What's the longest-horizon mission (decade+ timescale)?

### Goals

- Active goals for this year — G0 through G-whatever, each with a one-line outcome?
- Deferred or ongoing goals — things you're still tracking but not pushing on?
- Any goals in your head that aren't yet written down?

### Problems

- The big problems you're solving with your work — worldscale, not personal?
- Any problems you've identified but haven't committed a strategy to yet?

### Strategies

- Active strategies — how are you attacking each problem?
- Strategies you've decided to NOT use (reverse strategies) worth documenting?

### Challenges

- Personal challenges that get in the way — procrastination patterns, energy traps, known weaknesses?
- Challenges you're actively working to overcome vs. just tracking?

### Narratives

- How do you describe your work to different audiences — one-liners per audience?
- The conference one-liner that captures your current pitch?

### Beliefs

- Core beliefs that shape how you work and decide?
- Any beliefs that have changed recently worth capturing?

### Models

- Mental models you actively use — frameworks that shape how you see the world?
- Models you've retired or updated recently?

### Frames

- Useful ways of seeing the world — true-ish frames worth holding?
- Frames that conflict with each other but you hold both?

### Traumas

- Which formative hard things still shape your defaults, reactions, or sense of what's possible?
- Any patterns that came from those experiences that ${DA_NAME} should handle carefully?
- What has become strength, wisdom, or protection that is worth naming directly?

### Wrong (Things I've been wrong about)

- What have you been materially wrong about that changed how you make decisions?
- Any beliefs you still half-hold but suspect are obsolete?
- What would you want ${DA_NAME} to challenge you on because history says you're biased there?

### Wisdom

- Hard-won insights from experience — things you want ${DA_NAME} to remember permanently?
- Any recent lessons that haven't landed in WISDOM yet?

### Predictions

- What current predictions deserve explicit dates, confidence levels, and falsification criteria?
- Any older predictions that should be reviewed against what actually happened?
- Where are you unusually confident compared with the consensus?

### Ideas

- What ideas are recurring enough that they deserve permanent capture here?
- Which ideas are still raw but worth preserving before they disappear?
- Any idea that should be promoted into a goal, strategy, or essay?

### Sparks

- The creative sparks — music, fiction, languages, design — that you want to keep alive?
- Any sparks you'd forgotten about worth reviving?

## Phase 2 · Ideal state

### Ideal State

- Weight and body-composition target?
- Sleep hours + efficiency target?
- Fitness targets — lifts, cardio, mobility?
- Monthly burn, runway, freedom, relationship, and creative-life targets that need refinement?

## Phase 3 · Preferences

### futureDay

- Which parts of this future day still feel right as the target experience?
- What has changed in your vision of ${DA_NAME}'s role by then?
- Any missing moments that would make the future day more concrete?

### Books

- The long list — which books actually shaped how you think?
- Biographies, science, history, classics, business — categories to fill?

### Authors

- Which authors do you follow by name, whatever they publish?
- Writers in your field whose new work you'd buy immediately?

### Bands

- Which artists have actually shaped you — not just ones you enjoy?
- Artists you'd travel 100 miles for — tour-alert priority ones?
- Producers, DJs, or genre-specific names you track?

### Movies

- Films that shaped how you see the world?
- Genres you return to — crime, sci-fi, thrillers, something else?
- Directors whose catalog you track?

### Restaurants

- Favorites near home — your go-to list?
- Favorites in nearby metro — worth-the-drive places?
- Any restaurants on the blocklist (never recommend)?
- Special-occasion places?

### Food

- Top 3-5 cuisines you eat weekly happily?
- Cuisines avoided?
- Spice tolerance, dietary posture?
- Dishes you love to make? Dishes someone else makes that you love?

### Meetups

- Which meetup topics should be flagged for you — and any beyond the ones you already follow?
- Preferred event size and price ceiling?
- Any specific groups you already like locally?

### Civic

- Permit radius — 0.5 mile OK or wider?
- City council topics to always flag?
- State-level legislation topic areas?

### Learning Interests

- What are you actively learning or practicing right now — and for each, lessons, a course, or self-taught?
- Beyond those — what else do you want to actively learn?
- Dormant-but-interested topics worth reviving?

### Team

- Who belongs in the human and agent team map now?
- Any responsibilities, trust boundaries, or operating roles that have changed?
- Which collaborators or agents should ${DA_NAME} remember as first-class context?

### Context Filter

- What should ${DA_NAME} bias toward when deciding what context matters?
- Any themes that should be deprioritized or ignored unless you ask directly?
- What framing should guide recommendations when priorities conflict?

## Phase 4 · Identity and current state

### PRINCIPAL_IDENTITY

- Anything in the identity file that's out-of-date or needs refinement?
- Aspects of how you want to be represented that aren't captured yet?

### CONSTITUTION

- System prompt: is anything constitutional pending — an operational rule to add, retire, or reword? Default to surfacing, not editing; this is the most load-bearing file in the system.
- Has any verification rule or hard prohibition drifted from how we actually work?

### LifeosSystemArchitecture

- Architecture doc: has any subsystem changed shape since this was last reviewed? ARCHITECTURE_SUMMARY regenerates from this file, so edits land here.
- Any component retired, renamed, or missing from the section map?

### Current State

- Right now: focus, energy, mood, last meal, sleep?
- This week's top intent, stalled items, wins?

### Status — Current Work & Recent Accomplishments

- What recent accomplishments should ${DA_NAME} treat as current context?
- Which project statuses are outdated or missing?
- Any strategic insight from the last few weeks that belongs in the status section?

## ContextCheckin templates

Substitute only verified facts. Use the health examples only when their actual conditions and dates hold. Omit unsupported factual lead-ins. Never read an unfilled template aloud.

### Evidence and review

- **CURRENT_STATE/HEALTH.md** (last reviewed {N}d ago) says: *'{claim}'*. The data since then: {metric} averaged {value} over the last 30d (through {date}). That row is wrong/confirmed — here's the corrected line: *'{draft}'*. Take it, edit it, or leave it?
- I read your context. **<File or section>** hasn't been touched in **{N}d** (threshold {T}d). It says: *'{first 80–120 chars}'*. Still right? Want to update it?
- Anything you want to revisit anyway, or pick a section to deepen?
- **G3** says: *'{first sentence}'*. Where are we on this?
- what's actually true today?

### Wrap

- Quick state check — mood, sleep, overall, creative freedom? 1-5, e.g. `M4 S2 H3 CF4`, or skip.
- **IDEAL_STATE/HEALTH.md** targets {metric} {target}. Measured: 30d average {v} (through {date}), flat. Still the target, or re-baseline — and if still, does anything in the plan change?
