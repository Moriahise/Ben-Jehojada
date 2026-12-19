# -*- coding: utf-8 -*-
"""
Aderet Eliyahu (אדרת אליהו) · gemeinsame Grundlagen aller Arbeitsschritte.

Kommentar des R. Yosef Chayim von Bagdad (Ben Ish Chai) zur Tora nach den
Wochenabschnitten, mit Deutungen zu den Haftarot (Livorno 1864). Gesetzt im Format
und in der Bandgroesse von Ben Ish Chai Halakha (Buchmanager v1.0.17, A5): Abschnitt
= Wochenabschnitt bzw. dessen Haftara, Segment = ein Absatz der Quelle.
Uebernommen aus der Pipeline Rav Pe'alim (Rav_Pealim/).

Quellenmodell (Sefaria-Export "Aderet Eliyahu (Rabbi Yosef Chaim) - he - Aderet Eliyahu, Livorno 1864")
-------------------------------------------------------------------------------------------------
    text["Title Page"], text["Introduction"]           Absaetze           (Ref "Introduction 3")
    text["Bereshit"] … text["V'Zot HaBerachah"]        Absaetze je Parascha (Ref "Bereshit 15")
    text["Haftarah for Shabbat (Erev) Rosh Chodesh"]   Absaetze
Die Deutungen zur Haftara stehen am Ende der Parascha; ihr erster Absatz beginnt mit
'<big><b>הפטרת …</b></big><br>'. Diese Ueberschrift wird Abschnittstitel, der Rest des
Absatzes Segment 1 der Haftara.

Lizenz: gemeinfrei (Sefaria "Public Domain", Druck Livorno 1864 [תרכ"ד], Exemplar der
National Library of Israel; source/LIZENZ_UND_NACHWEIS.md).
"""
import hashlib
import json
import re
import sys
import unicodedata
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent


def _finde_repo(start):
    for d in [start] + list(start.parents):
        if (d / 'glossary_he.json').exists() and (d / 'ben-yehoyada-pipeline-v3_2_1_2026-10-05.zip').exists():
            return d
    return start.parents[1]


REPO = _finde_repo(HERE)

WERK_EN = 'Aderet Eliyahu'
WERK_EN_ASCII = 'Aderet Eliyahu'
WERK_HE = 'אדרת אליהו'
WERK_HE_VOLL = 'אדרת אליהו (ר׳ יוסף חיים)'
WERK_TAG = 'Aderet_Eliyahu'
PROJECT_ATTR = 'Aderet Eliyahu'
KENNUNG = 'AEL'                      # InDesign-Labels, Absatzformate, Segment-IDs
ID_PREFIX = KENNUNG + '-'
UNTERTITEL_DE = 'Kommentar zur Tora nach den Wochenabschnitten und zu den Haftarot'
UNTERTITEL_EN = 'Commentary on the Torah by Weekly Portion and on the Haftarot'

SOURCE_JSON = HERE / 'Aderet Eliyahu (Rabbi Yosef Chaim) - he - Aderet Eliyahu, Livorno 1864.json'
SOURCE_JSON_SHA256 = '21d400ae29c9b1586378d89765a77c5f69202e1ed932d44d5452fad33634ca3b'
SEFARIA_TITEL = 'Aderet Eliyahu (Rabbi Yosef Chaim)'
SEFARIA_URL = 'https://www.sefaria.org/Aderet_Eliyahu_(Rabbi_Yosef_Chaim)?tab=contents'
EXPORT_URL = ('https://storage.googleapis.com/sefaria-export/json/Tanakh/Acharonim%20on%20Tanakh/'
              'Aderet%20Eliyahu%20(Rabbi%20Yosef%20Chaim)/Hebrew/Aderet%20Eliyahu%2C%20Livorno%201864.json')
LIZENZ = 'Public Domain'
NACHWEIS_HE = ('הטקסט העברי: אדרת אליהו, ליוורנו תרכ״ד (1864), דיגיטציה: ספריא (Sefaria) על פי עותק '
               'הספרייה הלאומית; נחלת הכלל.')
NACHWEIS_EN = ('Hebrew text: Aderet Eliyahu, Livorno 1864, digitized by Sefaria from the copy of the National '
               'Library of Israel (NNL_ALEPH001933731); public domain.')

