# Vacancy Hub

![tests](https://github.com/Anastation67/vacancy-hub/actions/workflows/test.yml/badge.svg)

A personal job-search pipeline that turns **~40 job-alert emails a day** (about 1,300 a month from
LinkedIn, Glassdoor, Indeed, CV-Library, Totaljobs, targetjobs, Bright Network, university careers and others)
into a short, explainable list of vacancies worth applying to.
It costs nothing to run: Google Apps Script for the deterministic part, an LLM (Claude) for the judgement part.

The interesting part is not the code but the **evaluation**: the filter was tuned on hand-labelled data and then
measured on a held-out sample it had never seen.

## The problem

Job boards send alerts that are mostly noise: senior roles, wrong profession, wrong city, duplicates of the
same vacancy from five boards. Reading them all by hand takes an hour a day; asking an LLM to read them all
burns through usage limits and silently drops things. I wanted a pipeline that is **cheap, auditable and
never loses a good vacancy without telling me why**.

## Architecture

```
Gmail label "job-alerts"           (any job board, any HTML layout)
        │
        ▼
Stage 1 · Apps Script prefilter    deterministic, no AI, runs daily at 05:00
   extract job cards from HTML  →  canonicalise URLs + de-duplicate  →  hard filters
        │                                  │                               │
        ▼                                  ▼                               ▼
   Inbox (to score)               Other (no target keyword)        Dropped (reason recorded)
        │                  — staging spreadsheet, every row kept —
        ▼
Stage 2 · LLM rubric scoring       six sub-scores with evidence quotes, 2nd pass on full vacancy text
        │
        ▼
Daily brief: "apply" (fit ≥ 70) and "check yourself" (50–69)
```

**Why two stages?** Stage 1 is free, fast and reproducible, so it does the boring 60% of the work:
removing obvious mismatches. Stage 2 is expensive and fuzzy, so it only sees what survives.

## Design principles

- **Nothing disappears silently.** Every extracted card ends in Inbox, Other or Dropped, with a reason.
- **Hard filters only for unambiguous cases** (Senior / Lead / Head of, 3+ years required, wrong profession,
  location clearly outside the target regions, unpaid, PhD required). When in doubt, the card goes forward.
- **Sender-agnostic extraction.** One HTML tokenizer finds job cards in any alert email, so a new job board
  needs no new parser. Emails where no card was found are listed in a `Log` tab.
- **Explainable scoring.** Fit is the sum of six sub-scores, each backed by a quote from the vacancy
  (see [`SCORING.md`](SCORING.md)), not a gut number.
- **The human stays in control.** The personal application tracker is only written on explicit command.

## Evaluation

Ground truth: I labelled samples by hand **independently** of the pipeline's decisions
(1 = would apply, 0 = no). Because the buckets have very different sizes, each bucket was sampled separately
and the estimates are weighted by bucket size. Full log: [`EVAL.md`](EVAL.md).

| Round | Data | Result |
|---|---|---|
| 1 · tuning | 70 labelled rows | recall ≈ 72%; rules changed using these rows, so they are not reused for scoring |
| 2 · holdout | 50 **unseen** rows after a clean rebuild | **recall ≈ 85%**, Inbox precision ≈ 42% (64% in the high-priority group) |
| Stage 2 dry run | 25 Inbox rows | all 4 rows scored ≥ 70 were labelled "would apply" |

Low stage-1 precision is deliberate: it is a cheap, generous gate, and the LLM stage does the precise scoring.
The errors found on the holdout (developer roles, generic internships, a non-target city in the title)
became regression tests in [`test/filters.test.js`](test/filters.test.js).

A fresh holdout after a week of new alerts, with the rules frozen, is planned to check the numbers hold.

## Repository

| File | What it does |
|---|---|
| `src/Config.js` | All tunable rules: Gmail labels, keyword lists, seniority, locations, experience |
| `src/Extract.js` | HTML → tokens → job cards (title, company, location, salary, url) |
| `src/Filters.js` | `classify()` into inbox / other / dropped, `dedupKey()`, `canonicalUrl()` |
| `src/Main.js` | Apps Script entry points: `runPrefilter`, `installDailyTrigger`, `resetSeen`, `reprocessLastDays` |
| `test/` | Node regression tests built from labelled examples |
| `SCORING.md` | Stage-2 rubric used by the LLM |
| `EVAL.md` | Evaluation log |

Run the tests (Node 18+, no dependencies):

```bash
npm test
```

The Apps Script files are plain ES5 and are loaded into a Node `vm` context for testing,
so the same code runs in Google's runtime and in CI.

## Setup (≈10 minutes)

1. In Gmail, create a label `Vacancy Hub/job-alerts` and a filter that puts job-alert emails into it.
2. Open <https://script.google.com> → **New project** → name it `Vacancy Hub`.
3. Create four script files named like those in `src/` (`Config`, `Extract`, `Filters`, `Main`),
   paste each file's content, and delete the default `Code.gs`.
4. Edit the keyword and location lists in `Config.js` for your own search.
5. Select `runPrefilter` → **Run** → allow access to Gmail and Sheets.
   A spreadsheet **"Vacancy Hub — Inbox (auto)"** appears in Drive with tabs Inbox / Other / Dropped / Log / Seen.
   Optional: add a tab **Applied** (columns Company, Job Position, e.g. via `IMPORTRANGE` from your application tracker); roles listed there go to Dropped as "already applied".
   (To use a spreadsheet in another Google account, put its ID in `STAGING_SHEET_ID` and share it as Editor.)
6. Optional: run `installDailyTrigger` once to process new emails every morning.

## Privacy

No personal data lives in this repository: no emails, no spreadsheet IDs, no CVs.
Emails and results stay in the owner's Google account. Test fixtures use public job titles and company names only.

## Stack

Google Apps Script (JavaScript ES5) · Gmail & Sheets APIs · Node.js tests · GitHub Actions · Claude for stage 2
