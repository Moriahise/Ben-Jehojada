# -*- coding: utf-8 -*-
"""
Konkordanz Druck (Sefaria-Ref Parascha/Absatz) ↔ Ausgabe (Band, Abschnitt, Segment-ID) und
Stichwortverzeichnis (fettes Stichwort = Versanfang am Beginn jedes Absatzes).

Ausgaben (out/konkordanz/)
    Aderet_Eliyahu_Konkordanz.tsv        je Abschnitt: Band, Titel, Quelle, erste/letzte Segment-ID, Seitenanteil
    Aderet_Eliyahu_Stichworte.tsv        je Segment: ID, n, Ref, Abschnitt, Stichwort (Versanfang)
    Aderet_Eliyahu_Konkordanz.md         Uebersicht je Band
"""
import argparse
import sys
from pathlib import Path

import ae_bandplan as B
import ae_common as C


def run(out='out', quiet=False, plan=None):
    werk, gl, secs, segs, vols = plan or B.plan()
    band_von = {s['id']: v for v in vols for s in v['segments']}
    zeilen = []
    for s in secs:
        ids = [x for x in segs if x['abschnitt'] == s['nr']]
        v = band_von[ids[0]['id']]
        he = sum(x['plan_chars'] for x in ids)
        zeilen.append({'band': '{:02d}'.format(v['number']), 'reihe': s['reihe'], 'gruppe': s['gruppe'], 'art': s['art'],
                       'quelle_ref': s['quelle_ref'], 'sefaria_ref': '{}, {}'.format(C.SEFARIA_TITEL, s['quelle_ref']),
                       'he_title': s['he_title'], 'en_title': s['en_title'], 'ueberschrift_druck': s['titel_quelle'],
                       'erste_id': ids[0]['id'], 'letzte_id': ids[-1]['id'], 'segmente': len(ids), 'he_konsonanten': he,
                       'seiten_ca': '{:.1f}'.format(he * C.EN_EXPANSION / C.EN_CHARS_PER_PAGE)})
    o = Path(out) / 'konkordanz'
    kopf = list(zeilen[0].keys())
    C.write_tsv(o / (C.WERK_TAG + '_Konkordanz.tsv'), kopf, [[z[k] for k in kopf] for z in zeilen])
    C.write_tsv(o / (C.WERK_TAG + '_Stichworte.tsv'), ['segment_id', 'band', 'n', 'ref', 'abschnitt_he', 'abschnitt_en', 'stichwort'],
                [[x['id'], '{:02d}'.format(band_von[x['id']]['number']), x['n'], x['ref'], x['section_he'],
                  x['section_en'], x['lemma']] for x in segs])
    L = ['# Aderet Eliyahu · Konkordanz Druck ↔ Ausgabe', '',
         'Erzeugt mit `ae_konkordanz.py`. Vollständig: `{0}_Konkordanz.tsv` ({1} Abschnitte), Stichwortverzeichnis '
         '`{0}_Stichworte.tsv` ({2} Absätze).'.format(C.WERK_TAG, len(zeilen), len(segs)), '']
    for v in vols:
        he_t, en_t = B.band_titel(v, gl)
        L += ['## Band {:02d} · {} · ca. {} Seiten'.format(v['number'], en_t, v['estimated_pages']), '',
              '| Abschnitt | Quelle (Sefaria) | Segmente | Seiten ca. |', '|---|---|---|---:|']
        for z in [z for z in zeilen if z['band'] == '{:02d}'.format(v['number'])]:
            L.append('| {} · {} | {} | {}–{} | {} |'.format(z['en_title'], z['he_title'], z['quelle_ref'], z['erste_id'],
                                                         z['letzte_id'], z['seiten_ca']))
        L.append('')
    (o / (C.WERK_TAG + '_Konkordanz.md')).write_text('\n'.join(L) + '\n', encoding='utf-8')
    if not quiet:
        print('Konkordanz: {} Abschnitte · Stichworte: {} Absaetze ({} mit Stichwort)'.format(
            len(zeilen), len(segs), sum(1 for x in segs if x['lemma'])))
    return {'zeilen': zeilen, 'stichworte': sum(1 for x in segs if x['lemma'])}


def main(argv=None):
    ap = argparse.ArgumentParser(description='Aderet Eliyahu – Konkordanz und Stichwortverzeichnis')
    ap.add_argument('--out', default=str(C.HERE / 'out'))
    run(ap.parse_args(argv).out)
    return 0


if __name__ == '__main__':
    sys.exit(main())
