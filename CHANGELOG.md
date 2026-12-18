# Changelog

## 2026.12.12

- Intern: Eingabefelder der Einstellungen (Grundstil, feste Breiten) sind jetzt Klassen im Stylesheet. Keine sichtbare Änderung.

## 2026.12.11

- Intern: wiederholte Inline-Styles (Flex-Zeile, negativer Rand der Einstellungs-Schalter) sind jetzt Klassen im Stylesheet. Keine sichtbare Änderung.

## 2026.12.10

- Der Overhead-Faktor (Erlös-Grenze, roter Strich an Tickets und Spalten-Headern) zählt PO-Review-Tickets mit Kosten und SP im selben Prozentsatz wie Voll-€/SP, statt sie nur auf der Voll-Seite zu berücksichtigen.
- Fix: Beim Laden der Portal-Buchungen ging die erste Seite (50 Zeilen) verloren, sobald ein Zeitraum mehr als 50 Buchungen hatte. Das drückte u. a. die Kosten im Meilenstein-Fenster (Chip, Burn-up, Verkauft). Zu kurze Seiten werden zusätzlich bis zu 3 Mal nachgeladen.
- Meilenstein-Chips zeigen statt „Ø … · Voll …“ jetzt „🛠️ Ticket-€/SP · 💰 Voll-€/SP“ (Dev-Arbeit auf Tickets bzw. alle Projektkosten).
- Finanzen-Tab: Neue Einstellung „PO Review anteilig“ (Prozent). Voll-€/SP „gesamt“ zählt SP offener Tickets mit dem Label „PO Review“ anteilig zu den fertigen SP, wie das Project Memory.
- Finanzen-Tab: Neue Kachel „Verkauft“: verkaufte SP (Summe der Meilensteine) × VP als Budget gegen alle Projektkosten, dazu die fertigen SP im Verhältnis zu den verkauften und die Kosten pro SP.
- Voll-€/SP am Chip und im Burn-up zählt SP in PO Review ebenfalls anteilig (nur Tickets des Eintrags bzw. ohne Meilenstein), wenn „PO Review zählt anteilig“ gesetzt ist.
- Verkaufte SP: Neue Gruppen-Einträge („+ Gruppe“) fassen mehrere Meilensteine zusammen, die zusammen verkauft wurden (z. B. Gen1 + Gen2). Chip, Burn-up und Verkauft-Kachel rechnen dann über den ganzen Verkaufsumfang: Zeitraum vom frühesten Start bis zur spätesten Fälligkeit, SP der Gruppe plus Tickets ohne Meilenstein, Buchungen ohne Tickets anderer Meilensteine.

## 2026.12.9

- Burn-up: Die Ergebniszeilen der Kosten pro SP (Kosten ÷ SP = € pro SP) sind groß, fett und in Ampelfarbe, der Erlös steht klein daneben.

## 2026.12.8

- Burn-up: Der Rechenweg der Kosten pro SP steht als zwei Tabellen (Ticket-€/SP je Quelle, Voll-€/SP je Buchungslabel mit Stunden, Satz und Kosten) mit der Rechnung darunter statt als Textblock. Der Tooltip am Board-Chip bleibt Text.

## 2026.12.7