GLIEDERUNG = HERE / 'gliederung.json'
PIPELINE_ZIP = REPO / 'ben-yehoyada-pipeline-v3_2_1_2026-10-05.zip'
PIPELINE_ZIP_BLOB = '2eab4448a8e1e0beec0c9cc2304e6154f06d95f5'
GLOSSARY = REPO / 'glossary_he.json'
BIC_JSX = REPO / 'Ben_Ish_Chai_Bilingual_Book_Manager_v1_0_17-Milestone.jsx'
BIC_RH_JSX = REPO / 'Ben_Ish_Chai_Running_Header_Manager_v1_0_3.jsx'
# Regeln und Klaerungen aus Leshon Chakhamim (Kopien im Projektordner, wie bei Rav Pe'alim)
LC_REGELN = HERE / 'glossar_regeln.json'
LC_GEKLAERT = HERE / 'glossar_geklaert.json'

# --- Kalibrierung: identisch mit Ben_Ish_Chai_Bilingual_Book_Manager_v1_0_17 -----
# Gattung wie Ben Ish Chai / Ben Yehoyada (Derasch, Remez, Gematria): EN = 1,95 x HE.
PAGE_W_MM = 148
PAGE_H_MM = 210
HE_CHARS_PER_PAGE = 1050
EN_CHARS_PER_PAGE = 2000
HE_LEADING_PT = 12
EN_EXPANSION = 1.95
EN_EXPANSION_BIC = 1.95
EN_EXPANSION_RESPONSEN = 2.375       # Planwert Rav Pe'alim (Empfindlichkeit im Bandplan)
MAX_PAGES = 800                      # Sperre wie Leshon Chakhamim / Rav Pe'alim (Buchmanager v1.0.1)
TARGET_PAGES = 540
RESERVED_PAGES = 12
BODY_TARGET = TARGET_PAGES - RESERVED_PAGES
BATCH_MAX_SEGMENTS = 12
BATCH_MAX_CHARS = 30000

# --- Zeichen -----------------------------------------------------------------------
HEB_LETTER = 'א-ת'
MARKS = '֑-ׇ'
MAQAF = '־'
NIKUD_RE = re.compile('[֑-ׇ]')
TAG_RE = re.compile(r'<[^>]+>')
QUOTE_MAP = str.maketrans({'״': '"', '”': '"', '“': '"', '„': '"', '׳': "'", '’': "'", '‘': "'"})
WORD_RE = re.compile('[' + HEB_LETTER + MARKS + '"\'׳״“”‘’]+')
ERLAUBTE_TAGS = {'b', 'i', 'small', 'sup', 'br'}
TITEL_TRENNER = ' · '
HAFTARA_RE = re.compile(r'^\s*<big>\s*<b>\s*(הפטר[^<]*?)\s*</b>\s*</big>\s*<br\s*/?>\s*')
LEMMA_RE = re.compile(r'^\s*<b>([\s\S]*?)</b>')


def strip_tags(s):
    return TAG_RE.sub('', s or '')


def strip_nikud(s):
    return NIKUD_RE.sub('', s or '')


def visible_length(s):
    """visibleLength() des BIC-JSX: trim(stripTags(s)).length."""
    return len(strip_tags(s).strip())


def plan_length(s):
    """planLength() des RP-Buchmanagers: ohne Nikud/Teamim (U+0591–U+05C7)."""
    return len(re.sub('[֑-ׇ]', '', strip_tags(s)).strip())


def norm_quotes(s):
    return (s or '').translate(QUOTE_MAP)


def skeleton(word):
    w = norm_quotes(strip_nikud(unicodedata.normalize('NFC', word or '')))
    w = re.sub('[׃׀]', '', w)
    return w.strip('"\'')


def words(text):
    t = strip_tags(text or '').replace(MAQAF, ' ')
    return [m.group(0) for m in WORD_RE.finditer(t) if re.search('[' + HEB_LETTER + ']', skeleton(m.group(0)))]


def klartext(html):
    return re.sub(r'\s+', ' ', strip_tags((html or '').replace('<br>', ' '))).strip()


