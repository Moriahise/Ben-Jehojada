# -*- coding: utf-8 -*-
"""
Struktur der Quelle (Parascha › Absatz, Haftara am Ende der Parascha) und Abschnittsliste.

Prueft
  - Zahl der Paraschot, der Haftarot in den Paraschot und der Absaetze gegen gliederung.json "erwartet"
  - jeder nicht leere Absatz der Quelle steht genau einmal in der Ausgabe
  - Haftara-Ueberschrift ("<big><b>הפטרת …</b></big><br>") nur im ersten Haftara-Absatz; Wortlaut des Drucks
  - Absaetze ohne fettes Stichwort am Anfang (Hinweis, kein Fehler: Titelblatt, Hakdama in Versform u. a.)
  - Absaetze ueber dem Batch-Kontingent (30.000 Zeichen ohne Nikud)

Ausgaben (out/struktur/)
    Aderet_Eliyahu_Struktur_Bericht.txt
    Aderet_Eliyahu_Abschnittsliste.tsv      Abschnitte in Bandfolge mit Titeln HE/EN und Ueberschrift des Drucks
"""
import argparse
import collections
import sys
from pathlib import Path

import ae_common as C


def run(out='out', quiet=False):
    werk = C.load_werk()
    gl = C.lade_gliederung()
    secs = C.build_edition(werk, gl)
    o = Path(out) / 'struktur'
    fehler, hinweise = [], []
    soll = gl.get('erwartet', {})
    n_par = sum(1 for s in secs if s['art'] == 'parascha')
    n_haf = sum(1 for s in secs if s['art'] == 'haftara')
    n_abs = sum(len(s['segmente']) for s in secs)
    for name, ist in (('parashot', n_par), ('haftarot_in_parashot', n_haf), ('absaetze', n_abs)):
        if name in soll and soll[name] != ist:
            fehler.append('{}: {} statt {} (gliederung.json erwartet)'.format(name, ist, soll[name]))
    gesetzt = [p['ref'] for s in secs for p in s['segmente']]
    quelle = [p['ref'] for _, p in C.iter_absaetze(werk)]
    if sorted(gesetzt) != sorted(quelle):
        fehler.append('Absaetze der Quelle und der Ausgabe weichen ab: fehlend {}, doppelt {}'.format(
            sorted(set(quelle) - set(gesetzt))[:5], [r for r, c in collections.Counter(gesetzt).items() if c > 1][:5]))
    for s in secs:
        for p in s['segmente']:
            if C.HAFTARA_RE.match(p['he']) or '<big>' in p['he']:
                fehler.append('{}: Haftara-Ueberschrift im Segmenttext'.format(p['ref']))
    ohne = [p['ref'] for s in secs for p in s['segmente'] if not p['lemma']]
    if ohne:
        hinweise.append('{} Absaetze ohne fettes Stichwort am Anfang: {}'.format(len(ohne), ', '.join(ohne[:12])))
    gross = [(p['ref'], p['plan_chars']) for s in secs for p in s['segmente'] if p['plan_chars'] > C.BATCH_MAX_CHARS]
    rows = [[s['nr'], s['reihe'], s['gruppe'], s['art'], s['quelle_ref'], s['he_title'], s['en_title'], s['he_kurz'],
             s['en_kurz'], s['titel_quelle'], len(s['segmente']), sum(p['plan_chars'] for p in s['segmente'])]
            for s in secs]
    C.write_tsv(o / (C.WERK_TAG + '_Abschnittsliste.tsv'),
                ['nr', 'reihe', 'gruppe', 'art', 'quelle_ref', 'he_title', 'en_title', 'he_kurz', 'en_kurz',
                 'ueberschrift_druck', 'segmente', 'he_konsonanten'], rows)
    je_buch = collections.OrderedDict()
    for s in secs:
        e = je_buch.setdefault(s['gruppe'], [0, 0, 0, 0])
        e[0] += s['art'] == 'parascha'
        e[1] += s['art'] == 'haftara'
        e[2] += len(s['segmente'])
        e[3] += sum(p['plan_chars'] for p in s['segmente'])
    L = ['ADERET ELIYAHU · STRUKTUR (PARASCHA › ABSATZ, HAFTARA AM ENDE DER PARASCHA)', '',
         'Quelle: {} · {} · {}'.format(werk['meta']['title'], werk['meta']['versionTitle'], werk['meta']['license']),
         '        sha256 {}'.format(werk['meta']['sha256']), '',
         '{:<6} {:>9} {:>9} {:>9} {:>11}'.format('Gruppe', 'Paraschot', 'Haftarot', 'Absaetze', 'HE-Zeichen')]
    for g, e in je_buch.items():
        L.append('{:<6} {:>9} {:>9} {:>9} {:>11}'.format(g, *e))
    L += ['', 'Ausgabe: {} Abschnitte ({} Paraschot, {} Haftarot zu Paraschot, Vorspann und Anhang) · {} Segmente'.format(
              len(secs), n_par, n_haf, n_abs),
          'Ueberschriften der Haftarot im Druck: ' + '; '.join(
              '{} „{}“'.format(s['bereich'], s['titel_quelle']) for s in secs if s['art'] == 'haftara'),
          'Absaetze ueber {} Zeichen: {}'.format(C.BATCH_MAX_CHARS, ', '.join('{} ({})'.format(*g) for g in gross) or 'keine'),
          '', 'HINWEISE: {}'.format(len(hinweise))] + ['  ' + h for h in hinweise]
    L += ['', 'FEHLER: {}'.format(len(fehler))] + ['  ' + f for f in fehler]
    txt = '\n'.join(L) + '\n'
    o.mkdir(parents=True, exist_ok=True)
    (o / (C.WERK_TAG + '_Struktur_Bericht.txt')).write_text(txt, encoding='utf-8')
    if not quiet:
        print(txt)
    return {'abschnitte': len(secs), 'segmente': n_abs, 'parashot': n_par, 'haftarot': n_haf, 'ohne_lemma': len(ohne),
            'fehler': fehler, 'hinweise': hinweise, 'bericht': txt}


def main(argv=None):
    ap = argparse.ArgumentParser(description='Aderet Eliyahu – Struktur')
    ap.add_argument('--out', default=str(C.HERE / 'out'))
    a = ap.parse_args(argv)
    return 1 if run(a.out)['fehler'] else 0


if __name__ == '__main__':
    sys.exit(main())
