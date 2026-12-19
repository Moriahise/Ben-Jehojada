# -*- coding: utf-8 -*-
"""
Regressionstests Aderet Eliyahu (offline).

    python3 test_ae.py

Die JSX-Tests fuehren Funktionen der erzeugten Aderet-Eliyahu-Skripte (aus Ben Ish Chai
v1.0.17 / RH v1.0.3, Bausteine LC RH v1.0.4) unveraendert in Node aus – ohne die
ES5-Methoden, die ExtendScript nicht kennt; ohne Node werden sie uebersprungen.
"""
import collections
import json
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import ae_bandplan as B
import ae_common as C
import ae_glossar as G
import ae_konkordanz as K
import ae_struktur as ST
import ae_uebersetzung as U
import ae_validate as V
import ae_werke as W

sys.path.insert(0, str(C.HERE / 'indesign'))
import erzeuge_ae_jsx as E  # noqa: E402

NODE = shutil.which('node')
INDESIGN = C.HERE / 'indesign'
_PLAN = {}


def plan():
    if 'p' not in _PLAN:
        _PLAN['p'] = B.plan()
    return _PLAN['p']


def jsx_function(src, name):
    lines = src.splitlines()
    for i, l in enumerate(lines):
        if re.match(r'^ {4}function ' + re.escape(name) + r'\(', l):
            if l.rstrip().endswith('}') and l.count('{') == l.count('}'):
                return l
            for j in range(i + 1, len(lines)):
                if lines[j] == '    }':
                    return '\n'.join(lines[i:j + 1])
    raise KeyError(name)


# Was ExtendScript (ES3) nicht kennt, wird vor dem Testlauf entfernt (wie test_rp.py).
ES3_UMGEBUNG = """
process.stdout;
var __ES3 = {Array: ['indexOf', 'lastIndexOf', 'forEach', 'map', 'filter', 'some', 'every', 'reduce',
                     'reduceRight', 'find', 'findIndex', 'fill', 'includes', 'keys', 'values', 'entries'],
             String: ['trim', 'trimStart', 'trimEnd', 'trimLeft', 'trimRight', 'startsWith', 'endsWith',
                      'includes', 'repeat', 'padStart', 'padEnd']};
for (var __k in __ES3) for (var __i = 0; __i < __ES3[__k].length; __i++)
    delete global[__k].prototype[__ES3[__k][__i]];
delete Function.prototype.bind; delete Object.keys; delete Object.create; delete Array.isArray; delete Date.now;
"""


def run_js(src_path, namen, extra, body, payload, es3=True):
    src = Path(src_path).read_text(encoding='utf-8')
    prog = ('\n'.join(jsx_function(src, n) for n in namen) + '\n' + extra +
            '\nvar INPUT = JSON.parse(require("fs").readFileSync(0, "utf8"));\n' + (ES3_UMGEBUNG if es3 else '') + body)
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as fh:
        fh.write(prog)
    r = subprocess.run([NODE, fh.name], input=json.dumps(payload), capture_output=True, text=True, timeout=300)
    Path(fh.name).unlink()
    if r.returncode:
        raise AssertionError(r.stderr[-3000:])
    return json.loads(r.stdout)


ES3_RESERVIERT = set('abstract boolean byte char class const debugger double enum export extends '
                     'final float goto implements import int interface long native package private '
                     'protected public short static super synchronized throws transient volatile'.split())
ES3_SCHLUESSEL = set('break case catch continue default delete do else finally for function if in '
                     'instanceof new return switch this throw try typeof var void while with null '
                     'true false'.split())
_REGEX_NACH = ES3_SCHLUESSEL - {'this', 'null', 'true', 'false'}


