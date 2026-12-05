/**
 * Config.js — everything the owner may want to tune lives here.
 * Rule of thumb: hard filters reject only UNAMBIGUOUS mismatches. Anything uncertain goes on.
 */
var CONFIG = {
  SOURCE_LABEL: 'Vacancy Hub/job-alerts',
  DONE_LABEL: 'Vacancy Hub/prefiltered',      // added after processing; inbox is never touched
  // Staging spreadsheet ID (the part of the link between /d/ and /edit). It may live in ANOTHER Google
  // account: share it with the account that runs this script as Editor. Empty -> a new file is created here.
  STAGING_SHEET_ID: '',
  STAGING_SHEET_NAME: 'Vacancy Hub — Inbox (auto)', // separate file, NOT the personal status tracker
  MAX_THREADS_PER_RUN: 300,
  MAX_RUN_SECONDS: 300,                           // stop before Apps Script's 6-minute limit; next run continues
  LOOKBACK_DAYS: 2,                               // only alerts from the last 2 days are read

  // CORE: clearly in her field -> Inbox with priority "high".
  CORE: /\b(data|analytics|scien(ce|tist)|machine learning|ml|ai|artificial intelligence|llm|nlp|genai|product|research assistant|research associate|quant(itative)?|insights?|bi|business intelligence|statistic(s|ian)|econometric(s|ian)|model(l)?ing|python|sql|annotat(or|ion)|evaluator|prompt|rater|crm)\b/i,

  // Emails that are not job alerts (newsletters, account notices) are skipped by subject.
  SKIP_SUBJECTS: /(top news|news you might have missed|bonus this year|win £|new message|primary email|still interested|webinar|invitation to|event|newsletter|congratulations on your first match)/i,

  // Student-only formats: she has finished her MSc.
  STUDENT_ONLY: /\b(spring insight|spring week|insight (programme|program|day|week)|undergraduate|first[- ]year|penultimate|industrial placement|placement year|year in industry|sandwich|apprentice(ship)?|school leaver)\b/i,

  // Title must contain one of these to be a "target" role (Data, Analyst, Product, ML/AI, RA, Graduate, Gig).
  TARGET: /\b(data|analyst|ba|crm|consultant|consulting|junior|jnr|training contract|analytics|analytical|scien(ce|tist)|machine learning|ml|ai|artificial intelligence|llm|nlp|product|research|researcher|quant(itative)?|insights?|bi|business intelligence|statistic(s|ian)|model(l)?ing|econom(ist|ics)|graduate|grad|intern(ship)?|trainee|placement|annotat(or|ion)|evaluator|prompt|rater|labell?ing|python|sql)\b/i,

  // Seniority: always rejected (project rule: Senior / Lead / Principal / Staff / Head of / Director / VP).
  SENIORITY: /\b(experienced|distinguished|senior|sr\.?|snr|lead|principal|staff|head of|director|vp|vice president|chief|partner|executive director|managing director)\b/i,

  // Wrong profession: rejected only if the title has NO target keyword ("Tax Data Analyst" survives).
  WRONG_PROFESSION: /\b(teacher|teaching|tutor(?!.*\bai\b)|nurse|nursing|carer|care assistant|pharmac|dental|doctor|gp|physio|accountan(t|cy)|aca|acca|cta|att|cima|audit|tax|bookkeep|payroll|solicitor|lawyer|paralegal|legal|barrister|sales|account (manager|executive)|business development|recruit(er|ment)|customer service|call centre|driver|warehouse|chef|cook|cleaner|receptionist|retail|cashier|electrician|plumber|mechanic|technician|civil engineer|mechanical|electrical|construction|surveyor|architect|cyber ?security|devops|sre|network engineer|cloud engineer|c#|\.net|java\b|frontend|front-end|backend|back-end|full[- ]stack|ios|android|embedded|firmware|hr|human resources|marketing executive|copywriter|social media|graphic design|translator|interpreter|microbiolog|chemist|laborator|physiotherap|supply chain|procurement|logistics|settlements?|treasury|payments operations|operations internship|mobile engineering|systems engineer|software engineer|brands?|marketing|communications|pr\b|events?|hospitality|fp ?& ?a|fpanda|credit risk operations)\b/i,

  // Wrong profession even WITH a target keyword (e.g. "Audit Graduate", "Tax Graduate Scheme").
  WRONG_PROFESSION_STRICT: /\b(audit|tax|aca|acca|cta|att|accountancy|solicitor|trainee solicitor|teacher|nurse)\b/i,
  // An analyst/insight title is never dropped for its domain ("Marketing Analyst", "Sales Operations Analyst").
  // ENTRY_LEVEL: graduate-level titles are kept (Inbox, low) even in another profession (not the STRICT list): her labels and applications show she applies to such schemes.
  ENTRY_LEVEL: /\b(graduate|grad|intern(ship)?|trainee|placement|junior|jnr|entry[- ]level|training contract|scheme)\b/i,

  // DEVELOPER: pure software-development roles (holdout labels 2026-12-05: Java / C++ / SWE grad / systems developer = 0).
  DEVELOPER: /\b(developer|software engineer(ing)?|software development|java|c\+\+|c#|\.net|full[- ]?stack|front[- ]?end|back[- ]?end|devops|web developer)\b/i,
  DEVELOPER_RESCUE: /\b(data scien(ce|tist)|machine learning|ml engineer|analyst|analytics|research|bi developer|business intelligence)\b/i,
  // ENTRY_NO_OVERRIDE: professions where a "graduate" title still means a different career (physio, teaching...).
  ENTRY_NO_OVERRIDE: /\b(physio(therap(y|ist))?|teacher|teaching|tutor|nurse|nursing|dental|doctor|pharmac\w*|carer|care assistant|chef|cook|cleaner|driver|electrician|plumber|mechanic|technician|hospitality|mobile communications|communications)\b/i,
  // NON_LONDON_IN_TITLE: a place outside London named in the title (e.g. "Trainee - Glasgow", "Leeds ... Programme").
  NON_LONDON_IN_TITLE: /\b(leeds|manchester|glasgow|edinburgh|birmingham|bristol|newcastle|guernsey|jersey|belfast|cardiff|peterborough|colchester|preston|lancaster|milton keynes|sheffield|liverpool|nottingham|leicester|southampton|plymouth|bath|inverness|elgin|middlesbrough|king'?s lynn|wakefield|dewsbury|mansfield|worksop|pembrokeshire|weston super mare|dublin|ireland|scotland|wales|guangzhou|hong kong|singapore|new york|paris|frankfurt|warsaw|kraków|krakow|bengaluru|bangalore)\b/i,

  ANALYST_RESCUE: /\b(analyst|analytics|insights?|reporting)\b/i,
  STRICT_RESCUE: /\b(data|analytics|scien(ce|tist)|machine learning|ai|product|quant)\b/i,

  UNPAID: /\b(unpaid|volunteer|voluntary)\b/i,
  PHD_REQUIRED: /\b(phd|postdoc(toral)?|post-doc)\b/i,

  // Experience: 3+ years -> reject (project rule). 2–3 years -> keep (Stretch), decided later by Claude.
  // Only fires on phrases that mention experience, so "3-year graduate programme" is NOT dropped.
  EXPERIENCE_3PLUS: /\b([3-9]|1\d)\s*\+?\s*(?:-|–|to)?\s*\d*\s*(?:years?|yrs)['’]?\s+(?:of\s+)?(?:[a-z-]+\s+){0,3}experience\b/i,

  // Location: reject only when a location IS given and clearly outside the target regions.
  LOCATION_OK: /\b(london|greater london|city of london|westminster|camden|islington|hackney|southwark|lambeth|wandsworth|kensington|chelsea|hammersmith|ealing|croydon|stratford|canary wharf|shoreditch|uxbridge|harrow|romford|kingston|richmond|wimbledon|bromley|enfield|barnet|ilford|hounslow|heathrow|wembley|greenwich|lewisham|white city|hammersmith|remote|anywhere|worldwide|work from home|wfh|dubai|uae|united arab emirates|abu dhabi|russia|moscow|россия|москва|emea|europe)\b|\b(E|EC|N|NW|SE|SW|W|WC)\d/i,
  LOCATION_AMBIGUOUS: /^(united kingdom|uk|england|great britain|gb|hybrid|on-?site|in office|office based|multiple locations|various|nationwide)$/i,
  // A "location" that is really a company name (parsing slip) must never cause a drop.
  LOCATION_COMPANY_LIKE: /\b(ltd|limited|plc|llp|inc|group|recruit(ment|ing)?|consult(ing|ancy)?|solutions|partners|services|knight|global|technolog(y|ies)|uk)\b/i,
  MAX_MILES_FROM_LONDON: 15,                      // CV-Library style "(9 miles away)" from a London search
};
