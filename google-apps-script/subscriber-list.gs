// Hampy subscriber list: takes people off the list when they reply asking to stop.
//
// Lives in its own Apps Script project, "Subscriber List", in the Google account whose Gmail
// receives the replies. Once a day at 8 am Pacific (see CHECK_HOURS) it looks at the past day's
// inbox mail from people on the "Contact Info" tab (the Subscribe form's answers). When a reply
// asks to stop, it:
//   1. puts the date in that person's "Unsubscribed" cell (every row with their email),
//   2. labels the email thread "Hampy/Unsubscribed",
//   3. replies to them that they're off the list (CONFIRM below),
//   4. emails you who was taken off, so you can undo a mistake by clearing the cell.
// The "Mailing List" tab always shows who is still subscribed: send announcements to those
// addresses only. You can also take someone off by typing a date in their Unsubscribed cell.
//
// Setup: paste this file, fill in SHEET_ID, run setup() once and approve the permissions.
// dryRun() shows in the log what it would do with the last 30 days of mail, changing nothing.
// testMatcher() checks which wordings count as "please stop".

// ---------- Settings ----------
const SHEET_ID = ''; // the "Contacts and Orders" spreadsheet's ID (from its address bar)
const LIST_TAB = 'Contact Info';
const EMAIL_HEADER = 'Email Address';
const UNSUB_HEADER = 'Unsubscribed';
const MAILING_TAB = 'Mailing List';
const LABEL = 'Hampy/Unsubscribed';
const CHECK_HOURS = [8]; // when to check each day, 24-hour clock (e.g. [8, 14, 20] for three times)
const TIME_ZONE = 'America/Los_Angeles';
const CONFIRM = true; // reply to the person that they're off the list
const CONFIRM_TEXT = "Done. I've taken you off the Hampy email list, so you won't get any more announcements.\n\nThanks for letting me know.";
const SIGNATURE = ['Regards,', '', 'Dean Hampton', 'President', 'Hampy',
  '9419 Coppertop Loop NE, Suite 101', 'Bainbridge Island, WA. 98110', '+1 (425) 642-3200'];
// ------------------------------

function setup() {
  const sheet = listSheet_();
  columns_(sheet);
  mailingTab_(sheet);
  getLabel_();
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'checkUnsubscribeReplies')
    .forEach(t => ScriptApp.deleteTrigger(t));
  CHECK_HOURS.forEach(h => ScriptApp.newTrigger('checkUnsubscribeReplies').timeBased()
    .atHour(h).everyDays(1).inTimezone(TIME_ZONE).create());
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('lastCheck')) props.setProperty('lastCheck', String(Date.now() - 2 * 864e5));
  Logger.log('Ready: checks the inbox daily at ' + CHECK_HOURS.map(h => h + ':00').join(', ') + ' (' + TIME_ZONE + ').');
}

function checkUnsubscribeReplies() { run_(false); }

function dryRun() { run_(true, 30); }