def es3_tokens(src):
    """Grober JS-Tokenizer (wie test_rp.py): (zeile, art, text) ohne Strings, Kommentare, Regex, #target."""
    i, n, zeile, prev = 0, len(src), 1, None
    while i < n:
        c = src[i]
        if c == '\n':
            zeile += 1
            i += 1
        elif c.isspace():
            i += 1
        elif c == '#' and (i == 0 or src[i - 1] == '\n'):
            i = src.find('\n', i) if '\n' in src[i:] else n
        elif src.startswith('//', i):
            i = src.find('\n', i) if '\n' in src[i:] else n
        elif src.startswith('/*', i):
            j = src.index('*/', i + 2) + 2
            zeile += src.count('\n', i, j)
            i = j
        elif c in '"\'':
            j = i + 1
            while src[j] != c:
                j += 2 if src[j] == '\\' else 1
            prev = ('str', '')
            i = j + 1
        elif c == '/' and (prev is None or (prev[0] == 'punkt' and prev[1] not in ')]}')
                           or (prev[0] == 'name' and prev[1] in _REGEX_NACH)):
            j, klasse = i + 1, False
            while klasse or src[j] != '/':
                if src[j] == '\\':
                    j += 1
                elif src[j] == '[':
                    klasse = True
                elif src[j] == ']':
                    klasse = False
                j += 1
            j += 1
            while j < n and (src[j].isalnum() or src[j] in '_$'):
                j += 1
            prev = ('regex', '')
            i = j
        elif c.isalpha() or c in '_$':
            j = i + 1
            while j < n and (src[j].isalnum() or src[j] in '_$'):
                j += 1
            prev = ('name', src[i:j])
            yield zeile, 'name', src[i:j]
            i = j
        elif c.isdigit():
            j = i + 1
            while j < n and (src[j].isalnum() or src[j] == '.'):
                j += 1
            prev = ('zahl', '')
            i = j
        else:
            prev = ('punkt', c)
            yield zeile, 'punkt', c
            i += 1


def es3_verstoesse(src):
    out, vorher = [], None
    for zeile, art, text in es3_tokens(src):
        if art == 'name':
            if text in ES3_RESERVIERT:
                out.append('Zeile %d: %s' % (zeile, text))
            elif text in ES3_SCHLUESSEL and vorher == '.':
                out.append('Zeile %d: .%s' % (zeile, text))
        vorher = text if art == 'punkt' else None
    return out


