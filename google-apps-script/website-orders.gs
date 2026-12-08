// Hampy website orders: adds each order from hampytea.com/order as a row in the
// "Website Orders" tab of the "Contacts and Orders" spreadsheet.
//
// Set up once (in the spreadsheet): Extensions > Apps Script, replace everything with
// this file, Save, then Deploy > New deployment > Web app, with
// "Execute as: Me" and "Who has access: Anyone". Copy the web app URL into
// js/order.js (CONFIG.sheet). After changing this file, use Deploy > Manage deployments >
// Edit > Version: New version, so the same URL keeps working.

var SHEET = 'Website Orders';
var ZIPS = { '98110': true, '98370': true };
var FLAVOURS = ['white', 'ruby', 'emerald', 'onyx']; // same order as the sheet's columns
var PRICE = 72; // dollars per case (delivery orders; retailers pay $50 through the Retailer Order form)

function doPost(e) {
  var p = (e && e.parameter) || {};
  if (p.website) return reply('ok'); // hidden field that only spam bots fill in
  if (p.kind === 'message') return saveMessage(p); // the Contact page's message form
  if (!ZIPS[p.zip] || !/^H\d{4}-\d{4}$/.test(p.ref || '')) return reply('rejected');

  var qty = FLAVOURS.map(function (k) {
    var n = parseInt(p[k], 10);
    return n > 0 && n < 100 ? n : 0;
  });
  var cases = qty.reduce(function (a, b) { return a + b; }, 0);
  if (!cases) return reply('rejected');

  var row = [new Date(), p.ref, clean(p.name), clean(p.email), clean(p.phone), clean(p.address), p.zip]
    .concat(qty, [cases, cases * PRICE, clean(p.day), clean(p.notes), false, false]);

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET);
    // First row with an empty Timestamp (the Paid/Delivered checkboxes fill every row,
    // so appendRow would add the order at the very bottom).
    var next = sheet.getRange('A:A').getValues().filter(function (r) { return r[0] !== ''; }).length + 1;
    if (next > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 100);
    sheet.getRange(next, 1, 1, row.length).setValues([row]);
  } finally {
    lock.releaseLock();
  }

  // Email alert to the spreadsheet owner (the order is already saved, so a mail problem
  // never loses an order).
  try {
    var names = ['White Diamond', 'Red Ruby', 'Green Emerald', 'Black Onyx'];
    var lines = names.map(function (n, i) { return qty[i] ? '  ' + n + ': ' + qty[i] + (qty[i] === 1 ? ' case' : ' cases') : ''; })
      .filter(String).join('\n');
    var email = String(p.email || '').trim();
    var message = {
      to: Session.getEffectiveUser().getEmail(),
      subject: 'New Hampy order ' + p.ref + ' from ' + String(p.name || '').slice(0, 60) + ' ($' + cases * PRICE + ')',
      name: 'Hampy website',
      body: 'A new order came in on the website.\n\n' +
        'Order: ' + p.ref + '\n' +
        'Name: ' + String(p.name || '') + '\n' +
        'Phone: ' + String(p.phone || '') + '\n' +
        'Email: ' + email + '\n' +
        'Deliver to: ' + String(p.address || '') + ' ' + p.zip + '\n' +
        'Delivery days: ' + String(p.day || '') + '\n\n' +
        lines + '\n' +
        '  Total: ' + cases + (cases === 1 ? ' case' : ' cases') + ', $' + cases * PRICE + '\n\n' +
        (p.notes ? 'Notes: ' + String(p.notes) + '\n\n' : '') +
        'They were offered Venmo (@hampytea) with "Hampy order ' + p.ref + '" in the note.\n\n' +
        'All orders: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl() + '#gid=' + SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET).getSheetId()
    };
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) message.replyTo = email;
    MailApp.sendEmail(message);
  } catch (err) {
    console.error('Order alert email failed: ' + err);
  }
  return reply('ok');
}