function run_(dry, days) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;
  try {
    const props = PropertiesService.getScriptProperties();
    const started = Date.now();
    const since = dry ? started - days * 864e5
      : Number(props.getProperty('lastCheck') || started - 2 * 864e5);
    const myAddress = Session.getEffectiveUser().getEmail();
    const me = norm_(myAddress);

    const sheet = listSheet_();
    const col = columns_(sheet);
    const values = sheet.getDataRange().getValues();
    const subs = {};
    for (let r = 1; r < values.length; r++) {
      const email = String(values[r][col.email - 1]).trim();
      if (!email) continue;
      const s = subs[norm_(email)] || (subs[norm_(email)] = { email: email, rows: [], active: false });
      s.rows.push(r + 1);
      if (values[r][col.unsub - 1] === '') s.active = true;
    }

    // An hour of overlap, so mail that arrives while a check runs isn't missed.
    const after = Math.floor((since - 3600e3) / 1000);
    const query = 'in:inbox -from:me after:' + after + ' -label:' + LABEL.replace(/\//g, '-');
    const threads = [];
    for (let start = 0; start < 1000; start += 100) { // a day of mail can be more than one page
      const page = GmailApp.search(query, start, 100);
      threads.push(...page);
      if (page.length < 100) break;
    }
    const removed = [];
    threads.forEach(thread => {
      thread.getMessages().forEach(msg => {
        if (msg.getDate().getTime() < since - 3600e3) return;
        const from = norm_(addressOf_(msg.getFrom()));
        const sub = subs[from];
        if (!sub || !sub.active || from === me) return;
        const text = replyText_(msg.getPlainBody(), myAddress);
        if (!asksToStop_(msg.getSubject(), text)) return;
        sub.active = false;
        removed.push({ email: sub.email, said: text.slice(0, 200) || msg.getSubject(), link: thread.getPermalink() });
        if (dry) return;
        const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
        sub.rows.forEach(row => sheet.getRange(row, col.unsub).setValue(today));
        thread.addLabel(getLabel_());
        if (CONFIRM) {
          msg.reply(CONFIRM_TEXT + '\n\n' + SIGNATURE.join('\n') + '\nhampytea.com', {
            htmlBody: html_(CONFIRM_TEXT) + '<p>' + SIGNATURE.map(esc_).join('<br>') +
              '<br><a href="https://hampytea.com">hampytea.com</a></p>'
          });
        }
      });
    });

    if (dry) {
      Logger.log(removed.length ? 'Would take off the list:\n' + removed.map(x => x.email + ': "' + x.said + '"').join('\n')
        : 'Nothing in the last ' + days + ' days asks to be taken off the list.');
      return;
    }
    if (removed.length) {
      MailApp.sendEmail(Session.getEffectiveUser().getEmail(),
        'Hampy: ' + removed.length + ' taken off the subscriber list',
        'These subscribers replied asking to stop, so they are now marked Unsubscribed on the ' +
        LIST_TAB + ' tab' + (CONFIRM ? ' and were told so' : '') + '.\n\n' +
        removed.map(x => x.email + '\n  They wrote: "' + x.said + '"\n  ' + x.link).join('\n\n') +
        '\n\nIf one is a mistake, clear their Unsubscribed cell to put them back on the list.');
    }
    props.setProperty('lastCheck', String(started));
  } finally {
    lock.releaseLock();
  }
}

// ---------- Deciding whether a reply asks to stop ----------

// The person's own words: drops the quoted email they're replying to. Anything from the first
// line that mentions our own address is treated as quoted too, as a backstop.
function replyText_(body, myAddress) {
  let text = String(body || '').replace(/\r/g, '');
  const cut = text.search(/\n[^\n]*\bOn\b[^\n]*(\n[^\n]*)?\bwrote:|\n-{2,}\s*Original Message|\n_{5,}|\nFrom:\s/i);
  if (cut > -1) text = text.slice(0, cut);
  const mine = myAddress ? text.toLowerCase().indexOf(String(myAddress).toLowerCase()) : -1;
  if (mine > -1) text = text.slice(0, text.lastIndexOf('\n', mine) + 1);
  return text.split('\n').filter(l => !/^\s*>/.test(l)).join('\n')
    .replace(/\n\s*Sent from my [^\n]*/i, '').replace(/\s+/g, ' ').trim().slice(0, 1500);
}

