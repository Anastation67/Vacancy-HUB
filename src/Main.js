/**
 * Main.js — Google Apps Script entry points.
 *   runPrefilter()       : process new alert emails -> staging spreadsheet (Inbox / Other / Dropped / Log)
 *   installDailyTrigger(): optional, runs runPrefilter every morning at ~07:00
 *   resetSeen()          : clears the de-dup memory (use after changing filters, to re-run)
 *   rebuildLast2Days()   : clean re-run after changing rules: empties Inbox/Other/Dropped/Seen, re-reads the last 2 days
 * The personal status tracker is never touched by this script.
 */

var HEADERS = {
  Inbox:   ['key', 'date_found', 'source', 'title', 'company', 'location', 'salary', 'url', 'snippet', 'seen_count', 'email_link', 'claude_status', 'priority', 'deadline'],
  Other:   ['key', 'date_found', 'source', 'title', 'company', 'location', 'salary', 'url', 'reason', 'email_link'],
  Dropped: ['key', 'date_found', 'source', 'title', 'company', 'location', 'url', 'reason', 'email_link'],
  Log:     ['run_at', 'threads', 'emails', 'cards', 'inbox', 'other', 'dropped', 'duplicates', 'emails_without_cards']
};

function runPrefilter() {
  var started = new Date();
  var ss = getStaging_();
  var seen = loadSeen_(ss);
  var applied = loadApplied_(ss);
  var source = GmailApp.getUserLabelByName(CONFIG.SOURCE_LABEL);
  if (!source) throw new Error('Label not found: ' + CONFIG.SOURCE_LABEL);
  var done = GmailApp.getUserLabelByName(CONFIG.DONE_LABEL) || GmailApp.createLabel(CONFIG.DONE_LABEL);

  var query = 'label:"' + CONFIG.SOURCE_LABEL + '" -label:"' + CONFIG.DONE_LABEL + '" newer_than:' + CONFIG.LOOKBACK_DAYS + 'd';
  var threads = GmailApp.search(query, 0, CONFIG.MAX_THREADS_PER_RUN);
  var out = { Inbox: [], Other: [], Dropped: [] };
  var stats = { emails: 0, cards: 0, dup: 0, empty: [] };
  var today = Utilities.formatDate(started, 'Europe/London', 'yyyy-MM-dd');

  var processed = 0;
  threads.some(function (thread) {
    if ((new Date() - started) / 1000 > CONFIG.MAX_RUN_SECONDS) return true;   // time guard: rest goes next run
    processed++;
    thread.getMessages().forEach(function (msg) {
      stats.emails++;
      var from = msg.getFrom();
      var sourceName = senderName_(from);
      if (CONFIG.SKIP_SUBJECTS.test(msg.getSubject())) { stats.skipped = (stats.skipped || 0) + 1; return; }
      var html = msg.getBody();
      var cards = extractCards(html);
      if (!cards.length) cards = cardFromSubject(msg.getSubject(), html);
      if (!cards.length) { stats.empty.push(sourceName + ': ' + msg.getSubject().slice(0, 60)); return; }
      var emailLink = 'https://mail.google.com/mail/u/0/#all/' + msg.getId();
      cards.forEach(function (job) {
        stats.cards++;
        job.url = canonicalUrl(job.url);
        var key = dedupKey(job);
        if (seen[key]) { seen[key].count++; stats.dup++; return; }
        var verdict = classify(job);
        if (verdict.bucket !== 'dropped' && isApplied(job, applied)) verdict = { bucket: 'dropped', reason: 'already applied (Job_Tracker)' };
        seen[key] = { count: 1, bucket: verdict.bucket, isNew: true };
        if (verdict.bucket === 'inbox')
          out.Inbox.push([key, today, sourceName, job.title, job.company, job.location, job.salary, job.url, job.snippet, 1, emailLink, 'new', verdict.priority, job.deadline]);
        else if (verdict.bucket === 'other')
          out.Other.push([key, today, sourceName, job.title, job.company, job.location, job.salary, job.url, verdict.reason, emailLink]);
        else
          out.Dropped.push([key, today, sourceName, job.title, job.company, job.location, job.url, verdict.reason, emailLink]);
      });
    });
    thread.addLabel(done);
    return false;
  });

  ['Inbox', 'Other', 'Dropped'].forEach(function (name) { appendRows_(ss, name, out[name]); });
  appendRows_(ss, 'Log', [[started, processed + ' of ' + threads.length, stats.emails, stats.cards, out.Inbox.length, out.Other.length,
    out.Dropped.length, stats.dup, stats.empty.join('\n').slice(0, 4000)]]);
  saveSeen_(ss, seen);
  Logger.log('Threads %s of %s. Inbox %s, Other %s, Dropped %s, duplicates %s', processed, threads.length, out.Inbox.length, out.Other.length, out.Dropped.length, stats.dup);
}