// ---------- Contact page messages ----------
// The Contact page (/tea-tasting-contact) posts kind=message with name, email, phone and
// message. Each one is added to the "Website Messages" tab (made on first use) and emailed
// to the spreadsheet owner, with Reply-To set to the sender.
var MESSAGE_SHEET = 'Website Messages';

function saveMessage(p) {
  var email = String(p.email || '').trim();
  var text = String(p.message || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !text) return reply('rejected');
  var row = [new Date(), clean(p.name), clean(email), clean(p.phone), clean(String(p.message || '').slice(0, 3000)), false];

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheet = ss.getSheetByName(MESSAGE_SHEET);
    if (!sheet) {
      sheet = ss.insertSheet(MESSAGE_SHEET);
      sheet.appendRow(['Timestamp', 'Name', 'Email', 'Phone', 'Message', 'Replied']);
      sheet.setFrozenRows(1);
      sheet.getRange('A1:F1').setFontWeight('bold');
      sheet.setColumnWidth(5, 420);
    }
    sheet.appendRow(row);
    sheet.getRange(sheet.getLastRow(), 6).insertCheckboxes();
  } finally {
    lock.releaseLock();
  }

  try {
    var name = String(p.name || '').trim();
    MailApp.sendEmail({
      to: Session.getEffectiveUser().getEmail(),
      subject: 'Website message from ' + (name || email).slice(0, 60),
      name: 'Hampy website',
      replyTo: email,
      body: 'A message came in from the Contact page. Reply to this email to answer ' + (name || 'them') + '.\n\n' +
        'Name: ' + name + '\n' +
        'Email: ' + email + '\n' +
        (p.phone ? 'Phone: ' + String(p.phone) + '\n' : '') + '\n' +
        String(p.message || '').slice(0, 3000) + '\n\n' +
        'All messages: ' + ss.getUrl() + '#gid=' + ss.getSheetByName(MESSAGE_SHEET).getSheetId()
    });
  } catch (err) {
    console.error('Message alert email failed: ' + err);
  }
  return reply('ok');
}

// Run this once from the editor (select "authorize", then Run) to give the script
// permission to send the alert emails. It sends nothing.
function authorize() {
  MailApp.getRemainingDailyQuota();
  Session.getEffectiveUser().getEmail();
}

// Keep answers short, and stop anything typed from being run as a spreadsheet formula.
function clean(v) {
  v = String(v || '').slice(0, 500);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}

function reply(text) {
  return ContentService.createTextOutput(text);
}

// ---------- Retail ordering: may this account number order? ----------
// The retail order page (/retail-order) calls
//   GET <web app URL>?check=account&account=1234
// and gets back {"status": "ok" | "pending" | "unknown"}:
//   ok      - the account exists and its Washington reseller permit is verified
//             ("Permit Verified" ticked on the Retailer Signup tab),
//   pending - the account exists but the permit hasn't been verified yet,
//   unknown - no such account number.
var SIGNUP_SHEET = 'Retailer Signup';
var INTERNAL_ACCOUNTS = { '2255': true }; // Hampy's own account, for test orders

function doGet(e) {
  var p = (e && e.parameter) || {};
  var status = 'unknown';
  if (p.check === 'account' && /^\d{4}$/.test(p.account || '')) status = accountStatus(p.account);
  return ContentService.createTextOutput(JSON.stringify({ status: status }))
    .setMimeType(ContentService.MimeType.JSON);
}

function accountStatus(account) {
  if (INTERNAL_ACCOUNTS[account]) return 'ok';
  var values = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SIGNUP_SHEET).getDataRange().getDisplayValues();
  var h = values[0].map(function (x) { return String(x).trim(); });
  var code = h.indexOf('Retailer Code');
  var verified = h.indexOf('Permit Verified');
  if (code < 0 || verified < 0) return 'unknown';
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][code]).trim() === account) {
      return String(values[i][verified]).toUpperCase() === 'TRUE' ? 'ok' : 'pending';
    }
  }
  return 'unknown';
}
