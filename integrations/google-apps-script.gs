/**
 * Приймач заявок із сайту «Автодрайвер Плюс» → Google Таблиця (+ необов'язково Telegram).
 *
 * Як підключити (≈5 хвилин):
 *  1. Створіть Google Таблицю, відкрийте «Розширення → Apps Script».
 *  2. Вставте цей код замість вмісту Code.gs і збережіть.
 *  3. (Необов'язково) «Налаштування проєкту → Властивості скрипту»:
 *       TELEGRAM_TOKEN   — токен бота від @BotFather
 *       TELEGRAM_CHAT_ID — id чату/групи, куди надсилати заявки
 *  4. «Розгорнути → Нове розгортання → Вебзастосунок»:
 *       Виконувати від імені: Я;  Доступ: Будь-хто.
 *  5. Скопіюйте URL вебзастосунку (https://script.google.com/macros/s/…/exec)
 *     у src/assets/js/config.js → leadEndpoint (або одразу в dist/assets/js/config.js).
 *
 * Сайт надсилає POST із JSON у тілі:
 *   { name, phone, category, page, url, form, createdAt }
 */
var SHEET_NAME = 'Заявки';
var HEADERS = ['Дата', 'Ім\'я', 'Телефон', 'Категорія', 'Форма', 'Сторінка', 'URL'];

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.tryLock(10000);
  try {
    var data = {};
    try { data = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { data = {}; }

    var name = clean_(data.name, 80);
    var phone = clean_(data.phone, 32);
    if (!name || phone.replace(/\D/g, '').length < 10) return json_({ ok: false, error: 'invalid' });

    var sheet = getSheet_();
    sheet.appendRow([
      new Date(),
      name,
      phone,
      clean_(data.category, 40) || '—',
      clean_(data.form, 40),
      clean_(data.page, 200),
      clean_(data.url, 300)
    ]);

    notifyTelegram_(name, phone, clean_(data.category, 40), clean_(data.page, 200));
    return json_({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return json_({ ok: true, service: 'autodriverplus-leads' });
}

function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}

function notifyTelegram_(name, phone, category, page) {
  var props = PropertiesService.getScriptProperties();
  var token = props.getProperty('TELEGRAM_TOKEN');
  var chat = props.getProperty('TELEGRAM_CHAT_ID');
  if (!token || !chat) return;
  var text = '🚗 Нова заявка з сайту\n' +
    'Ім\'я: ' + name + '\n' +
    'Телефон: ' + phone + '\n' +
    'Категорія: ' + (category || '—') + '\n' +
    'Сторінка: ' + (page || '—');
  try {
    UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method: 'post',
      payload: { chat_id: chat, text: text },
      muteHttpExceptions: true
    });
  } catch (err) { /* заявка вже збережена в таблиці */ }
}

function clean_(v, max) {
  // Прибираємо керівні символи та захищаємо таблицю від формул (=, +, -, @ на початку).
  var s = String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
  return /^[=+\-@]/.test(s) ? "'" + s : s; // апостроф не видно в клітинці
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
