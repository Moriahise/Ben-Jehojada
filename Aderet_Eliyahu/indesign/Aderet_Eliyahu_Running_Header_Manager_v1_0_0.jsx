#target "InDesign"
#targetengine "AderetEliyahuRunningHeaderManager_v100"

/*
    Aderet Eliyahu · Kolumnentitel-Manager v1.0.0  (19.12.2026)
    Erzeugt mit Aderet_Eliyahu/indesign/erzeuge_ae_jsx.py aus
    Ben_Ish_Chai_Running_Header_Manager_v1_0_3.jsx und rh_abschnitte_bausteine.js
    (Stand Leshon Chakhamim Kolumnentitel-Manager v1.0.4, wie Rav Pe’alim v1.0.0).

    Kolumnentitel = Abschnittsueberschrift der Seite (Parascha oder Haftara), genau
    wie im Dokument: linke Seiten die englische Ueberschrift aus dem EN-Textfluss,
    rechte Seiten die hebraeische aus dem HE-Textfluss (Absatzformate
    "AEL · Section · English" / "AEL · Abschnitt · Hebräisch"):
    "ADERET ELIYAHU · {ABSCHNITT}" / "אדרת אליהו · {ABSCHNITT_HE}".
    Vorlage "Gruppe" ({GRUPPE} = Buch der Tora) bleibt waehlbar.
      - Seitenregel (Reiter 1): Abschnitt am Seitenanfang (Standard), erste oder
        letzte Ueberschrift der Seite.
      - Platzmangel: Kurztitel aus der Pipeline ("Bereshit", "Haftarah Noach"),
        dann kleinere Schrift bis zum Minimum, zuletzt wortweise Kuerzung mit "…",
        zuletzt nur der Werktitel; passt nichts, bleibt die Seite ohne Kopfrahmen
        (nie Uebersatz) und steht im Bericht.
      - Kopfrahmen werden bei jedem Lauf frisch angelegt und neutral gesetzt
        (keine geerbten Absatzformate, ganze Textkette ersetzt).
      - Fettung des Abschnittstitels standardmaessig aus.
      - kein Jahrgang ({YEAR} bleibt leer)
      - ExtendScript (ES3): test_ae.py prueft alle Skripte auf reservierte Woerter.
    Quelle sha256 efd9fb6548406d9d60fcd896bd9a82c375abbc3972f322134e1aa60ac7462651
*/

/*
    Ben Ish Chai · Running Header Manager v1.0.3
    Target: Adobe InDesign 18.1 / ExtendScript (ES3)

    Purpose
    -------
    Adds bilingual running headers retrospectively to finished Ben Ish Chai
    bilingual volumes without touching the Hebrew/English body-text geometry.

    Production convention
    ---------------------
      LEFT-HAND pages  : English running head + outer page number
      RIGHT-HAND pages : Hebrew running head + outer page number
      First page of each newly detected Parashah: running head remains visible
      and the Parashah name is emphasized in bold for orientation
      Front matter / excluded pages: no running head

    Primary title source
    --------------------
      1. The BILINGUAL.txt stored in the document label AEL_BILINGUAL_SOURCE
      2. InDesign paragraph styles AEL · Abschnitt · Hebräisch / English
      3. Built-in Parashah catalogue
      4. Manual page-range overrides

    v1.0.3
    ------
      - based on the clean v1.0.2 branch (which itself is directly based on v1.0.0)
      - Parashah start pages now KEEP their running header by default
      - on a Parashah start page only the Parashah portion is emphasized in bold
        (English: Parashah name; Hebrew: "פרשת + name" when present)
      - the former "hide first Parashah page" option remains available only as an optional legacy exception
      - no changes to page numbering, page-number labels, HE/EN body-frame geometry or Parashah detection
      - the v1.0.2 report listing of pages without a running header remains intact

    Safety
    ------
      - INDD backup before destructive actions (optional, default ON)
      - one-step Undo for each button action where InDesign supports ENTIRE_SCRIPT
      - body text frames AEL_HE_FRAME / AEL_EN_FRAME are never moved or resized
      - only page-number frames, dedicated header frames and optional top rules
        are created/updated/removed
*/

