# Pulse for Hermes Desktop

The optional LifeOS plugin includes a Desktop sidebar page at `/pulse`. [See the full page list](routes.json). The original browser dashboard summary remains available at `/lifeos`.

![Pulse in Hermes Desktop with a synthetic profile and example cards](native-today.png)

## Open Pulse

Install from the complete fork following [the Hermes installer](../LifeOS/SKILL.md). A prebuilt bundle is included. Enable the agent plugin with `hermes plugins enable lifeos --no-allow-tool-override`. Fully quit and reopen Desktop, then enable the LifeOS or Pulse entry in Settings → Plugins if prompted. Select **Pulse** in the sidebar. The page picker, navigation, command palette, and theme selector are built in.

## Data and actions

- **Hermes goals** creates work records in the same profile database used by the LifeOS ISA tool. Change a phase or attach evidence to a completed criterion. Today and Work reflect these records.
- **Usage** reads up to 366 days of aggregate tokens, messages, models and costs from the active profile. Unpriced sessions contribute zero to displayed costs. No chat text or session titles are read. Skills reads the public LifeOS import manifest. Docs includes both Hermes and upstream reference material.
- **Sample** means example data. Sources switch independently. Completing an interview does not connect external services.
- **TELOS** can show goals, missions, challenges, problems, projects and strategies from a local Markdown directory. The reader never writes to the directory. Choose the location yourself during the optional interview. After you save content, set `TELOS_DIR` for the default profile or create `lifeos/pulse.json` inside the profile, replacing this example path with your own.

```json
{"telos_dir":"/absolute/path/to/TELOS","sections":{"missions":"Mission.md","goals":"Goals.md"}}
```

If you omit `sections`, Pulse looks for the corresponding Markdown filenames such as `MISSION.md` and `GOALS.md`. Use headings or lists, optionally with stable IDs like M1 and G1. Empty sources keep their examples. An invalid configured path returns an error. Reload Pulse after a change.

The dashboard runs inside a restricted frame. All reads and writes go through a small set of named Hermes plugin operations. Observer mode reloads the frame with examples and skips personal reads.

### Service limits

The bundle contains the original dashboard views. It does not start the standalone daemon, Claude, scheduled work, or third-party integrations. Claude Ask, provider account polling, workflow execution, live sensors, health and calendar services and other daemon-specific actions are unavailable. Those panels use the upstream examples or an unavailable state. Unsupported actions cannot change data. Copied prompts and links are presented for manual use.

## Source and tests

The [upstream tree](../upstream/) matches [LifeOS 10.0.311.1](https://github.com/danielmiessler/LifeOS/tree/b0f3e2457e94c15e747c1f5bc0167ee46e916c66). The Hermes installer retains its 72 adapted skills. The additional upstream skills and hooks stay in the source tree. The older legacy Pulse directory on the Hermes side is not used by this build.

Use Node 26 and Bun. Run these commands from the repository root.

```sh
bun run verify
(cd upstream/LifeOS/install/LIFEOS/PULSE/Observability && bun install --frozen-lockfile --ignore-scripts)
cd pulse-desktop
npm ci --ignore-scripts
npm run build
npm test
npx playwright install chromium
npm run smoke
```

For the synthetic profile tests, set `PULSE_PYTHON` to a Python executable with FastAPI, Pydantic 2 and an HTTP test client installed and set `PULSE_FIXTURES=1`. [The test runner](test/api_runner.py) creates a temporary home. [The Windows integration test](test/desktop.mjs) additionally requires an independent Desktop build, Electron and an isolated Hermes profile. Never point the Windows test at a personal installation.

To bring in a later release, fetch [upstream](https://github.com/danielmiessler/LifeOS), run `git merge -Xsubtree=upstream upstream/main` on an integration branch, compare `git rev-parse HEAD:upstream` with `git rev-parse upstream/main^{tree}`, review the adapters, rebuild and repeat the checks.
