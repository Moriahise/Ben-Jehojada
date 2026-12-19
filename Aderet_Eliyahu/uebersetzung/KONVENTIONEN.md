# Übersetzung Aderet Eliyahu · feste Wiedergaben

Ergänzt die Übersetzungsanweisung AE 1.0; hält Entscheidungen fest, damit alle Bände einheitlich bleiben.
Eintragsformat der Speicherdateien siehe `ae_uebersetzung.py` (`@Ref = Text`, `!Ref = Prüffall`, `%Ref = PRUEFEN gesehen`).
Speicher je Gruppe: `vor/` (Titelblatt, Hakdama), `ber/`, `shm/`, `vay/`, `bam/`, `dev/` (Paraschot mit ihren Haftarot),
`haf/` (Haftarot für Shabbat Erev Rosh Chodesh und Shabbat Rosh Chodesh); Dateinamen
`<laufende Nummer>_<parascha>.txt`, z. B. `001_bereshit.txt`.
Refs wie in Sefaria: `Bereshit 15` (auch für den Haftara-Teil am Ende der Parascha), `V'Zot HaBerachah 3`,
`Haftarah for Shabbat Rosh Chodesh 2`, `Title Page 1`, `Introduction 4`.

## Lemma und Versangabe (Regel 12–13, Versangabe bestätigt am 19.12.2026)
- Fettes Lemma bleibt fett; danach die Versangabe in Klammern, wenn sicher:
  `<b>In the beginning G-d created, etc.</b> (Genesis 1:1) …`
- Haftara-Abschnitte: Versangabe nach den Propheten (Isaiah 42:5; I Kings 18:46; Jeremiah 1:1)
- „וכו׳“ im Lemma → „etc.“ innerhalb des Fettdrucks

## Formeln der Auslegung (Regel 14)
- יובן בס״ד → it may be explained, with the help of Heaven · או יובן → or it may be explained
- ירמוז / רמז → it alludes to / an allusion · ע״ד → in the manner of · ר״ל → that is to say
- וז״ש → and this is what is said · ובזה יובן → and thereby one understands · כנודע → as is known

## Gottesnamen und Anrede (wie Leshon Chakhamim / Rav Pe’alim)
- יהוה / ה׳ / השם / השי״ת → HaShem; אלהים / אלקים → G-d (als Name in der Gematria: the Name Elohim); הקב״ה → the Holy One, blessed be He
- Namen als Buchstabengegenstand (הוי״ה / הו״יה, אהי״ה, אד״ני, ע״ב, ס״ג, מ״ה, ב״ן, Milui) hebräisch sichtbar lassen und beschreiben
- Anrede an G-d: You, Your (groß)

## Gematria und Buchstaben (Regel 34–35)
- גי׳ / בגימטריא → has the numerical value of · ר״ת → the initial letters of · ס״ת → the final letters of
- Buchstabengruppen (Status REMEZ): `the letters ש״ך (320)`; nachrechnen, Abweichungen melden
- עם הכולל → with the kolel · במילוי → spelled out (milui)

## Personen, Werke, Ehrentitel
- Werke und Autoritäten nach `out/werke/Aderet_Eliyahu_Werkverzeichnis.tsv` (Spalte werk_en)
- רז״ל / חז״ל → our Sages, of blessed memory · רבינו האר״י זלה״ה → our master the Arizal, of blessed memory
- אברהם אע״ה → Avraham our father, peace be upon him · משה רבינו ע״ה → Moshe our teacher, peace be upon him
- ז״ל / זצ״ל / זלה״ה → of blessed memory · זיע״א → may his merit protect us, Amen

## Kabbalistische Begriffe
- nach `glossar_kabbala.json` / `out/glossar/Aderet_Eliyahu_Glossar_Kabbala.tsv` (Regel 30): Zeir Anpin, Nukva, Abba,
  Imma, mochin, zivvug, Sefirot (Keter, Chokhmah, Binah, Da'at, Chesed, Gevurah, Tiferet, Netzach, Hod, Yesod, Malkhut)

## Kürzel der Drascha-Sprache
- hebräische Auflösung nach `glossar_drascha.json` (Status DRASCHA); die englische Wiedergabe beim ersten Vorkommen
  festlegen und in `uebersetzung/glossar_geklaert.json` eintragen (Regel 43)

## Offene Festlegungen (nach den ersten Paraschot von Band 01 entscheiden)
- Versangabe auch bei Wiederholung desselben Lemmas in Folgeabsätzen (Vorgabe: ja)
- Länge EN/HE messen (Planwert 1,95) und `ae_common.EN_EXPANSION` anpassen
