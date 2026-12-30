#!/usr/bin/env python3
"""Lernapp backend: serves the app and proxies AI calls to the GWDG LLM.

Run:  python3 server.py [port]     (default 8770, binds 127.0.0.1)
Endpoints: /api/ai/status, /api/ai/hint, /api/ai/grade, /api/ai/explain, /api/ai/chat
State: in-memory + ai_cache.json (responses are cached by content hash).
"""
import gzip
import hashlib
import json
import os
import re
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

APP = Path(__file__).resolve().parent
DATA = APP.parent
ENV = Path(os.path.expanduser("~/.hermes/.env"))
MODEL = os.environ.get("LERN_APP_MODEL", "deepseek-v4.1-flash-1017")
GEN_MODEL = os.environ.get("LERN_APP_GEN_MODEL", "qwen3-30b-a3b-instruct-2507")
URL = "https://chat-ai.academiccloud.de/v1/chat/completions"
CACHE_FILE = APP / "ai_cache.json"
PAGECACHE = APP / ".pagecache"
STATE_FILE = Path(os.environ.get("LERN_STATE_FILE") or (APP / "state.json"))
STATE_LOCK = threading.Lock()
SLIDE_TEXT = APP / "slides_text"

SYS_TUTOR = (
    "Du bist ein ruhiger, präziser Tutor für eine WiWi-Studentin an der TU Dresden, die im Februar/März 2027 "
    "8 Klausuren schreibt. Antworte auf Deutsch, kurz (max 5 Sätze), prüfungsorientiert: Definition, Formel, "
    "ein Beispiel, eine typische Falle. Halte dich an den gelieferten Stoffauszug; wenn etwas nicht darin steht, "
    "sag das klar. Erfinde keine Paragraphen oder Zahlen. Wenn kein Stoffauszug mitgeliefert ist, "
    "antworte allgemein, ohne darauf hinzuweisen."
)


def api_key():
    if os.environ.get("HERMES_CUSTOM_GWDG_API_KEY"):
        return os.environ["HERMES_CUSTOM_GWDG_API_KEY"]
    for line in ENV.read_text().splitlines():
        if line.startswith("HERMES_CUSTOM_GWDG_API_KEY="):
            return line.split("=", 1)[1].strip().strip('"').strip("'")
    return ""


KEY = api_key()
SEM = threading.Semaphore(3)
CACHE_LOCK = threading.Lock()


def load_cache():
    try:
        return json.loads(CACHE_FILE.read_text())
    except Exception:
        return {}


CACHE = load_cache()


def save_cache():
    try:
        with CACHE_LOCK:
            CACHE_FILE.write_text(json.dumps(CACHE, ensure_ascii=False))
    except Exception:
        pass


def load_units():
    units = {}
    for p in sorted((DATA / "subjects").glob("*/subject.json")):
        s = json.loads(p.read_text())
        for u in s["units"]:
            units[u["id"]] = {"subject": s["id"], "subject_name": s["name"],
                              "unit": u}
    return units


UNITS = load_units()
try:
    _IDX = json.loads((APP / "slides_index.json").read_text())
    SLIDES = {}
    for _sid, _arr in _IDX.get("subjects", {}).items():
        for _e in _arr:
            _e = dict(_e); _e["subject"] = _sid
            SLIDES[_e["id"]] = _e
except Exception:
    SLIDES = {}
SUBJECT_OVERVIEWS = {}
for _p in sorted((DATA / "subjects").glob("*/subject.json")):
    _s = json.loads(_p.read_text())
    _units = "\n".join("- " + u["title"] for u in _s["units"])
    SUBJECT_OVERVIEWS[_s["id"]] = f"Fach: {_s['name']}\n{_s.get('overview','')}\nEinheiten:\n{_units}"


SLIDE_FULL = {}
try:
    with gzip.open(APP / "slides_text.json.gz", "rt", encoding="utf-8") as _f:
        SLIDE_FULL = json.load(_f)
except Exception:
    SLIDE_FULL = {}


# ---------------- API v1 (strukturierte Schnittstelle für die native Swift-App) ----------------
API_VERSION = "1"
SERVER_START = time.time()


def _load_app_data():
    try:
        t = (APP / "app_data.js").read_text()
        i = t.find("=")
        return json.loads(t[i + 1:].strip().rstrip(";"))
    except Exception:
        return {"subjects": [], "plan": {}, "slides": {}, "stats": {}}


def _load_visuals():
    try:
        return json.loads((APP / "visuals_meta.json").read_text())
    except Exception:
        return []


APP_DATA = _load_app_data()
VISUALS = _load_visuals()

for _s in APP_DATA.get("subjects", []):
    for _ui, _u in enumerate(_s.get("units", [])):
        _u["index"] = _ui
        for _q in _u.get("qs", []):
            _q["unit"] = _u["id"]; _q["sub"] = _s["id"]; _q["unitTitle"] = _u["title"]
        for _ci, _c in enumerate(_u.get("cards", [])):
            _c.setdefault("id", "%s-k%02d" % (_u["id"], _ci + 1))
            _c["unit"] = _u["id"]; _c["sub"] = _s["id"]; _c["unitTitle"] = _u["title"]
    for _ci, _cz in enumerate(_s.get("clozes", [])):
        _cz.setdefault("id", "%s-cz%02d" % (_s["id"], _ci + 1)); _cz["sub"] = _s["id"]
    for _gi, _g in enumerate(_s.get("glossary", [])):
        _g.setdefault("id", "%s-g%03d" % (_s["id"], _gi + 1)); _g["sub"] = _s["id"]

SUBJ = {s["id"]: s for s in APP_DATA.get("subjects", [])}
UNITS_V1 = {}
for _s in APP_DATA.get("subjects", []):
    for _u in _s.get("units", []):
        UNITS_V1[_u["id"]] = (_s, _u)