function senderName_(from) {
  var m = /@([^>\s]+)/.exec(from);
  var domain = m ? m[1].toLowerCase() : from;
  var parts = domain.split('.');
  var known = ['linkedin', 'glassdoor', 'indeed', 'cv-library', 'totaljobsmail', 'milkround', 'targetjobs', 'brightnetwork',
               'workablemail', 'builtin', 'hays', 'efinancialcareers', 'reed', 'wellfound', 'jackandjill', 'lse', 'joinhandshake',
               'welcometothejungle', 'hackajob'];
  for (var i = 0; i < known.length; i++) if (domain.indexOf(known[i]) >= 0) return known[i];
  return parts.length > 1 ? parts[parts.length - 2] : domain;
}

/* ---------- staging spreadsheet ---------- */

function getStaging_() {
  var props = PropertiesService.getScriptProperties();
  var id = CONFIG.STAGING_SHEET_ID || props.getProperty('STAGING_ID');
  var ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss && CONFIG.STAGING_SHEET_ID) throw new Error('Cannot open staging sheet ' + id + ': share it with this account as Editor.');
  if (!ss) {
    ss = SpreadsheetApp.create(CONFIG.STAGING_SHEET_NAME);
    props.setProperty('STAGING_ID', ss.getId());
  }
  Object.keys(HEADERS).concat(['Seen']).forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    var hdr = name === 'Seen' ? ['key', 'count', 'bucket'] : HEADERS[name];
    if (sh.getLastRow() === 0) sh.appendRow(hdr).setFrozenRows(1);
  });
  var def = ss.getSheetByName('Sheet1') || ss.getSheetByName('Лист1');
  if (def && ss.getSheets().length > 1) ss.deleteSheet(def);
  return ss;
}

function appendRows_(ss, name, rows) {
  if (!rows.length) return;
  var sh = ss.getSheetByName(name);
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
}

/** Read-only list of roles she already applied to: tab "Applied" = IMPORTRANGE of Job_Tracker!Applications (Company, Job Position). */
function loadApplied_(ss) {
  var sh = ss.getSheetByName('Applied');
  if (!sh || sh.getLastRow() < 2) return [];
  return buildApplied(sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues());
}

function loadSeen_(ss) {
  var sh = ss.getSheetByName('Seen');
  var seen = {};
  if (sh.getLastRow() > 1) {
    sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues().forEach(function (r) {
      seen[r[0]] = { count: r[1], bucket: r[2], isNew: false };
    });
  }
  return seen;
}

function saveSeen_(ss, seen) {
  var sh = ss.getSheetByName('Seen');
  var rows = Object.keys(seen).map(function (k) { return [k, seen[k].count, seen[k].bucket]; });
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 3).clearContent();
  if (rows.length) sh.getRange(2, 1, rows.length, 3).setValues(rows);
}

/* ---------- maintenance ---------- */

function installDailyTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'runPrefilter') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('runPrefilter').timeBased().everyDays(1).atHour(7).inTimezone('Europe/London').create();
}

function resetSeen() {
  var sh = getStaging_().getSheetByName('Seen');
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 3).clearContent();
}

/** Re-process already labelled emails (e.g. after changing filters): removes the DONE label from recent threads. */
function reprocessLastDays(days) {
  var done = GmailApp.getUserLabelByName(CONFIG.DONE_LABEL);
  if (!done) return;
  GmailApp.search('label:"' + CONFIG.DONE_LABEL + '" newer_than:' + (days || 3) + 'd', 0, 500)
    .forEach(function (t) { t.removeLabel(done); });
}

/** Run from the editor to re-read the last 2 days of alerts (e.g. after changing filters). */
function reprocessLast2Days() { reprocessLastDays(2); }

/**
 * Clean rebuild after a rules change: empties Inbox / Other / Dropped / Seen (Log, Label and other tabs stay),
 * re-opens the last N days of alerts and runs the prefilter once. Without the reset every old row counts as a duplicate.
 */
function rebuildLastDays(days) {
  var ss = getStaging_();
  ['Inbox', 'Other', 'Dropped', 'Seen'].forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent();
  });
  reprocessLastDays(days || 2);
  runPrefilter();
}
function rebuildLast2Days() { rebuildLastDays(2); }
