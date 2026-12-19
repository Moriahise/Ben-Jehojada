# Aderet Eliyahu · אדרת אליהו — Satzfreigabe-Master

*Kommentar zur Tora nach den Wochenabschnitten und zu den Haftarot* · R. Yosef Chayim von Bagdad (Ben Ish Chai) · Livorno 1864

Erzeugt 2026-12-19 mit `produzieren.py` · Basis-Commit `c122c4cddc30`

## Bände

| Band | Reihe | Inhalt | Master | Segmente | Seiten (1,95 / 2,375) | Abnahme | Stand |
|---|---|---|---|---:|---|---|---|
| 01 | I | Bereshit – Shemot | `Aderet_Eliyahu_Band_01_BILINGUAL.txt` | 571 | 540 / 655 | 0 Fehler, 0 Prüfen | HE satzfrei · EN offen |
| 02 | II | Vayikra – Bamidbar | `Aderet_Eliyahu_Band_02_BILINGUAL.txt` | 444 | 475 / 576 | 0 Fehler, 0 Prüfen | HE satzfrei · EN offen |
| 03 | III | Devarim | `Aderet_Eliyahu_Band_03_BILINGUAL.txt` | 267 | 266 / 321 | 0 Fehler, 0 Prüfen | HE satzfrei · EN offen |

Format wie Ben Ish Chai Halakha (148 × 210 mm). Ziel 540 Seiten inkl. 12 Reserve, Sperre 800 Seiten. Seitenschätzung mit EN = 1.95 × HE (Drascha-Prosa wie Ben Ish Chai); mit 2,375 (Rav-Pe’alim-Wert) in Klammern.

## Prüfliste

- [x] Quelle unverändert (sha256 `21d400ae29c9b158`), gemeinfrei (Sefaria „Public Domain“, Vorlage Livorno 1864; `source/LIZENZ_UND_NACHWEIS.md`)
- [x] Struktur: 95 Abschnitte (54 Parashiyot, 37 Haftarot zu Parashiyot, Vorspann, 2 besondere Haftarot), 1282 Segmente = alle Absätze der Quelle
- [x] Haftara-Kommentare aus dem Ende der Parascha gelöst (Überschrift des Drucks → eigener Abschnitt), Konkordanz Parascha/Absatz ↔ Band/Segment: `out/konkordanz/Aderet_Eliyahu_Konkordanz.tsv` (95 Zeilen)
- [x] Stichworte (fettes Lemma am Absatzbeginn): 1276 von 1282 Absätzen – `out/konkordanz/Aderet_Eliyahu_Stichworte.tsv`
- [x] Abnahme aller Master ohne FEHLER (`ae_validate.py`)
- [x] InDesign-Skripte aus Ben Ish Chai v1.0.17 / RH v1.0.3 (Bausteine LC RH v1.0.4) reproduzierbar erzeugt
- [x] Glossar: 20862 Kürzel-Treffer, 85.1 % aufgelöst, 90.5 % eingeordnet (mit Stellenzahl, SHEM, REMEZ); 933 neue Formen (NEU·AE) mit Kontext in `out/glossar/Aderet_Eliyahu_Glossar_NEU.json`
- [x] Glossar kabbalistisch: 62 Begriffe, 4638 Treffer im Werk (`glossar_kabbala.json`, `out/glossar/Aderet_Eliyahu_Glossar_Kabbala.tsv`)
- [x] Werkverzeichnis: 37 Werke zitiert, 545 Treffer; Absätze mit ≥ 4 Werken: I 0, II 4, III 0 (`out/werke/`)
- [ ] Übersetzung nach `Aderet_Eliyahu_VERBINDLICHE_Uebersetzungsanweisung_EN_Fassung1.0_20261219.txt`: noch nicht begonnen

## Offene Entscheidungen

1. Bandzahl: Der Plan ergibt 3 Bände (Reihen nach Büchern der Tora). Band 01 (Bereshit–Shemot mit Vorspann) liegt mit 540 Seiten genau am Ziel 540; bis zur Sperre 800 bleiben 260 Seiten. Alternative: zwei Bände (Bereshit–Vayikra / Bamidbar–Devarim), dann über dem Ziel.
2. Haftarot: Die Haftara-Kommentare stehen hinter ihrer Parascha (wie im Druck); die beiden besonderen Haftarot (Shabbat Erev Rosh Chodesh, Shabbat Rosh Chodesh) am Ende von Band 03 (`gliederung.json` → anhang).
3. Seitenplanung mit EN = 1.95 × HE. Nach den ersten übersetzten Paraschot messen und `ae_common.EN_EXPANSION` anpassen (Rav Pe’alim 2,375 als obere Abschätzung in der Tabelle).
4. Glossar: `glossar_drascha.json` (34 Kürzel, nur hebräische Auflösung) und die übernommenen RP-Glossare sind Vorschläge der Pipeline; die englische Wiedergabe wird erst bei der Übersetzung festgelegt, die Übernahme in `glossary_he.json` entscheidet die Projektleitung.
5. Lizenz der englischen Übersetzung festlegen (Quelle gemeinfrei).

