# AI content drafts

All generation is an offline CLI operation. Set `ANTHROPIC_API_KEY` in the shell environment; never place it in a file. `generate.mjs` defaults to three items, `claude-haiku-5-5`, and `tienganh1v1`. Use `--game tienganh1v1|hoctoan|noitu`, `--count 1..10`, `--model MODEL`, and `--dry-run`. Dry run makes no network request.

Generated data is saved under `content-drafts/` with `approved: false`. Inspect with `node scripts/ai-content/review.mjs`; approve or reject one item with `node scripts/ai-content/review.mjs FILE.json INDEX true|false`. Only approved records are eligible for merge. Validate generated facts and wording manually before approval.

`merge.mjs` validates required keys, lengths, banned wording and duplicate content before writing approved records to `src/games/<game>/data/ai-content.json`. These are separate reviewed data bundles; source code and authored runtime banks are never rewritten by the CLI.

The optional `game-hint` Edge Function has no effect until migration 016 is applied, the function is deployed with `ANTHROPIC_API_KEY`, and the `ai_hints` flag is enabled. The database quota defaults to eight hints/user/day and caps configuration at fifty. No key is used by browser code.
