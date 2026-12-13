/**
 * NOVACORE — Yandex GPS tekshiruvi (Issue #4). LIVE CONTROL faylining O'Z Apps Script loyihasiga qo'shiladi,
 * chunki Yandex kalitlari o'sha yerda (Script Properties). Faqat o'qiydi, hech narsaga yozmaydi.
 */
/* ------------------------------------------------------------------ GPS tekshiruvi ------------------------------------------------------------------ */

/**
 * Yandex Fleet API'da GPS bormi — qo'lda ishga tushiriladi (Run → ltTestYandexGps), natija Log'da.
 * Faol buyurtma uchun POST /v1/parks/orders/track (lat/lon, tezlik, yo'nalish, vaqt) so'raladi.
 * Kalitlar Script Properties'dan o'qiladi; LOG'ga faqat kalit NOMLARI yoziladi, qiymatlari hech qachon.
 */
function ltTestYandexGps() {
  const props = PropertiesService.getScriptProperties().getProperties();
  const names = Object.keys(props);
  // Avval aniq YANDEX_* nomlar, keyin faqat YANDEX bilan boshlanganlar ichidan qidiriladi
  const yx = names.filter(n => /^YANDEX/i.test(n));
  const pick = (exact, re) => names.indexOf(exact) >= 0 ? exact : yx.filter(n => re.test(n))[0];
  const kPark = pick('YANDEX_PARK_ID', /park/i), kClient = pick('YANDEX_CLIENT_ID', /client/i), kKey = pick('YANDEX_API_KEY', /api.?key|key|token|secret/i);
  Logger.log('YANDEX kalit nomlari: ' + yx.join(', ') + ' → park=' + kPark + ', client=' + kClient + ', key=' + kKey);
  if (!kPark || !kClient || !kKey) { Logger.log('❌ Park ID / Client ID / API key nomlari topilmadi — qaysi nom ishlatilganini ayting.'); return; }
  const park = props[kPark], headers = { 'X-Client-ID': props[kClient], 'X-API-Key': props[kKey], 'Accept-Language': 'ru' };
  const base = 'https://fleet-api.taxi.yandex.net';
  const to = new Date(), from = new Date(to.getTime() - 3 * 3600e3);
  const list = UrlFetchApp.fetch(base + '/v1/parks/orders/list', {
    method: 'post', contentType: 'application/json', headers, muteHttpExceptions: true,
    payload: JSON.stringify({ limit: 50, query: { park: { id: park, order: { booked_at: { from: from.toISOString(), to: to.toISOString() } } } } })
  });
  Logger.log('orders/list HTTP ' + list.getResponseCode());
  if (list.getResponseCode() !== 200) { Logger.log(list.getContentText().slice(0, 300)); return; }
  const orders = JSON.parse(list.getContentText()).orders || [];
  const active = orders.filter(o => /driving|waiting|transporting/.test(o.status)).concat(orders).slice(0, 3);
  if (!active.length) { Logger.log('Oxirgi 3 soatda buyurtma topilmadi.'); return; }
  active.forEach(o => {
    const r = UrlFetchApp.fetch(base + '/v1/parks/orders/track?park_id=' + encodeURIComponent(park) + '&order_id=' + encodeURIComponent(o.id),
      { method: 'post', headers, muteHttpExceptions: true });
    const code = r.getResponseCode();
    let n = 0, last = null;
    if (code === 200) { const t = JSON.parse(r.getContentText()).track || []; n = t.length; last = t[t.length - 1]; }
    Logger.log('track ' + o.status + ' → HTTP ' + code + (code === 200 ? ' · nuqtalar: ' + n + (last ? ' · oxirgi: ' + last.tracked_at : '') : ' · ' + r.getContentText().slice(0, 150)));
  });
  Logger.log('Xulosa: HTTP 200 va nuqtalar > 0 bo‘lsa — zakazdagi mashinalar uchun GPS olish mumkin. 403 bo‘lsa — kalitga ruxsat yo‘q.');
}