## InDesign

- `indesign/Aderet_Eliyahu_Bilingual_Book_Manager_v1_0_0.jsx` · sha256 `ae5298eaad210666` · aus `Ben_Ish_Chai_Bilingual_Book_Manager_v1_0_17-Milestone.jsx`
- `indesign/Aderet_Eliyahu_Running_Header_Manager_v1_0_0.jsx` · sha256 `dafcbbdd923641a3` · aus `Ben_Ish_Chai_Running_Header_Manager_v1_0_3.jsx`
- `indesign/Aderet_Eliyahu_Inhaltsverzeichnis_v1_0_0.jsx` · sha256 `304beace3dc1c3fb` · aus `vorlage_Inhaltsverzeichnis.jsx`

Ablauf: Band 01 – Reiter 2 (Übersetzungsportionen) oder Speicher `uebersetzung/<gruppe>/` mit `ae_uebersetzung.py`; danach Reiter 3 (InDesign-Band) mit `…_Band_01_BILINGUAL_EN_FERTIG.txt`, Kolumnentitel-Manager v1.0.0 (Kolumnentitel = Parascha/Haftara), zuletzt das Inhaltsverzeichnis-Skript (neues Dokument <Band>_Inhalt.indd).

## Bandplan

```
ADERET ELIYAHU · BANDPLAN (REIHEN NACH BUECHERN, FORMAT UND BANDGROESSE BEN ISH CHAI HALAKHA)

Quelle: Aderet Eliyahu (Rabbi Yosef Chaim) · Aderet Eliyahu, Livorno 1864 · sha256 21d400ae29c9b1586378d89765a77c5f69202e1ed932d44d5452fad33634ca3b
        1282 Segmente · 95 Abschnitte · 3 Reihen
Format: 148 × 210 mm · Keter YG 10/12 pt · Cambria 9/10,8 pt (Ben Ish Chai v1.0.17)
Kalibrierung: HE 1050 Zeichen/Seite · EN 2000 Zeichen/Seite · erwartete EN-Laenge 1.95 × HE (wie Ben Ish Chai / Ben Yehoyada)
Grenzen: Ziel 540 Seiten (davon 12 Reserve) · Textseiten hoechstens 528 · absolute Sperre 800
HE-Zeichen: 1274701 ohne Nikud/Teamim (Planung) · 1274879 mit Vokalzeichen
Teilung: jede Reihe beginnt einen Band; innerhalb der Reihe gleichmaessig zwischen Abschnitten

Plan: 3 Baende · ca. 1281 Seiten gesamt
Band 01 · Bereshit – Shemot: ca. 540 Seiten (davon 12 Reserve) · 571 Segmente · AEL-0000001 bis AEL-0000571
    שער הספר  →  פרשת פקודי
    Title Page  →  Parashat Pekudei
    HE 540799 Zeichen = 515.0 Seiten · EN geschaetzt 1054559 Zeichen = 527.3 Seiten · Reserve bis Ziel 540: 0 · bis Sperre 800: 260
Band 02 · Vayikra – Bamidbar: ca. 475 Seiten (davon 12 Reserve) · 444 Segmente · AEL-0000572 bis AEL-0001015
    פרשת ויקרא  →  הפטרת מסעי
    Parashat Vayikra  →  Haftarah of Parashat Masei
    HE 474169 Zeichen = 451.6 Seiten · EN geschaetzt 924630 Zeichen = 462.3 Seiten · Reserve bis Ziel 540: 65 · bis Sperre 800: 325
Band 03 · Devarim: ca. 266 Seiten (davon 12 Reserve) · 267 Segmente · AEL-0001016 bis AEL-0001282
    פרשת דברים  →  הפטרת שבת ראש חודש
    Parashat Devarim  →  Haftarah for Shabbat Rosh Chodesh
    HE 259733 Zeichen = 247.4 Seiten · EN geschaetzt 506480 Zeichen = 253.2 Seiten · Reserve bis Ziel 540: 274 · bis Sperre 800: 534

REIHEN
  I   BER+SHM       1 Band/Baende ·    540799 HE-Zeichen · ca.   540 Seiten · Titelblatt und Hakdama, Bereshit und Shemot
  II  VAY+BAM       1 Band/Baende ·    474169 HE-Zeichen · ca.   475 Seiten · Vayikra und Bamidbar
  III DEV           1 Band/Baende ·    259733 HE-Zeichen · ca.   266 Seiten · Devarim und die Haftarot fuer Shabbat Erev Rosh Chodesh und Shabbat Rosh Chodesh

EMPFINDLICHKEIT
  EN-Laenge 2.375 × HE (Planwert Rav Pe’alim, Responsen), bis Sperre 800: 01 655 · 02 576 · 03 321
  Ziel 600 statt 540 Seiten: 3 Baende
  Gesamtumfang (1274701 HE-Zeichen × 1.95 / 2000 + Reserve): ca. 1281 Seiten.

HINWEISE
  Master: <en_title> = Titel der Ausgabe (Parascha / Haftara), <en> leer; die Uebersetzung steht in uebersetzung/ und wird mit ae_uebersetzung.py zu *_EN_FERTIG.txt bzw. *_EN_STAND.txt zusammengefuehrt.
  Haftarot: die Ueberschrift "הפטרת …" am Anfang des ersten Haftara-Absatzes ist Abschnittstitel; Wortlaut des Drucks in out/struktur/Aderet_Eliyahu_Abschnittsliste.tsv.
  InDesign: indesign/Aderet_Eliyahu_Bilingual_Book_Manager_v1_0_0.jsx (Reiter 2/3), indesign/Aderet_Eliyahu_Running_Header_Manager_v1_0_0.jsx (Kolumnentitel = Parascha/Haftara) und indesign/Aderet_Eliyahu_Inhaltsverzeichnis_v1_0_0.jsx.

Dateien:
  Aderet_Eliyahu_Band_01_BILINGUAL.txt
  Aderet_Eliyahu_Band_02_BILINGUAL.txt
  Aderet_Eliyahu_Band_03_BILINGUAL.txt
```

