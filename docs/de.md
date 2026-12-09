# AnyList

AnyList-Einkaufslisten: Artikel anzeigen, hinzufügen und abhaken.

## Installation

1. Öffne in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suche **AnyList** und klicke auf **Installieren**.
3. Warte, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffne den Reiter **Konfiguration**, gib **E-Mail** und **Passwort** deines AnyList-Kontos ein und speichere. **Verbindung testen** prüft die Zugangsdaten und zeigt die Anzahl der gefundenen Einkaufslisten. Das Aktualisierungsintervall (60 bis 3600 Sekunden, standardmäßig 300) legt fest, wie oft die Listen gelesen werden.

AnyList hat keine offizielle API: Die Integration nutzt die der AnyList-Web-App über die Cloud (Internetzugang erforderlich). Das Passwort wird von Gladys wie jede geheime Einstellung gespeichert; die Sitzungstoken liegen im privaten Datenvolumen der Integration.

## Nutzung

Starte die **Geräteerkennung**: Jede Einkaufsliste deines Kontos wird ein Gerät mit einem Zähler **Zu kaufende Artikel**. Mit dir geteilte Listen sind enthalten.

### Szenen und Dashboards

**Auslöser** (wenn sich in AnyList etwas ändert, etwa wenn jemand aus der Familie am Handy einen Artikel hinzufügt):

- **Artikel hinzugefügt**: Filter nach Liste; Variablen `list_name` und `item`.
- **Artikel abgehakt**: gleicher Filter, gleiche Variablen.

Änderungen durch eine Gladys-Szene oder ein Widget lösen nichts aus, damit sich eine Szene nicht selbst auslöst. Das erste Lesen nach dem Start merkt sich nur den aktuellen Stand.

**Szenenaktionen**: **Artikel hinzufügen** (ohne Duplikat, wenn er schon offen ist; ein abgehakter Artikel kommt zurück), **Artikel abhaken**, **Artikel wieder öffnen**, **Artikel entfernen** (Artikel werden über den Namen gefunden, ohne Beachtung der Groß-/Kleinschreibung) und **Alle Artikel abwählen**. Sie liefern `found` / `added` und `to_buy` (verbleibende Artikel) für die folgenden Aktionen.

**Widget** _Einkaufsliste_: Wähle in den Widget-Einstellungen eine Liste. Es zeigt den Live-Zähler, die ersten zu kaufenden Artikel und die Schaltflächen **Aktualisieren** und **Alle abwählen**.

## Hilfe

Eine Frage oder ein Problem? Frage im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffne ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-anylist/issues).