for _v in VISUALS:
    ups = []
    for _s in APP_DATA.get("subjects", []):
        for _u in _s.get("units", []):
            if any(str(m).lower() in _u.get("title", "").lower() for m in (_v.get("match") or [])):
                ups.append(_u["id"])
    _v["units"] = ups
    _v["renderHtml"] = "/api/v1/render/visual/" + _v["id"]


def v1_subject_summary(s):
    us = s.get("units", [])
    return {
        "id": s.get("id"), "name": s.get("name"), "short": s.get("short"), "color": s.get("color"),
        "exam_date": s.get("exam_date"), "exam": s.get("exam"),
        "unitCount": len(us),
        "questionCount": sum(len(u.get("qs", [])) for u in us),
        "cardCount": sum(len(u.get("cards", [])) for u in us),
        "clozeCount": len(s.get("clozes", [])),
        "glossaryCount": len(s.get("glossary", [])),
        "hours": round(sum(float(u.get("hours") or 0) for u in us), 1),
    }


def v1_counts():
    qs = sum(len(u.get("qs", [])) for s in SUBJ.values() for u in s.get("units", []))
    cs = sum(len(u.get("cards", [])) for s in SUBJ.values() for u in s.get("units", []))
    return {"subjects": len(SUBJ), "units": len(UNITS_V1), "questions": qs, "cards": cs,
            "clozes": sum(len(s.get("clozes", [])) for s in SUBJ.values()),
            "glossary": sum(len(s.get("glossary", [])) for s in SUBJ.values()),
            "decks": len(v1_decks()), "visuals": len(VISUALS)}


def v1_all_questions():
    return [q for s in APP_DATA.get("subjects", []) for u in s.get("units", []) for q in u.get("qs", [])]


def v1_all_cards():
    return [c for s in APP_DATA.get("subjects", []) for u in s.get("units", []) for c in u.get("cards", [])]


def v1_decks():
    out = []
    for sid, arr in (APP_DATA.get("slides") or {}).items():
        for d in arr:
            e = dict(d); e["subject"] = sid
            out.append(e)
    if not out:
        out = [dict(e) for e in SLIDES.values()]
    return out


