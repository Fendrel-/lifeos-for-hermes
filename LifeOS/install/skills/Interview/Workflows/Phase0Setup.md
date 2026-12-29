# Phase 0 · LifeOS 10.0.311.1

## First run

The three numbered lines in `SKILL.md` are the complete first-run script. Start at the first unanswered line. The first message is the first question alone. One free-text prompt per turn. Never present full setup, a storage plan or a TELOS review during this sequence.

Use a supplied name exactly as given. If the user takes the default for their name, use the OS full name only if known and reliable. Accept keeping the shipped name for the assistant. Infer the timezone from the OS when available. No timezone question on first run. Never echo personal data as a proposed answer the user hasn't given.

Begin the third answer's work before offering more configuration. End with a brief line naming what's deferred and `/interview setup`. Voice, credentials, project, repository and the other systems remain untouched. If the user asked to work on TELOS, use the TELOS workflow for that request. Never launch it implicitly.

## Deferral and resume

The three answered prompts settle first run in this conversation. A previous unaccepted invitation to start does not. Keep the names and deferred status in session until saving is approved. When saving is requested, preview the exact change first. The equivalent of upstream's onboarding record is `lifeos/onboarding.json` under the active Hermes profile. Use `first_run_complete: true`, the UTC `deferred_at` timestamp and a `deferred` list of the remaining setup target IDs below. Preserve unrelated fields. Never put the first task, credentials or transcripts in this marker.

Keep accepted names and timezone only in a user-approved identity destination. Do not use the source tree or TELOS as an identity store. If saving is declined, respect it and do not claim cross-session persistence. On a later invocation a completed marker, including an upstream deferral list, routes to the context check-in. Full setup revisits deferred targets on request. A skipped service stays off.

## Full setup

Only explicit `/interview setup` opens with the six setup targets, the optional system walk and the choice below. Briefly explain that the six take about five minutes and the rest is optional. Use this exact question from LifeOS.

> Want to start, or skip Phase 0 and pick up at TELOS?

If skipped, move directly to `Workflows/ContextCheckin.md`. Otherwise inspect what's already configured and apply the following steps in order, one question at a time. Skip settled fields. When the user wants to review an existing field, quote it and use "still right?" Never require a missing integration. Ask only the relevant prompts in `references/Questions.md` under each named setup target.

| Order | Registry target | Hermes handling |
|---|---|---|
| 0.1 | `DA_IDENTITY` | Use the chosen assistant name. Leave an existing persona intact. |
| 0.2 | `PRINCIPAL_IDENTITY/setup` | Respect the user's name, pronunciation and timezone. |
| 0.3 | `LIFEOS_CONFIG.toml/voice` | Offer the available voice option only when supported. |
| 0.4 | `.env/credentials` | Use the current Hermes sign-in. Handle optional provider setup in Hermes settings. Never ask for or print a secret in chat. |
| 0.5 | `PROJECTS/setup` | Use the approved project source and preserve existing aliases. |
| 0.6 | `WORK/work_repo` | Only offer issue tracking if available. A repository name alone never authorizes connecting it or publishing anything. |

Then walk the actual installed systems with a setup guide, one at a time. Offer each pending system once and respect skips. Never claim a service was activated without verifying it. When finished, use the LifeOS transition below. A break ends the conversation.

> Moving to TELOS check-in, or break here?

Read back each approved change. Do not claim the original installer's rendering, background scanner, voice service, or generated summaries ran on Hermes.
