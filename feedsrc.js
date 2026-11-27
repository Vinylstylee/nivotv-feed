/*
  Fuentes y utilidades PURAS de eventos y noticias (sin DOM, sin red).  ES5.
  Se usan en dos sitios con el mismo codigo:
    - en el TV (js/feed.js) cuando no hay FEED_URL (descarga directa), y
    - en el servidor gratuito opcional (tools-feed/build-feed.js, GitHub Actions) que arma un feed.json diario.
  Formato normalizado de un evento: { id, lg, ic, w, t (ms UTC), st ("pre"|"in"|"post"), ti, sa, sb, tv, dt }
  Formato normalizado de una noticia: { id, src, ti, ds, t (ms UTC), link }
*/
(function (root) {
    "use strict";

    var S = {};
    var COT = -5 * 3600000;                    // Colombia: UTC-5 todo el ano (sin horario de verano)

    // k: ruta en ESPN (deporte/liga), n: nombre, ic: sigla, w: importancia (mayor = mas importante)
    S.LEAGUES = [
        { k: "soccer/fifa.world", n: "Copa del Mundo", ic: "MUNDIAL", w: 100 },
        { k: "soccer/uefa.champions", n: "Champions League", ic: "UCL", w: 95 },
        { k: "soccer/conmebol.libertadores", n: "Copa Libertadores", ic: "LIBERT.", w: 92 },
        { k: "soccer/fifa.worldq.conmebol", n: "Eliminatorias CONMEBOL", ic: "ELIM.", w: 90 },
        { k: "soccer/conmebol.america", n: "Copa América", ic: "COPA AM.", w: 90 },
        { k: "soccer/col.1", n: "Liga BetPlay (Colombia)", ic: "COL", w: 88 },
        { k: "soccer/esp.1", n: "LaLiga", ic: "LALIGA", w: 86 },
        { k: "soccer/eng.1", n: "Premier League", ic: "PREMIER", w: 86 },
        { k: "basketball/nba", n: "NBA", ic: "NBA", w: 80 },
        { k: "soccer/conmebol.sudamericana", n: "Copa Sudamericana", ic: "SUDAM.", w: 80 },
        { k: "racing/f1", n: "Fórmula 1", ic: "F1", w: 84 },
        { k: "soccer/uefa.europa", n: "Europa League", ic: "UEL", w: 76 },
        { k: "soccer/ita.1", n: "Serie A", ic: "SERIE A", w: 74 },
        { k: "soccer/ger.1", n: "Bundesliga", ic: "BUNDES.", w: 72 },
        { k: "soccer/fra.1", n: "Ligue 1", ic: "LIGUE 1", w: 66 },
        { k: "football/nfl", n: "NFL", ic: "NFL", w: 78 },
        { k: "baseball/mlb", n: "MLB", ic: "MLB", w: 70 },
        { k: "mma/ufc", n: "UFC", ic: "UFC", w: 70 },
        { k: "soccer/usa.1", n: "MLS", ic: "MLS", w: 60 },
        { k: "soccer/mex.1", n: "Liga MX", ic: "LIGA MX", w: 62 }
    ];

    // Noticias DEPORTIVAS en espanol (RSS publicos de Google Noticias, edicion Colombia; sin clave).
    // Los titulares vienen como "Titular - Medio"; parseRss separa el medio. Puedes cambiarlas con NEWS_FEEDS.
    S.NEWS_FEEDS = [
        { n: "Deportes", u: "https://news.google.com/rss/headlines/section/topic/SPORTS?hl=es-419&gl=CO&ceid=CO:es-419" },
        { n: "Fútbol", u: "https://news.google.com/rss/search?q=f%C3%BAtbol+when:1d&hl=es-419&gl=CO&ceid=CO:es-419" }
    ];

    // Respaldo de eventos: TheSportsDB (clave gratuita publica 123). id = liga en TheSportsDB
    S.TSDB_LEAGUES = [
        { id: 4480, n: "Champions League", ic: "UCL", w: 95 },
        { id: 4501, n: "Copa Libertadores", ic: "LIBERT.", w: 92 },
        { id: 4335, n: "LaLiga", ic: "LALIGA", w: 86 },
        { id: 4328, n: "Premier League", ic: "PREMIER", w: 86 },
        { id: 4370, n: "Fórmula 1", ic: "F1", w: 84 },
        { id: 4387, n: "NBA", ic: "NBA", w: 80 },
        { id: 4391, n: "NFL", ic: "NFL", w: 78 },
        { id: 4332, n: "Serie A", ic: "SERIE A", w: 74 },
        { id: 4331, n: "Bundesliga", ic: "BUNDES.", w: 72 },
        { id: 4424, n: "MLB", ic: "MLB", w: 70 },
        { id: 4334, n: "Ligue 1", ic: "LIGUE 1", w: 66 },
        { id: 4350, n: "Liga MX", ic: "LIGA MX", w: 62 }
    ];

    S.tsdbUrl = function (lg, ymdDash) {
        return "https://www.thesportsdb.com/api/v1/json/123/eventsday.php?d=" + ymdDash + "&l=" + lg.id;
    };

    S.ymdDash = function (ms) {
        var d = new Date(ms);
        return d.getUTCFullYear() + "-" + two(d.getUTCMonth() + 1) + "-" + two(d.getUTCDate());
    };

    S.espnUrl = function (lg, fromYmd, toYmd) {
        return "https://site.api.espn.com/apis/site/v2/sports/" + lg.k + "/scoreboard?dates=" + fromYmd + "-" + toYmd + "&limit=100";
    };

    /* ---------- fechas (siempre hora de Colombia) ---------- */

    function two(n) { return (n < 10 ? "0" : "") + n; }

    // inicio (ms UTC) del dia colombiano que contiene a "now"
    S.dayStart = function (now) { return Math.floor((now + COT) / 86400000) * 86400000 - COT; };

    // "YYYYMMDD" en UTC de un instante
    S.ymd = function (ms) {
        var d = new Date(ms);
        return d.getUTCFullYear() + two(d.getUTCMonth() + 1) + two(d.getUTCDate());
    };

    // hora de Colombia: "3:00 PM"
    S.hhmm = function (ms) {
        var d = new Date(ms + COT);
        var h = d.getUTCHours();
        var ap = h >= 12 ? "PM" : "AM";
        h = h % 12;
        if (h === 0) { h = 12; }
        return h + ":" + two(d.getUTCMinutes()) + " " + ap;
    };

    var MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
    S.fechaCorta = function (ms) {
        var d = new Date(ms + COT);
        return d.getUTCDate() + " " + MESES[d.getUTCMonth()];
    };

    // acepta "2026-11-25T20:00Z", "...:00.000Z", "...+00:00" y fechas RFC822 de RSS
    S.parseDate = function (s) {
        var m, t;
        s = String(s || "");
        m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::(\d\d))?(?:\.\d+)?(Z|[+-]\d\d:?\d\d)?/.exec(s);
        if (m) {
            t = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
            if (m[7] && m[7] !== "Z") {
                t -= (m[7].charAt(0) === "-" ? -1 : 1) * (parseInt(m[7].substr(1, 2), 10) * 60 + parseInt(m[7].substr(-2), 10)) * 60000;
            }
            return t;
        }
        t = Date.parse(s);
        return isNaN(t) ? 0 : t;
    };

    S.ago = function (ms, now) {
        var m = Math.max(0, Math.round((now - ms) / 60000));
        if (m < 2) { return "ahora"; }
        if (m < 60) { return "hace " + m + " min"; }
        if (m < 1440) { return "hace " + Math.round(m / 60) + " h"; }
        return "hace " + Math.round(m / 1440) + " d";
    };

    /* ---------- eventos deportivos (ESPN) ---------- */

    function teamName(c) {
        var t = c && c.team;
        return t ? (t.shortDisplayName || t.displayName || t.name || "") : (c && c.athlete ? (c.athlete.shortName || c.athlete.displayName || "") : "");
    }

    S.espnEvents = function (json, lg) {
        var out = [];
        var evs = json && json.events ? json.events : [];
        var i, j, ev, c, cp, h, a, st, tv, b, names, t, ti, ty, geo, seen;
        for (i = 0; i < evs.length; i++) {
            ev = evs[i];
            c = ev.competitions && ev.competitions[0];
            if (!c) { continue; }
            t = S.parseDate(ev.date);
            if (!t) { continue; }
            cp = c.competitors || [];
            h = null; a = null;
            for (j = 0; j < cp.length; j++) {
                if (cp[j].homeAway === "home" && !h) { h = cp[j]; } else if (cp[j].homeAway === "away" && !a) { a = cp[j]; }
            }
            st = ev.status && ev.status.type ? ev.status.type : {};
            ty = st.state === "in" || st.state === "post" ? st.state : "pre";
            if (h && a && cp.length === 2) {
                ti = teamName(h) + " vs " + teamName(a);
            } else {
                ti = ev.shortName && ev.shortName.length < 40 ? ev.shortName : (ev.name || lg.n);
            }
            tv = [];
            seen = {};
            b = c.broadcasts || [];
            for (j = 0; j < b.length; j++) {
                names = b[j].names || [];
                names.forEach(function (n) { if (n && !seen[n]) { seen[n] = 1; tv.push(n); } });
            }
            geo = c.geoBroadcasts || [];
            for (j = 0; j < geo.length; j++) {
                n2(geo[j].media && (geo[j].media.shortName || geo[j].media.name));
            }
            out.push({
                id: String(ev.id || (lg.k + t + ti)),
                lg: lg.n, ic: lg.ic, w: lg.w, t: t, st: ty, ti: ti,
                sa: h && ty !== "pre" ? String(h.score === undefined ? "" : h.score) : "",
                sb: a && ty !== "pre" ? String(a.score === undefined ? "" : a.score) : "",
                tv: tv.slice(0, 4).join(", "),
                dt: String(st.shortDetail || st.detail || "")
            });
        }
        return out;

        function n2(n) { if (n && !seen[n]) { seen[n] = 1; tv.push(n); } }
    };

    // Elige los eventos del dia colombiano: los mas importantes, con tope por competencia, ordenados
    // (en vivo primero, luego por hora, terminados al final).
    S.pickEvents = function (all, now, max, perLeague) {
        var start = S.dayStart(now);
        var end = start + 86400000;
        var list = [];
        var cnt = {};
        var out = [];
        var i, e, key;
        max = max || 16;
        perLeague = perLeague || 4;
        for (i = 0; i < all.length; i++) {
            e = all[i];
            // empieza hoy (hora Colombia) o sigue en vivo
            if ((e.t >= start && e.t < end) || e.st === "in") { list.push(e); }
        }
        list.sort(function (x, y) {
            var wx = x.w + (x.st === "in" ? 30 : 0) - (x.st === "post" ? 40 : 0);
            var wy = y.w + (y.st === "in" ? 30 : 0) - (y.st === "post" ? 40 : 0);
            return wy !== wx ? wy - wx : x.t - y.t;
        });
        for (i = 0; i < list.length && out.length < max; i++) {
            e = list[i];
            key = e.lg;
            cnt[key] = (cnt[key] || 0) + 1;
            if (cnt[key] <= perLeague) { out.push(e); }
        }
        out.sort(function (x, y) {
            var ox = x.st === "in" ? 0 : (x.st === "pre" ? 1 : 2);
            var oy = y.st === "in" ? 0 : (y.st === "pre" ? 1 : 2);
            return ox !== oy ? ox - oy : x.t - y.t;
        });
        return out;
    };

    /* ---------- noticias (RSS) ---------- */

    var ENT = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " " };

    S.decode = function (s) {
        return String(s || "").replace(/&(#x?[0-9a-fA-F]+|[a-z]+);/g, function (all, g) {
            var n;
            if (g.charAt(0) === "#") {
                n = g.charAt(1) === "x" || g.charAt(1) === "X" ? parseInt(g.substr(2), 16) : parseInt(g.substr(1), 10);
                return n ? String.fromCharCode(n) : "";
            }
            return ENT.hasOwnProperty(g) ? ENT[g] : all;
        });
    };

    function tagText(block, tag) {
        var a = block.indexOf("<" + tag);
        var b, e, txt;
        if (a < 0) { return ""; }
        b = block.indexOf(">", a);
        e = block.indexOf("</" + tag + ">", b);
        if (b < 0 || e < 0) { return ""; }
        txt = block.substring(b + 1, e);
        if (txt.indexOf("<![CDATA[") >= 0) { txt = txt.replace("<![CDATA[", "").replace("]]>", ""); }
        return txt;
    }

    function clean(s, max) {
        s = S.decode(String(s)).replace(/<[^>]*>/g, " ");          // el RSS suele traer HTML escapado
        s = S.decode(s).replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
        return s.length > max ? s.substr(0, max - 1) + "…" : s;
    }

    S.parseRss = function (xml, srcName, max) {
        var out = [];
        var pos = 0;
        var a, e, blk, ti, ds, link, t;
        xml = String(xml || "");
        max = max || 12;
        while (out.length < max) {
            a = xml.indexOf("<item", pos);
            if (a < 0) { break; }
            e = xml.indexOf("</item>", a);
            if (e < 0) { break; }
            blk = xml.substring(a, e);
            pos = e + 7;
            ti = clean(tagText(blk, "title"), 140);
            ds = clean(tagText(blk, "description"), 420);
            link = clean(tagText(blk, "link"), 300);
            t = S.parseDate(tagText(blk, "pubDate") || tagText(blk, "dc:date"));
            if (!ti) { continue; }
            out.push({ id: link || ti, src: srcName, ti: ti, ds: ds, t: t, link: link });
        }
        return out;
    };

    // mezcla las fuentes una a una (para que no domine una sola) y quita repetidas
    S.mixNews = function (lists, max) {
        var out = [];
        var seen = {};
        var i = 0;
        var any = true;
        var l, it;
        max = max || 12;
        while (out.length < max && any) {
            any = false;
            for (l = 0; l < lists.length && out.length < max; l++) {
                it = lists[l][i];
                if (!it) { continue; }
                any = true;
                if (!seen[it.ti]) { seen[it.ti] = 1; out.push(it); }
            }
            i++;
        }
        return out;
    };

    /* ---------- TheSportsDB ---------- */

    S.tsdbEvents = function (json, lg) {
        var out = [];
        var evs = json && json.events ? json.events : [];
        var i, e, t, st, ty, ts, hs, as_;
        var DONE = { "match finished": 1, "ft": 1, "aet": 1, "pen": 1, "finished": 1, "final": 1 };
        var PRE = { "": 1, "ns": 1, "not started": 1, "tbd": 1, "postponed": 1, "scheduled": 1 };
        var now = new Date().getTime();
        for (i = 0; i < evs.length; i++) {
            e = evs[i];
            ts = e.strTimestamp || (e.dateEvent ? e.dateEvent + "T" + (e.strTime || "00:00:00") : "");
            t = S.parseDate(ts);
            if (!t) { continue; }
            st = String(e.strStatus || "").toLowerCase();
            ty = DONE[st] ? "post" : (PRE[st] ? "pre" : "in");
            if (ty === "in" && (t > now || now - t > 4 * 3600000)) { ty = now > t ? "post" : "pre"; }
            hs = e.intHomeScore === null || e.intHomeScore === undefined ? "" : String(e.intHomeScore);
            as_ = e.intAwayScore === null || e.intAwayScore === undefined ? "" : String(e.intAwayScore);
            out.push({
                id: "t" + (e.idEvent || t + e.strEvent), lg: lg.n, ic: lg.ic, w: lg.w, t: t, st: ty,
                ti: e.strHomeTeam && e.strAwayTeam ? e.strHomeTeam + " vs " + e.strAwayTeam : String(e.strEvent || lg.n),
                sa: ty === "pre" ? "" : hs, sb: ty === "pre" ? "" : as_, tv: "", dt: ""
            });
        }
        return out;
    };

    /* ---------- Titulares: separa el medio ("Titular - Medio") ---------- */

    S.splitSource = function (n) {
        var k = n.ti.lastIndexOf(" - ");
        if (k > 10 && n.ti.length - k < 40) {
            n.src = n.ti.substr(k + 3);
            n.ti = n.ti.substr(0, k);
        }
        return n;
    };

    /* ---------- Recolector (el mismo codigo en el TV y en Node) ----------
       io.json(url, cb(err, obj)), io.text(url, cb(err, texto)).
       Devuelve cb({ events, news, diag:[{n, ok, msg}] }). */
    S.collect = function (io, now, newsFeeds, cb) {
        var from = S.ymd(S.dayStart(now) - 3600000);
        var to = S.ymd(S.dayStart(now) + 86400000 + 3600000);
        var d0 = S.ymdDash(S.dayStart(now) + 5 * 3600000 + 3600000);
        var d1 = S.ymdDash(S.dayStart(now) + 86400000 + 6 * 3600000);
        var events = [];
        var newsLists = [];
        var diag = [];

        function pool(tasks, n, done) {
            var i = 0, active = 0, fin = 0;
            if (!tasks.length) { done(); return; }
            function pump() {
                while (active < n && i < tasks.length) {
                    active++;
                    tasks[i++](function () {
                        active--; fin++;
                        if (fin >= tasks.length) { done(); } else { pump(); }
                    });
                }
            }
            pump();
        }

        function espn(next) {
            var ok = 0, bad = 0, n0 = events.length, lastErr = "";
            pool(S.LEAGUES.map(function (lg) {
                return function (done) {
                    io.json(S.espnUrl(lg, from, to), function (err, j) {
                        if (err) { bad++; lastErr = String(err); } else {
                            ok++;
                            try { events = events.concat(S.espnEvents(j, lg)); } catch (e) { bad++; lastErr = "formato"; }
                        }
                        done();
                    });
                };
            }), 3, function () {
                diag.push({ n: "ESPN (eventos)", ok: ok > 0, msg: ok + "/" + S.LEAGUES.length + " ligas · " + (events.length - n0) + " eventos" + (bad && lastErr ? " · error: " + lastErr : "") });
                next();
            });
        }

        function tsdb(next) {
            var ok = 0, bad = 0, n0 = events.length, lastErr = "";
            var days = [d0, d1];
            var tasks = [];
            S.TSDB_LEAGUES.forEach(function (lg) {
                days.forEach(function (d) {
                    tasks.push(function (done) {
                        io.json(S.tsdbUrl(lg, d), function (err, j) {
                            if (err) { bad++; lastErr = String(err); } else {
                                ok++;
                                try { events = events.concat(S.tsdbEvents(j, lg)); } catch (e) { bad++; lastErr = "formato"; }
                            }
                            done();
                        });
                    });
                });
            });
            pool(tasks, 2, function () {
                diag.push({ n: "TheSportsDB (respaldo)", ok: ok > 0, msg: ok + "/" + tasks.length + " consultas · " + (events.length - n0) + " eventos" + (bad && lastErr ? " · error: " + lastErr : "") });
                next();
            });
        }

        function news(next) {
            var tasks = newsFeeds.map(function (f, idx) {
                return function (done) {
                    io.text(f.u, function (err, text) {
                        if (err) { diag.push({ n: "Noticias: " + f.n, ok: false, msg: String(err) }); }
                        else {
                            try {
                                newsLists[idx] = S.parseRss(text, f.n, 10).map(S.splitSource);
                                diag.push({ n: "Noticias: " + f.n, ok: newsLists[idx].length > 0, msg: newsLists[idx].length + " titulares" });
                            } catch (e) { diag.push({ n: "Noticias: " + f.n, ok: false, msg: "formato" }); }
                        }
                        done();
                    });
                };
            });
            pool(tasks, 2, next);
        }

        espn(function () {
            function afterEvents() {
                news(function () {
                    var lists = [], i;
                    for (i = 0; i < newsFeeds.length; i++) { if (newsLists[i]) { lists.push(newsLists[i]); } }
                    cb({ events: events, news: S.mixNews(lists, 12), diag: diag });
                });
            }
            if (events.length < 3) { tsdb(afterEvents); } else { afterEvents(); }
        });
    };

    if (typeof module !== "undefined" && module.exports) { module.exports = S; } else { root.APP.feedsrc = S; }
}(this));