(function () {
    var APP_NAME = "Aderet Eliyahu · Kolumnentitel-Manager";
    var VERSION = "1.0.0";

    // ---- Existing labels/styles from the bilingual book manager ----
    var FRAME_HE_LABEL = "AEL_HE_FRAME";
    var FRAME_EN_LABEL = "AEL_EN_FRAME";
    var PAGE_NUMBER_LABEL = "AEL_PAGE_NUMBER";
    var DOC_SOURCE_LABEL = "AEL_BILINGUAL_SOURCE";
    var DOC_VOLUME_LABEL = "AEL_VOLUME_NUMBER";
    var STYLE_HE_HEAD = "AEL · Abschnitt · Hebräisch";
    var STYLE_EN_HEAD = "AEL · Section · English";

    // ---- New labels ----
    var HEADER_FRAME_LABEL = "AEL_RUNNING_HEADER";
    var HEADER_RULE_LABEL = "AEL_RUNNING_HEADER_RULE";
    var HEADER_LAYER_NAME = "AEL · Kolumnentitel";
    var DOC_LAST_BACKUP_LABEL = "AEL_RUNNING_HEADER_LAST_BACKUP";
    var DOC_LAST_REPORT_LABEL = "AEL_RUNNING_HEADER_LAST_REPORT";
    var RULE_ORIGIN_KEY = "AEL_HEADER_RULE_ORIGIN";
    var RULE_OLD_WEIGHT_KEY = "AEL_HEADER_RULE_OLD_WEIGHT";

    // ---- Page geometry calibrated to the existing A5 production layout ----
    var PAGE_W_MM = 148;
    var DEFAULT_TOP_MM = 5.20;
    var DEFAULT_BOTTOM_MM = 11.50;
    var PAGE_NUM_LEFT_MM = 15.90;
    var PAGE_NUM_RIGHT_MM = 28.00;
    var HEADER_LEFT_MM = 31.50;
    var TEXT_RIGHT_MM = 128.57;
    var DEFAULT_RULE_Y_MM = 16.10;

    // ---- UI colours, same logic as the main book manager ----
    var UI_BLUE = [0.18, 0.43, 0.73, 1];
    var UI_GREEN = [0.16, 0.56, 0.31, 1];
    var UI_MAGENTA = [0.82, 0.20, 0.52, 1];
    var UI_ORANGE = [0.86, 0.49, 0.10, 1];
    var UI_TEXT_LIGHT = [1, 1, 1, 1];
    var UI_DISABLED = [0.36, 0.36, 0.36, 1];

    var state = {
        sourceFile: null,
        overrides: [],
        lastAnalysis: null
    };

    var PARASHOT = buildParashahCatalogue();
    var SECTIONS = buildSectionCatalogue();

    showPalette();

    // =====================================================================
    // UI
    // =====================================================================

    function showPalette() {
        try {
            var old = $.global.__AEL_RUNNING_HEADER_MANAGER_V103__;
            if (old && old.visible) { old.active = true; return; }
        } catch (_) {}

        var w = new Window("palette", APP_NAME + " v" + VERSION, undefined, {resizeable:true});
        $.global.__AEL_RUNNING_HEADER_MANAGER_V103__ = w;
        w.orientation = "column";
        w.alignChildren = "fill";
        w.margins = 12;
        w.spacing = 8;
        w.minimumSize = [990, 650];
        w.preferredSize = [1160, 860];

        var tabs = w.add("tabbedpanel");
        tabs.alignChildren = ["fill", "fill"];
        tabs.alignment = ["fill", "fill"];

        // -----------------------------------------------------------------
        // Tab 1: Source / analysis
        // -----------------------------------------------------------------
        var sourceTab = tabs.add("tab", undefined, "1 · Quelle & Analyse");
        sourceTab.orientation = "column";
        sourceTab.alignChildren = "fill";
        sourceTab.margins = 12;
        sourceTab.spacing = 9;

        addWorkflowLegend(sourceTab, [
            {label:"BLAU · Analyse / Quelle", color:UI_BLUE, tip:"Nicht-destruktive Erkennung der Parashah-Bereiche und der gespeicherten Bandquelle."},
            {label:"MAGENTA · Fallback", color:UI_MAGENTA, tip:"Ersatzwege, wenn Quelle oder Absatzformat nicht eindeutig verfügbar sind."}
        ]);

        var docPanel = sourceTab.add("panel", undefined, "Aktiver InDesign-Band");
        docPanel.orientation = "column";
        docPanel.alignChildren = "fill";
        docPanel.margins = 10;
        var docRow = docPanel.add("group");
        docRow.add("statictext", undefined, "Dokument:");
        var docInfo = docRow.add("edittext", undefined, "Kein Dokument erkannt", {readonly:true});
        docInfo.characters = 72;
        var refreshDocBtn = docRow.add("button", undefined, "Aktualisieren");

        var srcPanel = sourceTab.add("panel", undefined, "BILINGUAL-TXT · bevorzugte Titelquelle");
        srcPanel.orientation = "column";
        srcPanel.alignChildren = "fill";
        srcPanel.margins = 10;
        var srcRow = srcPanel.add("group");
        srcRow.add("statictext", undefined, "Banddatei:");
        var sourceEdit = srcRow.add("edittext", undefined, "");
        sourceEdit.characters = 68;
        var sourceFromDocBtn = srcRow.add("button", undefined, "Aus Dokumentlabel");
        var sourceChooseBtn = srcRow.add("button", undefined, "Auswählen …");
        var srcHelp = srcPanel.add("statictext", undefined,
            "Wenn die gespeicherte Datei nicht mehr am ursprünglichen Ort liegt, kann sie hier neu gewählt werden. Ohne TXT gilt der eingebaute Abschnittskatalog (Kurztitel aus der Pipeline).",
            {multiline:true});
        srcHelp.preferredSize.width = 930;

        var analyzePanel = sourceTab.add("panel", undefined, "Erkennung");
        analyzePanel.orientation = "row";
        analyzePanel.alignChildren = ["left", "center"];
        analyzePanel.margins = 10;
        var analyzeBtn = analyzePanel.add("button", undefined, "Band analysieren");
        var yearMode = analyzePanel.add("dropdownlist", undefined, [
            "Jahr: Auto (nur wenn sicher)",
            "Jahr: FIRST YEAR / שנה ראשונה",
            "Jahr: SECOND YEAR / שנה שנייה",
            "Jahr im Header nicht verwenden"
        ]);
        yearMode.selection = 0;
        var bodyOnlyCheck = analyzePanel.add("checkbox", undefined, "Nur AEL-Textseiten");
        bodyOnlyCheck.value = true;
        var pageRuleList = analyzePanel.add("dropdownlist", undefined, [
            "Seitenregel: Abschnitt am Seitenanfang",
            "Seitenregel: erste Überschrift der Seite",
            "Seitenregel: letzte Überschrift der Seite"
        ]);
        pageRuleList.selection = 0;
        pageRuleList.helpTip = "Welche Überschrift im Kolumnentitel steht: der Abschnitt, in dem die Seite beginnt (Standard; beginnt oben auf der Seite ein Abschnitt, gilt er), der erste oder der letzte auf der Seite beginnende Abschnitt.";
        bodyOnlyCheck.helpTip = "Header werden nur auf Seiten gesetzt, die AEL_HE_FRAME oder AEL_EN_FRAME enthalten. Das schützt nachträglich eingefügte Titel-/Impressumsseiten.";

        var analysisStatus = sourceTab.add("edittext", undefined,
            "Noch nicht analysiert.", {multiline:true, readonly:true, scrolling:true});
        analysisStatus.preferredSize = [940, 390];

        // -----------------------------------------------------------------
        // Tab 2: Design
        // -----------------------------------------------------------------
        var designTab = tabs.add("tab", undefined, "2 · Gestaltung");
        designTab.orientation = "column";
        designTab.alignChildren = "fill";
        designTab.margins = 12;
        designTab.spacing = 9;

        addWorkflowLegend(designTab, [
            {label:"GRÜN · Kolumnentitel setzen", color:UI_GREEN, tip:"Produktive Gestaltung der neuen Kolumnentitel."},
            {label:"ORANGE · Seitenzahl / Linie", color:UI_ORANGE, tip:"Bestehende Seitenzahlen werden nur im Kopfbereich repariert bzw. formatiert; der Fließtext bleibt unangetastet."}
        ]);

        var templatePanel = designTab.add("panel", undefined, "Textvorlage");
        templatePanel.orientation = "column";
        templatePanel.alignChildren = "fill";
        templatePanel.margins = 10;
        var templateRow = templatePanel.add("group");
        templateRow.add("statictext", undefined, "Vorlage:");
        var templateMode = templateRow.add("dropdownlist", undefined, [
            "Abschnitt (Parascha/Haftara) · empfohlen",
            "Gruppe (Buch der Tora)",
            "Benutzerdefiniert"
        ]);
        templateMode.selection = 0;
        var autoShortCheck = templateRow.add("checkbox", undefined, "Bei Platzmangel automatisch Kurztitel");
        autoShortCheck.value = true;

        var enTplRow = templatePanel.add("group");
        enTplRow.add("statictext", undefined, "Englisch:");
        var enTemplateEdit = enTplRow.add("edittext", undefined, "ADERET ELIYAHU · {ABSCHNITT}");
        enTemplateEdit.characters = 82;
        var heTplRow = templatePanel.add("group");
        heTplRow.add("statictext", undefined, "Hebräisch:");
        var heTemplateEdit = heTplRow.add("edittext", undefined, "אדרת אליהו · {ABSCHNITT_HE}");
        heTemplateEdit.characters = 82;
        var tokenHelp = templatePanel.add("statictext", undefined,
            "Platzhalter: {ABSCHNITT} · {ABSCHNITT_HE} = Abschnittsüberschrift der Seite (Parascha/Haftara, genau wie im Dokument; bei Platzmangel Kurztitel, kleinere Schrift, zuletzt Kürzung mit …) · {GRUPPE} · {GRUPPE_HE} = Buch der Tora.",
            {multiline:true});
        tokenHelp.preferredSize.width = 930;

        var typePanel = designTab.add("panel", undefined, "Typografie");
        typePanel.orientation = "column";
        typePanel.alignChildren = "fill";
        typePanel.margins = 10;

        var enTypeRow = typePanel.add("group");
        enTypeRow.add("statictext", undefined, "EN Font:");
        var enFontEdit = enTypeRow.add("edittext", undefined, "Cambria"); enFontEdit.characters = 16;
        enTypeRow.add("statictext", undefined, "Schnitt:");
        var enStyleEdit = enTypeRow.add("edittext", undefined, "Regular"); enStyleEdit.characters = 10;
        enTypeRow.add("statictext", undefined, "Größe:");
        var enSizeEdit = enTypeRow.add("edittext", undefined, "7.5"); enSizeEdit.characters = 5;
        enTypeRow.add("statictext", undefined, "pt · Laufweite:");
        var enTrackingEdit = enTypeRow.add("edittext", undefined, "35"); enTrackingEdit.characters = 5;
        enTypeRow.add("statictext", undefined, "· Minimum:");
        var enMinSizeEdit = enTypeRow.add("edittext", undefined, "6.5"); enMinSizeEdit.characters = 5;

        var heTypeRow = typePanel.add("group");
        heTypeRow.add("statictext", undefined, "HE Font:");
        var heFontEdit = heTypeRow.add("edittext", undefined, "Keter YG"); heFontEdit.characters = 16;
        heTypeRow.add("statictext", undefined, "Schnitt:");
        var heStyleEdit = heTypeRow.add("edittext", undefined, "Medium"); heStyleEdit.characters = 10;
        heTypeRow.add("statictext", undefined, "Größe:");
        var heSizeEdit = heTypeRow.add("edittext", undefined, "8"); heSizeEdit.characters = 5;
        heTypeRow.add("statictext", undefined, "pt · Laufweite:");
        var heTrackingEdit = heTypeRow.add("edittext", undefined, "0"); heTrackingEdit.characters = 5;
        heTypeRow.add("statictext", undefined, "· Minimum:");
        var heMinSizeEdit = heTypeRow.add("edittext", undefined, "7"); heMinSizeEdit.characters = 5;

        var startTypeRow = typePanel.add("group");
        var emphasizeStartCheck = startTypeRow.add("checkbox", undefined, "Abschnittstitel auf der Seite seines Beginns fett hervorheben");
        emphasizeStartCheck.value = false;
        emphasizeStartCheck.helpTip = "Der Kolumnentitel bleibt auf der Seite des Abschnittsbeginns sichtbar; nur der Titel wird stärker gesetzt.";
        startTypeRow.add("statictext", undefined, "EN-Schnitt:");
        var startEnStyleEdit = startTypeRow.add("edittext", undefined, "Bold"); startEnStyleEdit.characters = 10;
        startTypeRow.add("statictext", undefined, "HE-Schnitt:");
        var startHeStyleEdit = startTypeRow.add("edittext", undefined, "Bold"); startHeStyleEdit.characters = 10;
        startTypeRow.add("statictext", undefined, "(Fallback: Grundschnitt; wird im Ergebnis gemeldet)");

        var numTypeRow = typePanel.add("group");
        numTypeRow.add("statictext", undefined, "Seitenzahl:");
        var numFontEdit = numTypeRow.add("edittext", undefined, "Cambria"); numFontEdit.characters = 16;
        var numStyleEdit = numTypeRow.add("edittext", undefined, "Bold"); numStyleEdit.characters = 10;
        var numSizeEdit = numTypeRow.add("edittext", undefined, "8.5"); numSizeEdit.characters = 5;
        numTypeRow.add("statictext", undefined, "pt · Trennzeichen:");
        var separatorEdit = numTypeRow.add("edittext", undefined, "·"); separatorEdit.characters = 3;
        numTypeRow.add("statictext", undefined, "Header-Tonwert:");
        var tintEdit = numTypeRow.add("edittext", undefined, "85"); tintEdit.characters = 4;
        numTypeRow.add("statictext", undefined, "% Schwarz");

        var geoPanel = designTab.add("panel", undefined, "Position · A5");
        geoPanel.orientation = "row";
        geoPanel.alignChildren = ["left", "center"];
        geoPanel.margins = 10;
        geoPanel.add("statictext", undefined, "Rahmen oben:");
        var topEdit = geoPanel.add("edittext", undefined, String(DEFAULT_TOP_MM)); topEdit.characters = 6;
        geoPanel.add("statictext", undefined, "mm · unten:");
        var bottomEdit = geoPanel.add("edittext", undefined, String(DEFAULT_BOTTOM_MM)); bottomEdit.characters = 6;
        geoPanel.add("statictext", undefined, "mm · Abstand Zahl/Header: 3,5 mm · Headerbreite ≈ 97 mm");

        var rulePanel = designTab.add("panel", undefined, "Optionale feine Linie");
        rulePanel.orientation = "row";
        rulePanel.alignChildren = ["left", "center"];
        rulePanel.margins = 10;
        var ruleCheck = rulePanel.add("checkbox", undefined, "Vorhandene obere AEL-Linie als Headerlinie verwenden");
        ruleCheck.value = false;
        rulePanel.add("statictext", undefined, "Stärke:");
        var ruleWeightEdit = rulePanel.add("edittext", undefined, "0.25"); ruleWeightEdit.characters = 5;
        rulePanel.add("statictext", undefined, "pt · Y:");
        var ruleYEdit = rulePanel.add("edittext", undefined, String(DEFAULT_RULE_Y_MM)); ruleYEdit.characters = 6;
        rulePanel.add("statictext", undefined, "mm");

        // -----------------------------------------------------------------
        // Tab 3: fallback / exceptions
        // -----------------------------------------------------------------
        var fallbackTab = tabs.add("tab", undefined, "3 · Fallback & Ausnahmen");
        fallbackTab.orientation = "column";
        fallbackTab.alignChildren = "fill";
        fallbackTab.margins = 12;
        fallbackTab.spacing = 9;

        addWorkflowLegend(fallbackTab, [
            {label:"MAGENTA · Manuelle Fallbacks", color:UI_MAGENTA, tip:"Manuelle Parashah-Zuweisung für Seitenbereiche, wenn automatische Erkennung nicht genügt."},
            {label:"ORANGE · Ausnahmen", color:UI_ORANGE, tip:"Seiten, auf denen bewusst kein Kolumnentitel erscheinen soll."}
        ]);

        var hidePanel = fallbackTab.add("panel", undefined, "Automatische Ausblendung");
        hidePanel.orientation = "column";
        hidePanel.alignChildren = "left";
        hidePanel.margins = 10;
        var hideFirstCheck = hidePanel.add("checkbox", undefined, "Ausnahme: auf der Seite eines Abschnittsbeginns keinen Kolumnentitel setzen");
        hideFirstCheck.value = false;
        hideFirstCheck.helpTip = "Standard ab v1.0.3: Parashah-Startseiten behalten den Kolumnentitel. Diese Option nur aktivieren, wenn die frühere Ausblendregel ausdrücklich gewünscht ist.";
        var excludedRow = hidePanel.add("group");
        excludedRow.add("statictext", undefined, "Zusätzlich ohne Kolumnentitel · physische Dokumentseiten:");
        var excludedEdit = excludedRow.add("edittext", undefined, "");
        excludedEdit.characters = 38;
        excludedRow.add("statictext", undefined, "z. B. 1-8, 17, 22-24");

        var overridePanel = fallbackTab.add("panel", undefined, "Manueller Bereich (eigener Kolumnentitel)");
        overridePanel.orientation = "column";
        overridePanel.alignChildren = "fill";
        overridePanel.margins = 10;

        var ovRow1 = overridePanel.add("group");
        ovRow1.add("statictext", undefined, "Seiten:");
        var ovPagesEdit = ovRow1.add("edittext", undefined, ""); ovPagesEdit.characters = 15;
        ovRow1.add("statictext", undefined, "English:");
        var ovEnEdit = ovRow1.add("edittext", undefined, ""); ovEnEdit.characters = 24;
        ovRow1.add("statictext", undefined, "עברית:");
        var ovHeEdit = ovRow1.add("edittext", undefined, ""); ovHeEdit.characters = 24;

        var ovRow2 = overridePanel.add("group");
        ovRow2.add("statictext", undefined, "Jahr:");
        var ovYear = ovRow2.add("dropdownlist", undefined, ["Auto", "First Year", "Second Year", "kein Jahr"]);
        ovYear.selection = 0;
        var ovStartCheck = ovRow2.add("checkbox", undefined, "erste Bereichsseite = Abschnittsbeginn");
        ovStartCheck.value = true;
        var ovAddBtn = ovRow2.add("button", undefined, "Override hinzufügen");
        var ovRemoveBtn = ovRow2.add("button", undefined, "Markierten Override entfernen");
        var ovClearBtn = ovRow2.add("button", undefined, "Alle Overrides löschen");

        var overrideList = overridePanel.add("listbox", undefined, [], {
            multiselect:false,
            numberOfColumns:4,
            showHeaders:true,
            columnTitles:["Seiten", "English", "עברית", "Jahr"],
            columnWidths:[110, 220, 220, 110]
        });
        overrideList.preferredSize = [930, 240];

        var fallbackHelp = fallbackTab.add("statictext", undefined,
            "Ein Override überschreibt die automatische Erkennung nur im angegebenen Seitenbereich. Dadurch kann ein einzelner problematischer Abschnitt repariert werden, ohne den restlichen Band neu aufzubauen.",
            {multiline:true});
        fallbackHelp.preferredSize.width = 930;

        // -----------------------------------------------------------------
        // Tab 4: actions / validation
        // -----------------------------------------------------------------
        var actionTab = tabs.add("tab", undefined, "4 · Ausführen & Prüfen");
        actionTab.orientation = "column";
        actionTab.alignChildren = "fill";
        actionTab.margins = 12;
        actionTab.spacing = 9;

        addWorkflowLegend(actionTab, [
            {label:"GRÜN · Anwenden", color:UI_GREEN, tip:"Kolumnentitel erzeugen oder aktualisieren."},
            {label:"BLAU · Prüfen", color:UI_BLUE, tip:"Nicht-destruktive Kontrolle."},
            {label:"ORANGE · Sicherheit / Reparatur", color:UI_ORANGE, tip:"Backup, Entfernen und reine Seitenzahlreparatur."}
        ]);

        var safetyPanel = actionTab.add("panel", undefined, "Sicherheit");
        safetyPanel.orientation = "row";
        safetyPanel.margins = 10;
        var backupCheck = safetyPanel.add("checkbox", undefined, "Vor Änderungen INDD-Sicherung anlegen");
        backupCheck.value = true;
        var saveAfterCheck = safetyPanel.add("checkbox", undefined, "Dokument nach erfolgreichem Lauf speichern");
        saveAfterCheck.value = false;
        safetyPanel.add("statictext", undefined, "Jeder Lauf ist zusätzlich als ein Undo-Schritt angelegt, soweit InDesign dies unterstützt.");

        var applyPanel = actionTab.add("panel", undefined, "Produktiver Lauf");
        applyPanel.orientation = "row";
        applyPanel.margins = 10;
        var testSpreadBtn = applyPanel.add("button", undefined, "Aktuelle Doppelseite testen");
        var applyAllBtn = applyPanel.add("button", undefined, "Alle Kolumnentitel erstellen / aktualisieren");
        var validateBtn = applyPanel.add("button", undefined, "Kolumnentitel prüfen");

        var repairPanel = actionTab.add("panel", undefined, "Reparatur / Rückbau");
        repairPanel.orientation = "row";
        repairPanel.margins = 10;
        var numbersBtn = repairPanel.add("button", undefined, "Seitenzahlen außen reparieren");
        var removeBtn = repairPanel.add("button", undefined, "Nur Kolumnentitel entfernen");

        var actionStatus = actionTab.add("edittext", undefined,
            "Bereit.", {multiline:true, readonly:true, scrolling:true});
        actionStatus.preferredSize = [940, 390];

        // -----------------------------------------------------------------
        // Workflow colours and tips
        // -----------------------------------------------------------------
        styleWorkflowButton(refreshDocBtn, UI_BLUE, "Aktives Dokument und gespeicherte Bandquelle neu einlesen.");
        styleWorkflowButton(sourceFromDocBtn, UI_BLUE, "Den in AEL_BILINGUAL_SOURCE gespeicherten Pfad aus dem aktiven Band übernehmen.");
        styleWorkflowButton(sourceChooseBtn, UI_BLUE, "BILINGUAL.txt manuell wählen. Nützlich, wenn der Projektordner verschoben wurde.");
        styleWorkflowButton(analyzeBtn, UI_BLUE, "Parashah-Starts, Jahresangaben, Seitenbereiche und Fallbacks ermitteln. Es wird nichts verändert.");

        styleWorkflowButton(ovAddBtn, UI_MAGENTA, "Manuellen Seitenbereich als Parashah-Override hinzufügen.");
        styleWorkflowButton(ovRemoveBtn, UI_MAGENTA, "Nur den markierten manuellen Override entfernen.");
        styleWorkflowButton(ovClearBtn, UI_MAGENTA, "Alle manuellen Overrides aus dieser Sitzung löschen.");

        styleWorkflowButton(testSpreadBtn, UI_GREEN, "Nur die aktuell sichtbare Doppelseite mit den jetzigen Einstellungen setzen. Ideal zur optischen Kontrolle.");
        styleWorkflowButton(applyAllBtn, UI_GREEN, "Alle automatisch und manuell ermittelten Kolumnentitel im aktiven Band setzen bzw. aktualisieren.");
        styleWorkflowButton(validateBtn, UI_BLUE, "Erwartete und vorhandene Kolumnentitel sowie Seitenzahlen vergleichen. Es wird nichts verändert.");
        styleWorkflowButton(numbersBtn, UI_ORANGE, "Nur die äußeren Seitenzahlen auf den AEL-Textseiten reparieren/formatieren; keine Kolumnentitel erzeugen.");
        styleWorkflowButton(removeBtn, UI_ORANGE, "Alle vom Header-Manager erzeugten Kolumnentitel entfernen. Seitenzahlen bleiben bestehen.");

        // -----------------------------------------------------------------
        // UI event helpers
        // -----------------------------------------------------------------
        function activeDocOrThrow() {
            if (!app.documents.length) throw new Error("Kein InDesign-Dokument geöffnet.");
            return app.activeDocument;
        }

        function updateDocDisplay() {
            try {
                if (!app.documents.length) {
                    docInfo.text = "Kein Dokument geöffnet";
                    return;
                }
                var d = app.activeDocument;
                docInfo.text = d.name + " · " + d.pages.length + " Seiten · Band " + (d.extractLabel(DOC_VOLUME_LABEL) || "?");
                var p = d.extractLabel(DOC_SOURCE_LABEL);
                if (p && !sourceEdit.text) sourceEdit.text = p;
            } catch (e) {
                docInfo.text = "Dokument konnte nicht gelesen werden: " + errorText(e);
            }
        }

        function applyTemplatePreset() {
            var idx = templateMode.selection ? templateMode.selection.index : 0;
            if (idx === 0) {
                enTemplateEdit.text = "ADERET ELIYAHU · {ABSCHNITT}";
                heTemplateEdit.text = "אדרת אליהו · {ABSCHNITT_HE}";
            } else if (idx === 1) {
                enTemplateEdit.text = "ADERET ELIYAHU · {GRUPPE}";
                heTemplateEdit.text = "אדרת אליהו · {GRUPPE_HE}";
            }
        }

        function refreshOverrideList() {
            overrideList.removeAll();
            var i, ov, item;
            for (i = 0; i < state.overrides.length; i++) {
                ov = state.overrides[i];
                item = overrideList.add("item", ov.rangeText);
                item.subItems[0].text = ov.enTitle;
                item.subItems[1].text = ov.heTitle;
                item.subItems[2].text = ov.year === 1 ? "First" : (ov.year === 2 ? "Second" : (ov.year === 0 ? "kein" : "Auto"));
            }
        }

        function collectConfig() {
            var cfg = {};
            cfg.yearMode = yearMode.selection ? yearMode.selection.index : 0;
            cfg.bodyOnly = bodyOnlyCheck.value;
            cfg.pageRule = pageRuleList.selection ? pageRuleList.selection.index : 0;
            cfg.templateMode = templateMode.selection ? templateMode.selection.index : 0;
            cfg.enTemplate = String(enTemplateEdit.text || "");
            cfg.heTemplate = String(heTemplateEdit.text || "");
            cfg.shortEnTemplate = "ADERET ELIYAHU · {PARASHAH}";
            cfg.shortHeTemplate = "אדרת אליהו · {PARASHAH_HE}";
            cfg.autoShort = autoShortCheck.value;
            cfg.enFont = String(enFontEdit.text || "Cambria");
            cfg.enStyle = String(enStyleEdit.text || "Regular");
            cfg.enSize = positiveNumber(enSizeEdit.text, 7.5);
            cfg.enTracking = numberValue(enTrackingEdit.text, 35);
            cfg.enMinSize = positiveNumber(enMinSizeEdit.text, 6.5);
            cfg.heFont = String(heFontEdit.text || "Keter YG");
            cfg.heStyle = String(heStyleEdit.text || "Medium");
            cfg.heSize = positiveNumber(heSizeEdit.text, 8);
            cfg.heTracking = numberValue(heTrackingEdit.text, 0);
            cfg.heMinSize = positiveNumber(heMinSizeEdit.text, 7);
            cfg.emphasizeStart = emphasizeStartCheck.value;
            cfg.startEnStyle = String(startEnStyleEdit.text || "Bold");
            cfg.startHeStyle = String(startHeStyleEdit.text || "Bold");
            cfg.numFont = String(numFontEdit.text || "Cambria");
            cfg.numStyle = String(numStyleEdit.text || "Bold");
            cfg.numSize = positiveNumber(numSizeEdit.text, 8.5);
            cfg.separator = String(separatorEdit.text || "·");
            cfg.tint = clamp(numberValue(tintEdit.text, 85), 1, 100);
            cfg.topMm = positiveNumber(topEdit.text, DEFAULT_TOP_MM);
            cfg.bottomMm = positiveNumber(bottomEdit.text, DEFAULT_BOTTOM_MM);
            if (cfg.bottomMm <= cfg.topMm) throw new Error("Der untere Header-Rand muss unterhalb des oberen liegen.");
            cfg.ruleEnabled = ruleCheck.value;
            cfg.ruleWeight = positiveNumber(ruleWeightEdit.text, 0.25);
            cfg.ruleY = positiveNumber(ruleYEdit.text, DEFAULT_RULE_Y_MM);
            cfg.hideFirst = hideFirstCheck.value;
            cfg.excludedText = String(excludedEdit.text || "");
            cfg.backup = backupCheck.value;
            cfg.saveAfter = saveAfterCheck.value;
            cfg.overrides = state.overrides.slice(0);
            cfg.sourceFile = sourceEdit.text ? new File(sourceEdit.text) : null;
            return cfg;
        }

        refreshDocBtn.onClick = function () {
            try {
                updateDocDisplay();
                var d = activeDocOrThrow();
                var p = d.extractLabel(DOC_SOURCE_LABEL);
                if (p) sourceEdit.text = p;
            } catch (e) { alert(errorText(e), APP_NAME); }
        };

        sourceFromDocBtn.onClick = function () {
            try {
                var d = activeDocOrThrow();
                var p = d.extractLabel(DOC_SOURCE_LABEL);
                if (!p) throw new Error("Im aktiven Dokument ist kein " + DOC_SOURCE_LABEL + " gespeichert.");
                sourceEdit.text = p;
            } catch (e) { alert(errorText(e), APP_NAME); }
        };

        sourceChooseBtn.onClick = function () {
            var f = File.openDialog("Aderet-Eliyahu BILINGUAL.txt wählen", "Text:*.txt");
            if (f) sourceEdit.text = f.fsName;
        };

        analyzeBtn.onClick = function () {
            try {
                var d = activeDocOrThrow();
                var cfg = collectConfig();
                var a = analyzeDocument(d, cfg);
                state.lastAnalysis = a;
                analysisStatus.text = formatAnalysisReport(d, a, cfg);
            } catch (e) {
                analysisStatus.text = "ANALYSEFEHLER\r\n\r\n" + errorText(e);
                alert("Analyse fehlgeschlagen:\n\n" + errorText(e), APP_NAME);
            }
        };

        templateMode.onChange = function () {
            if (templateMode.selection && templateMode.selection.index < 2) applyTemplatePreset();
        };

        enTemplateEdit.onChanging = function () {
            if (templateMode.selection && templateMode.selection.index !== 2) templateMode.selection = 2;
        };
        heTemplateEdit.onChanging = function () {
            if (templateMode.selection && templateMode.selection.index !== 2) templateMode.selection = 2;
        };

        ovAddBtn.onClick = function () {
            try {
                var d = activeDocOrThrow();
                var rangeText = trim(ovPagesEdit.text);
                if (!rangeText) throw new Error("Bitte einen Seitenbereich angeben.");
                var flags = parsePhysicalPageRange(rangeText, d.pages.length);
                if (!countTrue(flags)) throw new Error("Der Seitenbereich enthält keine gültige physische Dokumentseite.");
                var enT = trim(ovEnEdit.text), heT = trim(ovHeEdit.text);
                if (!enT || !heT) throw new Error("Für einen manuellen Override werden englischer und hebräischer Titel benötigt.");
                var yi = ovYear.selection ? ovYear.selection.index : 0;
                var y = yi === 1 ? 1 : (yi === 2 ? 2 : (yi === 3 ? 0 : null));
                state.overrides.push({
                    rangeText:rangeText,
                    flags:flags,
                    enTitle:enT,
                    heTitle:heT,
                    year:y,
                    newStart:ovStartCheck.value
                });
                refreshOverrideList();
                ovPagesEdit.text = ""; ovEnEdit.text = ""; ovHeEdit.text = "";
            } catch (e) { alert("Override konnte nicht hinzugefügt werden:\n\n" + errorText(e), APP_NAME); }
        };

        ovRemoveBtn.onClick = function () {
            if (!overrideList.selection) return;
            var idx = overrideList.selection.index;
            if (idx === undefined || idx === null || idx < 0) return;
            state.overrides.splice(idx, 1);
            refreshOverrideList();
        };

        ovClearBtn.onClick = function () {
            state.overrides = [];
            refreshOverrideList();
        };

        testSpreadBtn.onClick = function () {
            try {
                var d = activeDocOrThrow(), cfg = collectConfig(), pages = activeSpreadPageIndexes(d);
                var result = runUndoable("AEL Kolumnentitel · Test-Doppelseite", function () {
                    return applyRunningHeaders(d, cfg, pages, "test");
                });
                actionStatus.text = result;
                updateDocDisplay();
            } catch (e) { alert("Testlauf fehlgeschlagen:\n\n" + errorText(e), APP_NAME); }
        };

        applyAllBtn.onClick = function () {
            try {
                var d = activeDocOrThrow(), cfg = collectConfig();
                var result = runUndoable("AEL Kolumnentitel · Alle Seiten", function () {
                    return applyRunningHeaders(d, cfg, null, "all");
                });
                actionStatus.text = result;
                updateDocDisplay();
            } catch (e) { alert("Kolumnentitel konnten nicht erstellt werden:\n\n" + errorText(e), APP_NAME); }
        };

        validateBtn.onClick = function () {
            try {
                var d = activeDocOrThrow(), cfg = collectConfig();
                actionStatus.text = validateRunningHeaders(d, cfg);
            } catch (e) { alert("Prüfung fehlgeschlagen:\n\n" + errorText(e), APP_NAME); }
        };

        numbersBtn.onClick = function () {
            try {
                var d = activeDocOrThrow(), cfg = collectConfig();
                var result = runUndoable("AEL Seitenzahlen reparieren", function () {
                    return repairPageNumbersOnly(d, cfg);
                });
                actionStatus.text = result;
            } catch (e) { alert("Seitenzahlen konnten nicht repariert werden:\n\n" + errorText(e), APP_NAME); }
        };

        removeBtn.onClick = function () {
            try {
                var d = activeDocOrThrow(), cfg = collectConfig();
                var result = runUndoable("AEL Kolumnentitel entfernen", function () {
                    return removeRunningHeaders(d, cfg);
                });
                actionStatus.text = result;
            } catch (e) { alert("Kolumnentitel konnten nicht entfernt werden:\n\n" + errorText(e), APP_NAME); }
        };

        w.onClose = function () {
            try { $.global.__AEL_RUNNING_HEADER_MANAGER_V103__ = null; } catch (_) {}
        };

        updateDocDisplay();
        try {
            if (app.documents.length) {
                var initialPath = app.activeDocument.extractLabel(DOC_SOURCE_LABEL);
                if (initialPath) sourceEdit.text = initialPath;
            }
        } catch (_) {}

        w.center();
        w.show();
    }

    // =====================================================================
    // Analysis
    // =====================================================================

    function analyzeDocument(doc, cfg) {
        // Aderet Eliyahu (wie Rav Pe’alim / Leshon Chakhamim v1.0.1): Ueberschriften je Sprache aus dem eigenen Textfluss
        var sourceEntries = [], sourceUsed = false, sourceWarning = "", aliases = 0, i;
        for (i = 0; i < SECTIONS.length; i++) SECTIONS[i].enAlias = [];
        if (cfg.sourceFile && cfg.sourceFile.exists) {
            try {
                sourceEntries = parseSourceSections(readUTF8(cfg.sourceFile));
                sourceUsed = sourceEntries.length > 0;
                aliases = registerSourceAliases(sourceEntries);
                state.sourceFile = cfg.sourceFile;
            } catch (e) {
                sourceWarning = "BILINGUAL-TXT konnte nicht ausgewertet werden: " + errorText(e);
            }
        } else if (cfg.sourceFile && cfg.sourceFile.fsName) {
            sourceWarning = "Gespeicherte BILINGUAL-TXT nicht gefunden: " + cfg.sourceFile.fsName;
        }

        var heHeadings = collectHeadingParagraphs(doc, STYLE_HE_HEAD, FRAME_HE_LABEL, true, false);
        var enHeadings = collectHeadingParagraphs(doc, STYLE_EN_HEAD, FRAME_EN_LABEL, false, false);
        var heStarts = buildSectionStarts(heHeadings, true);
        var enStarts = buildSectionStarts(enHeadings, false);
        var fallbackLang = "";
        if (!enStarts.length && heStarts.length) { enStarts = mirrorStarts(heStarts); fallbackLang = "en"; }
        else if (!heStarts.length && enStarts.length) { heStarts = mirrorStarts(enStarts); fallbackLang = "he"; }

        var pageMap = buildPageMap(doc, heStarts, enStarts, cfg);
        applyManualOverrides(pageMap, doc, cfg);
        applyExcludedPages(pageMap, doc, cfg);

        var unmatched = [];
        for (i = 0; i < heStarts.length; i++) if (!heStarts[i].matched) unmatched.push("HE S. " + heStarts[i].pageName + ": " + heStarts[i].title);
        for (i = 0; i < enStarts.length; i++) if (!enStarts[i].matched) unmatched.push("EN S. " + enStarts[i].pageName + ": " + enStarts[i].title);

        return {
            sourceEntries:sourceEntries,
            sourceUsed:sourceUsed,
            sourceWarning:sourceWarning,
            sourceAliases:aliases,
            heHeadings:heHeadings,
            enHeadings:enHeadings,
            heStarts:heStarts,
            enStarts:enStarts,
            starts:heStarts.length ? heStarts : enStarts,
            pageMap:pageMap,
            usedEnglishFallback:fallbackLang === "he",
            fallbackLang:fallbackLang,
            unmatched:unmatched,
            unresolvedYears:0
        };
    }

    function collectHeadingParagraphs(doc, styleName, frameLabel, isHebrew, allowHeuristic) {
        // Aderet Eliyahu (wie Rav Pe’alim / Leshon Chakhamim v1.0.1): nur Absaetze mit dem Ueberschriften-Format des Buchmanagers;
        // Text genau wie im Dokument, dazu Seite und ob die Ueberschrift oben im Rahmen steht.
        var stories = collectStoriesByFrameLabel(doc, frameLabel);
        var out = [], i, j, story, paras, p, txt, styleOk, pageInfo, sid;
        for (i = 0; i < stories.length; i++) {
            story = stories[i];
            try { sid = String(story.id); } catch (_) { sid = String(i); }
            paras = story.paragraphs;
            for (j = 0; j < paras.length; j++) {
                p = paras[j];
                styleOk = false;
                try { styleOk = p.appliedParagraphStyle && p.appliedParagraphStyle.isValid && p.appliedParagraphStyle.name === styleName; } catch (_) {}
                if (!styleOk) continue;
                txt = cleanHeadingText(p.contents);
                if (!txt) continue;
                pageInfo = paragraphPageInfo(p);
                if (!pageInfo) continue;
                out.push({text:txt, pageIndex:pageInfo.index, pageName:pageInfo.name, textIndex:safeTextIndex(p),
                          storyId:sid, atTop:paragraphAtFrameTop(p), yearMarker:null, source:"style"});
            }
        }
        return dedupeHeadings(out);
    }

    function collectStoriesByFrameLabel(doc, label) {
        var out = [], seen = {}, i, j, page, tf, story, id;
        for (i = 0; i < doc.pages.length; i++) {
            page = doc.pages[i];
            for (j = 0; j < page.textFrames.length; j++) {
                tf = page.textFrames[j];
                if (tf.label !== label) continue;
                try { story = tf.parentStory; } catch (_) { story = null; }
                if (!story || !story.isValid) continue;
                try { id = String(story.id); } catch (__){ id = "story_" + i + "_" + j; }
                if (!seen[id]) { seen[id] = true; out.push(story); }
            }
        }
        return out;
    }

    function paragraphPageInfo(p) {
        try {
            var ip = p.insertionPoints[0];
            var frames = ip.parentTextFrames;
            if (!frames || !frames.length) return null;
            var page = frames[0].parentPage;
            if (!page || !page.isValid) return null;
            return {index:page.documentOffset, name:page.name};
        } catch (_) { return null; }
    }

    function safeTextIndex(p) {
        try { return p.insertionPoints[0].index; } catch (_) { return 0; }
    }

    function looksLikeHeadingParagraph(p) {
        try {
            var ps = Number(p.pointSize);
            if (!isNaN(ps) && ps >= 12) return true;
        } catch (_) {}
        try {
            if (p.justification === Justification.CENTER_ALIGN) return true;
        } catch (_) {}
        return false;
    }

    function dedupeHeadings(a) {
        // gleichlautende Ueberschriften bleiben erhalten; doppelt nur derselbe Absatz
        a.sort(function(x,y){ if (x.pageIndex !== y.pageIndex) return x.pageIndex-y.pageIndex; return x.textIndex-y.textIndex; });
        var out=[], seen={}, i, k;
        for(i=0;i<a.length;i++){
            k=(a[i].storyId||"")+"|"+a[i].textIndex;
            if(!seen[k]){seen[k]=true;out.push(a[i]);}
        }
        return out;
    }

    function parseSourceParashot(file) {
        var raw = readUTF8(file);
        var re = /<section>\s*<he_title>([\s\S]*?)<\/he_title>\s*<en_title>([\s\S]*?)<\/en_title>\s*<\/section>/ig;
        var m, out=[], currentYear=null, he, en, y, par, projectEn, index=0;
        while ((m = re.exec(raw)) !== null) {
            he = cleanHeadingText(restoreCdata(xmlUnescape(m[1])));
            en = cleanHeadingText(restoreCdata(xmlUnescape(m[2])));
            y = detectYearMarker(he + " " + en);
            if (y) currentYear = y;
            par = findParashahByHebrewTitle(he);
            if (!par && en) par = findParashahByEnglishTitle(en);
            if (!par) continue;
            projectEn = extractProjectEnglishTitle(en, par.en);
            out.push({
                index:index++,
                heRaw:he,
                enRaw:en,
                parashaHe:par.he,
                parashaEn:projectEn,
                year:currentYear,
                key:par.key
            });
        }
        return out;
    }

    function buildParashahStartsFromHebrew(headings, sourceEntries) {
        var starts=[], sourceCursor=0, currentYear=null, i, h, par, match;
        for (i = 0; i < headings.length; i++) {
            h = headings[i];
            if (h.yearMarker) currentYear = h.yearMarker;
            par = findParashahByHebrewTitle(h.text);
            if (!par) continue;
            match = findSequentialSourceMatch(sourceEntries, sourceCursor, par.key, h.text, true);
            if (match) {
                sourceCursor = match.index + 1;
                if (match.entry.year) currentYear = match.entry.year;
            }
            starts.push({
                pageIndex:h.pageIndex,
                pageName:h.pageName,
                textIndex:h.textIndex,
                parashaHe:match ? match.entry.parashaHe : par.he,
                parashaEn:match ? match.entry.parashaEn : par.en,
                year:match && match.entry.year ? match.entry.year : currentYear,
                detection:match ? "HE style + BILINGUAL" : (h.source === "heuristic" ? "HE heuristic + catalogue" : "HE style + catalogue")
            });
        }
        return starts;
    }

    function buildParashahStartsFromEnglish(headings, sourceEntries) {
        var starts=[], sourceCursor=0, currentYear=null, i, h, par, match;
        for (i = 0; i < headings.length; i++) {
            h = headings[i];
            if (h.yearMarker) currentYear = h.yearMarker;
            par = findParashahByEnglishTitle(h.text);
            if (!par) continue;
            match = findSequentialSourceMatch(sourceEntries, sourceCursor, par.key, h.text, false);
            if (match) {
                sourceCursor = match.index + 1;
                if (match.entry.year) currentYear = match.entry.year;
            }
            starts.push({
                pageIndex:h.pageIndex,
                pageName:h.pageName,
                textIndex:h.textIndex,
                parashaHe:match ? match.entry.parashaHe : par.he,
                parashaEn:match ? match.entry.parashaEn : par.en,
                year:match && match.entry.year ? match.entry.year : currentYear,
                detection:"EN fallback"
            });
        }
        return starts;
    }

    function findSequentialSourceMatch(entries, cursor, key, rawTitle, isHebrew) {
        if (!entries || !entries.length) return null;
        var i, e, normalizedRaw = normalizeTitle(rawTitle);
        for (i = cursor; i < entries.length; i++) {
            e = entries[i];
            if (e.key !== key) continue;
            if (isHebrew && normalizeTitle(e.heRaw) === normalizedRaw) return {index:i, entry:e};
            if (!isHebrew && normalizeTitle(e.enRaw) === normalizedRaw) return {index:i, entry:e};
        }
        for (i = cursor; i < entries.length; i++) {
            e = entries[i]; if (e.key === key) return {index:i, entry:e};
        }
        for (i = 0; i < cursor && i < entries.length; i++) {
            e = entries[i]; if (e.key === key) return {index:i, entry:e};
        }
        return null;
    }

    function collapseSamePageStarts(starts) {
        if (!starts.length) return starts;
        var out=[], i, last;
        for(i=0;i<starts.length;i++){
            last=out.length?out[out.length-1]:null;
            if(last && last.pageIndex===starts[i].pageIndex){
                // Keep the last heading on the page: if two short sections share
                // one page, the next page belongs to the later Parashah.
                out[out.length-1]=starts[i];
            }else out.push(starts[i]);
        }
        return out;
    }

    function applyGlobalYearFallback(starts, mode) {
        var forced = mode === 1 ? 1 : (mode === 2 ? 2 : null);
        var remove = mode === 3;
        var i;
        for (i = 0; i < starts.length; i++) {
            if (remove) starts[i].year = 0;
            else if (forced) starts[i].year = forced;
        }
    }

    function buildPageMap(doc, heStarts, enStarts, cfg) {
        var map = [], i, he, en, rule = cfg.pageRule || 0;
        for (i = 0; i < doc.pages.length; i++) {
            he = sectionForPage(heStarts, i, rule);
            en = sectionForPage(enStarts, i, rule);
            if (!he && !en) { map.push(null); continue; }
            map.push({
                heTitle:he ? he.s.title : "", heShort:he ? he.s.kurzTitel : "", heGroup:he ? he.s.groupHe : "",
                enTitle:en ? en.s.title : "", enShort:en ? en.s.kurzTitel : "", enGroup:en ? en.s.groupEn : "",
                startPageHe:he ? he.start : false, startPageEn:en ? en.start : false,
                startPage:!!((he && he.start) || (en && en.start)),
                year:null,
                source:(he ? he.s.detection : "") + (en ? (he ? " / " : "") + en.s.detection : ""),
                visible:true
            });
        }
        if (cfg.bodyOnly) {
            for (i = 0; i < doc.pages.length; i++) if (map[i] && !isBihBodyPage(doc.pages[i])) map[i].visible = false;
        }
        if (cfg.hideFirst) {
            for (i = 0; i < doc.pages.length; i++) {
                if (map[i] && (isLeftPage(doc.pages[i]) ? map[i].startPageEn : map[i].startPageHe)) map[i].visible = false;
            }
        }
        return map;
    }

    function applyManualOverrides(map, doc, cfg) {
        var i,j,ov,year,first=-1;
        for(i=0;i<cfg.overrides.length;i++){
            ov=cfg.overrides[i];first=-1;
            // Re-parse against current page count so an override survives page-count changes.
            var flags=parsePhysicalPageRange(ov.rangeText,doc.pages.length);
            for(j=0;j<doc.pages.length;j++){
                if(!flags[j])continue;
                if(first<0)first=j;
                year=ov.year;
                if(year===null || year===undefined){
                    year=(map[j] && map[j].year!==undefined)?map[j].year:null;
                    if((year===null || year===undefined) && cfg.yearMode===1)year=1;
                    if((year===null || year===undefined) && cfg.yearMode===2)year=2;
                    if(cfg.yearMode===3)year=0;
                }
                map[j]={
                    enTitle:ov.enTitle,
                    heTitle:ov.heTitle,
                    year:year,
                    startPage:false,
                    source:"manual override",
                    visible:true
                };
                if(cfg.bodyOnly && !isBihBodyPage(doc.pages[j]))map[j].visible=false;
            }
            if(first>=0 && ov.newStart){
                map[first].startPage=true;
                if(cfg.hideFirst)map[first].visible=false;
            }
        }
    }

    function applyExcludedPages(map, doc, cfg) {
        var flags=parsePhysicalPageRange(cfg.excludedText,doc.pages.length),i;
        for(i=0;i<doc.pages.length;i++)if(flags[i]){
            if(!map[i])map[i]={enTitle:"",heTitle:"",year:null,startPage:false,source:"excluded",visible:false};
            else map[i].visible=false;
        }
    }

    function isBihBodyPage(page) {
        var i, tf;
        try {
            for(i=0;i<page.textFrames.length;i++){
                tf=page.textFrames[i];
                if(tf.label===FRAME_HE_LABEL || tf.label===FRAME_EN_LABEL)return true;
            }
        } catch (_) {}
        return false;
    }

    // =====================================================================
    // Apply / format
    // =====================================================================

    function applyRunningHeaders(doc, cfg, pageIndexes, mode) {
        requireHeaderFonts(cfg);
        var a = analyzeDocument(doc, cfg);
        state.lastAnalysis = a;
        var backup = null;
        if (cfg.backup) backup = createInDesignBackup(doc, mode === "test" ? "header_test" : "headers");
        var layer = ensureHeaderLayer(doc);
        var selected = pageIndexLookup(pageIndexes, doc.pages.length);
        var allPages = pageIndexes === null || pageIndexes === undefined;
        var changed=0,hidden=0,created=0,updated=0,shortFallbacks=0,shrunk=0,truncated=[],rules=0,startEmphasis=0,emphasisFallbacks=0,noHeaderPages=[],notFitted=[],pageErrors=[],i,page,info,headerResult;

        for(i=0;i<doc.pages.length;i++){
            if(!allPages && !selected[i])continue;
            page=doc.pages[i];info=a.pageMap[i];

            if(!info || !info.visible || !headerTitle(info,isLeftPage(page)?"en":"he",false)){
                if(removeHeaderFramesFromPage(page)>0)changed++;
                if(isBihBodyPage(page)) setPageNumberFrame(doc,page,cfg,false,layer);
                hidden++;
                noHeaderPages.push(displayPageNumber(page,i));
                if(cfg.ruleEnabled && isBihBodyPage(page)){normalizeHeaderRule(doc,page,cfg,layer);rules++;}
                continue;
            }

            try{
                setPageNumberFrame(doc,page,cfg,true,layer);
                headerResult=setHeaderForPage(doc,page,info,cfg,layer);
            }catch(ePage){
                // eine Seite mit Problem haelt den Lauf nicht an; sie steht im Bericht
                pageErrors.push("S. "+displayPageNumber(page,i)+": "+errorText(ePage));
                continue;
            }
            if(headerResult.failed){
                notFitted.push("S. "+displayPageNumber(page,i)+" („"+headerTitle(info,isLeftPage(page)?"en":"he",false)+"“): "+headerResult.failed);
                try{setPageNumberFrame(doc,page,cfg,false,layer);}catch(_){}
            }
            if(headerResult.created)created++;else updated++;
            if(headerResult.usedShort)shortFallbacks++;
            if(headerResult.shrunk)shrunk++;
            if(headerResult.truncated)truncated.push(displayPageNumber(page,i));
            if(headerResult.startEmphasis)startEmphasis++;
            if(headerResult.emphasisFallback)emphasisFallbacks++;
            if(cfg.ruleEnabled){normalizeHeaderRule(doc,page,cfg,layer);rules++;}
            changed++;
        }

        if(cfg.saveAfter)doc.save();
        var report = [], probleme = notFitted.length + pageErrors.length, j;
        if(probleme){
            report.push((mode === "test" ? "TESTLAUF" : "KOLUMNENTITEL AKTUALISIERT")+" · "+probleme+" SEITE(N) PRÜFEN (siehe unten)");
        }else{
            report.push(mode === "test" ? "TEST AUF AKTUELLER DOPPELSEITE ERFOLGREICH" : "KOLUMNENTITEL ERFOLGREICH AKTUALISIERT");
        }
        report.push("Dokument: "+doc.name);
        report.push("Abschnittsüberschriften erkannt: HE "+a.heStarts.length+" · EN "+a.enStarts.length+
                    (a.fallbackLang?" · "+(a.fallbackLang==="en"?"EN":"HE")+" aus der anderen Sprache übernommen":"")+
                    " · Seitenregel: "+pageRuleLabel(cfg.pageRule));
        report.push("Header erstellt: "+created+" · aktualisiert: "+updated+" · ausgeblendet/ohne Header: "+hidden);
        report.push("Seiten ohne Kolumnentitel: "+formatPageLabelList(noHeaderPages));
        report.push("Kurztitel verwendet: "+shortFallbacks+" · automatisch verkleinert: "+shrunk+" · mit „…“ gekürzt: "+truncated.length+
                    (truncated.length?" (S. "+formatPageLabelList(truncated)+")":""));
        if(a.unmatched.length)report.push("Überschriften ohne Katalogeintrag (Titel wie im Dokument, kein Kurztitel): "+a.unmatched.length);
        if(cfg.emphasizeStart) report.push("Seiten mit fett gesetztem Abschnittsbeginn: "+startEmphasis+(emphasisFallbacks?" · Schrift-Fallbacks: "+emphasisFallbacks:""));
        if(cfg.ruleEnabled)report.push("Headerlinien geprüft/gesetzt: "+rules+" · "+cfg.ruleWeight+" pt");
        if(a.sourceWarning)report.push("WARNUNG Quelle: "+a.sourceWarning);
        if(notFitted.length){
            report.push("OHNE KOLUMNENTITEL – passt in keiner Fassung in eine Zeile, Kopfrahmen entfernt (kein Übersatz): "+notFitted.length);
            for(j=0;j<notFitted.length&&j<12;j++)report.push("  "+notFitted[j]);
            if(notFitted.length>12)report.push("  … und "+(notFitted.length-12)+" weitere");
        }
        if(pageErrors.length){
            report.push("FEHLER auf einzelnen Seiten (übersprungen): "+pageErrors.length);
            for(j=0;j<pageErrors.length&&j<12;j++)report.push("  "+pageErrors[j]);
            if(pageErrors.length>12)report.push("  … und "+(pageErrors.length-12)+" weitere");
        }
        if(backup)report.push("INDD-Sicherung: "+backup.fsName);
        report.push("Fließtext-Rahmen wurden nicht verändert.");
        var txt=report.join("\r\n");
        try{doc.insertLabel(DOC_LAST_REPORT_LABEL,txt);}catch(_){}
        return txt;
    }

    function setHeaderForPage(doc, page, info, cfg, layer) {
        // v1.0.4 einfach und sicher: alter Kopfrahmen wird geloescht (samt verstecktem Uebersatz,
        // der sonst als doppelte, groessere Woerter wieder auftauchte), ein frischer Rahmen angelegt,
        // dann gilt die erste Fassung, die in EINE Zeile passt:
        //   voller Titel -> Kurztitel -> kleinere Schrift bis Minimum -> wortweise mit "…" ->
        //   nur Werktitel. Passt nichts, bleibt die Seite ohne Kopfrahmen (nie Uebersatz).
        var isLeft = isLeftPage(page);
        var created = labeledFrames(page, HEADER_FRAME_LABEL).length === 0;
        removeHeaderFramesFromPage(page);
        var tf = getOrCreateSingleLabeledTextFrame(page, HEADER_FRAME_LABEL, layer);
        tf.geometricBounds = headerBounds(page, cfg.topMm, cfg.bottomMm);
        setFrameInsets(tf,0);
        try{tf.textFramePreferences.ignoreWrap=true;}catch(_){}
        try{tf.textFramePreferences.verticalJustification=VerticalJustification.CENTER_ALIGN;}catch(_){}
        try{tf.itemLayer=layer;}catch(_){}

        var lang = isLeft ? "en" : "he";
        var full = headerTitle(info, lang, false), kurz = headerTitle(info, lang, true);
        var size = lang === "en" ? cfg.enSize : cfg.heSize;
        var minSize = lang === "en" ? cfg.enMinSize : cfg.heMinSize;
        var langStart = lang === "en" ? info.startPageEn : info.startPageHe;
        if (langStart === undefined) langStart = info.startPage;
        var group = lang === "en" ? (info.enGroup || "") : (info.heGroup || "");
        var showsSection = templateShowsSection(cfg, lang);
        var shown = (cfg.autoShort && showsSection && kurz && kurz !== full) ? kurz : full;
        var emph = null, ok = false, usedShort = false, shrunk = false, truncated = false, failed = "";
        var sz = size, words, keep;

        function versuche(title, pt) {
            var r = renderHeaderText(info, cfg, lang, false, title);
            var needle = showsSection ? title : group;
            emph = formatHeaderTextFrame(doc, tf, r.text, cfg, lang, pt,
                {startPage:!!langStart, enTitle:lang === "en" ? needle : "", heTitle:lang === "he" ? needle : ""});
            return !headerNeedsFallback(tf);
        }

        ok = versuche(full, size);
        if (!ok && shown !== full) { ok = versuche(shown, size); usedShort = ok; }
        while (!ok && sz - 0.25 >= minSize - 0.001) {
            sz -= 0.25;
            ok = versuche(shown, sz);
            if (ok) { shrunk = true; usedShort = shown !== full; }
        }
        if (!ok && showsSection) {
            words = trim(shown).split(/\s+/);
            for (keep = words.length - 1; !ok && keep >= 1; keep--) {
                ok = versuche(shortenWords(shown, keep), minSize);
                if (ok) { truncated = true; shrunk = minSize < size; usedShort = shown !== full; }
            }
            if (!ok) { ok = versuche("", minSize); if (ok) truncated = true; }
        }
        if (!ok) {
            failed = headerDiagnosis(tf) || "Kopfrahmen läuft über";
            try { tf.remove(); } catch (_) {}
        }
        return {created:created,usedShort:usedShort,shrunk:shrunk,truncated:truncated,failed:failed,
                startEmphasis:!!(emph&&emph.applied),emphasisFallback:!!(emph&&emph.fallback)};
    }

    function renderHeaderText(info, cfg, lang, forceShort, title) {
        // {ABSCHNITT}/{PARASHAH} = englische, {ABSCHNITT_HE}/{PARASHAH_HE} = hebraeische Abschnittsueberschrift,
        // {GRUPPE}/{GRUPPE_HE} = Gruppe (Abteilung · Teil); title ersetzt den Titel der Seitensprache (Kurz-/Kuerzungsstufe)
        var tpl = lang === "en" ? cfg.enTemplate : cfg.heTemplate;
        var given = title !== undefined && title !== null;
        var enT = (lang === "en" && given) ? String(title) : headerTitle(info, "en", forceShort);
        var heT = (lang === "he" && given) ? String(title) : headerTitle(info, "he", forceShort);
        var text = tpl;
        text = replaceAllLiteral(text, "{ABSCHNITT}", enT);
        text = replaceAllLiteral(text, "{ABSCHNITT_HE}", heT);
        text = replaceAllLiteral(text, "{PARASHAH}", enT);
        text = replaceAllLiteral(text, "{PARASHAH_HE}", heT);
        text = replaceAllLiteral(text, "{GRUPPE}", info.enGroup || "");
        text = replaceAllLiteral(text, "{GRUPPE_HE}", info.heGroup || "");
        text = replaceAllLiteral(text, "{YEAR}", "");
        text = replaceAllLiteral(text, "{YEAR_HE}", "");
        text = cleanTemplateSeparators(text);
        return {text:text, usedShort:!!forceShort};
    }

    function formatHeaderTextFrame(doc, tf, text, cfg, lang, pointSize, info) {
        // v1.0.4: ganze Textkette ersetzen (tf.contents ersetzt nur den sichtbaren Teil; versteckter
        // Uebersatz blieb stehen) und alle geerbten Absatz-/Zeichenattribute neutralisieren
        var story = tf.parentStory, t, font;
        try { story.contents = text; } catch (_) { tf.contents = text; }
        t = story.texts[0];
        resetHeaderText(doc, tf, t);
        if(lang==="en"){
            font=requireFont(cfg.enFont,cfg.enStyle);
            try{t.appliedFont=font;}catch(_){}
            try{t.fontStyle=cfg.enStyle;}catch(_){}
            t.pointSize=pointSize;
            try{t.leading=pointSize+1.1;}catch(_){}
            try{t.tracking=cfg.enTracking;}catch(_){}
            try{t.justification=Justification.LEFT_ALIGN;}catch(_){}
            try{t.paragraphDirection=ParagraphDirectionOptions.LEFT_TO_RIGHT_DIRECTION;}catch(_){}
            try{t.composer="Adobe Paragraph Composer";}catch(_){}
        }else{
            font=requireFont(cfg.heFont,cfg.heStyle);
            try{t.appliedFont=font;}catch(_){}
            try{t.fontStyle=cfg.heStyle;}catch(_){}
            t.pointSize=pointSize;
            try{t.leading=pointSize+1.2;}catch(_){}
            try{t.tracking=cfg.heTracking;}catch(_){}
            try{t.justification=Justification.RIGHT_ALIGN;}catch(_){}
            try{t.paragraphDirection=ParagraphDirectionOptions.RIGHT_TO_LEFT_DIRECTION;}catch(_){}
            try{t.composer="Adobe World-Ready Paragraph Composer";}catch(_){}
        }
        try{t.hyphenation=false;}catch(_){}
        try{t.fillColor=blackSwatch(doc);t.fillTint=cfg.tint;}catch(_){}
        var emphasisResult = cfg.emphasizeStart ? applyStartPageEmphasis(doc, tf, info, cfg, lang) : {applied:false,fallback:false};
        try{story.recompose();}catch(_){}
        return emphasisResult;
    }

    function applyStartPageEmphasis(doc, tf, info, cfg, lang) {
        var result={applied:false,fallback:false};
        if(!cfg.emphasizeStart || !info || !info.startPage)return result;
        var full="",needle="",start=-1,end=-1,prefix="",preferredStyle="",family="",baseStyle="",font=null,range=null;
        try{full=String(tf.contents||"");}catch(_){return result;}
        if(lang==="en"){
            needle=String(info.enTitle||"");
            family=cfg.enFont; preferredStyle=cfg.startEnStyle; baseStyle=cfg.enStyle;
        }else{
            needle=String(info.heTitle||"");
            family=cfg.heFont; preferredStyle=cfg.startHeStyle; baseStyle=cfg.heStyle;
        }
        if(!needle)return result;
        if(lang==="he"){
            prefix="פרשת ";
            start=full.indexOf(prefix+needle);
            if(start>=0)end=start+prefix.length+needle.length-1;
        }
        if(start<0){
            start=full.indexOf(needle);
            if(start>=0)end=start+needle.length-1;
        }
        if(start<0 || end<start)return result;

        font=exactFontOrNull(family,preferredStyle);
        if(!font){
            font=strongerFontOrNull(family,baseStyle);
            if(!font){font=requireFont(family,baseStyle);result.fallback=true;}
            else if(String(preferredStyle||"").toLowerCase()!==fontStyleNameSafe(font).toLowerCase())result.fallback=true;
        }
        try{
            range=tf.texts[0].characters.itemByRange(start,end);
            range.appliedFont=font;
            try{range.fillTint=100;}catch(_){}
            result.applied=true;
        }catch(_){
            result.fallback=true;
        }
        return result;
    }

    function exactFontOrNull(family,style){
        var f=null;
        try{f=app.fonts.itemByName(family+"\t"+style);if(f&&f.isValid)return f;}catch(_){}
        return null;
    }

    function fontStyleNameSafe(font){
        try{return String(font.fontStyleName||font.styleName||"");}catch(_){return "";}
    }

    function strongerFontOrNull(family,baseStyle){
        var styles=["Bold","SemiBold","Semibold","Demi Bold","Demi","Medium"],i,f;
        for(i=0;i<styles.length;i++){
            if(String(styles[i]).toLowerCase()===String(baseStyle||"").toLowerCase())continue;
            f=exactFontOrNull(family,styles[i]);
            if(f)return f;
        }
        return null;
    }

    function headerNeedsFallback(tf) {
        try{if(tf.overflows)return true;}catch(_){}
        try{if(tf.parentStory.lines.length>1)return true;}catch(_){}
        return false;
    }

    function setPageNumberFrame(doc,page,cfg,withSeparator,layer){
        var tf=getOrCreateSingleLabeledTextFrame(page,PAGE_NUMBER_LABEL,null);
        tf.geometricBounds=pageNumberBounds(page,cfg.topMm,cfg.bottomMm);
        setFrameInsets(tf,0);
        try{tf.textFramePreferences.ignoreWrap=true;}catch(_){}
        try{tf.textFramePreferences.verticalJustification=VerticalJustification.CENTER_ALIGN;}catch(_){}
        tf.contents="";
        var isLeft=isLeftPage(page),sep=trim(cfg.separator);
        if(isLeft){
            try{tf.insertionPoints[0].contents=SpecialCharacters.AUTO_PAGE_NUMBER;}catch(_){tf.contents=page.name;}
            if(withSeparator&&sep)tf.insertionPoints[-1].contents=" "+sep;
        }else{
            if(withSeparator&&sep)tf.insertionPoints[0].contents=sep+" ";
            try{tf.insertionPoints[-1].contents=SpecialCharacters.AUTO_PAGE_NUMBER;}catch(_){tf.insertionPoints[-1].contents=page.name;}
        }
        var t=tf.texts[0], reg=requireFont(cfg.numFont,"Regular"), bold=requireFont(cfg.numFont,cfg.numStyle);
        try{t.appliedFont=bold;}catch(_){}
        try{t.fontStyle=cfg.numStyle;}catch(_){}
        t.pointSize=cfg.numSize;
        try{t.leading=cfg.numSize+0.8;}catch(_){}
        try{t.fillColor=blackSwatch(doc);t.fillTint=100;}catch(_){}
        try{t.justification=isLeft?Justification.LEFT_ALIGN:Justification.RIGHT_ALIGN;}catch(_){}
        try{t.paragraphDirection=ParagraphDirectionOptions.LEFT_TO_RIGHT_DIRECTION;}catch(_){}
        try{t.hyphenation=false;}catch(_){}
        if(withSeparator&&sep){
            try{
                var ci,ch;
                for(ci=0;ci<tf.characters.length;ci++){
                    ch=tf.characters[ci];
                    if(String(ch.contents)===sep){ch.appliedFont=reg;ch.fontStyle="Regular";ch.pointSize=Math.max(6.5,cfg.numSize-1);}
                }
            }catch(_){}
        }
        try{tf.parentStory.recompose();}catch(_){}
        return tf;
    }

    function normalizeHeaderRule(doc,page,cfg,layer){
        var line=findHeaderRule(page),origin,oldWeight;
        if(!line){
            line=page.graphicLines.add();
            line.label=HEADER_RULE_LABEL;
            try{line.insertLabel(RULE_ORIGIN_KEY,"created");}catch(_){}
            try{line.itemLayer=layer;}catch(_){}
            origin="created";
        }else{
            try{origin=line.extractLabel(RULE_ORIGIN_KEY);}catch(_){origin="";}
            if(!origin){
                try{oldWeight=String(line.strokeWeight);line.insertLabel(RULE_OLD_WEIGHT_KEY,oldWeight);line.insertLabel(RULE_ORIGIN_KEY,"existing");}catch(_){}
                try{line.label=HEADER_RULE_LABEL;}catch(_){}
            }
        }
        var b=ruleBounds(page,cfg.ruleY);
        try{line.paths[0].entirePath=[[b[1],b[0]],[b[3],b[2]]];}catch(_){}
        try{line.strokeWeight=cfg.ruleWeight;}catch(_){}
        try{line.strokeColor=blackSwatch(doc);}catch(_){}
        return line;
    }

    function findHeaderRule(page){
        var i,line,path,p1,p2,y1,y2,x1,x2;
        for(i=0;i<page.graphicLines.length;i++){
            line=page.graphicLines[i];
            if(line.label===HEADER_RULE_LABEL)return line;
        }
        // Fallback: locate the original AEL top rule near y=16.10 mm.
        for(i=0;i<page.graphicLines.length;i++){
            line=page.graphicLines[i];
            try{
                path=line.paths[0].entirePath;p1=path[0];p2=path[path.length-1];
                x1=Number(p1[0]);y1=Number(p1[1]);x2=Number(p2[0]);y2=Number(p2[1]);
                if(horizontalNearMm(y1,y2,DEFAULT_RULE_Y_MM,1.1) && spanAtLeastMm(x1,x2,80))return line;
            }catch(_){}
        }
        return null;
    }

    function removeRunningHeaders(doc,cfg){
        var backup=cfg.backup?createInDesignBackup(doc,"headers_remove"):null;
        var removed=0,restoredRules=0,i,page;
        for(i=0;i<doc.pages.length;i++){
            page=doc.pages[i];
            removed+=removeHeaderFramesFromPage(page);
            if(isBihBodyPage(page))setPageNumberFrame(doc,page,cfg,false,null);
            restoredRules+=restoreManagedRule(page);
        }
        if(cfg.saveAfter)doc.save();
        return "KOLUMNENTITEL ENTFERNT\r\nDokument: "+doc.name+"\r\nEntfernte Headerrahmen: "+removed+"\r\nWiederhergestellte/entfernte Headerlinien: "+restoredRules+(backup?"\r\nINDD-Sicherung: "+backup.fsName:"")+"\r\nSeitenzahlen bleiben bestehen.";
    }

    function restoreManagedRule(page){
        var i,line,origin,oldWeight,count=0;
        for(i=page.graphicLines.length-1;i>=0;i--){
            line=page.graphicLines[i];
            if(line.label!==HEADER_RULE_LABEL)continue;
            try{origin=line.extractLabel(RULE_ORIGIN_KEY);}catch(_){origin="";}
            if(origin==="created"){
                try{line.remove();count++;}catch(_){}
            }else{
                try{oldWeight=line.extractLabel(RULE_OLD_WEIGHT_KEY);if(oldWeight!=="")line.strokeWeight=Number(oldWeight);}catch(_){}
                try{line.label="";}catch(_){}
                try{line.insertLabel(RULE_ORIGIN_KEY,"");line.insertLabel(RULE_OLD_WEIGHT_KEY,"");}catch(_){}
                count++;
            }
        }
        return count;
    }

    function repairPageNumbersOnly(doc,cfg){
        requireFont(cfg.numFont,cfg.numStyle);
        var backup=cfg.backup?createInDesignBackup(doc,"page_numbers"):null;
        var count=0,i,page;
        for(i=0;i<doc.pages.length;i++){
            page=doc.pages[i];
            if(cfg.bodyOnly && !isBihBodyPage(page))continue;
            setPageNumberFrame(doc,page,cfg,false,null);count++;
        }
        if(cfg.saveAfter)doc.save();
        return "SEITENZAHLEN REPARIERT\r\nBearbeitete Seiten: "+count+"\r\nAußenposition: links auf linken Seiten, rechts auf rechten Seiten\r\nSchrift: "+cfg.numFont+" "+cfg.numStyle+" "+cfg.numSize+" pt"+(backup?"\r\nINDD-Sicherung: "+backup.fsName:"");
    }

    // =====================================================================
    // Validation / reports
    // =====================================================================

    function validateRunningHeaders(doc,cfg){
        var a=analyzeDocument(doc,cfg),missing=[],extra=[],wrongSide=[],dup=[],numMissing=[],noHeaderExpected=[],wrongTitle=[],overset=[],i,page,info,headers,nums,lang,txt,expected;
        for(i=0;i<doc.pages.length;i++){
            page=doc.pages[i];info=a.pageMap[i];headers=labeledFrames(page,HEADER_FRAME_LABEL);nums=labeledFrames(page,PAGE_NUMBER_LABEL);
            lang=isLeftPage(page)?"en":"he";
            expected=!!(info&&info.visible&&headerTitle(info,lang,false));
            if(!expected)noHeaderExpected.push(displayPageNumber(page,i));
            if(expected&&!headers.length)missing.push(i+1);
            if(!expected&&headers.length)extra.push(i+1);
            if(headers.length>1)dup.push(i+1);
            if(cfg.bodyOnly&&isBihBodyPage(page)&&!nums.length)numMissing.push(i+1);
            if(headers.length){
                txt=cleanHeadingText(headers[0].contents);
                if(isLeftPage(page)&&containsHebrew(txt))wrongSide.push((i+1)+"(HE auf links)");
                if(!isLeftPage(page)&&!containsHebrew(txt))wrongSide.push((i+1)+"(EN auf rechts)");
                if(expected&&templateShowsSection(cfg,lang)&&!headerMatchesTitle(txt,info,lang))wrongTitle.push(displayPageNumber(page,i));
                if(headerNeedsFallback(headers[0]))overset.push(displayPageNumber(page,i));
            }
        }
        var out=[];
        out.push("KOLUMNENTITEL-PRÜFUNG");
        out.push("Dokument: "+doc.name+" · "+doc.pages.length+" Seiten");
        out.push("Abschnittsüberschriften erkannt: HE "+a.heStarts.length+" · EN "+a.enStarts.length+" · Seitenregel: "+pageRuleLabel(cfg.pageRule));
        out.push("Seiten ohne Kolumnentitel (laut aktueller Regel): "+formatPageLabelList(noHeaderExpected));
        out.push("Fehlende erwartete Header: "+formatNumberList(missing));
        out.push("Header auf laut Regel ausgeschlossenen Seiten: "+formatNumberList(extra));
        out.push("Doppelte Headerrahmen: "+formatNumberList(dup));
        out.push("Sprachseite auffällig: "+(wrongSide.length?wrongSide.join(", "):"keine"));
        out.push("Titel passt nicht zur Überschrift der Seite (z. B. nach neuem Umbruch): "+formatPageLabelList(wrongTitle));
        out.push("Kopfrahmen mit Übersatz oder zweizeilig: "+formatPageLabelList(overset));
        out.push("Fehlende AEL-Seitenzahlen: "+formatNumberList(numMissing));
        if(a.unmatched.length)out.push("Überschriften ohne Katalogeintrag: "+a.unmatched.length);
        if(a.sourceWarning)out.push("Quelle: "+a.sourceWarning);
        out.push((!missing.length&&!extra.length&&!dup.length&&!wrongSide.length&&!wrongTitle.length&&!overset.length)?"Ergebnis: keine Headerfehler erkannt.":"Ergebnis: oben genannte Seiten prüfen/reparieren (Kolumnentitel neu erstellen).");
        return out.join("\r\n");
    }

    function displayPageNumber(page,index){
        try{
            if(page && page.isValid && page.name!==undefined && String(page.name)!=="")return String(page.name);
        }catch(_){}
        return String(index+1);
    }

    function formatPageLabelList(a){
        if(!a || !a.length)return "keine";
        var out=[],i,chunk=[];
        for(i=0;i<a.length;i++){
            chunk.push(String(a[i]));
            if(chunk.length===18){out.push(chunk.join(", "));chunk=[];}
        }
        if(chunk.length)out.push(chunk.join(", "));
        return out.join("\r\n  ");
    }

    function formatAnalysisReport(doc,a,cfg){
        var out=[],i,info,key,curKey=null,from=0;
        out.push("RAV PE’ALIM · KOLUMNENTITEL-ANALYSE · Kolumnentitel = Abschnittsüberschrift der Seite");
        out.push("Dokument: "+doc.name+" · "+doc.pages.length+" physische Seiten · Band "+(doc.extractLabel(DOC_VOLUME_LABEL)||"?"));
        out.push("Überschriften im Dokument: HE "+a.heHeadings.length+" · EN "+a.enHeadings.length+" · Seitenregel: "+pageRuleLabel(cfg.pageRule));
        out.push("BILINGUAL-TXT: "+(a.sourceUsed?a.sourceEntries.length+" Abschnitte"+(a.sourceAliases?" · "+a.sourceAliases+" abweichende englische Titel übernommen":""):"nicht verwendet (eingebauter Katalog)"));
        if(a.sourceUsed&&a.sourceEntries.length!==a.heHeadings.length)out.push("HINWEIS: Banddatei "+a.sourceEntries.length+" Abschnitte, Dokument "+a.heHeadings.length+" hebräische Überschriften.");
        if(a.sourceUsed&&a.enHeadings.length&&a.sourceEntries.length!==a.enHeadings.length)out.push("HINWEIS: Banddatei "+a.sourceEntries.length+" Abschnitte, Dokument "+a.enHeadings.length+" englische Überschriften.");
        if(a.fallbackLang)out.push("Fallback: keine "+(a.fallbackLang==="en"?"englischen":"hebräischen")+" Überschriften gefunden; Titel über den Katalog aus der anderen Sprache.");
        if(a.sourceWarning)out.push("WARNUNG: "+a.sourceWarning);
        if(a.unmatched.length){
            out.push("Nicht im Katalog (Titel wie im Dokument, ohne Kurztitel): "+a.unmatched.length);
            for(i=0;i<a.unmatched.length&&i<20;i++)out.push("  "+a.unmatched[i]);
        }
        out.push("");
        if(!a.heStarts.length&&!a.enStarts.length){
            out.push("Keine Abschnittsüberschrift erkannt. Prüfe die Absatzformate \""+STYLE_HE_HEAD+"\" / \""+STYLE_EN_HEAD+"\" oder lege im Fallback-Reiter manuelle Bereiche an.");
            return out.join("\r\n");
        }
        out.push("Kolumnentitel je Seitenbereich (rechte Seiten Hebräisch | linke Seiten Englisch):");
        function bereich(a0,a1){
            var inf=a.pageMap[a0];
            out.push("  S. "+displayPageNumber(doc.pages[a0],a0)+(a1>a0?"–"+displayPageNumber(doc.pages[a1],a1):"")+" · "+
                     (inf.heTitle||"–")+" | "+(inf.enTitle||"–")+(inf.visible?"":" · ohne Kolumnentitel"));
        }
        for(i=0;i<doc.pages.length;i++){
            info=a.pageMap[i];
            key=info?(info.heTitle+"|"+info.enTitle+"|"+info.visible):null;
            if(key!==curKey){
                if(curKey!==null)bereich(from,i-1);
                curKey=key;from=i;
            }
        }
        if(curKey!==null)bereich(from,doc.pages.length-1);
        if(cfg.excludedText)out.push("Zusätzlich ausgeschlossen: "+cfg.excludedText);
        if(cfg.overrides.length)out.push("Manuelle Overrides in dieser Sitzung: "+cfg.overrides.length);
        out.push("");
        out.push("Noch keine Layoutänderung vorgenommen.");
        return out.join("\r\n");
    }

    // =====================================================================
    // Page-item helpers
    // =====================================================================

    function getOrCreateSingleLabeledTextFrame(page,label,layer){
        var arr=labeledFrames(page,label),tf,i;
        if(arr.length){
            tf=arr[0];
            for(i=arr.length-1;i>=1;i--)try{arr[i].remove();}catch(_){}
            return tf;
        }
        tf=page.textFrames.add();tf.label=label;
        if(layer)try{tf.itemLayer=layer;}catch(_){}
        return tf;
    }

    function labeledFrames(page,label){
        var a=[],i,tf;
        for(i=0;i<page.textFrames.length;i++){tf=page.textFrames[i];if(tf.label===label)a.push(tf);}
        return a;
    }

    function removeHeaderFramesFromPage(page){
        var a=labeledFrames(page,HEADER_FRAME_LABEL),i,n=0;
        for(i=a.length-1;i>=0;i--)try{a[i].remove();n++;}catch(_){}
        return n;
    }

    function headerBounds(page,top,bottom){
        // Canonical left-page coordinates: 31.5 .. 128.57 mm.
        // On right-hand pages they are mirrored to 19.43 .. 116.5 mm.
        if(isLeftPage(page))return [mm(top),mm(HEADER_LEFT_MM),mm(bottom),mm(TEXT_RIGHT_MM)];
        return [mm(top),mm(PAGE_W_MM-TEXT_RIGHT_MM),mm(bottom),mm(PAGE_W_MM-HEADER_LEFT_MM)];
    }

    function pageNumberBounds(page,top,bottom){
        if(isLeftPage(page))return [mm(top),mm(PAGE_NUM_LEFT_MM),mm(bottom),mm(PAGE_NUM_RIGHT_MM)];
        return [mm(top),mm(PAGE_W_MM-PAGE_NUM_RIGHT_MM),mm(bottom),mm(PAGE_W_MM-PAGE_NUM_LEFT_MM)];
    }

    function ruleBounds(page,y){
        if(isLeftPage(page))return [mm(y),mm(PAGE_NUM_LEFT_MM),mm(y),mm(TEXT_RIGHT_MM)];
        return [mm(y),mm(PAGE_W_MM-TEXT_RIGHT_MM),mm(y),mm(PAGE_W_MM-PAGE_NUM_LEFT_MM)];
    }

    function isLeftPage(page){
        try{return page.side===PageSideOptions.LEFT_HAND;}catch(_){}
        // Fallback for standard left-to-right facing-page documents.
        return ((page.documentOffset+1)%2===0);
    }

    function ensureHeaderLayer(doc){
        var l=doc.layers.itemByName(HEADER_LAYER_NAME);
        if(!l||!l.isValid)l=doc.layers.add({name:HEADER_LAYER_NAME});
        try{l.visible=true;l.locked=false;}catch(_){}
        return l;
    }

    function activeSpreadPageIndexes(doc){
        var a=[],i,p;
        try{
            var spread=app.activeWindow.activeSpread;
            for(i=0;i<spread.pages.length;i++){p=spread.pages[i];a.push(p.documentOffset);}
        }catch(_){}
        if(!a.length){
            try{a.push(app.activeWindow.activePage.documentOffset);}catch(__){a.push(0);}
        }
        return a;
    }

    function pageIndexLookup(indexes,count){
        var o={},i;
        if(indexes===null||indexes===undefined){for(i=0;i<count;i++)o[i]=true;return o;}
        for(i=0;i<indexes.length;i++)if(indexes[i]>=0&&indexes[i]<count)o[indexes[i]]=true;
        return o;
    }

    // =====================================================================
    // Parashah catalogue and matching
    // =====================================================================

    // =====================================================================
    // Aderet Eliyahu (wie Rav Pe’alim / Leshon Chakhamim v1.0.1): Kolumnentitel = Abschnittsueberschrift
    // =====================================================================

    function normalizeSectionEn(s){
        // Aderet Eliyahu (wie Rav Pe’alim): Ziffern bleiben erhalten (normalizeEnglishWords des
        // Ben-Ish-Chai-Skripts entfernt sie); Parascha- und Haftara-Titel bleiben unterscheidbar.
        s=cleanHeadingText(s).toLowerCase();
        s=s.replace(/[^a-z0-9]+/g," ").replace(/\s+/g," ");
        return trim(s);
    }

    function buildSectionCatalogue(){
        // [hebraeischer Titel, englischer Titel, HE-Kurztitel, EN-Kurztitel, Gruppe] in Werkfolge;
        // erzeugt aus der Pipeline (ae_common.build_edition: Titel und Kurztitel je Parascha/Haftara)
        var a=[
            ["שער הספר", "Title Page", "שער הספר", "Title Page", "VOR"],
            ["הקדמה", "Introduction", "הקדמה", "Introduction", "VOR"],
            ["פרשת בראשית", "Parashat Bereshit", "פרשת בראשית", "Bereshit", "BER"],
            ["הפטרת בראשית", "Haftarah of Parashat Bereshit", "הפטרת בראשית", "Haftarah Bereshit", "BER"],
            ["פרשת נח", "Parashat Noach", "פרשת נח", "Noach", "BER"],
            ["פרשת לך לך", "Parashat Lech Lecha", "פרשת לך לך", "Lech Lecha", "BER"],
            ["הפטרת לך לך", "Haftarah of Parashat Lech Lecha", "הפטרת לך לך", "Haftarah Lech Lecha", "BER"],
            ["פרשת וירא", "Parashat Vayera", "פרשת וירא", "Vayera", "BER"],
            ["הפטרת וירא", "Haftarah of Parashat Vayera", "הפטרת וירא", "Haftarah Vayera", "BER"],
            ["פרשת חיי שרה", "Parashat Chayei Sara", "פרשת חיי שרה", "Chayei Sara", "BER"],
            ["הפטרת חיי שרה", "Haftarah of Parashat Chayei Sara", "הפטרת חיי שרה", "Haftarah Chayei Sara", "BER"],
            ["פרשת תולדות", "Parashat Toldot", "פרשת תולדות", "Toldot", "BER"],
            ["הפטרת תולדות", "Haftarah of Parashat Toldot", "הפטרת תולדות", "Haftarah Toldot", "BER"],
            ["פרשת ויצא", "Parashat Vayetzei", "פרשת ויצא", "Vayetzei", "BER"],
            ["הפטרת ויצא", "Haftarah of Parashat Vayetzei", "הפטרת ויצא", "Haftarah Vayetzei", "BER"],
            ["פרשת וישלח", "Parashat Vayishlach", "פרשת וישלח", "Vayishlach", "BER"],
            ["הפטרת וישלח", "Haftarah of Parashat Vayishlach", "הפטרת וישלח", "Haftarah Vayishlach", "BER"],
            ["פרשת וישב", "Parashat Vayeshev", "פרשת וישב", "Vayeshev", "BER"],
            ["הפטרת וישב", "Haftarah of Parashat Vayeshev", "הפטרת וישב", "Haftarah Vayeshev", "BER"],
            ["פרשת מקץ", "Parashat Miketz", "פרשת מקץ", "Miketz", "BER"],
            ["פרשת ויגש", "Parashat Vayigash", "פרשת ויגש", "Vayigash", "BER"],
            ["הפטרת ויגש", "Haftarah of Parashat Vayigash", "הפטרת ויגש", "Haftarah Vayigash", "BER"],
            ["פרשת ויחי", "Parashat Vayechi", "פרשת ויחי", "Vayechi", "BER"],
            ["הפטרת ויחי", "Haftarah of Parashat Vayechi", "הפטרת ויחי", "Haftarah Vayechi", "BER"],
            ["פרשת שמות", "Parashat Shemot", "פרשת שמות", "Shemot", "SHM"],
            ["הפטרת שמות", "Haftarah of Parashat Shemot", "הפטרת שמות", "Haftarah Shemot", "SHM"],
            ["פרשת וארא", "Parashat Vaera", "פרשת וארא", "Vaera", "SHM"],
            ["הפטרת וארא", "Haftarah of Parashat Vaera", "הפטרת וארא", "Haftarah Vaera", "SHM"],
            ["פרשת בא", "Parashat Bo", "פרשת בא", "Bo", "SHM"],
            ["הפטרת בא", "Haftarah of Parashat Bo", "הפטרת בא", "Haftarah Bo", "SHM"],
            ["פרשת בשלח", "Parashat Beshalach", "פרשת בשלח", "Beshalach", "SHM"],
            ["הפטרת בשלח", "Haftarah of Parashat Beshalach", "הפטרת בשלח", "Haftarah Beshalach", "SHM"],
            ["פרשת יתרו", "Parashat Yitro", "פרשת יתרו", "Yitro", "SHM"],
            ["הפטרת יתרו", "Haftarah of Parashat Yitro", "הפטרת יתרו", "Haftarah Yitro", "SHM"],
            ["פרשת משפטים", "Parashat Mishpatim", "פרשת משפטים", "Mishpatim", "SHM"],
            ["פרשת תרומה", "Parashat Terumah", "פרשת תרומה", "Terumah", "SHM"],
            ["הפטרת תרומה", "Haftarah of Parashat Terumah", "הפטרת תרומה", "Haftarah Terumah", "SHM"],
            ["פרשת תצוה", "Parashat Tetzaveh", "פרשת תצוה", "Tetzaveh", "SHM"],
            ["פרשת כי תשא", "Parashat Ki Tisa", "פרשת כי תשא", "Ki Tisa", "SHM"],
            ["הפטרת כי תשא", "Haftarah of Parashat Ki Tisa", "הפטרת כי תשא", "Haftarah Ki Tisa", "SHM"],
            ["פרשת ויקהל", "Parashat Vayakhel", "פרשת ויקהל", "Vayakhel", "SHM"],
            ["הפטרת ויקהל", "Haftarah of Parashat Vayakhel", "הפטרת ויקהל", "Haftarah Vayakhel", "SHM"],
            ["פרשת פקודי", "Parashat Pekudei", "פרשת פקודי", "Pekudei", "SHM"],
            ["פרשת ויקרא", "Parashat Vayikra", "פרשת ויקרא", "Vayikra", "VAY"],
            ["הפטרת ויקרא", "Haftarah of Parashat Vayikra", "הפטרת ויקרא", "Haftarah Vayikra", "VAY"],
            ["פרשת צו", "Parashat Tzav", "פרשת צו", "Tzav", "VAY"],
            ["פרשת שמיני", "Parashat Shmini", "פרשת שמיני", "Shmini", "VAY"],
            ["פרשת תזריע", "Parashat Tazria", "פרשת תזריע", "Tazria", "VAY"],
            ["פרשת מצורע", "Parashat Metzora", "פרשת מצורע", "Metzora", "VAY"],
            ["פרשת אחרי מות", "Parashat Achrei Mot", "פרשת אחרי מות", "Achrei Mot", "VAY"],
            ["פרשת קדושים", "Parashat Kedoshim", "פרשת קדושים", "Kedoshim", "VAY"],
            ["פרשת אמור", "Parashat Emor", "פרשת אמור", "Emor", "VAY"],
            ["פרשת בהר", "Parashat Behar", "פרשת בהר", "Behar", "VAY"],
            ["פרשת בחוקתי", "Parashat Bechukotai", "פרשת בחוקתי", "Bechukotai", "VAY"],
            ["פרשת במדבר", "Parashat Bamidbar", "פרשת במדבר", "Bamidbar", "BAM"],
            ["הפטרת במדבר", "Haftarah of Parashat Bamidbar", "הפטרת במדבר", "Haftarah Bamidbar", "BAM"],
            ["פרשת נשא", "Parashat Nasso", "פרשת נשא", "Nasso", "BAM"],
            ["הפטרת נשא", "Haftarah of Parashat Nasso", "הפטרת נשא", "Haftarah Nasso", "BAM"],
            ["פרשת בהעלותך", "Parashat Beha'alotcha", "פרשת בהעלותך", "Beha'alotcha", "BAM"],
            ["הפטרת בהעלותך", "Haftarah of Parashat Beha'alotcha", "הפטרת בהעלותך", "Haftarah Beha'alotcha", "BAM"],
            ["פרשת שלח", "Parashat Sh'lach", "פרשת שלח", "Sh'lach", "BAM"],
            ["הפטרת שלח", "Haftarah of Parashat Sh'lach", "הפטרת שלח", "Haftarah Sh'lach", "BAM"],
            ["פרשת קרח", "Parashat Korach", "פרשת קרח", "Korach", "BAM"],
            ["פרשת חקת", "Parashat Chukat", "פרשת חקת", "Chukat", "BAM"],
            ["פרשת בלק", "Parashat Balak", "פרשת בלק", "Balak", "BAM"],
            ["הפטרת בלק", "Haftarah of Parashat Balak", "הפטרת בלק", "Haftarah Balak", "BAM"],
            ["פרשת פנחס", "Parashat Pinchas", "פרשת פנחס", "Pinchas", "BAM"],
            ["הפטרת פנחס", "Haftarah of Parashat Pinchas", "הפטרת פנחס", "Haftarah Pinchas", "BAM"],
            ["פרשת מטות", "Parashat Matot", "פרשת מטות", "Matot", "BAM"],
            ["הפטרת מטות", "Haftarah of Parashat Matot", "הפטרת מטות", "Haftarah Matot", "BAM"],
            ["פרשת מסעי", "Parashat Masei", "פרשת מסעי", "Masei", "BAM"],
            ["הפטרת מסעי", "Haftarah of Parashat Masei", "הפטרת מסעי", "Haftarah Masei", "BAM"],
            ["פרשת דברים", "Parashat Devarim", "פרשת דברים", "Devarim", "DEV"],
            ["הפטרת דברים", "Haftarah of Parashat Devarim", "הפטרת דברים", "Haftarah Devarim", "DEV"],
            ["פרשת ואתחנן", "Parashat Vaetchanan", "פרשת ואתחנן", "Vaetchanan", "DEV"],
            ["הפטרת ואתחנן", "Haftarah of Parashat Vaetchanan", "הפטרת ואתחנן", "Haftarah Vaetchanan", "DEV"],
            ["פרשת עקב", "Parashat Eikev", "פרשת עקב", "Eikev", "DEV"],
            ["הפטרת עקב", "Haftarah of Parashat Eikev", "הפטרת עקב", "Haftarah Eikev", "DEV"],
            ["פרשת ראה", "Parashat Re'eh", "פרשת ראה", "Re'eh", "DEV"],
            ["הפטרת ראה", "Haftarah of Parashat Re'eh", "הפטרת ראה", "Haftarah Re'eh", "DEV"],
            ["פרשת שופטים", "Parashat Shoftim", "פרשת שופטים", "Shoftim", "DEV"],
            ["הפטרת שופטים", "Haftarah of Parashat Shoftim", "הפטרת שופטים", "Haftarah Shoftim", "DEV"],
            ["פרשת כי תצא", "Parashat Ki Teitzei", "פרשת כי תצא", "Ki Teitzei", "DEV"],
            ["הפטרת כי תצא", "Haftarah of Parashat Ki Teitzei", "הפטרת כי תצא", "Haftarah Ki Teitzei", "DEV"],
            ["פרשת כי תבוא", "Parashat Ki Tavo", "פרשת כי תבוא", "Ki Tavo", "DEV"],
            ["הפטרת כי תבוא", "Haftarah of Parashat Ki Tavo", "הפטרת כי תבוא", "Haftarah Ki Tavo", "DEV"],
            ["פרשת נצבים", "Parashat Nitzavim", "פרשת נצבים", "Nitzavim", "DEV"],
            ["הפטרת נצבים", "Haftarah of Parashat Nitzavim", "הפטרת נצבים", "Haftarah Nitzavim", "DEV"],
            ["פרשת וילך", "Parashat Vayeilech", "פרשת וילך", "Vayeilech", "DEV"],
            ["הפטרת וילך", "Haftarah of Parashat Vayeilech", "הפטרת וילך", "Haftarah Vayeilech", "DEV"],
            ["פרשת האזינו", "Parashat Ha'Azinu", "פרשת האזינו", "Ha'Azinu", "DEV"],
            ["הפטרת האזינו", "Haftarah of Parashat Ha'Azinu", "הפטרת האזינו", "Haftarah Ha'Azinu", "DEV"],
            ["פרשת וזאת הברכה", "Parashat V'Zot HaBerachah", "פרשת וזאת הברכה", "V'Zot HaBerachah", "DEV"],
            ["הפטרת שבת ערב ראש חודש", "Haftarah for Shabbat Erev Rosh Chodesh", "הפטרת ערב ראש חודש", "Haftarah, Erev Rosh Chodesh", "HAF"],
            ["הפטרת שבת ראש חודש", "Haftarah for Shabbat Rosh Chodesh", "הפטרת ראש חודש", "Haftarah, Rosh Chodesh", "HAF"]
        ];
        var out=[],i;
        for(i=0;i<a.length;i++){
            out.push({index:i,he:a[i][0],en:a[i][1],heShort:a[i][2]||"",enShort:a[i][3]||"",group:a[i][4]||"",
                      heKey:normalizeHebrewWords(a[i][0]),enKey:normalizeSectionEn(a[i][1]),enAlias:[]});
        }
        return out;
    }

    function groupByKey(k){
        var i;
        for(i=0;i<PARASHOT.length;i++)if(PARASHOT[i].key===k)return PARASHOT[i];
        return null;
    }

    function sectionKeyMatches(s,key,isHebrew){
        var i;
        if(isHebrew)return s.heKey===key;
        if(s.enKey===key)return true;
        for(i=0;i<s.enAlias.length;i++)if(s.enAlias[i]===key)return true;
        return false;
    }

    function matchSection(text,isHebrew,cursor){
        // Vollstaendige Gleichheit (normalisiert); gleichlautende Titel in Werkfolge ab cursor
        var key=isHebrew?normalizeHebrewWords(text):normalizeSectionEn(text),i;
        if(!key)return null;
        cursor=cursor||0;
        for(i=cursor;i<SECTIONS.length;i++)if(sectionKeyMatches(SECTIONS[i],key,isHebrew))return SECTIONS[i];
        for(i=0;i<cursor&&i<SECTIONS.length;i++)if(sectionKeyMatches(SECTIONS[i],key,isHebrew))return SECTIONS[i];
        return null;
    }

    function parseSourceSections(raw){
        var re=/<section>\s*<he_title>([\s\S]*?)<\/he_title>\s*<en_title>([\s\S]*?)<\/en_title>\s*<\/section>/ig,m,out=[];
        while((m=re.exec(raw))!==null){
            out.push({he:cleanHeadingText(restoreCdata(xmlUnescape(m[1]))),en:cleanHeadingText(restoreCdata(xmlUnescape(m[2])))});
        }
        return out;
    }

    function registerSourceAliases(entries){
        // Englische Titel der Banddatei, die vom Katalog abweichen (spaeter geaenderte Uebersetzung),
        // werden dem ueber den hebraeischen Titel gefundenen Abschnitt als Alias zugeordnet.
        var cursor=0,i,s,k,n=0;
        for(i=0;i<entries.length;i++){
            s=matchSection(entries[i].he,true,cursor);
            if(!s)continue;
            cursor=s.index+1;
            k=normalizeSectionEn(entries[i].en);
            if(k&&!sectionKeyMatches(s,k,false)){s.enAlias.push(k);n++;}
        }
        return n;
    }

    function paragraphAtFrameTop(p){
        // true, wenn vor der Ueberschrift im selben Textrahmen nur Leerraum steht
        try{
            var ip=p.insertionPoints[0],frames=ip.parentTextFrames;
            if(!frames||!frames.length)return false;
            var start=frames[0].insertionPoints[0].index,idx=ip.index;
            if(idx<=start)return true;
            var before=p.parentStory.characters.itemByRange(start,idx-1).contents;
            if(before instanceof Array)before=before.join("");
            return !trim(String(before).replace(/[\r\n\u2028\u2029\u200B\uFEFF]/g," "));
        }catch(_){return false;}
    }

    function buildSectionStarts(headings,isHebrew){
        var out=[],cursor=0,i,h,s,g;
        for(i=0;i<headings.length;i++){
            h=headings[i];
            s=matchSection(h.text,isHebrew,cursor);
            if(s)cursor=s.index+1;
            g=s?groupByKey(s.group):null;
            out.push({pageIndex:h.pageIndex,pageName:h.pageName,textIndex:h.textIndex,atTop:!!h.atTop,
                      title:h.text,kurzTitel:s?(isHebrew?s.heShort:s.enShort):"",
                      otherTitle:s?(isHebrew?s.en:s.he):"",otherShort:s?(isHebrew?s.enShort:s.heShort):"",
                      groupHe:g?g.he:"",groupEn:g?g.en:"",matched:!!s,
                      detection:(isHebrew?"HE":"EN")+(s?" · Katalog":" · nicht im Katalog")});
        }
        return out;
    }

    function mirrorStarts(starts){
        // Fallback, wenn eine Sprache keine Ueberschriften hat: Titel der anderen Sprache ueber den Katalog
        var out=[],i,s;
        for(i=0;i<starts.length;i++){
            s=starts[i];
            out.push({pageIndex:s.pageIndex,pageName:s.pageName,textIndex:s.textIndex,atTop:s.atTop,
                      title:s.otherTitle,kurzTitel:s.otherShort,otherTitle:s.title,otherShort:s.kurzTitel,
                      groupHe:s.groupHe,groupEn:s.groupEn,matched:s.matched,detection:s.detection+" (gespiegelt)"});
        }
        return out;
    }

    function sectionForPage(starts,p,rule){
        // rule 0: Abschnitt am Seitenanfang - beginnt oben auf der Seite eine Ueberschrift, gilt sie,
        //         sonst der Abschnitt, der von der Vorseite weiterlaeuft
        // rule 1: erste auf der Seite beginnende Ueberschrift, sonst der weiterlaufende Abschnitt
        // rule 2: letzte Ueberschrift der Seite, sonst der weiterlaufende Abschnitt
        var before=null,first=null,last=null,i,s;
        for(i=0;i<starts.length;i++){
            s=starts[i];
            if(s.pageIndex<p)before=s;
            else if(s.pageIndex===p){if(!first)first=s;last=s;}
            else break;
        }
        if(rule===1){if(first)return {s:first,start:true};return before?{s:before,start:false}:null;}
        if(rule===2){if(last)return {s:last,start:true};return before?{s:before,start:false}:null;}
        if(first&&first.atTop)return {s:first,start:true};
        if(before)return {s:before,start:false};
        if(first)return {s:first,start:true};
        return null;
    }

    function pageRuleLabel(r){return r===1?"erste Überschrift der Seite":(r===2?"letzte Überschrift der Seite":"Abschnitt am Seitenanfang");}

    function headerTitle(info,lang,useShort){
        var full=lang==="en"?info.enTitle:info.heTitle,sh=lang==="en"?info.enShort:info.heShort;
        return String((useShort&&sh)?sh:(full||""));
    }

    function shortenWords(title,keep){
        // wortweise kuerzen und Auslassungszeichen setzen (letzter Ausweg bei Platzmangel)
        var w=trim(title).split(/\s+/),out;
        if(keep>=w.length)return trim(title);
        if(keep<1)keep=1;
        out=w.slice(0,keep).join(" ").replace(/[\s·:;,.\-–—(]+$/,"");
        return out+"…";
    }

    function templateShowsSection(cfg,lang){
        var t=lang==="en"?cfg.enTemplate:cfg.heTemplate;
        return t.indexOf("{ABSCHNITT")>=0||t.indexOf("{PARASHAH")>=0;
    }

    function headerMatchesTitle(txt,info,lang){
        // Kolumnentitel passt zur Ueberschrift: voller Titel, Kurztitel oder dessen gekuerzter Anfang
        var full=headerTitle(info,lang,false),sh=headerTitle(info,lang,true),cut,k,d;
        txt=String(txt||"");
        if(full&&txt.indexOf(full)>=0)return true;
        if(sh&&txt.indexOf(sh)>=0)return true;
        k=txt.lastIndexOf("…");
        if(k>0){
            cut=txt.substring(0,k);d=cut.lastIndexOf("· ");if(d>=0)cut=cut.substring(d+2);
            cut=trim(cut);
            if(cut&&(full.indexOf(cut)===0||(sh&&sh.indexOf(cut)===0)))return true;
        }
        return false;
    }

    // ---------------------------------------------------------------------
    // v1.0.3: Kopfrahmen neutral setzen, nie mit Ausnahme abbrechen
    // ---------------------------------------------------------------------

    function resetHeaderText(doc,tf,t){
        // Ein neuer oder alter Kopfrahmen erbt sonst Absatz- und Zeichenformat des Dokuments
        // (Grundlinienraster, Einzuege, "Absatzbeginn: naechster Rahmen", Aufzaehlung,
        // Versalien, kein Umbruch ...). Dann laeuft selbst ein einzelnes Wort ueber.
        var basic=null,k,para,chr,frm;
        try{basic=doc.paragraphStyles.item("$ID/NormalParagraphStyle");if(!basic.isValid)basic=null;}catch(_){basic=null;}
        if(!basic){try{basic=doc.paragraphStyles[1];}catch(_){basic=null;}}
        try{if(basic)t.applyParagraphStyle(basic,true);}catch(_){}
        try{t.applyCharacterStyle(doc.characterStyles[0],true);}catch(_){}
        para={leftIndent:0,rightIndent:0,firstLineIndent:0,lastLineIndent:0,spaceBefore:0,spaceAfter:0,
              alignToBaseline:false,keepWithNext:0,keepLinesTogether:false,ruleAbove:false,ruleBelow:false,
              dropCapCharacters:0,dropCapLines:0,paragraphShadingOn:false,paragraphBorderOn:false};
        chr={horizontalScale:100,verticalScale:100,baselineShift:0,skew:0,noBreak:false,
             underline:false,strikeThru:false};
        for(k in para){try{t[k]=para[k];}catch(_){}}
        for(k in chr){try{t[k]=chr[k];}catch(_){}}
        try{t.startParagraph=StartParagraph.ANYWHERE;}catch(_){}
        try{t.bulletsAndNumberingListType=ListType.NO_LIST;}catch(_){}
        try{t.spanColumnType=SpanColumnTypeOptions.SINGLE_COLUMN;}catch(_){}
        try{t.capitalization=Capitalization.NORMAL;}catch(_){}
        try{t.position=Position.NORMAL;}catch(_){}
        frm=null;
        try{frm=tf.textFramePreferences;}catch(_){}
        if(frm){
            try{frm.textColumnCount=1;}catch(_){}
            try{frm.autoSizingType=AutoSizingTypeEnum.OFF;}catch(_){}
            try{frm.firstBaselineOffset=FirstBaseline.ASCENT_OFFSET;}catch(_){}
            try{frm.minimumFirstBaselineOffset=0;}catch(_){}
        }
    }

    function headerFrameUsable(tf){
        // verkettete Kopfrahmen (Text laeuft in einen anderen Rahmen) werden neu angelegt
        try{if(tf.previousTextFrame&&tf.previousTextFrame.isValid)return false;}catch(_){}
        try{if(tf.nextTextFrame&&tf.nextTextFrame.isValid)return false;}catch(_){}
        try{if(tf.parentStory.textContainers.length>1)return false;}catch(_){}
        return true;
    }

    function rund1(x){return String(Math.round(Number(x)*10)/10).replace(".",",");}

    function headerDiagnosis(tf){
        // Warum der Kopfrahmen nicht passt (fuer den Bericht)
        var d=[],t,b,n;
        try{if(tf.overflows)d.push("Übersatz");}catch(_){}
        try{n=tf.parentStory.lines.length;if(n>1)d.push(n+" Zeilen");}catch(_){}
        try{if(!headerFrameUsable(tf))d.push("Rahmen verkettet");}catch(_){}
        try{b=tf.geometricBounds;d.push("Rahmen "+rund1(b[3]-b[1])+" × "+rund1(b[2]-b[0]));}catch(_){}
        try{
            t=tf.texts[0];
            try{d.push("Absatzformat „"+t.appliedParagraphStyle.name+"“");}catch(_){}
            try{d.push(rund1(t.pointSize)+" pt");}catch(_){}
            try{if(t.alignToBaseline)d.push("am Grundlinienraster");}catch(_){}
            try{if(t.leftIndent||t.rightIndent||t.firstLineIndent)d.push("Einzüge "+rund1(t.leftIndent)+"/"+rund1(t.rightIndent)+"/"+rund1(t.firstLineIndent));}catch(_){}
        }catch(_){}
        return d.join(", ");
    }

    function buildParashahCatalogue(){
        // Aderet Eliyahu: Gruppen (Buecher der Tora); Aliase = Abschnittstitel der Ausgabe
        var a=[
            ["VOR", "פתיחה", "Front Matter", ["front matter", "title page", "introduction"], ["שער הספר", "הקדמה"]],
            ["BER", "ספר בראשית", "Bereshit (Genesis)", ["bereshit (genesis)", "parashat bereshit", "haftarah of parashat bereshit", "parashat noach", "parashat lech lecha", "haftarah of parashat lech lecha", "parashat vayera", "haftarah of parashat vayera", "parashat chayei sara", "haftarah of parashat chayei sara", "parashat toldot", "haftarah of parashat toldot", "parashat vayetzei", "haftarah of parashat vayetzei", "parashat vayishlach", "haftarah of parashat vayishlach", "parashat vayeshev", "haftarah of parashat vayeshev", "parashat miketz", "parashat vayigash", "haftarah of parashat vayigash", "parashat vayechi", "haftarah of parashat vayechi"], ["פרשת בראשית", "הפטרת בראשית", "פרשת נח", "פרשת לך לך", "הפטרת לך לך", "פרשת וירא", "הפטרת וירא", "פרשת חיי שרה", "הפטרת חיי שרה", "פרשת תולדות", "הפטרת תולדות", "פרשת ויצא", "הפטרת ויצא", "פרשת וישלח", "הפטרת וישלח", "פרשת וישב", "הפטרת וישב", "פרשת מקץ", "פרשת ויגש", "הפטרת ויגש", "פרשת ויחי", "הפטרת ויחי"]],
            ["SHM", "ספר שמות", "Shemot (Exodus)", ["shemot (exodus)", "parashat shemot", "haftarah of parashat shemot", "parashat vaera", "haftarah of parashat vaera", "parashat bo", "haftarah of parashat bo", "parashat beshalach", "haftarah of parashat beshalach", "parashat yitro", "haftarah of parashat yitro", "parashat mishpatim", "parashat terumah", "haftarah of parashat terumah", "parashat tetzaveh", "parashat ki tisa", "haftarah of parashat ki tisa", "parashat vayakhel", "haftarah of parashat vayakhel", "parashat pekudei"], ["פרשת שמות", "הפטרת שמות", "פרשת וארא", "הפטרת וארא", "פרשת בא", "הפטרת בא", "פרשת בשלח", "הפטרת בשלח", "פרשת יתרו", "הפטרת יתרו", "פרשת משפטים", "פרשת תרומה", "הפטרת תרומה", "פרשת תצוה", "פרשת כי תשא", "הפטרת כי תשא", "פרשת ויקהל", "הפטרת ויקהל", "פרשת פקודי"]],
            ["VAY", "ספר ויקרא", "Vayikra (Leviticus)", ["vayikra (leviticus)", "parashat vayikra", "haftarah of parashat vayikra", "parashat tzav", "parashat shmini", "parashat tazria", "parashat metzora", "parashat achrei mot", "parashat kedoshim", "parashat emor", "parashat behar", "parashat bechukotai"], ["פרשת ויקרא", "הפטרת ויקרא", "פרשת צו", "פרשת שמיני", "פרשת תזריע", "פרשת מצורע", "פרשת אחרי מות", "פרשת קדושים", "פרשת אמור", "פרשת בהר", "פרשת בחוקתי"]],
            ["BAM", "ספר במדבר", "Bamidbar (Numbers)", ["bamidbar (numbers)", "parashat bamidbar", "haftarah of parashat bamidbar", "parashat nasso", "haftarah of parashat nasso", "parashat beha'alotcha", "haftarah of parashat beha'alotcha", "parashat sh'lach", "haftarah of parashat sh'lach", "parashat korach", "parashat chukat", "parashat balak", "haftarah of parashat balak", "parashat pinchas", "haftarah of parashat pinchas", "parashat matot", "haftarah of parashat matot", "parashat masei", "haftarah of parashat masei"], ["פרשת במדבר", "הפטרת במדבר", "פרשת נשא", "הפטרת נשא", "פרשת בהעלותך", "הפטרת בהעלותך", "פרשת שלח", "הפטרת שלח", "פרשת קרח", "פרשת חקת", "פרשת בלק", "הפטרת בלק", "פרשת פנחס", "הפטרת פנחס", "פרשת מטות", "הפטרת מטות", "פרשת מסעי", "הפטרת מסעי"]],
            ["DEV", "ספר דברים", "Devarim (Deuteronomy)", ["devarim (deuteronomy)", "parashat devarim", "haftarah of parashat devarim", "parashat vaetchanan", "haftarah of parashat vaetchanan", "parashat eikev", "haftarah of parashat eikev", "parashat re'eh", "haftarah of parashat re'eh", "parashat shoftim", "haftarah of parashat shoftim", "parashat ki teitzei", "haftarah of parashat ki teitzei", "parashat ki tavo", "haftarah of parashat ki tavo", "parashat nitzavim", "haftarah of parashat nitzavim", "parashat vayeilech", "haftarah of parashat vayeilech", "parashat ha'azinu", "haftarah of parashat ha'azinu", "parashat v'zot haberachah"], ["פרשת דברים", "הפטרת דברים", "פרשת ואתחנן", "הפטרת ואתחנן", "פרשת עקב", "הפטרת עקב", "פרשת ראה", "הפטרת ראה", "פרשת שופטים", "הפטרת שופטים", "פרשת כי תצא", "הפטרת כי תצא", "פרשת כי תבוא", "הפטרת כי תבוא", "פרשת נצבים", "הפטרת נצבים", "פרשת וילך", "הפטרת וילך", "פרשת האזינו", "הפטרת האזינו", "פרשת וזאת הברכה"]],
            ["HAF", "הפטרות לשבתות מיוחדות", "Haftarot for Special Sabbaths", ["haftarot for special sabbaths", "haftarah for shabbat erev rosh chodesh", "haftarah for shabbat rosh chodesh"], ["הפטרת שבת ערב ראש חודש", "הפטרת שבת ראש חודש"]]
        ];
        var out=[],i,j,aliases;
        for(i=0;i<a.length;i++){
            aliases=[a[i][1]];
            if(a[i].length>4&&a[i][4])for(j=0;j<a[i][4].length;j++)aliases.push(a[i][4][j]);
            // Aderet Eliyahu: Gruppenname allein ist kein Abschnittstitel
            aliases.shift();
            out.push({key:a[i][0],he:a[i][1],en:a[i][2],enAliases:a[i][3],heAliases:aliases});
        }
        return out;
    }

    function findParashahByHebrewTitle(s){
        var t=" "+normalizeHebrewWords(s)+" ",i,j,p,a;
        if(!trim(t))return null;
        for(i=0;i<PARASHOT.length;i++){
            p=PARASHOT[i];
            // Aderet Eliyahu: nur vollstaendige Gleichheit mit einem Abschnittstitel
            for(j=0;j<p.heAliases.length;j++){
                a=" "+normalizeHebrewWords(p.heAliases[j])+" ";
                if(t===a)return p;
            }
        }
        return null;
    }

    function findParashahByEnglishTitle(s){
        var t=" "+normalizeEnglishWords(s)+" ",i,j,p,a;
        if(!trim(t))return null;
        for(i=0;i<PARASHOT.length;i++){
            p=PARASHOT[i];
            for(j=0;j<p.enAliases.length;j++){
                a=" "+normalizeEnglishWords(p.enAliases[j])+" ";if(t===a)return p;
            }
        }
        return null;
    }

    function extractProjectEnglishTitle(enRaw,fallback){
        var t=cleanHeadingText(enRaw);
        if(!t||containsHebrew(t))return fallback;
        var parts=t.split(/\s*[·|]\s*/g),i,c;
        for(i=parts.length-1;i>=0;i--){
            c=trim(parts[i]).replace(/^(parashah|parashat)\s+/i,"");
            if(!c)continue;
            if(/^(first|second)\s+year$/i.test(c))continue;
            if(findParashahByEnglishTitle(c))return c;
        }
        var p=findParashahByEnglishTitle(t);
        if(p)return cleanEnglishParashaFromRaw(t,p.en);
        return fallback;
    }

    function cleanEnglishParashaFromRaw(raw,fallback){
        var s=trim(String(raw||"")).replace(/^(parashah|parashat)\s+/i,"");
        s=s.replace(/\b(first|second)\s+year\b/ig,"").replace(/^[\s·|:-]+|[\s·|:-]+$/g,"");
        return s&&s.length<50?s:fallback;
    }

    function detectYearMarker(s){
        s=String(s||"");
        if(/שנה\s+ראשונ(?:ה|הּ)?/.test(stripHebrewMarks(s))||/\bfirst\s+year\b/i.test(s))return 1;
        if(/שנה\s+שנ(?:יה|ייה|י)/.test(stripHebrewMarks(s))||/\bsecond\s+year\b/i.test(s))return 2;
        return null;
    }

    function yearLabel(y){return y===1?"First Year / שנה ראשונה":(y===2?"Second Year / שנה שנייה":(y===0?"ohne Jahr":"Jahr ungeklärt"));}

    // =====================================================================
    // Safety / generic helpers
    // =====================================================================

    function createInDesignBackup(doc,suffix){
        var original;
        try{original=doc.fullName;}catch(_){original=null;}
        if(!original||!original.exists)throw new Error("Der aktive InDesign-Band muss vor der Änderung einmal gespeichert werden.");
        var base=original.displayName.replace(/\.indd$/i,"");
        var backup=uniqueFile(new File(original.parent.fsName+"/"+base+"_backup_"+suffix+"_"+timestamp()+".indd"));
        try{doc.saveACopy(backup);}catch(e){throw new Error("INDD-Sicherung konnte nicht angelegt werden: "+errorText(e));}
        if(!backup.exists)throw new Error("INDD-Sicherung wurde nicht gefunden. Änderung wurde nicht begonnen.");
        try{doc.insertLabel(DOC_LAST_BACKUP_LABEL,backup.fsName);}catch(_){}
        return backup;
    }

    function runUndoable(name,fn){
        var result;
        try{
            app.doScript(function(){result=fn();},ScriptLanguage.JAVASCRIPT,undefined,UndoModes.ENTIRE_SCRIPT,name);
            return result;
        }catch(e){
            // If the exception is from inside the operation, do not re-run it.
            throw e;
        }
    }

    function requireHeaderFonts(cfg){
        requireFont(cfg.enFont,cfg.enStyle);
        requireFont(cfg.heFont,cfg.heStyle);
        requireFont(cfg.numFont,cfg.numStyle);
        requireFont(cfg.numFont,"Regular");
    }

    function requireFont(family,style){
        var f=app.fonts.itemByName(family+"\t"+style);
        if(f&&f.isValid)return f;
        f=app.fonts.itemByName(family);
        if(f&&f.isValid)return f;
        throw new Error("Erforderliche Schrift fehlt: "+family+" "+style+".");
    }

    function blackSwatch(doc){
        var s=doc.swatches.itemByName("Black");if(s&&s.isValid)return s;
        s=doc.swatches.itemByName("$ID/Black");if(s&&s.isValid)return s;
        return doc.swatches[doc.swatches.length-1];
    }

    function setFrameInsets(tf,v){try{tf.textFramePreferences.insetSpacing=[v,v,v,v];}catch(_){} }

    function templateNeedsYear(cfg){return cfg.enTemplate.indexOf("{YEAR}")>=0||cfg.heTemplate.indexOf("{YEAR_HE}")>=0;}

    function parsePhysicalPageRange(text,count){
        var flags=[],i;for(i=0;i<count;i++)flags[i]=false;
        text=trim(text);if(!text)return flags;
        var parts=text.split(/[;,]+/),p,m,a,b,n,j;
        for(i=0;i<parts.length;i++){
            p=trim(parts[i]);if(!p)continue;
            m=/^(\d+)\s*-\s*(\d+)$/.exec(p);
            if(m){a=parseInt(m[1],10);b=parseInt(m[2],10);if(a>b){n=a;a=b;b=n;}for(j=a;j<=b;j++)if(j>=1&&j<=count)flags[j-1]=true;continue;}
            n=parseInt(p,10);if(!isNaN(n)&&n>=1&&n<=count)flags[n-1]=true;
        }
        return flags;
    }

    function countTrue(a){var n=0,i;for(i=0;i<a.length;i++)if(a[i])n++;return n;}

    function formatNumberList(a){return a&&a.length?a.join(", "):"keine";}

    function cleanHeadingText(s){
        s=restoreCdata(xmlUnescape(String(s||"")));
        s=s.replace(/[\r\n\t]+/g," ").replace(/<[^>]+>/g,"");
        s=s.replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g,"");
        return trim(s.replace(/\s+/g," "));
    }

    function normalizeTitle(s){return cleanHeadingText(s).toLowerCase().replace(/[׳״'’“”".,:;()\[\]{}\-–—]+/g," ").replace(/\s+/g," ").replace(/^\s+|\s+$/g,"");}

    function stripHebrewMarks(s){return String(s||"").replace(/[\u0591-\u05C7]/g,"");}

    function normalizeHebrewWords(s){
        s=stripHebrewMarks(cleanHeadingText(s));
        s=s.replace(/[^\u05D0-\u05EA ]+/g," ").replace(/\s+/g," ");
        return trim(s);
    }

    function normalizeEnglishWords(s){
        s=cleanHeadingText(s).toLowerCase();
        s=s.replace(/parashah|parashat/g," ");
        s=s.replace(/[^a-z]+/g," ").replace(/\s+/g," ");
        return trim(s);
    }

    function containsHebrew(s){return /[\u0590-\u05FF]/.test(String(s||""));}

    function cleanTemplateSeparators(s){
        s=String(s||"").replace(/\s+/g," ");
        s=s.replace(/·\s*·+/g,"·");
        s=s.replace(/^\s*·\s*|\s*·\s*$/g,"");
        return trim(s);
    }

    function replaceAllLiteral(s,find,repl){return String(s).split(find).join(String(repl));}

    function mm(v){return String(Number(v))+" mm";}
    function toMm(v){var n=Number(v);if(isNaN(n))return 0;return n/2.834645669291339;}
    function horizontalNearMm(y1,y2,target,tol){
        var a=Number(y1),b=Number(y2),pt=2.834645669291339;
        if(isNaN(a)||isNaN(b))return false;
        if(Math.abs(a-b)<tol && Math.abs(((a+b)/2)-target)<tol)return true;
        if(Math.abs((a-b)/pt)<tol && Math.abs((((a+b)/2)/pt)-target)<tol)return true;
        return false;
    }
    function spanAtLeastMm(x1,x2,minMm){
        var d=Math.abs(Number(x2)-Number(x1)),pt=2.834645669291339;
        if(isNaN(d))return false;
        return d>=minMm || (d/pt)>=minMm;
    }

    function numberValue(v,fallback){var n=parseFloat(String(v||"").replace(",","."));return isNaN(n)?fallback:n;}
    function positiveNumber(v,fallback){var n=numberValue(v,fallback);return n>0?n:fallback;}
    function clamp(n,a,b){return Math.max(a,Math.min(b,n));}
    function trim(s){return String(s||"").replace(/^\s+|\s+$/g,"");}
    function timestamp(){var d=new Date();return d.getFullYear()+pad2(d.getMonth()+1)+pad2(d.getDate())+"-"+pad2(d.getHours())+pad2(d.getMinutes())+pad2(d.getSeconds());}
    function pad2(n){n=String(n);return n.length<2?"0"+n:n;}
    function errorText(e){return e&&e.message?e.message:String(e);}

    function readUTF8(file){file.encoding="UTF-8";if(!file.open("r"))throw new Error("Datei kann nicht geöffnet werden: "+file.fsName);var s=file.read();file.close();if(s.charCodeAt(0)===0xFEFF)s=s.substring(1);return s;}
    function xmlUnescape(s){return String(s||"").replace(/&quot;/g,'"').replace(/&gt;/g,">").replace(/&lt;/g,"<").replace(/&amp;/g,"&");}
    function restoreCdata(s){s=trim(String(s||""));if(/^<!\[CDATA\[/.test(s)&&/\]\]>$/.test(s)){s=s.replace(/^<!\[CDATA\[/,"").replace(/\]\]>$/,"").replace(/\]\]\]\]><!\[CDATA\[>/g,"]]>");}return s;}

    function uniqueFile(file){
        if(!file.exists)return file;
        var name=file.displayName,match=/^(.*?)(\.[^.]+)?$/.exec(name),base=match?match[1]:name,ext=(match&&match[2])?match[2]:"",n=2,candidate;
        do{candidate=new File(file.parent.fsName+"/"+base+"_"+n+ext);n++;}while(candidate.exists);
        return candidate;
    }

    // =====================================================================
    // UI styling helpers
    // =====================================================================

    function addWorkflowLegend(parent,items){
        var p=parent.add("panel",undefined,"Farblegende · gleicher Ablauf = gleiche Farbe");
        p.orientation="row";p.alignChildren=["left","center"];p.margins=7;p.spacing=16;
        var i,item,st;
        for(i=0;i<items.length;i++){
            item=items[i];st=p.add("statictext",undefined,"● "+item.label);
            styleWorkflowText(st,item.color,item.tip||"");
        }
        return p;
    }

    function styleWorkflowText(control,color,tip){
        if(tip)control.helpTip=tip;
        try{
            var g=control.graphics;
            g.foregroundColor=g.newPen(g.PenType.SOLID_COLOR,color,1);
            try{g.font=ScriptUI.newFont(g.font.name,"BOLD",g.font.size);}catch(_font){}
        }catch(_){}
        return control;
    }

    function styleWorkflowButton(btn,color,tip){
        btn.__bihWorkflowColor=color;
        if(tip)btn.helpTip=tip;
        try{
            var gg=btn.graphics;
            gg.backgroundColor=gg.newBrush(gg.BrushType.SOLID_COLOR,color);
            gg.foregroundColor=gg.newPen(gg.PenType.SOLID_COLOR,UI_TEXT_LIGHT,1);
        }catch(_direct){}
        btn.onDraw=function(){
            try{
                var g=this.graphics;
                var ww=(this.size&&this.size.width!==undefined)?this.size.width:this.size[0];
                var hh=(this.size&&this.size.height!==undefined)?this.size.height:this.size[1];
                var c=this.enabled?this.__bihWorkflowColor:UI_DISABLED;
                var brush=g.newBrush(g.BrushType.SOLID_COLOR,c);
                var border=g.newPen(g.PenType.SOLID_COLOR,[0.12,0.12,0.12,1],1);
                var textPen=g.newPen(g.PenType.SOLID_COLOR,this.enabled?UI_TEXT_LIGHT:[0.72,0.72,0.72,1],1);
                g.rectPath(0,0,ww,hh);g.fillPath(brush);g.strokePath(border);
                var txt=String(this.text||"");var m=g.measureString(txt);var x=Math.max(4,(ww-m[0])/2);var y=Math.max(2,(hh-m[1])/2);
                g.drawString(txt,textPen,x,y);
            }catch(_draw){}
        };
        return btn;
    }

})();