## Struktur

```
ADERET ELIYAHU · STRUKTUR (PARASCHA › ABSATZ, HAFTARA AM ENDE DER PARASCHA)

Quelle: Aderet Eliyahu (Rabbi Yosef Chaim) · Aderet Eliyahu, Livorno 1864 · Public Domain
        sha256 21d400ae29c9b1586378d89765a77c5f69202e1ed932d44d5452fad33634ca3b

Gruppe Paraschot  Haftarot  Absaetze  HE-Zeichen
VOR            0         0        13        5716
BER           12        10       288      237935
SHM           11         8       270      297148
VAY           10         1       137      158483
BAM           10         8       307      315686
DEV           11        10       251      248087
HAF            0         0        16       11646

Ausgabe: 95 Abschnitte (54 Paraschot, 37 Haftarot zu Paraschot, Vorspann und Anhang) · 1282 Segmente
Ueberschriften der Haftarot im Druck: Bereshit „הפטרה“; Lech Lecha „הפטרה“; Vayera „הפטרת וירא“; Chayei Sara „הפטרת חיי שרה“; Toldot „הפטרת תולדות“; Vayetzei „הפטרת ויצא“; Vayishlach „הפטרת וישלח“; Vayeshev „הפטרת וישב“; Vayigash „הפטרת ויגש“; Vayechi „הפטרת ויחי“; Shemot „הפטרת שמות“; Vaera „הפטרת וארא“; Bo „הפטרת בא“; Beshalach „הפטרת בשלח“; Yitro „הפטרת יתרו“; Terumah „הפטרת תרומה“; Ki Tisa „הפטרת כי תשא“; Vayakhel „הפטרת ויקהל“; Vayikra „הפטרת ויקרא“; Bamidbar „הפטרת במדבר“; Nasso „הפטרת נשא“; Beha'alotcha „הפטרת בהעלותך“; Sh'lach „הפטרת שלח לך“; Balak „הפטרת בלק“; Pinchas „הפטרת פינחס“; Matot „הפטרת מטות“; Masei „הפטרת מסעי“; Devarim „הפטרת דברים“; Vaetchanan „הפטרת ואתחנן“; Eikev „הפטרת עקב“; Re'eh „הפטרת ראה“; Shoftim „הפטרת שופטים“; Ki Teitzei „הפטרת כי תצא“; Ki Tavo „הפטרת כי תבא“; Nitzavim „הפטרת נצבים“; Vayeilech „הפטרת וילך“; Ha'Azinu „הפטרת האזינו“
Absaetze ueber 30000 Zeichen: keine

HINWEISE: 1
  6 Absaetze ohne fettes Stichwort am Anfang: Introduction 1, Introduction 2, Introduction 3, Introduction 4, Nitzavim 25, Haftarah for Shabbat Rosh Chodesh 9

FEHLER: 0
```

