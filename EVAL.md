# Evaluation log

Labels: 1 = would apply, 0 = no, ? = unsure, x = not a live vacancy. Labelled by the job seeker.
Numbers are per bucket of the stage-1 prefilter; population estimates weight each bucket by its size.

## Round 1 — tuning set (2026-12-05, 70 rows, title + location only)
| Bucket | Rows | Good (1) | Note |
|---|---|---|---|
| Inbox | 45 | 38 | 1 clear "no" |
| Dropped | 15 | 4 | Actuarial / Sales graduate, QS intern, "Lead – Associate or VP" |
| Other | 10 | 5 | Technical BA, CRM, training contract… |
Estimated prefilter recall ≈ 72%. Rules were changed using these rows, so they are not reused for scoring.

## Round 2 — holdout (2026-12-05, 50 unseen rows after a clean rebuild, with links)
| Bucket | Rows (population) | Good (1) | Estimated good in population |
|---|---|---|---|
| Inbox | 25 (242) | 10 of 24 live | ≈ 101 |
| Dropped | 15 (124) | 1 | ≈ 8 |
| Other | 10 (48) | 2 | ≈ 10 |

- **Prefilter recall ≈ 85%** (101 / 119). Lost: a consulting role (dropped as business development), a technology consultant and a regulatory specialist (no target keyword).
- **Inbox precision ≈ 42%** (high priority 7/11 = 64%, low priority 3/13 = 23%). Expected: stage 1 is a cheap, generous gate; stage 2 (Claude, full text) does the precise scoring.
- Main false positives: developer roles (Java, C++, SWE graduate), generic internships, places outside London named in the title, a physiotherapy "graduate" role.

Fixes after round 2 (developer rule, internships only in her field, place-in-title, consulting rescue, entry-level exclusions, email-chrome filter).
On the holdout itself (now in-sample, so optimistic): 12 of 13 good kept, 5 of 36 "no" kept.

## Stage 2 dry run (2026-12-05, manual pass-1 rubric on the 25 holdout Inbox rows)
- ≥ 70 (shortlist): 4 rows, all labelled 1.
- 50–69 (review): 6–8 rows, about half labelled 1.
- Missed: LLM research internship 2026, dropped by the "2026 intake" timing rule → prompt fixed to check dates instead of the year in the title.

## Next
- Fresh holdout of ~50 rows after a week of new alerts (rules unchanged in between).
- Compare the real scheduled brief with labels (pass 2 included).