def normalisiere_html(html):
    """Sefaria-HTML -> Tags des Buchmanagers: <strong> -> <b>, <big> entfaellt,
    nur b/i/small/sup/br bleiben. Leere Tags werden entfernt."""
    s = html or ''
    s = re.sub(r'</?big\s*>', '', s)
    s = re.sub(r'<strong\s*>', '<b>', s)
    s = re.sub(r'</strong\s*>', '</b>', s)
    s = re.sub(r'<br\s*/?>', '<br>', s)

    def tag(m):
        name = m.group(2).lower()
        return m.group(0) if name in ERLAUBTE_TAGS else ''
    s = re.sub(r'<(/?)([A-Za-z]+)[^>]*>', tag, s)
    for _ in range(3):
        s = re.sub(r'<(b|i|small|sup)>(\s*)</\1>', r'\2', s)     # leeres Tag weg, Leerraum bleibt
    s = re.sub(r'</b>(\s*)<b>', r'\1', s)
    return s.strip()


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def git_blob_sha(path):
    data = Path(path).read_bytes()
    return hashlib.sha1(b'blob ' + str(len(data)).encode() + b'\0' + data).hexdigest()


# --- Hebraeische Zahlbuchstaben -------------------------------------------------------
GEMATRIA = dict(zip('אבגדהוזחטיכלמנסעפצקרשת', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40, 50, 60, 70,
                                              80, 90, 100, 200, 300, 400]))
GEMATRIA.update({'ך': 20, 'ם': 40, 'ן': 50, 'ף': 80, 'ץ': 90})


# Ausgeschriebene Buchstabennamen als Zahl, wie im Druck: וא"ו = 6, זיי"ן = 7, יו"ד = 10, למ"ד = 30, נו"ן = 50
BUCHSTABENNAME = {'ואו': 6, 'וו': 6, 'זין': 7, 'זיין': 7, 'יוד': 10, 'ויוד': 10, 'למד': 30, 'נון': 50}


def zahlwert(s):
    """Zahlwert einer Stellenzahl ('טו"ב' = 17 ergibt sich aus der Summe)."""
    t = re.sub('[^א-ת]', '', strip_nikud(norm_quotes(s or '')))
    if t in BUCHSTABENNAME:
        return BUCHSTABENNAME[t]
    return sum(GEMATRIA.get(c, 0) for c in t)


def hebr_zahl(n):
    """1 -> א, 15 -> טו, 16 -> טז, 77 -> עז (ohne Zeichen)."""
    if n == 15:
        return 'טו'
    if n == 16:
        return 'טז'
    out = ''
    for wert, z in ((400, 'ת'), (300, 'ש'), (200, 'ר'), (100, 'ק'), (90, 'צ'), (80, 'פ'), (70, 'ע'),
                    (60, 'ס'), (50, 'נ'), (40, 'מ'), (30, 'ל'), (20, 'כ'), (10, 'י'), (9, 'ט'), (8, 'ח'),
                    (7, 'ז'), (6, 'ו'), (5, 'ה'), (4, 'ד'), (3, 'ג'), (2, 'ב'), (1, 'א')):
        while n >= wert:
            if n in (15, 16):
                return out + hebr_zahl(n)
            out += z
            n -= wert
    return out


def hebr_zahl_g(n):
    """Mit Geresch/Gerschajim: 1 -> א׳, 18 -> י״ח, 64 -> ס״ד."""
    z = hebr_zahl(n)
    return z + '׳' if len(z) == 1 else z[:-1] + '״' + z[-1]


# --- Gliederung -------------------------------------------------------------------------
def lade_gliederung(path=None):
    path = Path(path or GLIEDERUNG)
    return json.loads(path.read_text(encoding='utf-8'))


def schema_titel(path=None):
    """Englische Schluessel -> hebraeische Titel (schema der Sefaria-Datei)."""
    d = json.loads(Path(path or SOURCE_JSON).read_text(encoding='utf-8'))
    return {n['enTitle']: n['heTitle'] for n in d['schema']['nodes']}