- Voll-€/SP und „Erlös/Budget reicht bis“ eines Meilensteins zählen bei den Ticket-Buchungen (#Nummer) nur noch Tickets dieses Meilensteins oder ohne Meilenstein, nicht mehr die anderer Meilensteine. PO, SCRUM und Meetings zählen weiter komplett. „Gesamt“ bleibt unverändert.

## 2026.12.6

- Burn-up: Bei einem Meilenstein gibt es die Kachel „Kosten pro SP“ mit Ticket-€/SP, darunter Voll-€/SP. Der Tooltip zeigt denselben Rechenweg wie der Chip am Board (je Quelle, Buchungslabel, Erlös).

## 2026.12.5

- Finanzen-Tab: Die Kachel „Kosten pro SP (gesamt)“ zeigt zusätzlich „Voll“: alle Projektkosten des ganzen Projekts (auch PO, SCRUM, Meetings, offene Tickets) ÷ fertige SP, nicht auf einen Meilenstein begrenzt.

## 2026.12.4

- Tooltip der Kosten pro SP rechnet jetzt vor: Tickets je Quelle (geschlossen oder Label der inoffiziellen Closed-Spalte) mit SP × Kosten pro SP = Kosten, dazu Summe und Erlös (SP × VP).
- Bei „Voll-€/SP“ stehen die Projektkosten des Meilenstein-Zeitraums aufgeschlüsselt nach Buchungslabel (Stunden × Satz = Kosten). Alle Labels der Form `#<Ticketnummer>` sind zu einer Zeile „Ticket-Buchungen“ zusammengefasst.

## 2026.12.3

- Tooltip am Fortschrittsbalken übersichtlicher: eine Angabe pro Zeile mit Absätzen (Kosten, Grenze, Abstand/Marge, Stunden, Ladezeit) statt einer langen Zeile.
- Neue Zeile „Stunden bis zur Grenze“: wie viele Stunden bei den bisherigen Ø-Kosten pro Stunde bis zur Erlös-Grenze erlaubt sind, wie viele schon gebucht wurden und wie viele noch frei sind bzw. drüber liegen. Bei Zeitlimit steht „noch X h“ in der Zeitlimit-Zeile.

## 2026.12.2

- Kosten pro SP zählen auch offene Tickets mit dem Label deiner inoffiziellen Closed-Spalte (z. B. „Closed this sprint“) als fertig, nicht nur geschlossene. Das Label trägst du pro Board unter „Board-Darstellung → Inoffizielle Closed-Spalte“ ein; als Datum gilt das letzte Update des Tickets. Wirkt auf die Kachel „Kosten pro SP“, „Nicht zugeordnet“ und den Monatstrend.
- Die Chips hinter den Breadcrumbs zeigen die Kosten pro SP („Ø 1,2k €/SP“, Ampel gegen den VP) als eigenes Segment, je Meilenstein und für „Gesamt“.
- Meilenstein-Chips zeigen zusätzlich „Voll“-Kosten pro SP: alle Projektkosten im Zeitraum des Meilensteins (Start- bis Fälligkeitsdatum aus GitLab, höchstens bis heute; auch PO, SCRUM, Meetings) ÷ fertige SP im selben Zeitraum von Tickets dieses Meilensteins und ohne Meilenstein (andere Meilensteine zählen in ihr eigenes Budget), z. B. „Ø 275 € · Voll 1,4k €/SP“, Ampel gegen den VP. Ohne Startdatum am Meilenstein zeigt der Chip nur die Ticket-Zahl, der Tooltip nennt den Grund.
- Finanz-Dashboard mit Reitern „Kosten“ und „Burn-up“. Das Burn-up zeigt je Meilenstein (oder „Gesamt“) die fertigen SP pro Woche gegen den Scope (verkaufte SP), mit Plan-Linie (Start bis Fälligkeit des Meilensteins), Prognose aus dem Tempo der letzten 5 Wochen, Zieldatum und dem Tag, an dem das Budget leer ist, dazu Kacheln für Fertig/Scope, Verbleibend, Tempo und Fertig-Datum. Tickets mit dem Label „PO Review“ erscheinen orange: die Linie springt um deren SP, die Prognose läuft von dort weiter (Kachel „In PO Review“). Bei einer Gen zeigt das Burn-up beide Budget-Grenzen: das Ende von Budget bzw. Erlös der Gen und das des Gesamtbudgets (Eintrag „Gesamt“ mit Budget), je als Kachel und senkrechte Linie.
- Overhead-Faktor: Tickets tragen nur einen Teil der Projektkosten (PO, SCRUM, Meetings kommen dazu). Die Erlös-Grenze auf Karten („741 € / 200 €“) und im Spalten-Header wird deshalb durch den Faktor Voll-€/SP ÷ Ticket-€/SP geteilt, den die Gen-Chips berechnen. Der Tooltip nennt Erlös und Faktor; ohne berechneten Faktor bleibt alles wie vorher.
- Spalten-Header in zwei Zeilen, sobald Σ SP oder Median-Alter dabei sind: oben der volle Spaltenname, darunter Alter, SP, Kosten, Zähler und Buttons. Vorher blieb vom Namen bei langen Kostenwerten nur „PO…“ übrig. Eingeklappte Spalten zeigen das Alter ohne Uhr-Icon unter dem Namen, nicht mehr abgeschnitten.
- Ticketdetail (Seite und Board-Drawer): Der Fortschrittsbalken zeigt dieselben Geldgrenzen wie die Karte („741 € / 200 €“, Break-even-Marke, Tooltip mit Overhead-Faktor). Die SP kommen aus dem Titel des Tickets.
- Chips kompakter: Beträge als „46,9k / 97,2k € (48 %)“, der Ticket-Anteil und Warntexte stehen nur noch im Tooltip (⚠️ = Zahl unvollständig, 🎫 = nur Ticket-Buchungen).

## 2026.12.1

- Karten-Footer: Der Meilenstein zeigt nur noch die Raute (Name im Tooltip), damit Uhr- und Lebenszeichen-Werte auch bei langen Zeilen sichtbar bleiben. Meilenstein-, Uhr- und Lebenszeichen-Icon sitzen auf einer Linie.

## 2026.11.23

- Der Admin-Button („Sätze aus Admin laden“) holt auch den „Externen Kostensatz (€/h)“ und trägt ihn für Rollen ein, zu denen das Portal-Projekt keinen Tagessatz nennt (z. B. Cloud Engineering, Proxy-PO). Tagessätze aus der Projekttabelle bleiben unangetastet.
- Kostensätze: Rollen ohne Tagessatz im Portal (nur aus dem Profil bekannt, z. B. Cloud Engineering, Proxy-PO) bekommen ein Feld „€/h extern“; der Wert gilt für alle Personen der Rolle. Fehlt er, warnt die Prüfung auch im externen Modus.
- „Interne Sätze aus Admin laden“ funktioniert auch mit deutschem Portal: Link „Django-Administration“ (oder die Admin-URL) und deutsche Spaltenköpfe (Stufe, Projektrolle, Interne Kosten) werden erkannt; passt die Tabelle trotzdem nicht, nennt die Meldung die gefundenen Spalten.
- Finanz-Dashboard: Die Stundenzahl je Person ist anklickbar und öffnet die vorgefilterte Timesheet-Tabelle im Portal (wie das ↗, im Zeitraum-Modus mit dem Zeitraum).
- Ladebalken „Rollen der Buchenden aus den Profilen“ im Finanz-Dashboard mit mehr Innenabstand (das Padding wurde von der Hinweis-Klasse überschrieben). Nach dem Nachladen der Rollen zeichnet sich die Tabelle darunter immer neu.
- Finanz-Dashboard: Personen, deren Rolle bekannt ist, aber ohne Satz, zeigen „⚠️ kein Satz“ statt „—“, und ein Hinweis unter der Tabelle nennt die betroffenen Rollen (auch bei externen Sätzen). Ihre Kosten und Balken fehlen, solange kein Satz eingetragen ist.

## 2026.11.22

- Finanz-Dashboard und Budget-Chip funktionieren wieder mit deutschem Portal („Keine Tabelle ‚Hours per employee‘ gefunden“): deutsche Spaltenköpfe (Mitarbeiter, Gesamt/Insgesamt) werden erkannt. Findet das Dashboard die Tabelle trotzdem nicht, nennt die Fehlermeldung jetzt die gefundenen Spalten.
- Budget-Beträge ohne Dezimalstellen („74.780“) werden als Tausender gelesen, nicht als 74,78.
- Chip mit Budget zeigt nie mehr stillschweigend nichts: „⚠️ Budget … ohne Kosten (Grund)“, wenn Kosten ausgeschaltet oder das Portal nicht ladbar ist. „Gesamt“ braucht keine Personentabelle mehr. Meilenstein-Budgets tragen „🎫 nur Tickets“ im Chip.

## 2026.11.21

- Budget „Gesamt“: Die Gesamtkosten kommen jetzt direkt aus dem Portal (Gesamtbudget − Restbudget = „Kosten (kalkulatorisch)“) und decken damit alle Buchungen ab, auch von Personen ohne bekannte Rolle. Nur ohne diese Portal-Zahlen wird aus Stunden × Satz gerechnet. Lässt sich das Portal nicht laden, steht im Chip „⚠️ nur Tickets (Portal: Grund)“ statt stillschweigend nur der Ticket-Kosten.

## 2026.11.20

- Verkaufte SP und Budget sind einzeln optional: ein Eintrag (z. B. „Gesamt“) geht auch nur mit Budget, ohne SP. Der Chip zeigt dann die SP im Board ohne „/ y“.

## 2026.11.19

- Budget-Chip „Gesamt“: Wer Stunden gebucht hat, aber keine Rolle oder keinen Satz hat, zählte stillschweigend 0 €. Jetzt zeigt der Chip „⚠️ n ohne Satz“, der Hover nennt die Namen (Rolle im Finanz-Dashboard zuweisen).

## 2026.11.18

- Meilenstein-Chip zeigt den Kostenanteil in Prozent („5.496 € / 39.600 € (14 %)“).
- Neu: pro Eintrag unter „Verkaufte SP“ ein optionales Budget in €. Der Kostenanteil im Chip läuft dann gegen das Budget (statt SP × VP). Beim Eintrag „Gesamt“ zeigt der Chip „alle Buchungen (🎫 davon auf Tickets) / Budget“: alle Portal-Buchungen des Projekts, auch die ohne Ticket; bei Meilensteinen nur Ticket-Buchungen, weil sich Buchungen ohne Ticket keinem Meilenstein zuordnen lassen.

## 2026.11.17

- Kosten rechnen jetzt standardmäßig mit externen Sätzen (Tagessatz ÷ 8), nach dem Stakeholder-Feedback: so lassen sich die Kosten pro Story Point direkt mit dem Verkaufspreis pro SP vergleichen. Der Schalter „Mit externen Sätzen rechnen“ bleibt pro Board; bereits gespeicherte interne Boards bleiben intern.
- Mit externen Sätzen zeigen Karte, Tooltip und Meilenstein-Chip auch den Erlös (SP × VP) und den „Abstand zum SP-Preis“ (extern ist es keine Marge, weil abrechenbare Rollen die übrigen querfinanzieren).
- Finanz-Dashboard: neue Kachel „Kosten pro SP“ gegen den VP (Gesamt und jeder Zeitraum, nach Schließdatum), im Verlauf eine Spalte „€ / SP“ je Monat als Trend, und eine Karte „Nach Rolle“ mit Stunden und Anteilen je Rolle (Gesamt und Zeiträume).
- Wartungsprojekte rechnen im Finanz-Dashboard immer extern, unabhängig vom Schalter.
- Die Kacheln im Finanz-Dashboard stehen in einer Zeile. „Kosten pro SP“ rechnet nur mit den Kosten der Buchungen auf geschlossenen Tickets ÷ deren SP (darunter VP, SP, Tickets, „wenig Aussage“ unter 10 SP). Neu: Kachel „Nicht zugeordnet“ (Gesamt) für den Rest der Kosten (offene Tickets, Termine, PO/SM). Erklärung im Tooltip und als Hinweis am Ende. Die Buchungen der geschlossenen Tickets lädt das Dashboard nur mit API-Token (gebündelt); ohne Token zeigen die Kacheln „braucht API-Token“.

## 2026.11.16

- Der Update-Hinweis steht jetzt oben im Einstellungs-Panel über den Reitern (lange Neuerungen scrollen) statt unter der Vorschau. Die Neuerungen darin sind auf vier Einträge begrenzt und sauber an Wortgrenzen gekürzt, der Rest steht unter „Was ist neu“.

## 2026.11.15

- Neu: Zahnrad → Global → „Was ist neu“ zeigt den Changelog je Version (aus dem Repository geladen, die neueste aufgeklappt).
- Toasts im GitLab-Stil (dunkle Fläche, Status-Icon, Schließen-Button), unten rechts, damit sie die Toolbar-Icons nicht verdecken. Neuer Debug-Button „Toast-Test“ unter Zahnrad → Global → Diagnose & Daten.
- Neu: Finanz-Button (Reihenfolge: MR-Links, Finanzen, Einstellungen) öffnet ein Finanz-Dashboard (Seitenpanel). Es liest „Financial data“
  der Portal-Projektseite (Initial budget, Hours per employee) und zeigt mit den Kostensätzen, wer wie viel vom Budget
  verbraucht (Stunden, €/h, Kosten, Anteil am Budget, Rest). Wer Stunden gebucht hat, aber nicht in der Personentabelle des
  Projekts steht, bekommt die Rolle automatisch aus dem Portal-Profil.
  Der Button erscheint nur bei eingeschaltetem „Kosten anzeigen“. Zeitraum einstellbar (Gesamt, dieser Monat oder ein
  früherer Monat) mit Vergleich zu den letzten 3, 6 oder 12 Monaten und Δ zum Vormonat; im Monat erscheinen nur Personen mit
  Buchungen. Monate werden mit dem Level zum Buchungsdatum bepreist (Level-Historie aus dem Portal-Profil, 24 h gecacht).
- Neu: Schalter „Story-Point-basierte Abrechnung“. Aus: nur Kosten, „Verkaufspreis (VP) pro SP“ ausgegraut. An: der VP ist
  Pflicht (rote Warnung, solange er fehlt), Erlös, Marge und Break-even zählen.
- Neu: Finanz-Dashboard mit Zeitspanne (letzte 3/6/12 Monate, dieses Jahr, eigene Spanne von–bis) und Δ zur Vorperiode; je Person ein ↗-Link zu den gebuchten Timesheets im Portal. Meilenstein-Chip in zwei Segmenten (Name, SP, Kosten mit Ampel-Hintergrund). Spalten-Header zeigt zusätzlich die echten Kosten der Spalte, mit VP als „Kosten / SP × VP“ (Ampel).
- Neu: Button „Interne Sätze aus Admin laden“ (Staff): holt die Level-Kostensätze aus dem Django-Admin, ohne feste Admin-URL (Link-Suche im Portal). Kostensätze-Block neu geordnet: „Kosten anzeigen“ oben, der Rest ist ohne ihn abgeblendet.
- Neu: Zeitabrechnung mit SP-Limit (Kundenprojekte nach Zeit): Pille „gebucht / maximale h“ mit Ampel und Limit-Strich, Limits aus den Escalation-Limits des Portals (Standard 1 SP = 8 h). Wartungsprojekte: Stundenkontingent als Pille am Balken und Kachel im Finanz-Dashboard.
- Einstellungen „Dieses Board“: Karten nach Thema sortiert und einklappbar (Standard zu, Zustand wird gemerkt).
- Neu: Kostensätze (erster Schritt für Marge/Break-even je Ticket). Zahnrad → Dieses Board → Kostensätze lädt Rollen und
  Tagessatz aus der Portal-Projektseite; die internen €/h pro Rolle trägst du von Hand ein (lokal im geschützten `GM_*`-Speicher, pro Projekt).
  Schalter „Mit externen Sätzen rechnen“ wechselt auf Tagessatz ÷ 8. Der Tooltip des Fortschrittsbalkens zeigt die Kosten
  des Tickets (Stunden je Person × Satz); Personen ohne Satz stehen als „ohne Satz“ dabei.
  Schalter „Kosten anzeigen“ (Standard aus, für Screenshares) schaltet alles frei: Tooltip, Marge-Pille auf der Karte,
  Break-even-Strich auf dem Balken (rote Umrandung, sobald die Kosten den Erlös übersteigen) und `Kosten / Erlös` im
  Meilenstein-Chip (wahlweise als Marge-Summe oder `Kosten / Erlös`). Erlös = SP × „Verkaufspreis pro SP“ (Feld im Kostensätze-Block, nur im internen Modus).

## 2026.11.14

- On-Hold-Tickets werden auf dem Board ausgegraut; die Labels dafür sind pro Board einstellbar (Dieses Board → Board-Darstellung → On-Hold-Labels).

## 2026.11.13

- Board-Drag&Drop flotter: Zielspalte scrollt beim Ziehen deutlich schneller (scrollSpeed 300, Zone 120 px), keine
  200-ms-Verschiebeanimation, und das Skript scannt während des Ziehens nicht mehr.

## 2026.11.9

- Der Meilenstein-Name steht neben der Raute auf den Board-Karten.

## 2026.11.10

- Die SP-Pille hat in der Closed-Spalte denselben rechten Abstand wie in den anderen Spalten.

## 2026.11.11

- Das Verschieben-Menü (drei Punkte) der Karte ist immer sichtbar.

## 2026.11.12

- Der blaue Balken für gebuchte Stunden ist etwas weicher, damit schwarzer Text besser lesbar ist.

## 2026.11.8

- Neu: Verkaufte SP. Chip hinter den Breadcrumbs vergleicht die SP aller Tickets eines Meilensteins mit den verkauften SP
  (`M1: 11 / 10 SP`, rot bei Überschreitung). Verkaufte SP je Meilenstein pflegst du unter Zahnrad → Dieses Board →
  Verkaufte SP (lokal im Browser; auch ohne Meilenstein als „Gesamt“), einzeln und global ein-/ausblendbar.

## 2026.11.7

- Eine geöffnete Board-Karte bleibt im Dark Mode beim Hovern dunkel.

## 2026.11.5

- Unter dem Kartentitel gibt es etwas mehr Abstand nach unten.

## 2026.11.4

- Die Lücke der SP-Pille bleibt reserviert, damit der Kartentitel beim Hovern nicht umbricht.

## 2026.11.3

- Zwischen Aktivitäts-Chip und Assignee-Avatar im Karten-Footer ist jetzt ein Abstand.

## 2026.11.2

- Der Sprint steht nur noch als Icon, und Uhr und Aktivitäts-Chip im Footer klappen sauber ein.

## 2026.11.1

- Liefert das Portal-API 404, nutzt das Script als Rückfall die Ticket-Seite.

## 2026.11.6

- Das Token-Feld ist kein Passwortfeld mehr (Maskierung per CSS). Chrome und Passwortmanager haben wegen des Passwortfelds
  die E-Mail in GitLabs Suchfelder (z. B. Dateifilter im Diff) eingetragen.

## 2026.10.61

- Portal-API-Token (optional): Mitarbeiter-Token unter Zahnrad → Portal-Verbindung. Mit Token lädt das Script die
  gebuchten Stunden gesammelt (bis 100 Tickets pro Aufruf) per API statt je Karte die Ticket-Seite. Der Token liegt in
  `GM_setValue`, geht nur an `portal.beyonder.de`; ohne Token bleibt alles wie bisher. Hinweis mit Frist ist vorbereitet,
  aber aus, bis der Endpunkt (#1968) live ist.

## 2026.10.56

- Aktivitäts-Chip reagiert jetzt auf Hover und Tab-Fokus: GitLabs unsichtbarer Karten-Link lag über dem Chip und hat die
  Maus abgefangen, ein Klick öffnete nur die Karte. Der Chip liegt jetzt darüber wie die übrigen Footer-Elemente.

## 2026.10.55

- Der Aktivitäts-Chip berücksichtigt jetzt auch Buchungen aus dem Portal: die jüngste Buchung zählt wie jede andere
  Aktivität, und der Verlauf listet sie mit Stunden, Mitarbeiter und Titel. Das Portal liefert nur ein Datum ohne
  Uhrzeit, deshalb steht bei Buchungen „heute“ oder die Zahl der Tage. Gelesen wird die Buchungstabelle der
  Portal-Ticketseite, die für den Fortschrittsbalken ohnehin geladen wird (kein zusätzlicher Request).

## 2026.10.54

- Neuer Aktivitäts-Chip im Karten-Footer, hinter der Uhr: Puls-Icon mit dem Alter der letzten Aktivität am Ticket oder
  MR, grün unter 3 Tagen, gelb bis 7, rot darüber. Beim Hover (oder Tab-Fokus) öffnet sich ein Verlauf mit bis zu fünf
  Einträgen (Kommentare, Spaltenwechsel, MR erstellt/aktualisiert) samt genauer Uhrzeit und Link zum Ticket. Der Chip
  braucht nur eine Ticket-Liste pro Projekt, MR-Liste und Label-Events liegen schon im Cache; Kommentare lädt erst der
  Hover. Abschaltbar unter Anzeige → Letzte Aktivität.

## 2026.10.53

- Lange Spalten-Labels: Reicht der Platz nicht, fällt der Scope-Teil („Workflow“) ganz weg statt als schmaler Balken
  stehen zu bleiben; der Name endet mit „…“ und hat Abstand zu Median/Σ SP. Der volle Name steht im Tooltip.

## 2026.10.52

- Schätzungs-Badge sitzt auf allen Board-Karten bündig oben rechts, auch bei langen Titeln (bisher in beweglichen
  Spalten 24px weiter innen als in Closed). Beim Hover gleitet er nach links und macht GitLabs Verschiebe-Menü Platz.

## 2026.10.51

- Nach dem Scan-Limit (80 Portal-Abfragen pro Durchlauf) legt das Script nach 2 Sekunden selbst einen weiteren Durchlauf
  nach. Bisher blieben die übrigen Karten ohne Balken, bis sich auf der Seite zufällig etwas änderte (fiel vor allem
  in der Closed-Spalte beim Scrollen auf).

## 2026.10.50

- Closed-Spalte bekommt ihr Auge jetzt auch, wenn GitLab dort keine Button-Gruppe (`+`/`⚙`) zeichnet: das Script
  setzt eine eigene neben den Zähler. Damit lässt sich die Closed-Ansicht aus 2026.10.49 überhaupt einschalten.

## 2026.10.49

- Closed-Spalte: Schaltest du ihr Auge an, läuft das Script nur auf Tickets, die in den letzten 28 Tagen geschlossen
  wurden (Balken, MR-Badge, Ticket-Aktionen; keine Verweildauer-Uhr). Ältere Karten bekommen nur das SP-Badge.
  Zeitraum pro Board einstellbar: Zahnrad → Dieses Board → „Closed-Spalte“ (1–40 Tage). Eine API-Abfrage pro Board,
  5 Minuten zwischengespeichert.

## 2026.10.48

- Ohne Portal-URL und Projekt-ID zeigen die Spalten kein Auge mehr (es hätte nichts zu schalten); das Gruppieren
  bleibt.

## 2026.10.47

- Timebox-Schätzungen auch ohne „Timebox:“/„Spike:“ und in Tagen: `(4h)`, `(3 Std.)`, `(1 Tag)`, `[2d]` werden als
  Badge erkannt (`Timebox 1 Tag`). Eigene Muster: Gruppe 2 ist optional die Einheit.

## 2026.10.46

- Neu: Klick auf einen Schätzungs-Badge einer Board-Karte zeigt nur noch Karten mit derselben Schätzung, erneuter
  Klick zeigt wieder alle. Gilt bis zum Neuladen.

## 2026.10.45

- Neu: **SP-Summe im Spalten-Header** (`Σ 13 SP`) für Label-Spalten und Closed. Zählt alle Tickets der Spalte per
  GitLab-API, nicht nur die geladenen Karten, und berücksichtigt die Filter der Suchleiste. Schalter unter Anzeige →
  Board-Karten, Unterpunkt von „Schätzung als Badge“.

## 2026.10.44

- Neu: Schalter **Warnung bei fehlender Portal-URL** unter Zahnrad → Dieses Board. Aus = kein gelber Toast auf
  Boards, die bewusst ohne Portal laufen.

## 2026.10.42

- „Zweites Portal-Projekt“ und „Weitere Projekt-IDs“ zusammengelegt: ein Feld **Weitere Projekt-IDs** pro Board
  (Tab „Dieses Board“, bis zu 3, je ein eigener Balken). Eine bisher eingetragene zweite Projekt-ID und die bisherige
  globale ID-Liste werden automatisch übernommen. Der orange Balken und der Hinweis „In beiden Portal-Projekten
  gefunden“ entfallen.
- Konfigurations-Export und Konfigurations-Link enthalten jetzt `extraProjectIds`; Importe im alten Format
  (zweite Projekt-ID) werden weiter angenommen.
- Anzeigen, Debug-Logs und MR-Buttons lesen nur noch die globalen Feature-Schalter; die alten Werte von vor den
  Feature-Schaltern werden nicht mehr berücksichtigt.
- Aufgeräumt: ungenutzte Host-Konfiguration, wirkungslose Versions-Bereinigung, doppelte localStorage-Helfer und
  Prüfungen, die nie greifen konnten, entfernt.

## 2026.10.41

- Aufgeräumt, ohne sichtbare Funktionsänderung: Ticket-Detail und MR-Seite laden über einen gemeinsamen Weg, die
  Zeile „Timesheet | Balken | Portal" wird an allen fünf Stellen von einem Helfer gebaut, GitLab-API-Aufrufe und
  ihr Caching laufen über zwei gemeinsame Helfer.
- Geteilte Scoped Labels werden einmal pro Scan angewendet statt dreimal (weniger Layout-Arbeit bei jeder DOM-Änderung).
- Liefert das Portal die Stunden im title-Attribut, wird das Dokument nicht mehr ein zweites Mal nach „Booked Hours"
  durchsucht.
- Stunden werden auf zwei Nachkommastellen gerundet angezeigt (keine Float-Reste wie 6.4999999h).

## 2026.10.40

- Schätzungs-Badge pro Board abschaltbar: Zahnrad → Dieses Board → „Schätzung als Badge auf diesem Board“. Boards ohne
  SP/Timeboxen zeigen dann kein rotes `? SP` mehr auf jeder Karte. Der globale Schalter unter Anzeige zeigt per Chip,
  auf wie vielen Boards er überstimmt ist.
- Neuer Unterpunkt „Schätzung aus dem Titel nehmen“ (Standard an): ausgeschaltet bleibt `(3 SP)` zusätzlich zum Badge im
  Titel stehen, damit andere Scripte die SP weiter aus dem Titel zählen können.

## 2026.10.39

- Aufgeräumt, ohne sichtbare Funktionsänderung: feste Stile (Fortschrittsbalken, Toast, Einstellungs-Panel, Tabs,
  Schalter, Dropdown-Menüs, Zahnrad- und MR-Buttons) liegen jetzt im Stylesheet statt inline im Code.
- Schalter sind native Checkboxen (`role=switch`), per CSS gezeichnet.
- Hintergrund- und Textfarbe der Toolbar und des Panels kommen aus GitLabs CSS-Variablen; ein Theme-Wechsel baut die
  Toolbar nicht mehr neu auf. Die Dark-Mode-Erkennung wird gecacht statt für jede Karte neu berechnet.
- Füll-Animation und Hover des Fortschrittsbalkens laufen per CSS statt per JavaScript-Listener pro Karte.
- Fix: Der Balken auf der MR-Seite wird ab 80 % verbrauchter Stunden gelb, wie auf dem Board und im Ticket-Detail
  (blieb dort grün).

## 2026.10.38

- Ticket-Detail und MR-Seite fragen das Portal nicht mehr bei jedem Scan erneut an, wenn eine Anfrage fehlschlägt oder
  keine Daten liefert, und respektieren die Projekt-Sperre nach Fehlern (wie das Board).
- Baut GitLab die Toolbar neu, werden die Listener des alten Einstellungs-Panels jetzt abgeräumt (vorher sammelten
  sie sich an).
- Die Board-Kennung wird nicht mehr für jede Karte bei jedem Scan in den localStorage geschrieben, nur noch bei Wechsel.

## 2026.10.37

- Einstellungen neu aufgebaut: vier Tabs (Anzeige, Dieses Board, Erweitert, Experimente) statt verschachtelter
  aufklappbarer Bereiche. Im Kopf der Hauptschalter „Aktiv/Pausiert“, im Fuß Datenstand und „↻ Daten neu laden“.
- Anzeige: Unterreiter Board-Karte, Ticket, Merge Request und Topbar, jeder Schalter mit kurzer Beschreibung,
  Unterpunkte eingerückt direkt unter ihrem Eltern-Feature. Jeder Unterreiter hat eine angepinnte Vorschau, simuliert
  mit Beispieldaten, aber mit denselben Funktionen gezeichnet wie Board, Ticket- und MR-Seite (die Board-Karte nutzt eine
  Karte dieses Boards als Gerüst); Hover auf einem Schalter umrandet sein Element. Portal-Buttons und Ticket-Aktionen sind jetzt pro Ort (Karte, Ticket, MR)
  getrennt schaltbar, das ⋮-Menü auf der Karte hat einen eigenen Schalter.
- Dieses Board: Portal-Verbindung mit Status; ein noch nicht eingerichtetes Board öffnet direkt hier mit nummerierten
  Feldern. Spalten für den roten Rahmen als Chips, Ticket-Aktionen mit Vorschau der Buttons. „Weitere Projekt-IDs“
  sitzen jetzt neben dem zweiten Portal-Projekt.
- Erweitert: Sprache als Umschalter, Schätzungs-Muster mit Gültigkeitsanzeige und „Auf Standard zurücksetzen“,
  Diagnose-Werkzeuge als beschriftete Zeilen, „Alle lokalen Daten löschen“ abgesetzt in einer roten Gefahrenzone.
- Schalter in GitLab-Blau, ganze Zeile klickbar; Tabs per Pfeiltasten bedienbar.
- Das Panel fährt von rechts herein und nach rechts hinaus (ohne Ausblenden); Reiter und Unterreiter gleiten beim
  Wechsel kurz aus der Richtung ein (aus bei `prefers-reduced-motion`).

## 2026.10.36

- Update-Hinweis deutlicher: gelber Kasten oben im Panel über der Status-Karte mit Schritt-für-Schritt-Anleitung (Tampermonkey-Dashboard),
  statt einer unauffälligen Zeile unter der Status-Karte; Trennlinie im Update- und Rate-Limit-Hinweis entfernt.
- ↻-Knopf heißt jetzt „Daten neu laden“, die Zeitangabe „Daten geladen“, damit beides nicht mehr wie ein Script-Update wirkt.

## 2026.10.35

- Schätzungs-Badge im Ticket-Detail, im Drawer und auf der MR-Seite vertikal mittig zum Titel statt leicht nach unten versetzt.

## 2026.10.34

- Schätzungs-Badge im Ticket-Detail, im Drawer und auf der MR-Seite größer: skaliert jetzt mit der Titelschrift,
  statt in fester Badge-Größe neben der großen Überschrift zu verschwinden. Board-Karten unverändert.

## 2026.10.33

- Schätzung als Badge am Titel (#16) auf Board-Karten, im Ticket-Detail (auch Drawer und mitlaufender Kopf) und auf
  der MR-Seite: `(3 SP)` erscheint als grünes `3 SP`, `(Timebox: 4h)` / `[Spike 2h]` als
  gelbes `Timebox 4h`, ohne Schätzung ein rotes `? SP` (nicht bei MRs). Nur die Anzeige ändert sich, der GitLab-Titel bleibt.
  Schaltbar unter Globale Einstellungen → Karten; eigene Muster (Regex, eine Zeile pro Muster) unter Erweitert.
- Bei schmalem Fenster kürzen sich die Breadcrumbs, MR-Buttons und Zahnrad bleiben rechts in derselben Zeile.

## 2026.10.32

- Nach dem GitLab-Update (ohne `#js-injected-page-breadcrumbs`) sitzen Einstellungs-Icon und die beiden MR-Buttons
  wieder in der Breadcrumb-Zeile, statt in eine zweite Zeile bzw. in die Aktionsleiste zu rutschen.

## 2026.10.30

- Ticket-Assignee-Buttons im MR: MR-Assignee, MR-Author und MR-Reviewer haben jetzt je einen eigenen Button (doppelte
  Personen nur einmal), statt Author oder Reviewer je nach Rolle.

## 2026.10.29 / 2026.10.31

- Split-Labels auch in der MR-Sidebar und bei eingeklappter linker GitLab-Navigation.

## 2026.10.28

- Split-Labels für alle Scoped Labels (`scope::Name`), nicht mehr nur `workflow::`.

## 2026.10.27

- Die MR-Buttons „R" (Reviewer) und „A" (Assignee) filtern jetzt nach dem eingeloggten GitLab-User statt nach einem
  fest eingetragenen Benutzernamen.

## 2026.10.26

- Split-Labels im Ticket-Detail behalten ihren Entfernen-Button (`×`).

## 2026.10.20 – 2026.10.24

- Rechte Hälfte der Split-Labels nutzt die Label-Farbe als Schrift (wie GitLab), bei zu wenig Kontrast
  aufgehellt bzw. abgedunkelt.
- Toolbar wird neu aufgebaut, wenn GitLab sie beim Neu-Rendern entfernt.
- Startzeile `v<Version> injiziert auf …` immer in der Konsole (auch ohne Debug).
- Start-Absturz beim Laden des Progress-Caches behoben.

## 2026.10.19

- „Anzeigen" aus entfernt jetzt auch die Spalten-Buttons (Sortierung blieb sichtbar) und unterdrückt den
  Auto-Selbsttest-Toast. Übrig bleibt nur die Toolbar zum Wiedereinschalten.

## 2026.10.18

- Dropdowns (Ticket-Aktionen, Spalte sortieren, MRs) im Stil der GitLab-Dropdowns: Kopfzeile mit Titel und Trennlinie,
  größere Zeilen mit Hover; MR-Einträge zeigen Titel und darunter `!iid`.

## 2026.10.17

- Mehrere MRs zu einem Ticket: Das MR-Badge öffnet jetzt ein Dropdown mit allen MRs (statt einer gefilterten
  MR-Suche); Auswahl öffnet den MR in einem neuen Tab.

## 2026.10.16

- Platzhalter (Skeletons) auch für die Verweildauer auf der Karte und den Median im Spaltenkopf, solange die
  Label-Events laden. Geladene Werte (Progress-Bar, Verweildauer, Median, MR-Badge) blenden weich ein
  (bei „Bewegung reduzieren“ ohne Animation).

## 2026.10.15

- Verweildauer robuster: Ein versehentliches Verschieben in eine andere Spalte und gleich wieder zurück (unter
  15 Minuten) unterbricht den Aufenthalt nicht mehr. Außerdem zählt ein früherer Aufenthalt nicht mehr als „seit X
  Tagen“, wenn das Spalten-Label gar nicht mehr am Ticket liegt (z. B. Label-Events noch nicht aktuell nach dem
  Verschieben) – dann beginnt die Verweildauer bei 0.

## 2026.10.14

- Einstellungs-Panel neu gestaltet: Abschnitte als Karten mit Chevron, feste Kopf- und Speichern-Leiste, Schalter in
  zwei Spalten, Status-Karte (Version, Anzeige, Aktualisierung) oben, GitLab-Formularfelder mit Beschriftung und
  Hinweisen statt Großbuchstaben-Überschriften; redundante „Aktuell:“-Zeilen entfallen.
- Kein „Einstellungen speichern“-Button mehr: Änderungen an der Projekt-Konfiguration werden entprellt (0,7 s) sofort
  übernommen, das Board lädt ohne Seiten-Reload neu und das geänderte Feld leuchtet kurz grün. Ungültige Eingaben
  werden nicht gespeichert, sondern am Feld erklärt.

## 2026.10.13

- Einstellungen als Seitenpanel nach dem Vorbild von GitLabs Ticket-Vorschau: rechts angedockt unter der Top-Bar, etwa
  die halbe Fensterbreite (min. 480 px), mit Titel und Schließen-Button; schließt auch mit Escape oder Klick daneben.
- MR-Badge auf den Karten hat jetzt einen Hover-Zustand (Hintergrund + Unterstreichung, ohne Layout-Sprung).

## 2026.10.12

- Einstellungsmenü größer (Breite 400 px, Zoom 1.15) und mit GitLab-Buttons: Datentools, Experimente-Buttons,
  „Jetzt aktualisieren“ und „Einstellungen speichern“ nutzen `btn gl-button` (Standard bzw. `btn-confirm`) statt der
  Eigenbau-Optik mit festen Farben.

## 2026.10.11

- Buttons um die Progress-Bar (Portal ↗, Timesheet, Ticket-Aktionen im MR, Assignee-Schnellauswahl) nutzen jetzt
  GitLabs eigene Button-Klassen (`btn gl-button btn-default btn-sm`) statt der dunklen Eigenbau-Pillen: 24 px große
  Icon-Buttons mit GitLab-Rahmen, -Hover und -Fokusring, passend zu Zahnrad und Plus im Spalten-Header.

## 2026.10.10

- Ticket-Aktionen auf Karten: Klick öffnet das Ticket nicht mehr. Ursache (live im Board gemessen): GitLab legt einen
  unsichtbaren Link (`a.board-card-button`, `inset-0`) über die Karte; der Button hatte weder `position` noch
  `z-index` und lag darunter. Die Hitbox war nie das Problem.
- Spalten-Header: Bei knappem Platz schrumpft der Scope-Teil („Workflow“) zu einem schmalen Farbbalken, damit mehr
  vom Label-Namen sichtbar bleibt.

## 2026.10.9

- Spalten-Header: Label sitzt auf einer Linie mit den Icons (GitLabs `h2` hatte 20px/10px Standard-Abstand und stand
  ~5px zu tief; live im Board gemessen).

## 2026.10.8

- Split-Labels: lange Titel werden mit „…“ gekürzt (volle Beschriftung im Tooltip) statt die Buttons aus dem Header zu
  schieben; in eingeklappten Spalten bleibt GitLabs Original stehen.
- Ticket-Aktionen: eigenes Drei-Punkte-Icon (unabhängig vom GitLab-Sprite); Maus-/Pointer-Events werden schon am
  `document` gestoppt, damit die Karte das Ticket-Detail nicht öffnet.
- Hover-Zustand für alle Script-Buttons (Portal-, Timesheet-, Aktions- und Einstellungs-Buttons).

## 2026.10.7

- Sortieren jetzt pro Spalte: Sortier-Icon im Spalten-Header (neben dem Auge) mit „Unassigned nach oben“ und
  „Nach Assignee gruppieren“. Die globalen Knöpfe unter Erweitert sind entfallen.
- Ticket-Aktionen: Klick öffnet nicht mehr das Ticket-Detail; Optik jetzt wie GitLabs Icon-Buttons (Drei-Punkte-Icon,
  im Issue-Detail mit Text).
- Split-Labels sitzen auf einer Linie mit den Icons im Spalten-Header (Höhe/Ausrichtung des Originals übernommen).

## 2026.10.6

- Übernommen: Warnfarbe (gelb ab 80 %), Stale-while-revalidate, Cache-Alter, Aktualisieren ohne Reload, weitere
  Portal-Projekt-IDs, Fehlerprotokoll, Median-Verweildauer mit Verlauf, Verweildauer-Cache, Update nach Drag & Drop,
  Changelog im Update-Hinweis, Auto-Selbsttest, englische Oberfläche (teilweise).
- Neu: Ticket-Aktionen als Dropdown mit Blitz-Icon (Karte und Issue-Detail); Knöpfe „Unassigned nach oben“ und „Nach Assignee gruppieren“.
- Split-Labels jetzt auch im Issue-Detail, Board-Drawer und MR-Detail.
- Entfernt: Spalten-Summe, „nur überzogene“, Schwellen pro Spalte, Sortierung nach Auslastung, MR-Marker (Draft,
  Konflikt, Stale), `[!Label]`, ↻ pro Karte, Prognose, Timesheet-Vorbefüllung.
- Bleibt Experiment: Pipeline-Status am MR-Badge, Konfig-Link.

## 2026.10.5

- Neu: Menü „Experimente (zum Testen)“ unter Zahnrad → Globale Einstellungen → Erweitert. Alle Experimente sind
  standardmäßig aus und einzeln schaltbar.
- Spalten-Summe, Filter „nur überzogene“, Warnschwellen (auch pro Spalte), Sortierung nach Auslastung.
- MR-Badge: Pipeline-Status, Draft-/Konflikt-/Approval-Marker, Stale-Hinweis.
- Ticket-Aktionen: Bestätigung per `[!Label]`, auch im Issue-Detail und auf Karten.
- Cache: Stale-while-revalidate, ↻ pro Karte, Cache-Alter, Aktualisieren ohne Reload, weitere Portal-Projekt-IDs,
  Fehlerprotokoll.
- Zeit: Verlauf pro Spalte, Median, persistenter Verweildauer-Cache, Update nach Drag & Drop, Prognose,
  Timesheet-Link mit Titel.
- Betrieb: Konfig-Link, Changelog im Update-Hinweis, Auto-Selbsttest nach Update, teilweise englische Oberfläche.
