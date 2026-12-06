/**
 * Filters.js — deterministic pre-filter ("face control at the door").
 * classify(job) -> { bucket: 'inbox' | 'other' | 'dropped', reason }
 *   inbox   : target role, no hard mismatch -> goes to Claude for scoring
 *   other   : no hard mismatch but no target keyword -> kept for a human skim, not sent to Claude
 *   dropped : unambiguous mismatch, reason recorded (nothing disappears silently)
 */
function classify(job, cfg) {
  cfg = cfg || CONFIG;
  var title = job.title || '';
  var text = [job.title, job.snippet].join(' ');
  var loc = (job.location || '').trim();
  var hasTarget = cfg.TARGET.test(title);
  var hasCore = cfg.CORE.test(title);

  var entry = cfg.ENTRY_LEVEL.test(title);
  var otherProfession = '';
  // "Lead" next to "Associate" is a team-lead title at associate grade (e.g. JPMC "... Lead - Associate or Vice President"); "Associate or VP" ranges are kept too: not a seniority drop.
  var senTitle = /\bassociate\b/i.test(title) ? title.replace(/\blead\b|\bor (vice president|vp)\b/ig, ' ') : title;
  if (cfg.SENIORITY.test(senTitle)) return drop_('seniority: ' + match_(cfg.SENIORITY, senTitle));
  if (cfg.WRONG_PROFESSION_STRICT.test(title) && !cfg.STRICT_RESCUE.test(title))
    return drop_('profession: ' + match_(cfg.WRONG_PROFESSION_STRICT, title));
  if (cfg.STUDENT_ONLY.test(title)) return drop_('student-only: ' + match_(cfg.STUDENT_ONLY, title));
  if (cfg.DEVELOPER.test(title) && !cfg.DEVELOPER_RESCUE.test(title))
    return drop_('developer role: ' + match_(cfg.DEVELOPER, title));
  if (cfg.NON_LONDON_IN_TITLE.test(title) && !/\blondon\b/i.test(title))
    return drop_('location in title: ' + match_(cfg.NON_LONDON_IN_TITLE, title));
  // Internships only when clearly in her field (holdout labels: generic / technology internships = 0, LLM research internship = 1).
  if (/\bintern(ship)?s?\b/i.test(title) && !hasCore) return drop_('internship outside her field');
  if (!hasCore && !cfg.ANALYST_RESCUE.test(title) && cfg.ENTRY_NO_OVERRIDE.test(title))
    return drop_('profession: ' + match_(cfg.ENTRY_NO_OVERRIDE, title));
  var consulting = /\bconsult(ant|ing)\b/i.test(title);
  if (!hasCore && !cfg.ANALYST_RESCUE.test(title) && cfg.WRONG_PROFESSION.test(title)) {
    if (!entry && !consulting) return drop_('profession: ' + match_(cfg.WRONG_PROFESSION, title));
    otherProfession = match_(cfg.WRONG_PROFESSION, title);
  }
  if (cfg.UNPAID.test(title) && !/research assistant/i.test(title)) return drop_('unpaid');
  if (cfg.PHD_REQUIRED.test(title)) return drop_('PhD role');
  var exp = cfg.EXPERIENCE_3PLUS.exec(text);
  if (exp) return drop_('experience: ' + exp[0]);
  if (loc && isWrongLocation_(loc, cfg)) return drop_('location: ' + loc);

  if (otherProfession) return { bucket: 'inbox', reason: 'entry-level, other profession: ' + otherProfession, priority: 'low' };
  if (!hasTarget) return { bucket: 'other', reason: 'no target keyword in title' };
  // priority: high = clearly in her field; low = generic analyst / graduate / intern title, scored after "high"
  return { bucket: 'inbox', reason: '', priority: hasCore ? 'high' : 'low' };
}

function isWrongLocation_(loc, cfg) {
  var miles = /\((\d+)\s*miles? away\)/i.exec(loc);
  if (miles) return +miles[1] > cfg.MAX_MILES_FROM_LONDON;
  if (cfg.LOCATION_OK.test(loc)) return false;
  var bare = loc.replace(/\s*\(.*\)\s*$/, '');
  if (cfg.LOCATION_AMBIGUOUS.test(bare)) return false;
  if (cfg.LOCATION_COMPANY_LIKE.test(loc)) return false;
  return true;
}

function drop_(reason) { return { bucket: 'dropped', reason: reason }; }
function match_(re, s) { var m = re.exec(s); return m ? m[0] : ''; }

function norm_(s) {
  return String(s || '').toLowerCase()
    .replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9а-я ]+/g, ' ')
    .replace(/\b(ltd|limited|plc|inc|llp|group|uk|the)\b/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

/** Normalised key for de-duplication: same role at same company = one row. */
function dedupKey(job) { return norm_(job.title) + '|' + norm_(job.company); }

/**
 * Roles she already applied to (read-only copy of her Job_Tracker "Applications" in the staging tab "Applied").
 * Match = same company (one name contains the other) AND same role (one title contains the other).
 */
function buildApplied(rows) {
  return (rows || []).map(function (r) { return { co: norm_(r[0]), title: norm_(r[1]) }; })
    .filter(function (a) { return a.co.length >= 2 && a.title.length >= 3; });
}
function isApplied(job, applied) {
  var co = norm_(job.company), t = norm_(job.title);
  if (!co || !t) return false;
  var has = function (a, b) { return a === b || (a.length >= 3 && b.length >= 3 && (a.indexOf(b) >= 0 || b.indexOf(a) >= 0)); };
  return (applied || []).some(function (a) { return has(a.co, co) && has(a.title, t); });
}

/** Canonical URL where the board exposes a stable job id (helps de-dup and later link checks). */
function canonicalUrl(url) {
  var m = /linkedin\.com\/(?:comm\/)?jobs\/view\/(\d+)/i.exec(url || '');
  if (m) return 'https://www.linkedin.com/jobs/view/' + m[1];
  m = /[?&]jobListingId=(\d+)/i.exec(url || '');
  if (m) return 'https://www.glassdoor.co.uk/job-listing/j?jl=' + m[1];
  return url || '';
}

if (typeof module !== 'undefined') module.exports = { classify: classify, dedupKey: dedupKey, buildApplied: buildApplied, isApplied: isApplied, canonicalUrl: canonicalUrl };