# --- Werkmodell -------------------------------------------------------------------------
def load_werk(path=None):
    """Sefaria-JSON -> {'meta', 'knoten': [{'key', 'he', 'absaetze': [{'ref', 'j', 'html'}]}]} in Quellfolge."""
    path = Path(path or SOURCE_JSON)
    d = json.loads(path.read_text(encoding='utf-8'))
    he = {n['enTitle']: n['heTitle'] for n in d['schema']['nodes']}
    knoten = []
    for key, ps in d['text'].items():
        knoten.append({'key': key, 'he': he.get(key, ''),
                       'absaetze': [{'ref': '{} {}'.format(key, j), 'j': j, 'html': p} for j, p in enumerate(ps, start=1)]})
    meta = {k: d.get(k) for k in ('title', 'heTitle', 'versionTitle', 'versionTitleInHebrew', 'versionSource',
                                  'language', 'license', 'digitizedBySefaria', 'categories')}
    meta['datei'] = str(path)
    meta['sha256'] = sha256_file(path)
    return {'meta': meta, 'knoten': knoten}


def knoten(werk, key):
    return next(k for k in werk['knoten'] if k['key'] == key)


def iter_absaetze(werk):
    for k in werk['knoten']:
        for p in k['absaetze']:
            if klartext(p['html']):
                yield k, p


def _segmente(absaetze, erster_html=None):
    """Absaetze -> Segmente; erster_html ersetzt den HTML-Text des ersten Absatzes (Haftara ohne Ueberschrift)."""
    out, n = [], 0
    for i, p in enumerate(absaetze):
        html = erster_html if (i == 0 and erster_html is not None) else p['html']
        if not klartext(html):
            continue
        n += 1
        he = normalisiere_html(html)
        out.append({'ref': p['ref'], 'j': p['j'], 'n': n, 'he': he, 'lemma': lemma(he),
                    'he_chars': visible_length(he), 'plan_chars': plan_length(he)})
    return out


def lemma(he):
    """Fettes Stichwort (Dibbur ha-Matchil) am Anfang eines Absatzes, ohne Tags."""
    m = LEMMA_RE.match(he or '')
    return klartext(m.group(1)) if m else ''


def buch_von(gl):
    return {p: b['key'] for b in gl['buecher'] for p in b['parashot']}


def build_edition(werk, gl=None):
    """Abschnitte der Ausgabe in Bandfolge.

    [{'nr', 'reihe', 'buch', 'bereich' (Quellknoten), 'art' (vorspann|parascha|haftara|anhang),
      'he_title', 'en_title', 'he_kurz', 'en_kurz', 'gruppe', 'quelle_ref', 'titel_quelle',
      'segmente': [{'ref', 'j', 'n', 'he', 'lemma', 'he_chars', 'plan_chars'}]}]
    """
    gl = gl if gl is not None else lade_gliederung()
    bv = buch_von(gl)
    secs = []
    for r in gl['reihen']:
        if r.get('vorspann'):
            for v in gl['vorspann']:
                k = knoten(werk, v['quelle'])
                secs.append({'reihe': r['key'], 'buch': 'VOR', 'bereich': k['key'], 'art': 'vorspann',
                             'he_title': v['he'], 'en_title': v['en'], 'he_kurz': v['he_kurz'], 'en_kurz': v['en_kurz'],
                             'gruppe': 'VOR', 'quelle_ref': k['key'], 'titel_quelle': k['he'],
                             'segmente': _segmente(k['absaetze'])})
        for bk in r['buecher']:
            b = next(x for x in gl['buecher'] if x['key'] == bk)
            for pk in b['parashot']:
                k = knoten(werk, pk)
                if bv.get(pk) != bk:
                    raise SystemExit('gliederung.json: Parascha {} doppelt oder falsch zugeordnet'.format(pk))
                ps = k['absaetze']
                h = next((i for i, p in enumerate(ps) if HAFTARA_RE.match(p['html'])), None)
                tora = ps if h is None else ps[:h]
                secs.append({'reihe': r['key'], 'buch': bk, 'bereich': pk, 'art': 'parascha',
                             'he_title': 'פרשת ' + k['he'], 'en_title': 'Parashat ' + pk,
                             'he_kurz': 'פרשת ' + k['he'], 'en_kurz': pk, 'gruppe': bk,
                             'quelle_ref': '{} 1–{}'.format(pk, len(tora)) if tora else pk,
                             'titel_quelle': k['he'], 'segmente': _segmente(tora)})
                if h is not None:
                    m = HAFTARA_RE.match(ps[h]['html'])
                    secs.append({'reihe': r['key'], 'buch': bk, 'bereich': pk, 'art': 'haftara',
                                 'he_title': 'הפטרת ' + k['he'], 'en_title': 'Haftarah of Parashat ' + pk,
                                 'he_kurz': 'הפטרת ' + k['he'], 'en_kurz': 'Haftarah ' + pk, 'gruppe': bk,
                                 'quelle_ref': '{} {}–{}'.format(pk, h + 1, len(ps)),
                                 'titel_quelle': klartext(m.group(1)),
                                 'segmente': _segmente(ps[h:], ps[h]['html'][m.end():])})
        if r.get('anhang'):
            for v in gl['anhang']:
                k = knoten(werk, v['quelle'])
                secs.append({'reihe': r['key'], 'buch': 'HAF', 'bereich': k['key'], 'art': 'anhang',
                             'he_title': v['he'], 'en_title': v['en'], 'he_kurz': v['he_kurz'], 'en_kurz': v['en_kurz'],
                             'gruppe': 'HAF', 'quelle_ref': k['key'], 'titel_quelle': k['he'],
                             'segmente': _segmente(k['absaetze'])})
    secs = [s for s in secs if s['segmente']]
    for i, s in enumerate(secs, start=1):
        s['nr'] = i
    return secs


