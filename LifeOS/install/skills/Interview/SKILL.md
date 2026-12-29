---
name: interview
version: 2.1.0
category: LifeOS
portable: true
description: >
  Run the LifeOS interview. On first use ask the three Phase 0 questions one
  at a time. Use /interview setup for full setup and /interview telos for
  a TELOS check-in. On later visits review the user's actual entries.
---

# LifeOS Interview

A direct `/interview` starts the conversation. The command itself is the user's request to begin. Never ask for permission to begin, initialize the folder or run the interview. Save approval is a separate decision. The only start-or-skip choice belongs to explicit full setup.

## First run

If the configured files have only headings, comments, placeholders or examples and first run is unfinished, **ask question 1 immediately**. This includes six existing TELOS files with just their titles. An earlier offer to start, a directory check or an unrelated chat does not count as an answer. Even if another instruction previously suggested asking whether to initialize, use this sequence now.

Use these exact LifeOS Phase 0 prompts in order, one question per turn. Wait for each answer. No preamble, extra choices, inspection summary, invented follow-ups, or list of all three.

1. What should I call you?
2. I'm called <shipped name>. Keep that, or give me another name?
3. What do you want done first?

Substitute the assistant's current display name for `<shipped name>` (default on this port is `Hermes`). The first name is the user's and the second is the assistant's. Use Hermes `clarify` with a single free-text question when available. Otherwise send only the current question as text. On a previous answer in this interview, advance to the next unanswered question. Return immediately on a stop signal. A skip or acceptance of a default is a valid answer. Do not infer a user's name from a directory.

After answer 3, begin the requested work within its normal permissions. End that reply with one short line about deferred setup and `/interview setup`. Never turn this into a fourth interview question. No generic TELOS questionnaire, memory search, voice, credentials, project, repository, or file-creation discussion before those three answers. The first run ends here.

## Routing

Read existing context before asking questions. Use the current conversation and the active profile's approved sources only. If the route is already clear, go straight to its prompt. Otherwise run the read-only `scripts/route.py` with Python using its absolute path under this skill directory. Pass `setup` or `telos` for those explicit modes and no arguments for the default. If it returns `question`, deliver it verbatim for the first turn of that route. It returns no personal content. If unavailable, apply these same rules directly.

1. An explicit `/interview setup` uses full setup in `Workflows/Phase0Setup.md`. Only that mode has the six-target opening. Explicit `/interview telos` goes straight to `Workflows/ContextCheckin.md`.
2. Resume an in-progress interview where the user left off. A fresh bare `/interview` with no prior first run and no substantive context uses **First run** above. A missing source is no reason to ask for a folder during the three questions. If a configured source cannot be read, surface the error instead of assuming a fresh install.
3. After the three answers in this conversation or a saved first-run deferral, proceed to ContextCheckin on the **next** `/interview`, even if TELOS is still empty. Substantive context also goes directly to ContextCheckin. Use the user's real claims for populated sections and the original registry questions for empty sections.
4. Load a workflow or the question bank with `skill_view(name="interview", file_path="Workflows/ContextCheckin.md")`, substituting the actual relative path. Use only prompts and templates from this skill. Do not create a question to fill a missing field.

## Boundaries

- Prefer one salient item at a time. Honor "enough", "later", "skip" and "stop". Never treat a broad area as an agreed objective. Ask the next applicable registry question about the outcome before proposing a goal.
- Keep answers in the current conversation until the user approves saving them. Before writing, show the exact file and proposed change. Write only approved changes, preserve stable IDs and existing formatting, then read the result back. A request to continue grants no write permission.
- Keep the interview independent of installation, account changes, jobs and memory retention. No sample data, invented evidence or automatic external actions. See `Workflows/Phase0Setup.md` for how to remember deferred setup and `references/Questions.md` for the LifeOS prompts.
