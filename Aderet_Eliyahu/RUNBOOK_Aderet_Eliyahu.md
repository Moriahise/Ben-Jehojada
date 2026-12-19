# RUNBOOK · Aderet Eliyahu (אדרת אליהו)

Ablage: Repository-Ordner `Aderet_Eliyahu/` (Pipeline, Quelle, Anweisung, Prompt, Arbeitsplan
`Aderet_Eliyahu_Arbeitsplan.html`, Banddateien).

Kommentar des R. Yosef Chayim von Bagdad (Ben Ish Chai) zur Tora nach den Wochenabschnitten und zu den Haftarot,
Livorno 1864. Pipeline und InDesign-Skripte nach dem Muster von Rav Pe’alim (`Rav_Pealim/`) und Ben Ish Chai
Halakha (Buchmanager v1.0.17).

| | |
|---|---|
| Sefaria-Titel | Aderet Eliyahu (Rabbi Yosef Chaim) (Projektordner, sha256 `21d400ae…`, gemeinfrei) |
| Struktur | Parascha › Absatz; Haftara-Kommentar am Ende von 37 Paraschot (Überschrift „הפטרת …“ im ersten Haftara-Absatz) |
| Abschnitte | Titelblatt, Hakdama · 54 Paraschot · 37 Haftarot zu Paraschot · 2 besondere Haftarot = 95 |
| Umfang | 1.282 Absätze · 1,27 Mio. HE-Zeichen (ohne Nikud) · ca. 1.281 Seiten · 3 Bände |
| Beginn | Band 01 = Titelblatt, Hakdama, Bereshit und Shemot, ca. 540 Seiten |

## Ablauf

```bash
python3 produzieren.py          # Gesamtlauf (ca. 20 s), Ergebnis: out/Aderet_Eliyahu_Satzfreigabe.md, Fehler gesamt: 0
python3 test_ae.py              # Regressionstests (Node fuer die JSX-Tests)
```

1. **Struktur** (`ae_struktur.py`): Zählung gegen `gliederung.json` → `erwartet` (54 Paraschot, 37 Haftarot,
   1.282 Absätze; FEHLER bei Abweichung); alle Absätze der Quelle genau einmal in Werkfolge; keine
   Haftara-Überschrift im Segmenttext; Absätze ohne fettes Lemma als Hinweis (`out/struktur/`).
2. **Bandplan** (`ae_bandplan.py`): Reihen nach Büchern (`gliederung.json` → `reihen`), jede Reihe beginnt einen
   Band, Teilung innerhalb der Reihe gleichmäßig zwischen Abschnitten. Seiten = max(HE/1050, EN/2000) mit
   EN = 1,95 × HE (wie Ben Ish Chai) + 12 Reserve; Ziel 540, Sperre 800. Empfindlichkeit mit 2,375 (Rav-Pe’alim-Wert).
   Master `out/band/Aderet_Eliyahu_Band_XX_BILINGUAL.txt` mit gefülltem `<en_title>` (Titel der Ausgabe).
3. **Konkordanz** (`ae_konkordanz.py`): Parascha/Haftara des Drucks ↔ Band, Segment-IDs, Umfang;
   Stichwortverzeichnis (fettes Lemma je Absatz) (`out/konkordanz/`).
4. **Glossar** (`ae_glossar.py`): BY-Pipeline v3.2.1 + `glossar_drascha.json` (Drascha-/Musar-Kürzel, nur
   hebräische Auflösung) + `glossar_halacha.json` + `glossar_kabbala.json` + LC-SHEM-Regeln und LC-Klärungen +
   `uebersetzung/glossar_geklaert.json`; Buchstabengruppen mit Zahlwert als REMEZ (`out/glossar/`).
5. **Werkverzeichnis** (`ae_werke.py`): zitierte Werke/Autoritäten (Talmud, Midrasch, Kommentare, Kabbala) mit
   einheitlicher englischer Wiedergabe (`werke_zitiert.json`, `out/werke/`).
6. **Abnahme** (`ae_validate.py`): jeder Master ohne FEHLER.
7. **Übersetzung** (`ae_uebersetzung.py`): Speicher `uebersetzung/<gruppe>/*.txt` → EN_STAND/EN_FERTIG je Band,
   erste Translation_Batch-Datei, Prüfbericht.
8. **InDesign** (`indesign/erzeuge_ae_jsx.py`): Skripte reproduzierbar aus den Ben-Ish-Chai-Originalen.
9. **Satzfreigabe, Manifest, Impressum** (`out/`).

## Gliederung der Ausgabe (gliederung.json)

| Band | Reihe | Inhalt | Abschnitte | Segmente | Seiten ca. (1,95 / 2,375) |
|---|---|---|---:|---:|---|
| 01 | I | Titelblatt, Hakdama, Bereshit (12 Paraschot), Shemot (11) mit Haftarot | 43 | 571 | 540 / 655 |
| 02 | II | Vayikra (10), Bamidbar (10) mit Haftarot | 29 | 444 | 475 / 576 |
| 03 | III | Devarim (11) mit Haftarot; Haftarot für Shabbat Erev Rosh Chodesh und Shabbat Rosh Chodesh | 23 | 267 | 266 / 321 |

