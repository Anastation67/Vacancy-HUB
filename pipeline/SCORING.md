# Scoring rubric (stage 2: Claude, on command «Оцени входящие»)

Stage 1 (Apps Script) only removes unambiguous mismatches. Stage 2 scores what is left.
Fit is not a gut number: Claude fills six sub-scores, each with a short evidence quote
from the vacancy text, and fit is their sum. Same input → same breakdown → explainable result.

| Sub-score | Max | How it is scored |
|---|---|---|
| Role match | 30 | DS / DA / Product (PM, PO, product analyst) / ML-AI / RA = 25–30. Adjacent (BI, insight, business analyst with real data work, quant research) = 12–24. Data appears only in passing = 0–11. |
| Level | 20 | Graduate / junior / entry / 0–2 years = 20. 2–3 years = 10 (`Stretch`). Level not stated, mid-sized team = 8. |
| Skills overlap | 20 | Required skills found in the CVs (Python, SQL, statistics, ML, experimentation, recommender systems, dashboards, stakeholder work). Roughly 20 × share of must-haves covered. Each claimed skill needs a CV basis. |
| Location & format | 10 | London / UK remote = 10. Dubai = 8. Russia-remote or remote-from-abroad = 6. Unclear = 5. |
| Eligibility | 10 | UK role: Graduate visa is enough unless the text says otherwise = 8–10; sponsor-licensed employer adds certainty. SC/DV clearance or "UK nationals only" = 0 and flagged. |
| Timing | 10 | Open deadline or rolling, start fits = 10. Deadline unknown = 5. Graduate intake 2026 (already missed) or deadline passed = 0. |

**Skills gate.** Stage 1 judges titles only and keeps entry-level schemes (graduate, intern,
trainee, junior) in any profession. Such a role counts only if its text requires her technical or
quantitative skills. Role match < 12 and skills overlap < 8 → dropped, never shown in review.

**Buckets**
- `fit ≥ 70` → **yes** (goes to the top of the digest)
- `50–69` → **review** (the job seeker decides; protects against missed matches)
- `< 50` → **no** (kept in staging with the breakdown, never deleted)

**Two passes (as in H_rules):** pass 1 scores from the email card (`confidence: low`).
Every row with pass-1 fit ≥ 45 gets pass 2: Claude opens the vacancy page and rescores
from the full text (`confidence: high`). Closed vacancy → `"status": "closed"`.

**Output:** the H-mode JSON contract is unchanged (`title, company, location, url, deadline,
salary, track, sponsor, fit, confidence, why, have, gaps`). The sub-score breakdown and
evidence quotes go into the staging spreadsheet (`Inbox` tab), not into the JSON.

**Calibration (later):** a labelled set of 50–80 past vacancies (fits / does not fit)
is used to measure recall (missed good roles) and precision (junk shown), and to tune the
weights above. Not part of v1.