def gruppen(gl):
    """Gruppen (Inhaltsverzeichnis, Kolumnentitel {GRUPPE}): key -> {'he', 'en'}."""
    out = {'VOR': dict(gl['gruppen']['VOR'])}
    for b in gl['buecher']:
        out[b['key']] = {'he': b['he'], 'en': b['en']}
    out['HAF'] = dict(gl['gruppen']['HAF'])
    return out


# --- Dateiformen wie im Buchmanager ------------------------------------------------------
def xml_escape(s):
    return (str(s or '').replace('&', '&amp;').replace('<', '&lt;')
            .replace('>', '&gt;').replace('"', '&quot;'))


def protect_cdata(s):
    return '<![CDATA[' + str(s or '').replace(']]>', ']]]]><![CDATA[>') + ']]>'


def write_bic_text(path, text):
    """writeUTF8() des JSX: BOM + Windows-Zeilenenden."""
    text = str(text or '').replace('\r\n', '\n').replace('\r', '\n').replace('\n', '\r\n')
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    with open(path, 'w', encoding='utf-8-sig', newline='') as fh:
        fh.write(text)


def write_tsv(path, header, rows):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    with open(path, 'w', encoding='utf-8', newline='') as fh:
        fh.write('\t'.join(header) + '\r\n')
        for r in rows:
            fh.write('\t'.join(re.sub(r'[\t\r\n]+', ' ', str(x if x is not None else '')) for x in r) + '\r\n')


def read_tsv(path):
    lines = Path(path).read_text(encoding='utf-8-sig').splitlines()
    lines = [l for l in lines if l.strip() and not l.lstrip().startswith('#')]
    if not lines:
        return []
    head = lines[0].split('\t')
    out = []
    for l in lines[1:]:
        cells = l.split('\t')
        cells += [''] * (len(head) - len(cells))
        out.append({h: c.strip() for h, c in zip(head, cells)})
    return out


def write_json(path, obj):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    Path(path).write_text(json.dumps(obj, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')


def import_pipeline(path=None):
    """by_parse/by_glossary der freigegebenen Pipeline v3.2.1 aus dem Repository-ZIP."""
    path = Path(path or PIPELINE_ZIP)
    if path.is_file():
        if git_blob_sha(path) != PIPELINE_ZIP_BLOB:
            raise SystemExit('Pipeline-ZIP weicht von v3.2.1 ab: ' + str(path))
        with zipfile.ZipFile(path) as z:
            root = sorted({n.split('/')[0] for n in z.namelist()})[0]
        entry = str(path) + '/' + root
    else:
        entry = str(path)
    if entry not in sys.path:
        sys.path.insert(0, entry)
    import by_parse      # noqa: F401
    import by_glossary   # noqa: F401
    return entry