class Werk(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.werk, cls.gl, cls.secs, cls.segs, cls.vols = plan()

    def test_quelle_unveraendert(self):
        self.assertEqual(C.sha256_file(C.SOURCE_JSON), C.SOURCE_JSON_SHA256)
        self.assertEqual(self.werk['meta']['license'], 'Public Domain')

    def test_zahlen_wie_erwartet(self):
        arten = collections.Counter(s['art'] for s in self.secs)
        self.assertEqual(dict(arten), {'vorspann': 2, 'parascha': 54, 'haftara': 37, 'anhang': 2})
        self.assertEqual(len(self.segs), 1282)
        self.assertEqual({k: v for k, v in self.gl['erwartet'].items() if not k.startswith('_')},
                         {'parashot': 54, 'haftarot_in_parashot': 37, 'absaetze': 1282})

    def test_text_vollstaendig_und_in_folge(self):
        quelle = [p['ref'] for _, p in C.iter_absaetze(self.werk)]
        self.assertEqual([s['ref'] for s in self.segs], quelle)

    def test_haftara_ueberschrift_ist_abschnittstitel(self):
        for s in self.secs:
            if s['art'] == 'haftara':
                self.assertTrue(s['he_title'].startswith('הפטרת '), s['he_title'])
                self.assertTrue(s['en_title'].startswith('Haftarah of Parashat '), s['en_title'])
                self.assertTrue(s['titel_quelle'].startswith('הפטר'), s['titel_quelle'])
            for p in s['segmente']:
                self.assertNotIn('<big>', p['he'], p['ref'])
        noach = [s for s in self.secs if s['bereich'] == 'Noach']
        self.assertEqual([s['art'] for s in noach], ['parascha'])           # Noach: ohne Haftara im Druck
        ber = [s for s in self.secs if s['bereich'] == 'Bereshit']
        self.assertEqual([s['art'] for s in ber], ['parascha', 'haftara'])
        self.assertEqual(ber[1]['segmente'][0]['ref'], 'Bereshit 15')

    def test_titel_eindeutig(self):
        for k in ('he_title', 'en_title', 'he_kurz', 'en_kurz'):
            werte = [s[k] for s in self.secs]
            self.assertEqual(len(werte), len(set(werte)), k)

    def test_stichworte(self):
        ohne = [s['ref'] for s in self.segs if not s['lemma']]
        self.assertEqual(len(ohne), 6)
        self.assertIn('Introduction 1', ohne)
        s = next(x for x in self.segs if x['ref'] == 'Bereshit 1')
        self.assertTrue(s['lemma'])

    def test_reihen(self):
        self.assertEqual([(r['key'], r['buecher']) for r in self.gl['reihen']],
                         [('I', ['BER', 'SHM']), ('II', ['VAY', 'BAM']), ('III', ['DEV'])])
        self.assertEqual(self.secs[0]['he_title'], 'שער הספר')
        self.assertEqual(self.secs[-1]['en_title'], 'Haftarah for Shabbat Rosh Chodesh')


class Bandplan(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.werk, cls.gl, cls.secs, cls.segs, cls.vols = plan()

    def test_drei_baende_nach_reihen(self):
        self.assertEqual([(v['number'], v['reihe']) for v in self.vols], [(1, 'I'), (2, 'II'), (3, 'III')])
        self.assertEqual([len(v['segments']) for v in self.vols], [571, 444, 267])

    def test_grenzen(self):
        for v in self.vols:
            self.assertLessEqual(v['estimated_pages'], C.TARGET_PAGES)
            self.assertLessEqual(v['estimated_pages'], C.MAX_PAGES)
        self.assertEqual((C.TARGET_PAGES, C.MAX_PAGES, C.EN_EXPANSION), (540, 800, 1.95))

    def test_bandgrenzen_zwischen_abschnitten(self):
        band_von = {}
        for v in self.vols:
            for s in v['segments']:
                band_von.setdefault(s['abschnitt'], set()).add(v['number'])
        self.assertTrue(all(len(b) == 1 for b in band_von.values()))

    def test_ids_global_fortlaufend(self):
        ids = [s['id'] for v in self.vols for s in v['segments']]
        self.assertEqual(ids, ['AEL-{:07d}'.format(i) for i in range(1, 1283)])

    def test_empfindlichkeit(self):
        hoch = B.plan_volumes(self.segs, self.gl, expansion=C.EN_EXPANSION_RESPONSEN,
                              body_target=C.MAX_PAGES - C.RESERVED_PAGES)
        self.assertEqual(len(hoch), 3)
        self.assertTrue(all(v['estimated_pages'] <= C.MAX_PAGES for v in hoch))


class Abnahme(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.werk, cls.gl, cls.secs, cls.segs, cls.vols = plan()
        cls.tmp = Path(tempfile.mkdtemp())
        cls.master = cls.tmp / 'Aderet_Eliyahu_Band_01_BILINGUAL.txt'
        C.write_bic_text(cls.master, B.serialize_volume(cls.vols[0], cls.gl))

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.tmp)

    def kopie(self, name, ersetze):
        raw = self.master.read_text(encoding='utf-8-sig')
        for a, b in ersetze:
            self.assertIn(a, raw)
            raw = raw.replace(a, b, 1)
        f = self.tmp / name
        C.write_bic_text(f, raw)
        return f

    def test_frischer_master(self):
        r = V.pruefe(self.master, None, False)
        self.assertEqual((r['fehler'], r['pruefen']), ([], []))
        self.assertEqual((r['segmente'], r['abschnitte'], r['reihe']), (571, 43, 'I'))
        self.assertIn('project="Aderet Eliyahu" volume="01" max_pages="800" reihe="I"',
                      self.master.read_text(encoding='utf-8-sig')[:200])

    def test_versionierte_master_gleich(self):
        for v in self.vols:
            neu = B.serialize_volume(v, self.gl)
            for f in (B.band_datei(C.HERE / 'out', v['number']),
                      C.HERE / '{}_Band_{:02d}_BILINGUAL.txt'.format(C.WERK_TAG, v['number'])):
                if f.exists():
                    with tempfile.TemporaryDirectory() as d:
                        g = Path(d) / f.name
                        C.write_bic_text(g, neu)
                        self.assertEqual(f.read_bytes(), g.read_bytes(), f.name)

    def test_he_veraendert(self):
        f = self.kopie('a_EN_FERTIG.txt', [("<b>אנכי</b> אל ה' אקרא", "<b>אני</b> אל ה' אקרא")])
        r = V.pruefe(f, self.master, False)
        self.assertTrue(any('<he> veraendert' in x for x in r['fehler']))

    def test_titel_der_ausgabe_geschuetzt(self):
        f = self.kopie('b.txt', [('<en_title>Parashat Bereshit</en_title>', '<en_title>Bereshit Portion</en_title>')])
        r = V.pruefe(f, self.master, False)
        self.assertTrue(any('<en_title> des Abschnitts veraendert' in x for x in r['fehler']))

    def test_fertig_verlangt_englisch_und_regeln(self):
        f = self.kopie('c_EN_FERTIG.txt', [('<en><![CDATA[]]></en>', '<en><![CDATA[[1] Yahweh said]]></en>')])
        r = V.pruefe(f, self.master)
        self.assertTrue(any('<en> leer' in x for x in r['fehler']))
        self.assertTrue(any('Yahweh' in x for x in r['fehler']))
        self.assertTrue(any('beginnt mit "["' in x for x in r['fehler']))
        self.assertTrue(any('Stichwort (Vers)' in x for x in r['pruefen']))


class Konkordanz(unittest.TestCase):
    def test_konkordanz_und_stichworte(self):
        with tempfile.TemporaryDirectory() as d:
            r = K.run(d, quiet=True, plan=plan())
            zeilen = C.read_tsv(Path(d) / 'konkordanz' / (C.WERK_TAG + '_Stichworte.tsv'))
        self.assertEqual(len(r['zeilen']), 95)
        self.assertEqual(r['stichworte'], 1276)
        self.assertEqual(sum(z['segmente'] for z in r['zeilen']), 1282)
        self.assertEqual(len(zeilen), 1282)
        self.assertEqual([z['band'] for z in r['zeilen']].count('03'), 23)


class Glossar(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        C.import_pipeline(None)
        import by_glossary
        cls.glossary = by_glossary.Glossary(str(C.GLOSSARY))
        cls.q = G.lade_quellen()

    def aufl(self, abbr, vortext=''):
        return G.aufloesen(abbr, '', vortext, 'I', self.glossary, self.q)

    def test_drascha_mit_praefix(self):
        src, r = self.aufl('בעו"הז')
        self.assertEqual(src, 'drascha')
        self.assertEqual(r['he'], 'ב + עולם הזה')
        self.assertEqual(r['en'], '')
        self.assertEqual(self.aufl('ואח"ך')[0], 'drascha')
        self.assertEqual(self.aufl('הו"יה')[0], 'drascha_shem')
        self.assertEqual(self.aufl('כ"א')[0], 'drascha_kontext')

    def test_drascha_ohne_englisch(self):
        d = json.loads(G.DRASCHA.read_text(encoding='utf-8'))
        self.assertTrue(all(e['en'] == '' for e in d['eintraege'].values()))
        self.assertTrue(all(e['status'] in ('GEKLAERT', 'KONTEXT', 'SHEM') for e in d['eintraege'].values()))

    def test_remez(self):
        self.assertEqual(self.aufl('רפ"ח')[0], 'remez')
        self.assertEqual(self.aufl('מ"ר')[0], None)

    def test_lauf(self):
        with tempfile.TemporaryDirectory() as d:
            g = G.run(out=d, quiet=True, secs=plan()[2])
        self.assertGreater(g['aufgeloest'] / float(g['treffer']), 0.8)
        self.assertGreater(g['eingeordnet'], g['aufgeloest'])
        self.assertEqual(g['nach_mechanismus'].get('KABBALA', 0) + g['nach_mechanismus'].get('DRASCHA', 0) > 0, True)

    def test_werke(self):
        with tempfile.TemporaryDirectory() as d:
            w = W.run(d, quiet=True, secs=plan()[2])
        self.assertGreaterEqual(w['zitiert'], 20)
        self.assertEqual(set(w['zitatketten']), {'I', 'II', 'III'})


class Struktur(unittest.TestCase):
    def test_bericht_ohne_fehler(self):
        with tempfile.TemporaryDirectory() as d:
            r = ST.run(d, quiet=True)
        self.assertEqual(r['fehler'], [])
        self.assertEqual((r['abschnitte'], r['segmente'], r['parashot'], r['haftarot'], r['ohne_lemma']),
                         (95, 1282, 54, 37, 6))


class Uebersetzung(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.werk, cls.gl, cls.secs, cls.segs, cls.vols = plan()
        for v in cls.vols:
            for s in v['segments']:
                s['band'] = v['number']

    def test_speicherzeilen(self):
        with tempfile.TemporaryDirectory() as d:
            (Path(d) / 'ber').mkdir()
            (Path(d) / 'ber' / '001.txt').write_text(
                '## Probe\n@Bereshit 2 = <b>And G-d said.</b> It may be explained …\n'
                '!Bereshit 2 = ג"כ unsicher\n@V\'Zot HaBerachah 3 = <b>And this is the blessing.</b> …\n'
                '@Haftarah for Shabbat Rosh Chodesh 2 = <b>So says HaShem.</b> …\n', encoding='utf-8')
            sp = U.lade_speicher(d)
            (Path(d) / 'ber' / '002.txt').write_text('Bereshit 3 ohne Kennzeichen\n', encoding='utf-8')
            with self.assertRaises(SystemExit):
                U.lade_speicher(d)
        self.assertEqual(len(sp['seg']), 3)
        self.assertEqual(sp['hinweise']['Bereshit 2'], ['ג"כ unsicher'])
        refs = {s['ref'] for s in self.segs}
        self.assertTrue(set(sp['seg']) <= refs)

    def test_alle_refs_lesbar(self):
        for s in self.segs:
            self.assertTrue(U.ZEILE_RE.match('@{} = x'.format(s['ref'])), s['ref'])

    def test_fuellen_und_pruefen(self):
        v = self.vols[0]
        raw = B.serialize_volume(v, self.gl)
        sp = {'seg': {v['segments'][0]['ref']: '<b>I</b> call to HaShem …',
                      v['segments'][1]['ref']: '<b>Probe.</b> …'}}
        text, z = U.fuelle_master(raw, v['segments'], sp)
        self.assertEqual((z['seg'], z['offen']), (2, len(v['segments']) - 2))
        with tempfile.TemporaryDirectory() as d:
            m, f = Path(d) / 'm.txt', Path(d) / 'Aderet_Eliyahu_Band_01_BILINGUAL_EN_STAND.txt'
            C.write_bic_text(m, raw)
            C.write_bic_text(f, text)
            r = V.pruefe(f, m, False)
        self.assertEqual(r['fehler'], [])
        self.assertEqual(r['en_gefuellt'], 2)

    def test_batch_bereiche(self):
        v = self.vols[0]
        b = U.batch_bereiche(v['segments'])
        self.assertEqual([s['id'] for x in b for s in x], [s['id'] for s in v['segments']])
        for x in b:
            self.assertLessEqual(len(x), C.BATCH_MAX_SEGMENTS)
            self.assertTrue(len(x) == 1 or sum(s['plan_chars'] for s in x) <= C.BATCH_MAX_CHARS)

    def test_speicher_ordner_und_dokumente(self):
        for g in ('vor', 'ber', 'shm', 'vay', 'bam', 'dev', 'haf'):
            self.assertTrue((C.HERE / 'uebersetzung' / g).is_dir(), g)
        self.assertTrue((C.HERE / E.ANWEISUNG).exists())
        self.assertTrue((C.HERE / 'PROMPT_Uebersetzung_Aderet_Eliyahu.txt').exists())
        self.assertTrue((C.HERE / 'RUNBOOK_Aderet_Eliyahu.md').exists())
        self.assertEqual(U.lade_speicher()['seg'], {})


class InDesignAE(unittest.TestCase):
    def test_generator_reproduzierbar(self):
        secs = plan()[2]
        rh, n = E.rh_ersetzungen(secs)
        with tempfile.TemporaryDirectory() as d:
            for src, dst, kopf, ers in ((E.BM_SRC, E.BM_DST, E.BM_KOPF, E.BM_ERSETZUNGEN),
                                        (E.RH_SRC, E.RH_DST, E.RH_KOPF, rh)):
                neu, _ = E.baue(src, Path(d) / dst.name, kopf, ers)
                self.assertEqual(neu.read_bytes(), dst.read_bytes(), dst.name)
            neu, _, k = E.toc_bauen(Path(d) / E.TOC_DST.name, secs=secs)
            self.assertEqual(neu.read_bytes(), E.TOC_DST.read_bytes())
        self.assertEqual((n, k), (7, 95))

    def test_buchmanager_werte(self):
        t = E.BM_DST.read_text(encoding='utf-8')
        for z in ('var MAX_PAGES = 800;', 'var TARGET_PAGES = 540;', 'var EN_EXPANSION = 1.95;',
                  '#targetengine "AderetEliyahuBilingualBookManager_v100"', 'project=\\"Aderet Eliyahu\\"',
                  'Aderet_Eliyahu_Band_', 'AEL · Abschnitt · Hebräisch', E.ANWEISUNG):
            self.assertIn(z, t)
        for rest in ('BIH_', 'BIH ·', 'BIH-', '"BIH', 'RPL_', 'RPL ·', 'RPL-', 'Rav_Pealim_Band'):
            self.assertNotIn(rest, t)
        self.assertNotIn('BEN ISH CHAI ·', t)

    def test_keine_reservierten_woerter(self):
        probe = 'var a = {short:1}; x = a.long; y = /short/g; switch (q) { default: break; }\n'
        self.assertEqual(es3_verstoesse(probe), ['Zeile 1: short', 'Zeile 1: long'])
        dateien = sorted(INDESIGN.glob('Aderet_Eliyahu_*.jsx')) + [INDESIGN / 'rh_abschnitte_bausteine.js',
                                                                  INDESIGN / 'vorlage_Inhaltsverzeichnis.jsx']
        self.assertEqual(len(dateien), 5)
        for f in dateien:
            with self.subTest(datei=f.name):
                self.assertEqual(es3_verstoesse(f.read_text(encoding='utf-8')), [])
                self.assertIsNone(re.search(r'\bRPL\b', f.read_text(encoding='utf-8')))

    @unittest.skipUnless(NODE, 'node fehlt')
    def test_kolumnentitel_abschnitte(self):
        namen = ['trim', 'xmlUnescape', 'restoreCdata', 'cleanHeadingText', 'stripHebrewMarks', 'normalizeHebrewWords',
                 'normalizeEnglishWords', 'containsHebrew', 'replaceAllLiteral', 'cleanTemplateSeparators',
                 'buildParashahCatalogue', 'buildSectionCatalogue', 'groupByKey', 'sectionKeyMatches', 'matchSection',
                 'parseSourceSections', 'buildSectionStarts', 'headerTitle', 'renderHeaderText', 'shortenWords',
                 'normalizeSectionEn',
                 'headerMatchesTitle']
        extra = 'var PARASHOT = buildParashahCatalogue();\nvar SECTIONS = buildSectionCatalogue();'
        body = """
var out = [];
for (var b = 0; b < INPUT.raws.length; b++) {
  var src = parseSourceSections(INPUT.raws[b]), he = [], en = [], i;
  for (i = 0; i < src.length; i++) {
    he.push({text: src[i].he, pageIndex: i, pageName: String(i + 1), textIndex: 0, atTop: true});
    en.push({text: src[i].en, pageIndex: i, pageName: String(i + 1), textIndex: 0, atTop: true});
  }
  var hs = buildSectionStarts(he, true), es = buildSectionStarts(en, false), r = {n: src.length, ok: 0, kurz: 0};
  for (i = 0; i < hs.length; i++) {
    if (hs[i].matched && es[i].matched && hs[i].otherTitle === es[i].title && es[i].otherTitle === hs[i].title) r.ok++;
    if (es[i].kurzTitel && hs[i].kurzTitel) r.kurz++;
  }
  out.push(r);
}
var s = SECTIONS[3];
var info = {enTitle: s.en, enShort: s.enShort, heTitle: s.he, heShort: s.heShort, enGroup: "Bereshit (Genesis)",
            heGroup: "ספר בראשית"};
var cfg = {enTemplate: "ADERET ELIYAHU · {ABSCHNITT}", heTemplate: "אדרת אליהו · {ABSCHNITT_HE}"};
process.stdout.write(JSON.stringify({baende: out, n: SECTIONS.length, gruppen: PARASHOT.length,
  en: renderHeaderText(info, cfg, "en", false).text, enKurz: renderHeaderText(info, cfg, "en", true).text,
  he: renderHeaderText(info, cfg, "he", false).text,
  m: headerMatchesTitle("ADERET ELIYAHU · Haftarah Bereshit", info, "en")}));
"""
        raws = [B.band_datei(C.HERE / 'out', v['number']).read_text(encoding='utf-8-sig') for v in plan()[4]]
        res = run_js(E.RH_DST, namen, extra, body, {'raws': raws})
        self.assertEqual(sum(b['n'] for b in res['baende']), 95)
        for b in res['baende']:
            self.assertEqual((b['ok'], b['kurz']), (b['n'], b['n']))
        self.assertEqual((res['n'], res['gruppen']), (95, 7))
        self.assertEqual(res['en'], 'ADERET ELIYAHU · Haftarah of Parashat Bereshit')
        self.assertEqual(res['enKurz'], 'ADERET ELIYAHU · Haftarah Bereshit')
        self.assertEqual(res['he'], 'אדרת אליהו · הפטרת בראשית')
        self.assertTrue(res['m'])

    @unittest.skipUnless(NODE, 'node fehlt')
    def test_inhaltsverzeichnis(self):
        src = E.TOC_DST.read_text(encoding='utf-8')
        gruppen = re.search(r'\n    var GRUPPEN = (\{.*\});\n', src).group(1)
        abschnitte = re.search(r'\n    var ABSCHNITTE = (\[[\s\S]*?\n    \]);\n', src).group(1)
        extra = 'var RIGHT_INDENT_TAB = "\\u0008";\nvar GRUPPEN = {};\nvar ABSCHNITTE = {};'.format(gruppen, abschnitte)
        body = """
var he = [{text: "פרשת בראשית", seite: "5"}, {text: "הפטרת בראשית", seite: "40"}, {text: "פרשת שמות", seite: "300"}];
var en = [{text: "Parashat Bereshit", seite: "5"}, {text: "Haftarah of Parashat Bereshit", seite: "40"},
          {text: "Parashat Shemot", seite: "300"}];
var z = zuordnen(he, en), eh = eintraege(he, "he"), ee = eintraege(en, "en");
var arten = []; for (var i = 0; i < eh.length; i++) arten.push(eh[i].art);
process.stdout.write(JSON.stringify({z: z, arten: arten, zeilen: zeilen(eh), en: zeilen(ee)}));
"""
        res = run_js(E.TOC_DST, ['trim', 'normalizeHebrewWords', 'katalogEintrag', 'zuordnen', 'eintraege', 'zeilen'],
                     extra, body, {})
        self.assertEqual(res['z'], {'fehlend': [], 'paarweise': True})
        self.assertEqual(res['arten'], ['gruppe', 'eintrag', 'eintrag', 'gruppe', 'eintrag'])
        self.assertEqual(res['zeilen'][0], 'ספר בראשית')
        self.assertEqual(res['zeilen'][3], 'ספר שמות')
        self.assertEqual(res['en'][0], 'Bereshit (Genesis)')
        self.assertEqual(res['en'][1], 'Parashat Bereshit\u00085')


if __name__ == '__main__':
    unittest.main(verbosity=1)