def v1_etag(obj):
    h = hashlib.sha1(json.dumps(obj, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:20]
    return 'W/"' + h + '"'


def v1_state_read():
    try:
        obj = json.loads(STATE_FILE.read_text())
        if isinstance(obj, dict):
            return obj
    except Exception:
        pass
    return {"updated": None, "state": None}


def v1_state_etag(obj):
    e = {"updated": obj.get("updated"), "state": obj.get("state")}
    return 'W/"' + hashlib.sha1(json.dumps(e, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:20] + '"'


def v1_js(v):
    return (json.dumps(v, ensure_ascii=False).replace("</", "<\\/")
            .replace("\u2028", "\\u2028").replace("\u2029", "\\u2029"))


def v1_render_loader(expr):
    return ("<!doctype html><html lang=\"de\"><head><meta charset=\"utf-8\">"
            "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">"
            "<style>html,body{margin:0;background:#0b0d0c;color:#e8e5da}</style>"
            "<script src=\"/render.js\"></script></head><body>"
            "<script>(function(){var d=null;try{d=" + expr +
            ";}catch(e){d='<pre>'+String(e && e.stack || e)+'</pre>';}"
            "document.open();document.write(d);document.close();})();</script></body></html>")


def v1_find_slides(qtext):
    _q = (qtext or "").strip().lower()
    terms = [t for t in re.split(r"\s+", _q) if len(t) >= 2][:4]
    hits = []
    if terms and SLIDE_FULL:
        for did, d in SLIDE_FULL.items():
            for i, txt in enumerate(d.get("p", [])):
                low = txt.lower()
                if all(t in low for t in terms):
                    j = low.find(terms[0])
                    snip = re.sub(r"\s+", " ", txt[max(0, j - 70): j + 130]).strip()
                    hits.append({"deck": did, "title": d.get("t", ""), "sub": d.get("s", ""),
                                 "kind": d.get("k", ""), "page": i + 1, "snippet": snip})
                    if len(hits) >= 24:
                        break
            if len(hits) >= 24:
                break
    return hits[:16]


def unit_context(unit_id):
    u = UNITS.get(unit_id)
    if not u:
        return ""
    unit = u["unit"]
    nug = "\n".join(f"- {n['title']}: {n['text']}" for n in unit["nuggets"])
    return (f"Fach: {u['subject_name']} | Einheit: {unit['title']}\n"
            f"Kernpunkte:\n{nug}\n\nAuszug:\n{unit['content_md'][:1600]}")


def llm(messages, max_tokens=1200, temperature=0.3, model=None):
    body = json.dumps({"model": model or MODEL, "messages": messages, "max_tokens": max_tokens,
                       "temperature": temperature}).encode()
    req = urllib.request.Request(URL, data=body, headers={
        "Authorization": f"Bearer {KEY}", "Content-Type": "application/json"})
    last = None
    for attempt in range(3):
        try:
            with SEM:
                with urllib.request.urlopen(req, timeout=120) as r:
                    d = json.load(r)
            m = d["choices"][0]["message"]
            txt = (m.get("content") or "").strip()
            if txt:
                return txt
            last = RuntimeError("leere Modellantwort")
        except urllib.error.HTTPError as e:
            last = RuntimeError(f"HTTP {e.code}")
            if e.code == 429:
                time.sleep(5 * (attempt + 1))
                continue
            break
        except Exception as e:  # noqa
            last = e
        time.sleep(1.5)
    raise last or RuntimeError("LLM nicht erreichbar")


def cached(key, fn):
    with CACHE_LOCK:
        if key in CACHE:
            return CACHE[key]
    val = fn()
    with CACHE_LOCK:
        CACHE[key] = val
    save_cache()
    return val


def ck(*parts):
    return hashlib.sha1("||".join(parts).encode()).hexdigest()


def json_from_text(txt):
    txt = re.sub(r"^```(json)?|```$", "", txt.strip(), flags=re.M).strip()
    i, j = txt.find("{"), txt.rfind("}")
    if i < 0 or j < 0:
        raise ValueError("kein JSON")
    return json.loads(txt[i:j + 1])


def slide_text(deck, page):
    f = SLIDE_TEXT / f"{deck}.json"
    if not f.exists():
        return ""
    try:
        pages = json.loads(f.read_text())
    except Exception:
        return ""
    if 1 <= page <= len(pages):
        return pages[page - 1]
    return ""


def slide_image(deck, page, dpi=100):
    PAGECACHE.mkdir(exist_ok=True)
    dpi = max(60, min(160, int(dpi)))
    out = PAGECACHE / f"{deck}_{page}_{dpi}.jpg"
    if out.exists() and out.stat().st_size > 2000:
        return out
    pdf = APP / "slides" / f"{deck}.pdf"
    if not pdf.exists():
        return None
    tmp = PAGECACHE / f"{deck}_{page}_{dpi}.tmp"
    subprocess.run(["pdftoppm", "-f", str(page), "-l", str(page), "-r", str(dpi),
                    "-jpeg", "-jpegopt", "quality=82", "-singlefile", str(pdf), str(tmp)],
                   capture_output=True, timeout=60)
    produced = Path(str(tmp) + ".jpg")
    if produced.exists():
        produced.replace(out)
        return out
    return None


def handle_ai(kind, p):
    if kind == "status":
        return {"ok": bool(KEY), "model": MODEL}
    if not KEY:
        raise RuntimeError("Kein API-Key konfiguriert")

    if kind == "slide":
        deck = p.get("id", "")
        page = int(p.get("page", 1) or 1)
        q = (p.get("question") or "").strip()
        info = SLIDES.get(deck)
        if not info:
            raise RuntimeError("Deck unbekannt")
        txt = slide_text(deck, page)[:3500]
        key = ck("slide", deck, str(page), q, txt[:400])
        def f():
            task = (f"Frage dazu: {q}\n\n" if q else
                    "Erkläre diese Folie: 1) Kernaussage in einem Satz, 2) die 2–3 wichtigsten Punkte, "
                    "3) eine typische Prüfungsfalle oder ein Merksatz. Max 6 Sätze, prüfungsorientiert.")
            content = (f"Fach: {info.get('subject')} | Foliensatz: {info['title']} | Seite {page}\n\n"
                       f"Folientext:\n{txt or '(kein Text extrahierbar – Folie ist vermutlich ein Bild/Grafik)'}\n\n"
                       + task)
            msgs = [{"role": "system", "content": SYS_TUTOR},
                    {"role": "user", "content": content}]
            return {"text": llm(msgs, 1000)}
        return cached(key, f)

    if kind == "feynman":
        uid = p.get("unit_id", "")
        ans = (p.get("text") or "").strip()[:2500]
        if not ans:
            return {"score": 0, "feedback": "Bitte erst etwas schreiben.", "missing": []}
        ctx = unit_context(uid)
        key = ck("feyn", uid, ans[:800])
        def f():
            msgs = [{"role": "system", "content": "Du bist ein strenger aber fairer Prüfer. Bewerte die Erklärung der Studentin gegen den "
                                                  "Stoffauszug. Antworte NUR mit JSON: "
                                                  '{"score":0-100,"feedback":"2-3 Sätze deutsch: was stimmt, was fehlt/widerspricht","missing":["Stichpunkt",...]}'},
                    {"role": "user", "content": f"Stoffauszug:\n{ctx}\n\nErklärung der Studentin (in eigenen Worten):\n{ans}\n\n"
                                                "Score-Regel: 100 = alles korrekt und vollständig, 70 = Kern stimmt mit Lücken, "
                                                "40 = Grundidee erkennbar, 0 = falsch. Max 4 Stichpunkte bei missing."}]
            txt = llm(msgs, 900, 0.1)
            try:
                obj = json_from_text(txt)
            except Exception:
                return {"score": None, "feedback": txt[:400], "missing": []}
            try:
                sc = int(float(obj.get("score", 0)))
            except Exception:
                sc = None
            miss = obj.get("missing") or []
            if not isinstance(miss, list):
                miss = []
            return {"score": None if sc is None else max(0, min(100, sc)),
                    "feedback": str(obj.get("feedback", ""))[:500],
                    "missing": [str(x)[:120] for x in miss][:4]}
        return cached(key, f)

    if kind == "hint":
        ctx = unit_context(p.get("unit_id", ""))
        q, a = p.get("q", ""), p.get("a", "")
        ua = p.get("user_answer", "")
        key = ck("hint", p.get("unit_id", ""), q, ua[:200])
        def f():
            msgs = [{"role": "system", "content": SYS_TUTOR},
                    {"role": "user", "content": f"Stoffauszug:\n{ctx}\n\nAufgabe: {q}\nMusterlösung (nicht verraten!): {a}\n"
                                                  f"Bisherige Antwort der Studentin: {ua or '(leer)'}\n\n"
                                                  "Gib EINEN Denkanstoß (max 2 Sätze, kein Endergebnis, keine komplette Lösung)."}]
            return {"text": llm(msgs, 500)}
        return cached(key, f)

    if kind == "explain":
        ctx = unit_context(p.get("unit_id", ""))
        topic = p.get("topic", "")
        key = ck("explain", p.get("unit_id", ""), topic)
        def f():
            msgs = [{"role": "system", "content": SYS_TUTOR},
                    {"role": "user", "content": f"Stoffauszug:\n{ctx}\n\nErkläre verständlich in max 5 Sätzen mit einem "
                                                  f"Mini-Beispiel: {topic}"}]
            return {"text": llm(msgs, 700)}
        return cached(key, f)

    if kind == "grade":
        ctx = unit_context(p.get("unit_id", ""))
        q, a, ua = p.get("q", ""), p.get("a", ""), p.get("user_answer", "")
        if not ua.strip():
            return {"verdict": "wrong", "score": 0.0, "feedback": "Keine Antwort – versuch es nochmal oder hol dir einen Hinweis."}
        key = ck("grade", p.get("unit_id", ""), q, a, ua[:600])
        def f():
            msgs = [{"role": "system", "content": "Du bewertest Klausurantworten streng aber fair. Antworte NUR mit JSON: "
                                                  '{"verdict":"correct|partial|wrong","score":0.0,"feedback":"1-2 Sätze deutsch"}'},
                    {"role": "user", "content": f"Stoffauszug:\n{ctx}\n\nAufgabe: {q}\nMusterlösung: {a}\n\n"
                                                  f"Antwort der Studentin: {ua}\n\nBewerte, ob der Kern der Musterlösung getroffen ist "
                                                  "(Zahlen/Ergebnis müssen stimmen; andere Formulierung ist ok)."}]
            txt = llm(msgs, 900, 0.1)
            try:
                obj = json_from_text(txt)
            except Exception:
                obj = {"verdict": "partial", "score": 0.5, "feedback": txt[:280]}
            v = obj.get("verdict", "partial")
            if v not in ("correct", "partial", "wrong"):
                v = "partial"
            try:
                sc = float(obj.get("score", {"correct": 1, "partial": 0.5, "wrong": 0}[v]))
            except Exception:
                sc = {"correct": 1, "partial": 0.5, "wrong": 0}[v]
            return {"verdict": v, "score": max(0.0, min(1.0, sc)), "feedback": str(obj.get("feedback", ""))[:400]}
        return cached(key, f)

    if kind == "chat":
        msgs = p.get("messages", [])[-8:]
        uid = p.get("unit_id", "")
        ctx = unit_context(uid) if uid else ""
        if not ctx and p.get("subject_id") in SUBJECT_OVERVIEWS:
            ctx = SUBJECT_OVERVIEWS[p["subject_id"]]
        system = SYS_TUTOR + (f"\n\nStoffauszug (Einheit):\n{ctx}" if ctx else "")
        out = [{"role": "system", "content": system}] + [m for m in msgs if m.get("role") in ("user", "assistant")]
        return {"text": llm(out, 1100, 0.4)}

    if kind == "generate":
        uid = p.get("unit_id", "")
        diff = p.get("difficulty", "mittel")
        key = ck("gen", uid, diff, p.get("nonce", ""))
        def f():
            msgs = [{"role": "system", "content": "Du erstellst Klausuraufgaben (Deutsch). Antworte NUR mit JSON: "
                                                  '{"q":"...","a":"..."}. Die Antwort enthält Rechenweg und Ergebnis.'},
                    {"role": "user", "content": f"Stoffauszug:\n{unit_context(uid)}\n\nErstelle EINE neue Aufgabe "
                                                f"der Stufe '{diff}' zu dieser Einheit, die nicht wörtlich im Auszug steht."}]
            obj = json_from_text(llm(msgs, 1400, 0.7))
            return {"q": str(obj.get("q", ""))[:500], "a": str(obj.get("a", ""))[:700], "difficulty": diff}
        return cached(key, f)

    if kind == "mockgen":
        sid = p.get("subject", "")
        n = max(4, min(10, int(p.get("n", 8))))
        nonce = str(p.get("nonce", ""))[:24]
        sp_path = DATA / "subjects" / sid / "subject.json"
        if not sp_path.exists():
            raise RuntimeError("Fach unbekannt")
        sub = json.loads(sp_path.read_text())
        units = sub["units"]
        key = ck("mockgen", sid, str(n), nonce)
        def f():
            picks = list(range(len(units))) if len(units) <= 8 else [round(k*(len(units)-1)/7) for k in range(8)]
            lines = []
            for i in picks:
                u = units[i]
                md = (u.get("content_md") or "").replace("\n", " ")[:520]
                lines.append(f"E{i}: {u['title']} :: {md}")
            outline = "\n\n".join(lines)
            sys_p = ("Du bist Klausursteller an der TU Dresden für Wirtschaftswissenschaften. Du erfindest neue Übungsaufgaben "
                     "AUSSCHLIEßLICH auf Basis der gegebenen Stoffauszüge. Antworte NUR mit JSON, kein Text davor/danach: "
                     '{"items":[{"u":0,"d":"leicht","p":6,"q":"Aufgabentext","a":"Musterlösung mit Rechenweg und Ergebnis"}]}')
            usr = (f"Fach: {sub['name']}. Erstelle genau {n} neue Klausuraufgaben zu den unten stehenden Einheiten (NICHT wörtlich "
                   "abschreiben, aber fachlich exakt stofftreu). Verteile sie auf 2 leicht, 3 mittel, 3 schwer.\n"
                   "Regeln:\n"
                   "- u = Index der Einheit (z.B. E3 -> u=3), aus der die Aufgabe stammt. Der Aufgabentext muss inhaltlich zu GENAU dieser Einheit passen.\n"
                   "- Wenn die Aufgabe Zahlen, eine Tabelle, eine Matrix oder Kanten/Gewichte braucht: aller Daten vollständig und "
                   "widerspruchsfrei im Aufgabentext angeben (z.B. vollständige Kantenliste mit Gewichten). Keine Aufgabe ('Bestimmen Sie mit "
                   "Prim/Kruskal/Dijkstra ...') ohne die dazugehörigen Daten.\n"
                   "- Bevorzuge Rechenaufgaben mit expliziten Zahlen (analog zu den Beispielen im Auszug) oder Erklär-/Vergleichsfragen. "
                   "Keine Ja/Nein-Fragen.\n"
                   "- p = Punkte 4–12 passend zur Stufe. q max 70 Wörter. a = vollständige Musterlösung (max 100 Wörter, Rechenweg + Ergebnis, deutsch).\n\n"
                   "Stoffauszüge:\n" + outline)
            last = None
            for attempt in range(2):
                try:
                    txt = llm([{"role": "system", "content": sys_p}, {"role": "user", "content": usr}], 3200, 0.5, model=GEN_MODEL)
                    obj = json_from_text(txt)
                    items = obj.get("items") or []
                    out = []
                    for it in items:
                        if not isinstance(it, dict):
                            continue
                        q, a = str(it.get("q", "")).strip(), str(it.get("a", "")).strip()
                        if len(q) < 20 or len(a) < 15:
                            continue
                        try:
                            ui = int(it.get("u", 0))
                        except Exception:
                            ui = 0
                        if not (0 <= ui < len(units)):
                            ui = 0
                        dd = str(it.get("d", "mittel")).lower()
                        if dd not in ("leicht", "mittel", "schwer"):
                            dd = "mittel"
                        try:
                            pp = float(it.get("p", 8))
                        except Exception:
                            pp = 8.0
                        pp = max(4.0, min(12.0, pp))
                        out.append({"u": ui, "d": dd, "p": pp, "q": q[:600], "a": a[:900]})
                    if len(out) >= max(4, n - 2):
                        return {"items": out[:n], "subject": sid}
                    last = RuntimeError(f"Zu wenige Aufgaben ({len(out)})")
                except Exception as e:
                    last = e
                usr += "\nHinweis: Antworte AUSSCHLIEßLICH mit gültigem JSON laut Schema, keine Erklärungen."
            raise last or RuntimeError("Generierung fehlgeschlagen")
        res = cached(key, f)
        res["cached"] = bool(res.get("cached"))
        return res

    raise RuntimeError("unbekannter Endpoint")


ALLOW_PREFIX = ("127.0.0.1", "100.", "::1")


def allowed(ip: str) -> bool:
    return ip.startswith(ALLOW_PREFIX)


class Handler(BaseHTTPRequestHandler):
    server_version = "LernApp/1.0"

    def _guard(self):
        if not allowed(self.client_address[0]):
            self._send(403, {"error": "nur lokal / Tailnet"})
            return False
        return True

    def log_message(self, fmt, *args):
        sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))

    def _send(self, code, body, ctype="application/json; charset=utf-8", etag=None, cache="no-store"):
        if isinstance(body, (dict, list)):
            body = json.dumps(body, ensure_ascii=False).encode()
        elif isinstance(body, str):
            body = body.encode()
        if etag:
            inm = self.headers.get("If-None-Match") or ""
            if etag in [x.strip() for x in inm.split(",")]:
                self.send_response(304)
                self.send_header("ETag", etag)
                self.send_header("Access-Control-Allow-Origin", "*")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
        gz = False
        if len(body) > 1024 and "gzip" in (self.headers.get("Accept-Encoding") or "") \
                and (ctype.startswith("application/json") or ctype.startswith("text/")):
            body = gzip.compress(body, 5)
            gz = True
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", cache)
        if etag:
            self.send_header("ETag", etag)
        if gz:
            self.send_header("Content-Encoding", "gzip")
            self.send_header("Vary", "Accept-Encoding")
        # CORS: Web-App, Tests und native Clients (Swift) laufen ggf. von anderem Origin
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Accept, If-Match, If-None-Match, Authorization, X-API-Key")
        self.send_header("Access-Control-Expose-Headers", "ETag")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Content-Length", "0")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Accept, If-Match, If-None-Match, Authorization, X-API-Key")
        self.send_header("Access-Control-Expose-Headers", "ETag")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS")
        self.end_headers()

    def _query(self):
        from urllib.parse import parse_qs, urlparse
        q = parse_qs(urlparse(self.path).query)
        return {k: v[0] for k, v in q.items()}

    def _v1_err(self, code, errcode, msg):
        return self._send(code, {"ok": False, "error": {"code": errcode, "message": msg}})

    def _v1_get(self, path, q):
        if path == "/api/v1/health":
            return self._send(200, {"ok": True, "service": "lernarena", "api": API_VERSION,
                                    "time": time.strftime("%Y-%m-%dT%H:%M:%S"),
                                    "uptime_s": int(time.time() - SERVER_START),
                                    "ai": {"ok": bool(KEY), "model": MODEL},
                                    "counts": v1_counts()})
        if path == "/api/v1/meta":
            decks = [{"id": d.get("id"), "subject": d.get("subject"), "title": d.get("title"), "kind": d.get("kind"),
                      "pages": d.get("pages"), "textpages": d.get("textpages")} for d in v1_decks()]
            obj = {"apiVersion": API_VERSION, "app": "lernarena",
                   "serverTime": time.strftime("%Y-%m-%dT%H:%M:%S"),
                   "generated": APP_DATA.get("generated"),
                   "counts": v1_counts(),
                   "subjects": [v1_subject_summary(s) for s in APP_DATA.get("subjects", [])],
                   "plan": APP_DATA.get("plan"),
                   "decks": decks,
                   "visuals": VISUALS,
                   "ai": {"ok": bool(KEY), "model": MODEL, "genModel": GEN_MODEL,
                          "tasks": ["chat", "hint", "grade", "explain", "feynman", "slide", "generate", "mockgen"]},
                   "assets": {"css": "/lernarena.css", "katexBase": "/katex/", "fontsBase": "/fonts/",
                              "visualsJs": "/visuals.js", "renderJs": "/render.js"},
                   "endpoints": {"state": "/api/v1/state", "ai": "/api/v1/ai/{task}",
                                 "render": "/api/v1/render/{unit|visual|conceptmap}/{id}"}}
            return self._send(200, obj, etag=v1_etag(obj))
        if path == "/api/v1/catalog":
            obj = {"apiVersion": API_VERSION, "generated": APP_DATA.get("generated"),
                   "subjects": APP_DATA.get("subjects", []),
                   "plan": APP_DATA.get("plan"),
                   "slides": APP_DATA.get("slides", {}),
                   "visuals": VISUALS}
            return self._send(200, obj, etag=v1_etag(obj))
        if path == "/api/v1/subjects":
            obj = {"subjects": [v1_subject_summary(s) for s in APP_DATA.get("subjects", [])]}
            return self._send(200, obj, etag=v1_etag(obj))
        m = re.match(r"^/api/v1/subjects/([a-z0-9_]+)$", path)
        if m:
            s = SUBJ.get(m.group(1))
            if not s:
                return self._v1_err(404, "not_found", "Fach unbekannt")
            obj = {"subject": s, "summary": v1_subject_summary(s)}
            return self._send(200, obj, etag=v1_etag(obj))
        m = re.match(r"^/api/v1/units/([a-z0-9_-]+)$", path)
        if m:
            pair = UNITS_V1.get(m.group(1))
            if not pair:
                return self._v1_err(404, "not_found", "Einheit unbekannt")
            s, u = pair
            obj = {"subject": v1_subject_summary(s), "unit": u, "glossary": s.get("glossary", []),
                   "visuals": [v for v in VISUALS if u["id"] in v.get("units", [])]}
            return self._send(200, obj, etag=v1_etag(obj))
        if path == "/api/v1/questions":
            arr = v1_all_questions()
            if q.get("subject"): arr = [x for x in arr if x.get("sub") == q["subject"]]
            if q.get("unit"): arr = [x for x in arr if x.get("unit") == q["unit"]]
            if q.get("difficulty"): arr = [x for x in arr if x.get("d") == q["difficulty"]]
            if q.get("src"): arr = [x for x in arr if x.get("src") == q["src"]]
            total = len(arr)
            off = int(q.get("offset") or 0) if str(q.get("offset") or "0").isdigit() else 0
            lim = int(q["limit"]) if str(q.get("limit") or "").isdigit() else None
            obj = {"total": total, "offset": off, "questions": arr[off:off + lim] if lim else arr[off:]}
            return self._send(200, obj, etag=v1_etag(obj))
        if path == "/api/v1/cards":
            arr = v1_all_cards()
            if q.get("subject"): arr = [x for x in arr if x.get("sub") == q["subject"]]
            if q.get("unit"): arr = [x for x in arr if x.get("unit") == q["unit"]]
            obj = {"total": len(arr), "cards": arr}
            return self._send(200, obj, etag=v1_etag(obj))
        if path == "/api/v1/clozes":
            arr = [cz for s in APP_DATA.get("subjects", []) for cz in s.get("clozes", [])]
            if q.get("subject"): arr = [x for x in arr if x.get("sub") == q["subject"]]
            obj = {"total": len(arr), "clozes": arr}
            return self._send(200, obj, etag=v1_etag(obj))
        if path == "/api/v1/glossary":
            arr = [g for s in APP_DATA.get("subjects", []) for g in s.get("glossary", [])]
            if q.get("subject"): arr = [x for x in arr if x.get("sub") == q["subject"]]
            obj = {"total": len(arr), "entries": arr}
            return self._send(200, obj, etag=v1_etag(obj))
        if path == "/api/v1/plan":
            obj = {"plan": APP_DATA.get("plan")}
            return self._send(200, obj, etag=v1_etag(obj))
        if path == "/api/v1/slides":
            obj = {"decks": v1_decks()}
            return self._send(200, obj, etag=v1_etag(obj))
        if path == "/api/v1/slides/search":
            return self._send(200, {"q": q.get("q", ""), "hits": v1_find_slides(q.get("q", ""))})
        m = re.match(r"^/api/v1/slides/([a-z0-9_-]+)$", path)
        if m:
            did = m.group(1)
            deck = next((d for d in v1_decks() if d.get("id") == did), None)
            if not deck:
                return self._v1_err(404, "not_found", "Deck unbekannt")
            pages = []
            f = SLIDE_TEXT / (did + ".json")
            if f.exists():
                try:
                    txt = json.loads(f.read_text())
                    pages = [{"page": i + 1, "text": t} for i, t in enumerate(txt)]
                except Exception:
                    pages = []
            obj = {"deck": deck, "pages": pages,
                   "imageBase": "/api/v1/slides/%s/pages/{page}/image" % did}
            return self._send(200, obj, etag=v1_etag(obj))
        m = re.match(r"^/api/v1/visuals/([a-z0-9_]+)$", path)
        if m:
            v = next((x for x in VISUALS if x.get("id") == m.group(1)), None)
            if not v:
                return self._v1_err(404, "not_found", "Visual unbekannt")
            return self._send(200, {"visual": v})
        if path == "/api/v1/visuals":
            obj = {"visuals": VISUALS}
            return self._send(200, obj, etag=v1_etag(obj))
        m = re.match(r"^/api/v1/slides/([a-z0-9_-]+)/pages/(\d+)/(image|text)$", path)
        if m:
            did, page, what = m.group(1), int(m.group(2)), m.group(3)
            if did not in SLIDES:
                return self._v1_err(404, "not_found", "Deck unbekannt")
            if what == "text":
                return self._send(200, {"text": slide_text(did, page), "page": page, "deck": did})
            try:
                dpi = int(q.get("dpi") or 100)
            except Exception:
                dpi = 100
            img = slide_image(did, page, dpi)
            if not img:
                return self._v1_err(404, "not_found", "Folienbild nicht verfügbar")
            return self._send(200, img.read_bytes(), "image/jpeg")
        m = re.match(r"^/api/v1/render/unit/([a-z0-9_-]+)$", path)
        if m:
            pair = UNITS_V1.get(m.group(1))
            if not pair:
                return self._v1_err(404, "not_found", "Einheit unbekannt")
            s, u = pair
            try:
                fs = int(q["fontSize"]) if q.get("fontSize") else None
            except Exception:
                fs = None
            args = {"md": u.get("md") or u.get("content_md") or "", "glossary": s.get("glossary", []),
                    "fontSize": fs, "id": "unit-" + u["id"], "theme": q.get("theme") or "reading"}
            return self._send(200, v1_render_loader("LernHtml.readerSectionDoc(" + v1_js(args) + ")"),
                              "text/html; charset=utf-8")
        m = re.match(r"^/api/v1/render/visual/([a-z0-9_]+)$", path)
        if m:
            v = next((x for x in VISUALS if x.get("id") == m.group(1)), None)
            if not v:
                return self._v1_err(404, "not_found", "Visual unbekannt")
            try:
                fs = int(q["fontSize"]) if q.get("fontSize") else 14
            except Exception:
                fs = 14
            args = {"visualId": v["id"], "fontSize": fs, "id": "vis-" + v["id"]}
            return self._send(200, v1_render_loader("LernHtml.visualDoc(" + v1_js(args) + ")"),
                              "text/html; charset=utf-8")
        m = re.match(r"^/api/v1/render/conceptmap/([a-z0-9_-]+)$", path)
        if m:
            pair = UNITS_V1.get(m.group(1))
            if not pair:
                return self._v1_err(404, "not_found", "Einheit unbekannt")
            s, u = pair
            args = {"title": u.get("title", ""), "nuggets": u.get("nuggets", []), "id": "cm-" + u["id"]}
            return self._send(200, v1_render_loader("LernHtml.conceptMapDoc(" + v1_js(args) + ")"),
                              "text/html; charset=utf-8")
        if path == "/api/v1/state":
            obj = v1_state_read()
            return self._send(200, obj, etag=v1_state_etag(obj))
        if path == "/api/v1/ai/status":
            return self._send(200, {"ok": bool(KEY), "model": MODEL, "genModel": GEN_MODEL,
                                    "tasks": ["chat", "hint", "grade", "explain", "feynman", "slide", "generate", "mockgen"]})
        return self._v1_err(404, "not_found", "unbekannter Endpunkt")

    def _v1_state_write(self, payload):
        st = payload.get("state") if isinstance(payload, dict) else None
        if not isinstance(st, dict):
            return self._v1_err(400, "bad_request", "state object missing")
        with STATE_LOCK:
            cur = v1_state_read()
            cur_etag = v1_state_etag(cur) if cur.get("state") is not None else None
            cond = self.headers.get("If-Match") or (payload.get("base_updated") if isinstance(payload, dict) else None)
            if cond and cur_etag and str(cond).strip() not in ("*", cur_etag, str(cur.get("updated") or "")):
                return self._send(412, {"ok": False, "error": {"code": "conflict",
                                                               "message": "state wurde inzwischen geändert"},
                                        "updated": cur.get("updated"), "etag": cur_etag,
                                        "state": cur.get("state")})
            new = {"updated": time.strftime("%Y-%m-%dT%H:%M:%S"), "state": st}
            blob = json.dumps(new, ensure_ascii=False)
            if STATE_FILE.exists():
                try:
                    (APP / "state.bak.json").write_text(STATE_FILE.read_text())
                except Exception:
                    pass
            STATE_FILE.write_text(blob)
            et = v1_state_etag(new)
        return self._send(200, {"ok": True, "updated": new["updated"], "etag": et, "bytes": len(blob)})

    def _v1_ai(self, path, payload):
        m = re.match(r"^/api/v1/ai/(\w+)$", path)
        kind = m.group(1) if m else ""
        if kind == "tutor":
            kind = "chat"
        if kind not in ("chat", "hint", "grade", "explain", "feynman", "slide", "generate", "mockgen"):
            return self._v1_err(404, "unknown_task", "unbekannte KI-Aufgabe: " + kind)
        if not KEY:
            return self._v1_err(503, "ai_not_configured", "Kein API-Key konfiguriert")
        try:
            res = handle_ai(kind, payload if isinstance(payload, dict) else {})
            out = {"ok": True}
            if isinstance(res, dict):
                out.update(res)
            else:
                out["result"] = res
            return self._send(200, out)
        except Exception as e:  # noqa
            return self._v1_err(502, "ai_failed", str(e)[:300])

    def do_PUT(self):
        if not self._guard():
            return
        path = self.path.split("?")[0]
        try:
            n = int(self.headers.get("Content-Length", "0"))
            payload = json.loads(self.rfile.read(n) or b"{}")
        except Exception:
            return self._v1_err(400, "bad_request", "bad json")
        if path == "/api/v1/state":
            return self._v1_state_write(payload)
        return self._v1_err(404, "not_found", "unbekannter Endpunkt")

    def do_GET(self):
        if not self._guard():
            return
        path = self.path.split("?")[0]
        if path.startswith("/api/v1/"):
            try:
                return self._v1_get(path, self._query())
            except Exception as e:  # noqa
                return self._v1_err(500, "internal", str(e)[:300])
        # Haupt-App ist der React-Port: / (und /index.html, /app.html) liefern den Vite-Build.
        # Die alte app.html liegt nur noch als Datei herum und wird nicht mehr ausgeliefert.
        if path in ("/", "/index.html", "/app.html"):
            idx = APP / "react_dist" / "index.html"
            if idx.exists():
                return self._send(200, idx.read_bytes(), "text/html; charset=utf-8")
            path = "/app.html"
        # Vite-Assets des React-Builds (base '/')
        if path.startswith("/assets/"):
            af = (APP / "react_dist" / path.lstrip("/")).resolve()
            adist = str((APP / "react_dist" / "assets").resolve())
            if str(af).startswith(adist) and af.exists() and af.is_file():
                atype = {".js": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
                         ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf",
                         ".png": "image/png", ".svg": "image/svg+xml"}.get(af.suffix, "application/octet-stream")
                return self._send(200, af.read_bytes(), atype)
            return self._send(404, {"error": "asset not found"})
        if path == "/api/ai/status":
            return self._send(200, AI_STATUS())
        if path.startswith("/api/slideimg/"):
            parts = path.strip("/").split("/")
            if len(parts) < 4 or parts[2] not in SLIDES:
                return self._send(404, {"error": "deck"})
            try:
                img = slide_image(parts[2], int(parts[3]), int(self.path.split("dpi=")[-1]) if "dpi=" in self.path else 100)
            except Exception:
                img = None
            if not img:
                return self._send(404, {"error": "pdf"})
            return self._send(200, img.read_bytes(), "image/jpeg")
        if path.startswith("/api/slidetext/"):
            parts = path.strip("/").split("/")
            if len(parts) == 3 and parts[2] in SLIDES:
                f = SLIDE_TEXT / f"{parts[2]}.json"
                pages = json.loads(f.read_text()) if f.exists() else []
                return self._send(200, {"pages": pages})
            if len(parts) >= 4 and parts[2] in SLIDES:
                return self._send(200, {"text": slide_text(parts[2], int(parts[3]))})
            return self._send(404, {"error": "deck"})
        if path == "/api/findslides":
            from urllib.parse import parse_qs, urlparse
            _q = (parse_qs(urlparse(self.path).query).get("q", [""])[0] or "").strip().lower()
            terms = [t for t in re.split(r"\s+", _q) if len(t) >= 2][:4]
            hits = []
            if terms and SLIDE_FULL:
                for did, d in SLIDE_FULL.items():
                    for i, txt in enumerate(d.get("p", [])):
                        low = txt.lower()
                        if all(t in low for t in terms):
                            j = low.find(terms[0])
                            snip = re.sub(r"\s+", " ", txt[max(0, j - 70): j + 130]).strip()
                            hits.append({"deck": did, "title": d.get("t", ""), "sub": d.get("s", ""), "kind": d.get("k", ""), "page": i + 1, "snippet": snip})
                            if len(hits) >= 24:
                                break
                    if len(hits) >= 24:
                        break
            return self._send(200, {"hits": hits[:16]})
        if path == "/api/slides":
            return self._send(200, {"decks": [dict(e) for e in SLIDES.values()]})
        if path == "/api/state":
            with STATE_LOCK:
                try:
                    return self._send(200, json.loads(STATE_FILE.read_text()))
                except Exception:
                    return self._send(200, {"state": None})
        # Stylesheet der Web-App für die WebView-Blöcke der Expo-App (Visuals, Begriffs-Popups)
        if path == "/lernarena.css":
            css = APP.parent / "react" / "src" / "styles" / "app.css"
            if css.exists():
                return self._send(200, css.read_bytes(), "text/css; charset=utf-8")
            return self._send(404, {"error": "css fehlt"})
        # React-Port (Vite-Build, LERN_BASE=/react/) unter /react/
        if path in ("/react", "/react/"):
            idx = APP / "react_dist" / "index.html"
            if idx.exists():
                return self._send(200, idx.read_bytes(), "text/html; charset=utf-8")
            return self._send(404, {"error": "react build fehlt"})
        if path.startswith("/react/"):
            rf = (APP / "react_dist" / path[len("/react/"):]).resolve()
            rdist = str((APP / "react_dist").resolve())
            if str(rf).startswith(rdist) and rf.exists() and rf.is_file():
                rtype = {".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8",
                         ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
                         ".png": "image/png", ".woff2": "font/woff2", ".woff": "font/woff",
                         ".ttf": "font/ttf"}.get(rf.suffix, "application/octet-stream")
                return self._send(200, rf.read_bytes(), rtype)
        raw = os.path.normpath(str(APP / path.lstrip("/")))
        f = Path(raw)
        if not raw.startswith(str(APP) + os.sep) or not f.exists() or f.is_dir():
            return self._send(404, {"error": "not found"})
        # Symlinks in slides/ zeigen auf die Original-PDFs außerhalb von APP – erlaubt. 
        f = f.resolve() if f.is_dir() else f
        ctype = {".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8",
                 ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
                 ".apkg": "application/octet-stream", ".png": "image/png", ".woff2": "font/woff2"}.get(f.suffix, "text/plain")
        return self._send(200, f.read_bytes(), ctype)

    def do_POST(self):
        if not self._guard():
            return
        path = self.path.split("?")[0]
        try:
            n = int(self.headers.get("Content-Length", "0"))
            payload = json.loads(self.rfile.read(n) or b"{}")
        except Exception:
            return self._send(400, {"error": "bad json"})
        if path == "/api/state":
            try:
                st = payload.get("state") if isinstance(payload, dict) else None
                if not isinstance(st, dict):
                    return self._send(400, {"error": "state object missing"})
                blob = json.dumps({"updated": time.strftime("%Y-%m-%dT%H:%M:%S"), "state": st},
                                  ensure_ascii=False)
                with STATE_LOCK:
                    if STATE_FILE.exists():
                        try:
                            (APP / "state.bak.json").write_text(STATE_FILE.read_text())
                        except Exception:
                            pass
                    STATE_FILE.write_text(blob)
                return self._send(200, {"ok": True, "bytes": len(blob)})
            except Exception as e:
                return self._send(500, {"error": str(e)[:200]})
        if path.startswith("/api/v1/ai/"):
            return self._v1_ai(path, payload)
        if path == "/api/v1/state":
            return self._v1_state_write(payload)
        m = re.match(r"^/api/ai/(\w+)$", path)
        if not m:
            return self._send(404, {"error": "not found"})
        try:
            out = handle_ai(m.group(1), payload)
            return self._send(200, out)
        except Exception as e:  # noqa
            return self._send(200, {"error": str(e)[:300]})


def AI_STATUS():
    return {"ok": bool(KEY), "model": MODEL, "units": len(UNITS)}


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8770
    host = sys.argv[2] if len(sys.argv) > 2 else "0.0.0.0"
    srv = ThreadingHTTPServer((host, port), Handler)
    print(f"Lernapp läuft: http://{host}:{port}  (AI: {'ok' if KEY else 'KEIN KEY'}, {len(UNITS)} Einheiten)", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
