# Aderet Eliyahu · Lizenz und Nachweis der Quelle

| | |
|---|---|
| Werk | אדרת אליהו · Aderet Eliyahu (R. Yosef Chayim von Bagdad, Ben Ish Chai, 1835–1909) – Kommentar zur Tora nach den Wochenabschnitten und zu den Haftarot |
| Fassung | „Aderet Eliyahu, Livorno 1864“ (אדרת אליהו, ליוורנו תרכ״ד) |
| Datei | `Aderet Eliyahu (Rabbi Yosef Chaim) - he - Aderet Eliyahu, Livorno 1864.json` (Projektordner) |
| sha256 | `21d400ae29c9b1586378d89765a77c5f69202e1ed932d44d5452fad33634ca3b` |
| Herkunft | offizieller Sefaria-Export (19.12.2026): https://storage.googleapis.com/sefaria-export/json/Tanakh/Acharonim%20on%20Tanakh/Aderet%20Eliyahu%20(Rabbi%20Yosef%20Chaim)/Hebrew/Aderet%20Eliyahu%2C%20Livorno%201864.json |
| Werkseite | https://www.sefaria.org/Aderet_Eliyahu_(Rabbi_Yosef_Chaim)?tab=contents |
| Vorlage | National Library of Israel, NNL_ALEPH001933731 (`versionSource` der Datei) |
| Lizenz | **Public Domain** (Feld `license` der Datei; `status: locked`) |
| Kategorien | Tanakh · Acharonim on Tanakh |

## Englische Vergleichsfassung (nicht übernommen)

| | |
|---|---|
| Datei | `source/Aderet Eliyahu (Rabbi Yosef Chaim) - en - Sefaria Community Translation.json` |
| sha256 | `0244d3eac4c259bbfc0ae3b09cc1ca2da2a82480645493f3083a4c4ada6c8574` |
| Umfang | nur Parashat Korach, 3 Absätze |
| Lizenz | CC0 |

Sie dient höchstens als Vergleich (Anweisung AE 1.0, Regel 50); die Ausgabe übersetzt vollständig neu.

## Folgen für die Ausgabe

- Der hebräische Text ist gemeinfrei; er darf ohne Lizenzbedingungen gesetzt, verändert und verkauft werden.
  Nachweis (Vorschlag) im Impressum: `out/Aderet_Eliyahu_Impressum_Lizenz.txt`.
- Die Pipeline verändert den Text nicht; sie normalisiert nur das Markup (`<b>`, `<big>`) und löst die
  Überschrift „הפטרת …“ des Haftara-Teils als Abschnittstitel aus dem ersten Haftara-Absatz.
- Für die englische Übersetzung ergibt sich aus der Quelle keine Share-Alike-Pflicht; die Lizenz legt die
  Projektleitung fest.

## Prüfung

`produzieren.py` bricht ab, wenn die sha256 der Datei nicht dem Wert in `ae_common.SOURCE_JSON_SHA256` entspricht
(neue Fassung nur bewusst eintragen).
