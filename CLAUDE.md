# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Vanilla JS quiz app for the 2026 Strasbourg municipal elections. Users rate anonymized candidate program excerpts (agree/neutral/disagree), then see affinity scores revealing which candidate each excerpt belongs to. No frameworks, no build system, no dependencies.

## Development

**Run locally** (from the parent directory, not from `pour-qui-voter/`):
```bash
cd "/Users/mcamargo/Code/Personal projects/Municipales Stasbourg 2026"
python3 -m http.server 8081
# Then open http://localhost:8081
```

**Regenerate excerpts** (requires Claude CLI):
```bash
cd "/Users/mcamargo/Code/Personal projects/Municipales Stasbourg 2026"
bash generate-extraits.sh
```
The script runs candidate extraction in parallel to avoid AI ordering bias. Source programs are in `../Programmes/`, output goes to `Extraits/*.md`.

There are no tests, no linter, and no build step.

## Architecture

Single-page app with three screens: welcome → quiz → results. All logic is in `app/app.js`.

- **Candidates** are hardcoded in the `candidates` array at the top of `app.js`
- **Excerpts** are fetched at runtime from `Extraits/<CandidateName>.md` — simple markdown bullet lists (`- text`)
- **Quiz flow**: `init()` → `buildQuiz()` (selects N random excerpts per candidate, shuffles via Fisher-Yates) → `showQuestion()` → `recordAnswer()` → `showResults()`
- All state is in global variables (`extraitsData`, `candidates`, `answers`, etc.)

## Deployment

GitHub Pages via `.github/workflows/deploy.yml`. Deploys the `app/` directory on push to `master`. No build step needed.

## Key Conventions

- All UI text and comments are in **French**
- The app directory (`app/`) contains only what gets deployed: `index.html`, `app.js`, `style.css`
- `Extraits/` lives at repo root (not inside `app/`) and is fetched via relative paths at runtime
