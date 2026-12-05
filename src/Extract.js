/**
 * Extract.js — sender-agnostic extraction of job cards from alert-email HTML.
 * Pure functions: runs in Google Apps Script and in Node (for tests).
 */

var BLOCK_TAGS = /^(td|tr|th|table|tbody|thead|p|div|br|li|ul|ol|h[1-6]|section|article|header|footer|center|span-block)$/i;

var BOILERPLATE = /^(unsubscribe|view( all)?( matching)?( jobs)?|see (more|all)( jobs)?|apply( now)?|easy apply|save|privacy( policy)?|terms|manage|edit( alert)?|create|help|help centre|go to dashboard|dashboard|my jobs|update profile|manage profile|contact us|read more|see the full role|read the full job description here|view job|view details|facebook|twitter|linkedin|instagram|youtube|blog|thanks|here|log ?in|sign ?in|download|settings|email settings|show more|more jobs|\.|built by|view more|at|to update your job alert settings ?:?|apply on company site|new job opportunity based on your recent search|your preferences:?|job preferences:?|strong fit|good fit|great fit|cancel this job alert|manage job alerts?)$/i;

// Links that point to a single vacancy start a card even if the title has no hint word.
var JOB_URL_RE = /jobs\.html\?id=|\/jobs\/view\/|job-detail|joblisting|\/graduate-jobs\/[^\/]+\/[^\/?]+|\/job\/\d|viewjob|\/rc\/clk|\/jobs\/[a-z0-9-]+-\d{5,}/i;

function decodeEntities_(s) {
  for (var i = 0; i < 2 && /&[#a-z0-9]+;/i.test(s); i++) s = decodeOnce_(s);   // some senders double-encode
  return s;
}

function decodeOnce_(s) {
  return s
    .replace(/&middot;/gi, '·').replace(/&bull;/gi, '•')
    .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&pound;/gi, '£').replace(/&euro;/gi, '€').replace(/&ndash;/gi, '–').replace(/&mdash;/gi, '—')
    .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(+n); })
    .replace(/&#x([0-9a-f]+);/gi, function (_, n) { return String.fromCharCode(parseInt(n, 16)); });
}

