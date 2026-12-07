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
var PRICE = 50; // dollars per case

function doPost(e) {
  var p = (e && e.parameter) || {};
  if (p.website) return reply('ok'); // hidden field that only spam bots fill in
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
  return reply('ok');
}

// Keep answers short, and stop anything typed from being run as a spreadsheet formula.
function clean(v) {
  v = String(v || '').slice(0, 500);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}

function reply(text) {
  return ContentService.createTextOutput(text);
}