function asksToStop_(subject, text) {
  const subj = String(subject || '').replace(/^\s*((re|fw|fwd|aw)\s*:\s*)+/i, '');
  const strong = [
    /\bun-?subscribe\b/i, /\bunsub\b/i, /\bopt(ing)?[\s-]?out\b/i,
    /\b(remove|delete)\s+(me|us|my\s+(e-?mail(\s+address)?|address|name))\b/i,
    /\btake\s+(me|us|my\s+(e-?mail(\s+address)?|address|name))\s+off\b/i,
    /\b(stop|quit)\s+(e-?mailing|sending|contacting|messaging|writing)\b/i,
    /\bno\s+more\s+(e-?mails?|messages|mail|newsletters?)\b/i,
    /\b(don'?t|do\s+not)\s+(e-?mail|contact|message)\s+me\b/i,
    /\b(don'?t|do\s+not)\s+send\s+me\s+(any\s+)?(more\s+)?(e-?mails?|messages|these|mail)\b/i,
    /\b(remove|take)\b.{0,30}\b(off|from)\s+(your|the|this|ur)\s+(\w+\s+)?list\b/i
  ];
  if (strong.some(re => re.test(text) || re.test(subj))) return true;
  // A reply that is only "Stop" (or "Please stop", "STOP.").
  return /^(please\s+)?stop[\s.!]*(please)?[\s.!]*$/i.test(text);
}

function testMatcher() {
  const yes = ['Unsubscribe', 'Please unsubscribe me.', 'STOP', 'Please stop', 'Remove me from your list',
    'Can you take me off your mailing list?', 'opt out', 'Please stop emailing me', 'No more emails please',
    "Don't email me again", 'please remove my email address', 'Do not send me these'];
  const no = ['Sounds great, I will stop by Saturday!', 'Can you drop me a case on Friday?',
    'Loved the Red Ruby. Do you deliver to Poulsbo?', "I'll take one off your hands", 'Thanks Dean',
    'Remove the onion from my order lol', 'Do not send the invoice yet, I will call'];
  const bad = yes.filter(t => !asksToStop_('Re: Hampy news', t)).map(t => 'missed: ' + t)
    .concat(no.filter(t => asksToStop_('Re: Hampy news', t)).map(t => 'wrongly matched: ' + t));
  const quoted = replyText_('Unsubscribe\n\nOn Mon, Dec 8, 2026 at 9:00 AM Dean Hampton <x@y.com>\nwrote:\n> Stop by our tasting!');
  if (quoted !== 'Unsubscribe') bad.push('quote stripping gave: ' + quoted);
  if (asksToStop_('Re: Hampy news', replyText_('Count me in!\n\nOn Mon, Dec 8, 2026, Dean wrote:\n> reply STOP to unsubscribe'))) bad.push('matched the quoted email');
  Logger.log(bad.length ? bad.join('\n') : 'All ' + (yes.length + no.length + 2) + ' checks pass.');
}

// ---------- Sheet ----------

function listSheet_() {
  if (!SHEET_ID) throw new Error('Fill in SHEET_ID at the top of the script.');
  const sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(LIST_TAB);
  if (!sheet) throw new Error('No tab named ' + LIST_TAB);
  return sheet;
}

// Finds the Email and Unsubscribed columns, adding Unsubscribed after the last column if needed.
function columns_(sheet) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
  const email = headers.indexOf(EMAIL_HEADER) + 1;
  if (!email) throw new Error('No "' + EMAIL_HEADER + '" column on ' + LIST_TAB);
  let unsub = headers.indexOf(UNSUB_HEADER) + 1;
  if (!unsub) {
    unsub = sheet.getLastColumn() + 1;
    if (unsub > sheet.getMaxColumns()) sheet.insertColumnAfter(sheet.getMaxColumns());
    sheet.getRange(1, unsub).setValue(UNSUB_HEADER).setFontWeight('bold');
  }
  return { email: email, unsub: unsub };
}

// A tab listing everyone still subscribed, kept up to date by a formula.
function mailingTab_(sheet) {
  const ss = sheet.getParent();
  const tab = ss.getSheetByName(MAILING_TAB) || ss.insertSheet(MAILING_TAB);
  const col = columns_(sheet);
  const letter = c => sheet.getRange(1, c).getA1Notation().replace(/\d+/g, '');
  const e = "'" + LIST_TAB + "'!" + letter(col.email) + '2:' + letter(col.email);
  const u = "'" + LIST_TAB + "'!" + letter(col.unsub) + '2:' + letter(col.unsub);
  tab.getRange('A1').setValue('Still subscribed (send announcements to these addresses only)').setFontWeight('bold');
  tab.getRange('A2').setFormula('=IFERROR(SORT(UNIQUE(FILTER(LOWER(TRIM(' + e + ')), ' + e + '<>"", ' + u + '=""))), "")');
  tab.setColumnWidth(1, 420);
  tab.setFrozenRows(1);
}

// ---------- Helpers ----------

function getLabel_() { return GmailApp.getUserLabelByName(LABEL) || GmailApp.createLabel(LABEL); }

function addressOf_(from) {
  const m = String(from).match(/<([^>]+)>/);
  return (m ? m[1] : String(from)).trim();
}

// Lowercase; for Gmail addresses, ignores dots and +tags (they all reach the same inbox).
function norm_(email) {
  let [user, domain] = String(email).trim().toLowerCase().split('@');
  if (!domain) return String(email).trim().toLowerCase();
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    user = user.replace(/\./g, '').replace(/\+.*/, '');
    domain = 'gmail.com';
  }
  return user + '@' + domain;
}

function esc_(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function html_(text) { return text.split('\n\n').map(p => '<p>' + esc_(p) + '</p>').join(''); }
