/**
 * ===================================================================
 * GOOGLE APPS SCRIPT - ĐỔ LEAD TƯ VẤN MÁY KÉO GIÃN VỀ GOOGLE SHEET
 * Tự động tạo Tab "tuvan_keogian" & tạo 7 cột chuẩn:
 * Thời Gian | Họ Tên | SĐT / Zalo | Kênh | Phân Khúc & Loại Máy | Vấn Đề SK, Tập Trung & Ghi Chú | Địa Chỉ IP
 * ===================================================================
 */

var SPREADSHEET_ID = "18jrRLYGmE1sjCf634iYyrXo8EUnX0H4eNHaIqzUd6hg";
var TARGET_SHEET_NAME = "Thangnq-lc01";
var TELEGRAM_BOT_TOKEN = ""; // Để trống vì index.html đã bắn Telegram trực tiếp 0.1s
var TELEGRAM_CHAT_ID = "";

function doPost(e) {
  return processOrder(e);
}

function doGet(e) {
  return processOrder(e);
}

function processOrder(e) {
  var lock = LockService.getScriptLock();
  lock.tryLock(15000);

  try {
    var ss = SPREADSHEET_ID
      ? SpreadsheetApp.openById(SPREADSHEET_ID)
      : SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(TARGET_SHEET_NAME);
    if (!sheet) {
      sheet = ss.insertSheet(TARGET_SHEET_NAME);
    }

    if (sheet.getLastRow() === 0) {
      sheet.appendRow([
        "Thời Gian Gửi",
        "Họ Và Tên",
        "SĐT / Zalo",
        "Nguồn",
        "Phân Khúc & Loại Máy",
        "Vấn Đề SK, Tập Trung & Ghi Chú",
        "Địa Chỉ IP"
      ]);
      sheet.getRange(1, 1, 1, 7).setFontWeight("bold").setBackground("#d9e4f2");
      sheet.setFrozenRows(1);
    }

    var p = (e && e.parameter) ? e.parameter : {};

    if ((!p.name || !p.phone) && e && e.postData && e.postData.contents) {
      try {
        p = JSON.parse(e.postData.contents);
      } catch (err) {
        var parts = e.postData.contents.split("&");
        for (var i = 0; i < parts.length; i++) {
          var pair = parts[i].split("=");
          if (pair.length === 2) {
            p[decodeURIComponent(pair[0])] = decodeURIComponent(pair[1].replace(/\+/g, " "));
          }
        }
      }
    }

    var time = p.time || Utilities.formatDate(new Date(), "GMT+7", "dd/MM/yyyy HH:mm:ss");
    var name = p.name || "Khách cần tư vấn";
    var phone = p.phone ? ("'" + p.phone) : "Chưa có SĐT";
    var address = p.address || "Tư vấn Online";
    var product = p.product || "";
    var note = p.note || "";
    var ip = p.ip || "Không xác định";

    sheet.appendRow([time, name, phone, address, product, note, ip]);

    if (TELEGRAM_BOT_TOKEN && TELEGRAM_CHAT_ID) {
      sendTelegramNotification({
        time: time,
        name: name,
        phone: phone,
        address: address,
        product: product,
        note: note,
        ip: ip
      });
    }

    return ContentService.createTextOutput(JSON.stringify({
      status: "success",
      message: "Đã lưu hồ sơ tư vấn vào sheet " + TARGET_SHEET_NAME
    })).setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({
      status: "error",
      message: err.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

function sendTelegramNotification(order) {
  try {
    var token = (TELEGRAM_BOT_TOKEN || "").trim();
    var chatId = (TELEGRAM_CHAT_ID || "").trim();
    if (!token || !chatId) return;

    var rawPhone = (order.phone || "").replace(/'/g, "");
    var textMessage = "🩺 <b>KHÁCH HÀNG CẦN TƯ VẤN MÁY KÉO GIÃN!</b>\n" +
                      "━━━━━━━━━━━━━━━━━━━━\n" +
                      "👤 <b>Khách hàng:</b> " + escapeHtml(order.name) + "\n" +
                      "📞 <b>SĐT / Zalo:</b> " + escapeHtml(rawPhone) + "\n" +
                      "📦 <b>Phân khúc & Loại máy:</b> " + escapeHtml(order.product) + "\n" +
                      "🩹 <b>Vấn đề, Tập trung & Ghi chú:</b> " + escapeHtml(order.note || "Không có") + "\n" +
                      "🌐 <b>Địa chỉ IP:</b> " + escapeHtml(order.ip) + "\n" +
                      "⏰ <b>Thời gian:</b> " + escapeHtml(order.time);

    UrlFetchApp.fetch("https://api.telegram.org/bot" + token + "/sendMessage", {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify({ chat_id: chatId, text: textMessage, parse_mode: "HTML" }),
      muteHttpExceptions: true
    });
  } catch (err) {
    Logger.log("Lỗi gửi Telegram: " + err);
  }
}

function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
