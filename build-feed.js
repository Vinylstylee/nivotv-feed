/*
  Arma docs/feed.json (horarios y resultados deportivos + titulares deportivos) para que el TV descargue
  UN solo archivo pequeno. Se ejecuta solo en GitHub Actions (ver .github/workflows/feed.yml).
  Usa el mismo recolector (feedsrc.js) que el TV: ESPN -> respaldo TheSportsDB -> titulares de Google Noticias.
  Para agregar eventos manuales (conciertos, partidos especiales) edita extras.json.
*/
var fs = require("fs");
var X = require("./feedsrc.js");

function get(url, asText, cb) {
    fetch(url, { headers: { "User-Agent": "Mozilla/5.0 NIVOtv-feed" } }).then(function (r) {
        if (!r.ok) { throw new Error("http " + r.status); }
        return asText ? r.text() : r.json();
    }).then(function (v) { cb(null, v); }, function (e) { cb(e.message || "error"); });
}

var io = {
    json: function (u, cb) { get(u, false, cb); },
    text: function (u, cb) { get(u, true, cb); }
};

var now = Date.now();
X.collect(io, now, X.NEWS_FEEDS, function (res) {
    var extras = [];
    try { extras = JSON.parse(fs.readFileSync("extras.json", "utf8")); } catch (e) {}
    extras.forEach(function (e, i) {
        var t = X.parseDate(e.t);
        if (t && e.ti) { res.events.push({ id: "x" + i + t, lg: e.lg || "Evento", ic: e.ic || "EVENTO", w: e.w || 85, t: t, st: "pre", ti: e.ti, sa: "", sb: "", tv: e.tv || "", dt: "" }); }
    });
    res.diag.forEach(function (d) { console.log((d.ok ? "OK    " : "FALLA ") + d.n + ": " + d.msg); });
    fs.mkdirSync("docs", { recursive: true });
    fs.writeFileSync("docs/feed.json", JSON.stringify({ v: 2, t: now, events: res.events, news: res.news }));
    console.log("eventos:", res.events.length, "titulares:", res.news.length);
});
