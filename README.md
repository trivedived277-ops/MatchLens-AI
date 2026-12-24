# MatchLens AI ⚽ — v0.5

An independent football intelligence portfolio project: **real match event analytics + an interpretable expected goals model**. Built in React, Vite and Python/scikit-learn.

## Professional product release (v0.5)
- User-supplied MatchLens brand sheet: primary logo in welcome, secondary lockup in navbar, submark inside the workspace and SVG favicon viewport. Source JPEG preserved byte-for-byte; no generated replacement logo.
- Premium Obsidian #0B0D10, Midnight Charcoal #1B1E24, Slate Gray #262A32, Warm Off-White #F4F2ED, and Champagne Gold #C5A059 palette; pitch greens retain functional meaning.
- Responsive layouts, keyboard-focus styles, skip links, semantic navigation, reduced-motion mode and descriptive chart labels.
- Club Match Lab: 114 real named clubs from 2026/27 Premier League, La Liga, Bundesliga, Serie A, Ligue 1 and Primeira Liga (Portugal). Cross-league matchups, user-edited starting XIs, 75 neutral hypothetical ratings, no invented official formations or performance ratings.
- Match Centre: refreshable domestic league fixtures/results, team filters, calculated league tables, bundled public-domain snapshot fallback and explicit missing-score states.
- Optional same-origin FastAPI live-score backend. Requires authorized Football-Data.org API key; **not enabled in the delivered static site**.