function clean_(s) {
  return decodeEntities_(s)
    .replace(/[​-‍﻿͏­]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** HTML -> flat list of tokens {type:'text'|'link'|'break', text, href}. */
function tokenize(html) {
  html = String(html || '')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(style|script|head|title)[\s\S]*?<\/\1>/gi, ' ');
  var tokens = [];
  var re = /<\/?([a-zA-Z0-9:-]+)([^>]*)>|([^<]+)/g;
  var m, inLink = null;
  while ((m = re.exec(html)) !== null) {
    if (m[3] !== undefined) {
      var t = clean_(m[3]);
      if (!t) continue;
      if (inLink) inLink.text += (inLink.text ? ' ' : '') + t;
      else tokens.push({ type: 'text', text: t });
      continue;
    }
    var tag = m[1].toLowerCase();
    var closing = m[0].charAt(1) === '/';
    if (tag === 'a') {
      if (!closing) {
        var hm = /href\s*=\s*["']([^"']*)["']/i.exec(m[2]);
        inLink = { type: 'link', text: '', href: hm ? decodeEntities_(hm[1]) : '' };
      } else if (inLink) {
        var parts = inLink.text.split('¦').map(clean_).filter(function (x) { return x; });
        inLink.text = parts.join(' ');
        inLink.parts = parts;
        if (inLink.text) tokens.push(inLink);
        inLink = null;
      }
    } else if (BLOCK_TAGS.test(tag)) {
      if (inLink) { inLink.text += ' ¦ '; continue; }
      if (tokens.length && tokens[tokens.length - 1].type !== 'break') tokens.push({ type: 'break' });
    }
  }
  return tokens;
}

var TITLE_HINT = /\b(analyst|analytics|scientist|science|data|engineer|developer|researcher|research|assistant|associate|graduate|intern(ship)?|trainee|consultant|manager|product|owner|specialist|officer|executive|coordinator|lead|head|director|programme|program|scheme|placement|quant|quantitative|machine learning|ml|ai|bi|insight|modell?er|statistician|economist|architect|tester|qa|annotator|evaluator|tutor|teacher|accountant|auditor|administrator|advisor|adviser|representative|operator|technician|designer|writer|editor|volunteer|apprentice|junior|senior|principal|staff)\b/i;

function looksLikeTitle_(t) {
  if (!t || t.length < 4 || t.length > 140) return false;
  if (BOILERPLATE.test(t)) return false;
  if (/^https?:|@|^\W+$/.test(t)) return false;
  if (/\bjobs?( alert)?( for| in| at|$)/i.test(t)) return false;           // "Data Analyst jobs in London", "Your job alert for ..."
  if (/,.*,/.test(t) && /…$/.test(t)) return false;                          // truncated search names
  var words = t.split(' ').length;
  if (words > 18) return false;
  return TITLE_HINT.test(t);
}

var SALARY_RE = /(£|\$|€|AED|GBP|USD)\s?\d|\b\d{2,3},\d{3}\b|\bannual\b|\d+\s?k\b|per (annum|hour|day)|an hour|competitive/i;
var LOCATION_RE = /\b(london|england|uk|united kingdom|remote|hybrid|on-?site|dubai|uae|russia|moscow|greater london|scotland|wales|manchester|birmingham|edinburgh|leeds|bristol|cambridge|oxford|europe|emea|worldwide|anywhere)\b/i;
var DEADLINE_RE = /^(rolling deadline|rolling|apply by:?\s*.+|closing:?\s*.+|closes:?\s*.+|deadline:?\s*.+|closing (today|in \d+ days?))$/i;
var POSTCODE_RE = /\b[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}\b|\b[A-Z]{1,2}\d{1,2}[A-Z]?\b(?=,|\s|$)/;
var JUNK_LINE_RE = /(new job opportunity|based on your recent search|download now|job preferences|search the full database|jobs within \d+ miles|building your career|registered in england|company (no|number)|ethnicity talent|as part of the uk'?s)/i;
var COMPANY_SUFFIX_RE = /\b(ltd|limited|plc|llp|inc|llc|gmbh|recruitment|recruiting|consulting|partners|group|knight|associates|careers)\b\.?$/i;
var AGE_RE = /^(\d+\s?(h|d|w|days?|hours?|weeks?)( ago)?|posted .*|new|today|yesterday|\d+d\+?)$/i;

/**
 * Turn tokens into job cards. A card starts at a link whose text looks like a job title
 * and collects following tokens until the next title link.
 */
function extractCards(html, opts) {
  opts = opts || {};
  var tokens = tokenize(html);
  var cards = [];
  var cur = null;
  for (var i = 0; i < tokens.length; i++) {
    var tk = tokens[i];
    if (tk.type === 'link') {
      // A link may wrap a whole card (Glassdoor): pick the part that looks like a title.
      var parts = tk.parts && tk.parts.length > 1 ? tk.parts : [tk.text];
      var ti = -1;
      for (var p = 0; p < parts.length; p++) {
        if (/★/.test(parts[p])) continue;                       // "Employer 3.8 ★" is a company, not a title
        if (looksLikeTitle_(parts[p])) { ti = p; break; }
      }
      if (ti < 0 && parts.length === 1 && JOB_URL_RE.test(tk.href) && !BOILERPLATE.test(tk.text) && tk.text.length > 3) ti = 0;
      if (ti >= 0 && /search-results|\/jobs\/search|SRCH_/i.test(tk.href)) ti = -1;
      if (ti >= 0 && !(cur && cur.title === parts[ti] && cur.lines.length === 0)) {
        if (cur) cards.push(cur);
        cur = { title: parts[ti], url: tk.href, lines: parts.filter(function (_, k) { return k !== ti; }) };
        continue;
      }
    }
    if (!cur) continue;
    if (tk.type === 'break') continue;
    var txt = tk.text;
    if (!txt || BOILERPLATE.test(txt) || txt === cur.title) continue;
    if (tk.type === 'link' && /search-results|\/jobs\/search/i.test(tk.href)) { cards.push(cur); cur = null; continue; }
    if (cur.lines.length < 10) cur.lines.push(txt);
  }
  if (cur) cards.push(cur);
  return cards.map(function (c) { return enrichCard_(c); });
}

function enrichCard_(c) {
  var company = '', location = '', salary = '', deadline = '', rest = [];
  // "Company | salary | Closing: date" (LSE Careers) -> split into separate lines
  var lines = [];
  c.lines.forEach(function (l) { l.split(/\s+\|\s+/).forEach(function (x) { if (x.trim()) lines.push(x.trim()); }); });
  lines.forEach(function (l) {
    var s = l.replace(/\s*\d\.\d\s?★\s*$/, '').trim();   // strip Glassdoor rating
    if (!s || /^(actively recruiting|fast growing|manage alerts|\d+ school alumni?|\d+ connections?|promoted|easy apply|be an early applicant|strong fit|good fit)$/i.test(s)) return;
    if (/^[•·|\-–—*]+$/.test(s)) return;                      // lone bullets / separators
    if (JUNK_LINE_RE.test(s)) return;                          // email chrome mistaken for company / location
    var dot = s.split(/\s+·\s+/);
    if (dot.length === 2 && !company && !location) {
      // Most boards write "Company · Location"; some write "Location · Company" -> swap when the first part is the place.
      if (placeScore_(dot[0]) > placeScore_(dot[1])) { company = dot[1]; location = dot[0]; }
      else { company = dot[0]; location = dot[1]; }
      return;
    }
    if (!s || /^(by|posted|permanent|contract|temporary|full[- ]time|part[- ]time|\(.*est\.\))$/i.test(s)) return;
    var at = /\bjobs at (.+)$/i.exec(s);
    if (at) { if (!company) company = at[1].trim(); return; }
    if (DEADLINE_RE.test(s)) { if (!deadline) deadline = s.replace(/^(apply by|closing|closes|deadline):?\s*/i, ''); return; }
    if (!salary && SALARY_RE.test(s) && s.length < 80) { salary = s; return; }
    if (!location && !COMPANY_SUFFIX_RE.test(s) && (LOCATION_RE.test(s) || (POSTCODE_RE.test(s) && s.length < 40)) && s.length < 80) { location = s; return; }
    if (AGE_RE.test(s)) return;
    if (!company && s.length < 70 && !/[.!?]$/.test(s)) { company = s; return; }
    rest.push(s);
  });
  // Safety net: a place in the company slot and a company-looking string in the location slot -> swap.
  if (company && placeScore_(company) >= 2 && placeScore_(location) < placeScore_(company)) {
    var tmp = company; company = location; location = tmp;
  }
  // Bright Network: the company sits BEFORE the title, so take it from the URL slug instead.
  var bn = /brightnetwork\.co\.uk\/graduate-jobs\/([^\/]+)\//i.exec(c.url || '');
  if (bn) company = bn[1].split('-').map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join(' ');
  return {
    title: c.title, company: company, location: location, salary: salary, deadline: deadline,
    url: c.url, snippet: rest.join(' | ').slice(0, 400)
  };
}

/** How strongly a string looks like a place: 0 = not at all. Company suffixes (Ltd, Plc, Recruitment...) count against. */
function placeScore_(s) {
  s = String(s || '');
  if (!s) return 0;
  var score = 0;
  if (LOCATION_RE.test(s)) score += 1;
  if (/,/.test(s) && LOCATION_RE.test(s)) score += 1;            // "London, United Kingdom"
  if (/\(\d+\s*miles? away\)/i.test(s)) score += 2;
  if (POSTCODE_RE.test(s) && s.length < 40) score += 1;
  if (/^(london|remote|hybrid|on-?site|dubai)$/i.test(s.trim())) score += 1;
  if (COMPANY_SUFFIX_RE.test(s)) score -= 2;
  return score;
}

/**
 * Fallback for single-vacancy emails whose title is not a link (e.g. Totaljobs "Our recommendation: X",
 * Wellfound "New jobs: X at Y"). Returns [] when the subject does not look like one vacancy.
 */
function cardFromSubject(subject, html) {
  var m = /^(?:our recommendation|new job|new jobs|job match|recommended job|instant job alert):\s*(.+)$/i.exec(subject || '');
  if (!m) return [];
  var title = m[1].replace(/\s*\[[^\]]*\]\s*/g, ' ').trim();
  var company = '';
  var at = /^(.+?)\s+at\s+(.+)$/.exec(title);
  if (at) { title = at[1]; company = at[2]; }
  var toks = tokenize(html).filter(function (t) { return t.type !== 'break'; });
  var url = '';
  for (var i = 0; i < toks.length; i++) {
    if (toks[i].type === 'link' && /apply|view job|read the full/i.test(toks[i].text)) { url = toks[i].href; break; }
  }
  // lines right after the first occurrence of the title carry company / location / salary
  var idx = -1;
  for (var j = 0; j < toks.length; j++) if (toks[j].text === title) { idx = j; break; }
  var card = enrichCard_({ title: title, url: url, lines: idx >= 0 ? toks.slice(idx + 1, idx + 8).map(function (t) { return t.text; }) : [] });
  if (company) card.company = company;
  return [card];
}

if (typeof module !== 'undefined') module.exports = { tokenize: tokenize, extractCards: extractCards, cardFromSubject: cardFromSubject, looksLikeTitle_: looksLikeTitle_ };