Titel der Abschnitte (Pipeline, `ae_common.build_edition`):
- Parascha: `פרשת בראשית` / `Parashat Bereshit`, Kurztitel `Bereshit`
- Haftara einer Parascha: `הפטרת בראשית` / `Haftarah of Parashat Bereshit`, Kurztitel `Haftarah Bereshit`
  (Wortlaut der Druck-Überschrift in `out/struktur/Aderet_Eliyahu_Abschnittsliste.tsv`)
- Vorspann: `שער הספר` / `Title Page`, `הקדמה` / `Introduction`; Anhang: `הפטרת שבת ערב ראש חודש` /
  `Haftarah for Shabbat Erev Rosh Chodesh`, `הפטרת שבת ראש חודש` / `Haftarah for Shabbat Rosh Chodesh`
- Gruppen (Inhaltsverzeichnis, `{GRUPPE}`): Front Matter, Bereshit (Genesis) … Devarim (Deuteronomy),
  Haftarot for Special Sabbaths

Band 01 liegt mit ca. 540 Seiten genau am Ziel (bis zur Sperre 800 bleiben 260 Seiten). Nach den ersten
übersetzten Paraschot die Länge EN/HE messen und `ae_common.EN_EXPANSION` anpassen. Schon über 1,953 × HE liegt
Band 01 über dem Ziel 540, und der Plan teilt Reihe I in zwei Bände. Als ein Band bleibt Band 01 bis ca. 2,9 × HE
unter der Sperre 800; dann ist zu entscheiden, ob Ziel oder Bandzahl gilt.

## InDesign

| Skript | Quelle | Zweck |
|---|---|---|
| `indesign/Aderet_Eliyahu_Bilingual_Book_Manager_v1_0_0.jsx` | Ben Ish Chai BM v1.0.17 | Reiter 2 (Übersetzungsportionen), Reiter 3 (InDesign-Band); Ziel 540, Sperre 800, EN 1,95; Kennung AEL; Reiter 1 verweist auf die Pipeline |
| `indesign/Aderet_Eliyahu_Running_Header_Manager_v1_0_0.jsx` | Ben Ish Chai RH v1.0.3 + `rh_abschnitte_bausteine.js` (Stand LC RH v1.0.4) | Kolumnentitel = Parascha/Haftara („ADERET ELIYAHU · {ABSCHNITT}“ / „אדרת אליהו · {ABSCHNITT_HE}“), Kurztitel je Abschnitt, frischer Kopfrahmen je Lauf, nie Übersatz |
| `indesign/Aderet_Eliyahu_Inhaltsverzeichnis_v1_0_0.jsx` | `vorlage_Inhaltsverzeichnis.jsx` (aus RP/LC) | neues Inhaltsverzeichnis `<Band>_Inhalt.indd`, gegliedert nach Büchern der Tora |

Ablauf in InDesign:
1. Übersetzung von Band 01 (Speicher `uebersetzung/vor|ber|shm/` oder Reiter 2) → `ae_uebersetzung.py bauen` →
   `…_Band_01_BILINGUAL_EN_FERTIG.txt` mit 0 FEHLER.
2. Buchmanager Reiter 3 mit der EN_FERTIG-Datei (Band anlegen, Layout, Übersatz beheben).
3. Kolumnentitel-Manager: Reiter 1 Seitenregel „Abschnitt am Seitenanfang“, Analyse; Reiter 2 Vorlage
   „Abschnitt (Parascha/Haftara) · empfohlen“; „Alle Kolumnentitel erstellen/aktualisieren“, dann „Kolumnentitel prüfen“.
4. Inhaltsverzeichnis-Skript auf dem fertigen Band.

## Übersetzung

- Anweisung: `Aderet_Eliyahu_VERBINDLICHE_Uebersetzungsanweisung_EN_Fassung1.0_20261219.txt`; Prompt:
  `PROMPT_Uebersetzung_Aderet_Eliyahu.txt`; feste Wiedergaben: `uebersetzung/KONVENTIONEN.md`.
- Arbeitsliste: `python3 ae_uebersetzung.py liste --band 1 --zeichen 20000`; Stand: `python3 ae_uebersetzung.py stand`.
- Speicherzeilen `@Bereshit 5 = …`, Prüffälle `!…`, gesehene PRUEFEN-Zeilen `%…`.

## Tests

`python3 test_ae.py`: Quelle und Zählungen, Haftara-Überschrift als Abschnittstitel, Titel eindeutig, Stichworte,
Bandplan (drei Reihen, Grenzen, Bandgrenzen zwischen Abschnitten, IDs AEL-0000001…1282, Empfindlichkeit), Abnahme
(Fehler werden erkannt, Titel der Ausgabe geschützt, Lemma-Prüfung), Konkordanz, Glossar (Drascha mit Präfix, SHEM,
KONTEXT, REMEZ, Anteil aufgelöst), Werkverzeichnis, Übersetzungsspeicher (alle Refs lesbar) und Füllen, InDesign
(Generator reproduzierbar, Werte des Buchmanagers, ES3-reservierte Wörter, Kolumnentitel aller 95 Abschnitte und
Inhaltsverzeichnis in Node ohne ES5-Methoden).