## Data coverage and live-score architecture
Club identities and domestic fixtures: [OpenFootball](https://github.com/openfootball/football.json), public domain/CC0, 2026/27, pinned fallback snapshot commit `d2e7f3a19cc33c927bc094a6206e6251475cfa20`. 114 club identities across six leagues (20 English, 20 Spanish, 18 German, 20 Italian, 18 French, 18 Portuguese). Browser refresh reads current provider files; fetched timestamp is not source update timestamp. No guaranteed live score clocks are inferred from dates. UEFA Champions League, Europa League, Conference League and Super Cup have official links where current open feed data cannot be verified.

33 file-specific Wikimedia Commons club identity images (some simplified logos / wordmarks) and all 24 Euro 2024 national flags from MIT-licensed flag-icons are bundled. 81 clubs without verified reuse-compatible crest artwork display a plainly labeled non-official monogram. National flags are not federation crests. No team affiliation, sponsorship or endorsement is claimed. Club names and artwork are used only for team identification. Trademark rights remain with respective owners. Each club image has a source, author and license in the in-app Team artwork & image credits and src/data/team-identities.json. The flag-icons MIT notice is bundled; trademarks and unavailable crests are not inferred.
Match-level scores do not supply individual passes or player locations. Real event
analytics currently work for Euro 2024 only. Live positions for all 22 players
need a licensed tracking feed, e.g. [SkillCorner](https://skillcorner.com/sports/football);
historic open tracking samples are not live. No fabricated live events.

### Optional backend activation (not needed for GitHub Pages)
1. Obtain your own authorized [Football-Data.org API key](https://www.football-data.org/client/register) and confirm competition/data-plan coverage and display terms. Some competitions and live depth require paid plans. No key is bundled or requested in chat. 
2. Build the frontend with `npm ci && npm run build`. Install `python -m pip install -r requirements-server.txt`.
3. Set the two server environment variables from `.env.example`, with `MATCHLENS_ENABLE_LIVE=true` only after authorization, and run `uvicorn server.app:app --host 127.0.0.1 --port 8000`. Open http://127.0.0.1:8000 (same origin). Alternatively build the provided Dockerfile for a server host such as Railway; set secrets in its environment, never in GitHub Pages.
4. In Match Centre select Check live feed. The backend uses one current date-window match request at a time, caches responses for 120 seconds, returns only normalized match scores/status, and reports missing fields and denied plan entitlements without inventing values. When not configured, it returns 503 with a safe error. The public site is static by default.
5. Coverage is provider-dependent. Football-Data.org does not provide a universal passing-coordinate or 22-player tracking feed. Keep attribution visible. No API keys, player tracking, purchased services, login accounts or live production credentials were accessed in this release.

Security: client React escapes text, user inputs are bounded/validated, routes are allowlisted,
fixed provider domains, CSP restricts executable scripts and connection sources, standalone
HTML hashes the inline bundle, outbound requests omit credentials, and optional backend
keeps credentials server-side, uses same-origin requests, caches/limits upstream calls,
applies security headers and hides raw upstream errors. GitHub Pages cannot provide a
private backend; no fake sign-in or account/role claims. Real user authentication,
persistent account data and role authorization require a separately deployed backend
and database; they are not part of this frontend-first release.

## Features
- Browse all 51 UEFA Euro 2024 matches with scorelines from the original data source.
- Non-penalty xG shot map (circle size is model probability), cumulative xG timeline, top chances and team comparisons.
- Recorded starting formations and tactical shift timeline; schematic positional roles, concise formation descriptions and observed passing tendencies.
- Completed passing network, strongest connections, player on-ball event density heatmap.
- Model lab with held-out evaluation, sample size, limitations and transparent dataset coverage.

## Custom Simulation Lab and match-day substitutions

Switch from Real match explorer to **Simulation lab**. Name two fictional teams and
optionally enter 11 custom player names per team. Choose among seven formations
(4-3-3, 4-2-3-1, 4-4-2, 3-5-2, 3-4-3, 5-3-2, 4-1-4-1).
Set relative squad strength, tempo, pressing, attacking width and directness/risk.
Program a halftime formation change, choose 45 or 90 minutes and run using a
reproducible seed. Replay via the minute scrubber, play/pause or full-time controls.

Each team has a starting XI and a seven-player bench (one goalkeeper, two defenders, two midfielders, two forwards). Enter custom names or use synthetic numbered players. Automatic coach decisions consider fatigue, minor knocks and whether the team is trailing late; disable them independently for each team to manage all changes yourself.

- Matches start paused at kick-off. Play or scrub to an in-progress minute, pause, pick the home or away bench, choose a player off/on, queue multiple changes, then confirm at the next modeled minute stoppage. Previous events are preserved exactly; the future is recomputed from the same seed with the new squad. A new intervention after rewinding replaces later planned interventions; rerunning a new seed resets manual plans.
- Five substitutions and three in-play substitution opportunities per team, multiple changes at the same stoppage count as one opportunity, and half-time substitutions do not use an in-play opportunity. No return substitutions. This is a top-tier normal-time ruleset adapted from [IFAB Law 3](https://theifab.com/laws/latest/the-players/), not a complete implementation of competition-specific rules. Extra time, concussion exceptions, added time, referee delays, cards and severe injuries are not modeled.
- Fresh players inherit the vacated tactical slot and start at full condition; outgoing players stop participating and cannot return. Goalkeeper changes are keeper-for-keeper in this simplified engine. Fatigue accumulates with time, pressing, tempo and role; halftime provides a small recovery. Minor synthetic knocks reduce effectiveness and may trigger an automatic replacement. If no substitution is possible, the modeled minor knock remains; severe injuries are deliberately not simulated. Energy affects passing, involvement and effective team strength. Late trailing teams take greater risks; leading teams become more conservative. These are illustrative heuristics, not empirically fitted physiological or tactical models.
- The technical area shows available reserves, exited players, condition, minutes played, used substitutions/windows and a replay-filtered substitution/injury log. Formation boards update on a squad change; all 22 markers on the event pitch are a schematic visualization of current roles and the ball, not real or physics-based trajectories. Both teams' player identities and event participants remain distinct across changes.
- What-if trials replay the same planned decisions using different seeds; when a plan is not feasible in a different match state, the UI reports how many trials rejected a planned intervention.

Every generated match uses the existing tactical/shot/pass/player analytics; it
also includes an animated recent-event pitch trail, live replay score and goal
feed, optional 50-run what-if scenario with wins/draws/average goals/xG and a
downloadable **synthetic-only** JSON event export. Simulation mode works offline
because the Euro 2024-trained model parameters are bundled. Historical exploration
still needs internet to retrieve original events.

**Simulation methodology:** a small seeded stochastic engine creates possession
chains and pass/carry/shot events. Formation roles influence starting locations,
pass targets and a modest shot-creation adjustment. Tempo affects the number
of sequences; strength/press affect possession, completions and opportunities;
width affects lateral locations; risk affects progression and shot frequency.
Shot conversion is sampled from the existing xG probability. A second run
with the exact same seed and inputs is deterministic. Alternate seeds vary
the synthetic events and outcome. A 50-run series reports frequencies, not
calibrated real-world predictions or betting odds. Generated events are not used
to train the xG model, and event trails are not physical full-player tracking.
All simulation output is plainly labeled synthetic.

## Quick start (Windows / macOS / Linux)
Install Node.js 20.19+ or 22.12+ and Python 3.10+ if retraining.

```bash
npm ci
npm run dev
```

Open the URL Vite prints. This is a static frontend; no server credentials, database or cloud account required. It fetches match data from the pinned public source on demand, so the match exploration needs internet access. For a production build:

```bash
npm run build
npm run preview
```

The deployed `docs/index.html` is a one-file browser preview. It needs internet for original match events. The `dist/` output can be served by any static web host (including GitHub Pages). No raw event data is bundled or uploaded.

## Reproducible model

```bash
python -m pip install -r requirements.txt
python scripts/train_xg.py
python -m unittest discover -s tests -p "test_*.py"
npm test
node scripts/verify_data.mjs
npm run build
npm run test:ui
```

Train on Euro 2024 match events only. Raw events are fetched directly from StatsBomb and cached in ignored `.cache/`. Exported JSON contains model coefficients, scaling parameters, source metadata and aggregate evaluation only. A grouped split prevents shots from the same match being used for both train and test. Features: distance to goal, visible goal angle, header flag, open-play flag. Drop penalties, shootout attempts and coordinates outside the documented pitch. The UI uses identical feature equations. A constant training-goal-rate baseline is included.

The **model is educational**, not a professional-grade prediction service or StatsBomb's xG. It lacks goalkeeper location, defender pressure, possession context beyond the few features, and player tracking. ROC-AUC is discrimination, not an accuracy percentage or a guarantee of future performance. Passing proxies and nominal formations describe recorded event data; they do not establish coach intent or off-ball movement.

## Extension: FIFA World Cup 2026 and UEFA Champions League 2024/25
**Not trained in this release.** The canonical StatsBomb dataset snapshot does not include these competition-seasons. Match-score datasets cannot support shot-level expected goals. Third-party event datasets require provenance and license verification before use. No invented or proxy match data is used.

The importer is ready for authorized shot-level CSVs. Normalize coordinates to 120 x 80 with attack toward x=120. The exact accepted columns are:

```csv
match_id,x,y,body_part,shot_type,outcome,is_shootout
```

Use canonical body part (Head, Left Foot, Right Foot, Other), shot type (Open Play, Free Kick, Corner, Penalty, Other Set Piece), and outcome (Goal, Saved, Blocked, Off Target, Post, Other Non-Goal). Include match ID and one boolean shootout flag; unknown values fail validation. Source license and dataset name must be supplied. Do not import data you are not licensed to use.

```bash
python scripts/train_xg.py --extra-shots path/to/wc2026.csv "FIFA World Cup 2026" "authorized-source-and-license" --extra-shots path/to/ucl2425.csv "UEFA Champions League 2024/25" "authorized-source-and-license"
```

This retrains xG with grouped match holdouts and per-source shot counts. The browser match explorer currently supports Euro 2024; adding tactical views for extra competitions requires full event/lineup data, not just a shots file.

## Data attribution and conditions
Data source: [StatsBomb Open Data](https://github.com/hudl/open-data), pinned commit `4b73468fc5b0f1950f9f66fada70ad3a4f9327cb`. See the [StatsBomb Public Data User Agreement](https://github.com/hudl/open-data/blob/4b73468fc5b0f1950f9f66fada70ad3a4f9327cb/LICENSE.pdf). Official logo sourced from the repository and displayed in the dashboard. This is independent non-commercial education and not endorsed by StatsBomb. Do not redistribute the original data or use it commercially. Match data is loaded directly from the provider; only the analytical model/aggregate results are packaged.

## Repository layout
- `src/analytics.js`: feature engineering, rankings and event transformations
- `src/simulator.js`: seeded custom match engine and Monte Carlo scenario series
- `scripts/smoke_ui.mjs`: compiled React offline simulation smoke test
- `src/main.jsx`: dashboard and visualizations
- `src/BrandArtwork.jsx`, `src/TeamIdentity.jsx`: supplied brand viewports, attributed team icons, and fallbacks
- `src/data/team-identities.json`, `src/assets/team-identities/`: verified image manifest, assets and license; `scripts/fetch_team_identities.py` reproduces source selection
- `src/style.css`: responsive visual system
- `src/data/xg-model.json`: trained coefficients and validation summary
- `scripts/train_xg.py`: reproduce model and ingest authorized extra shots
- `scripts/verify_data.mjs`: real-match integration checks
- `tests/`: JavaScript unit tests and Python import tests

## Roadmap
1. Verify authorized shot/event data for 2026 World Cup and 2024/25 UCL, then retrain and report competition-specific holdout performance.
2. Match comparison reports, richer match rules and validation of the synthetic match engine against authorized event data.
3. Calibrated model with additional features if appropriately licensed tracking/freeze-frame data becomes available.

AI-assisted initial implementation; review the model, code and validation before presenting the project.


## GitHub Pages deployment

The repository includes the compiled single-file preview at `docs/index.html`
plus `docs/.nojekyll`. In GitHub's repository settings, select Pages → Build and
deployment → Deploy from a branch → `main` → `/docs`, then Save. No server or
database is required. The deployed URL appears on the Pages settings screen.
When updating the project, regenerate and copy the preview:

```bash
npm ci
npm test
npm run build
npm run test:ui
python scripts/package_preview.py
```

Copy `MatchLens-AI-preview.html` to `docs/index.html` and commit the updated
sources and docs file. Do not commit the raw event cache. The static site fetches
authorized event data directly from the provider, and offline Simulation Lab is
independent of that connection.

## Live showcase and deployment note

The current public GitHub Pages site is [MatchLens AI](https://trivedived277-ops.github.io/MatchLens-AI/) and the free branded site is [MatchLens Lab](https://matchlens-lab.pages.dev/). These were manually deployed, so uploading this archive alone does not update either site. For the existing Cloudflare Pages direct-upload project, upload only the compiled standalone `docs/index.html` at the root of the new deployment. To update the current GitHub Pages root deployment, replace its root `index.html` with the standalone compiled file (not the Vite development entry point). The full source ZIP retains the normal `docs/` publishing path.
