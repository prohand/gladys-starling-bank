# Starling Bank

Verfolgen Sie in Gladys den Stand Ihrer [Starling-Bank](https://www.starlingbank.com)-Konten und Sparbereiche, stellen Sie ihn im Zeitverlauf dar und reagieren Sie in Ihren Szenen auf Geldeingänge und -ausgänge.

Die Integration liest die öffentliche Starling-API (Cloud) mit einem persönlichen Zugriffstoken **nur zum Lesen**: Sie kann niemals Geld bewegen.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store der externen Integrationen.
2. Suchen Sie **Starling Bank** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

1. Melden Sie sich im [Starling-Entwicklerportal](https://developer.starlingbank.com/) mit der E-Mail-Adresse Ihres Starling-Kontos an und verknüpfen Sie Ihr Konto.
2. Erstellen Sie ein **persönliches Zugriffstoken** (_personal access token_) mit diesen Berechtigungen: `account:read`, `balance:read` und `savings-goal:read`.
3. Öffnen Sie in Gladys den Reiter **Konfiguration** der Integration und fügen Sie das Token ein.
4. Lassen Sie **Umgebung** auf _Produktion_ (wählen Sie _Sandbox_ nur für ein Test-Token eines Starling-Sandbox-Kontos).
5. **Aktualisierungsintervall**: wie oft die Kontostände gelesen werden, in Sekunden (standardmäßig 300, mindestens eine Minute).
6. Speichern Sie und klicken Sie auf **Verbindung testen**: Die Meldung nennt die gefundenen Konten und Sparbereiche.

## Geräte

Öffnen Sie den Reiter **Erkennung** und fügen Sie die gewünschten Geräte hinzu:

- **Starling _Kontoname_**, eines pro Konto, mit:
  - **Verfügbarer Kontostand** (_Effective balance_): einschließlich ausstehender Umsätze (noch nicht gebuchte Kartenzahlungen);
  - **Gebuchter Kontostand** (_Cleared balance_): ohne sie;
  - **Ausstehende Umsätze** (_Pending transactions_): der noch ausstehende Betrag.
- **Starling space _Name_**, eines pro offenem Sparbereich, mit dem **gesparten Betrag** (_Saved_) und dem **Ziel** (_Target_, falls der Bereich eines hat).

Die Beträge sind in der Kontowährung (Pfund Sterling, Euro oder US-Dollar) und behalten ihren Verlauf für die Diagramme. Ein später eröffneter Sparbereich erscheint bei der nächsten Aktualisierung von selbst.

## Szenen und Dashboards

**Szenenauslöser**

- **Kontostand geändert**: Der verfügbare Kontostand eines Kontos ist zwischen zwei Aktualisierungen gestiegen oder gesunken. Filter: Konto und Richtung (Geldeingang, Geldausgang). Variablen: Kontoname, neuer Kontostand, vorheriger Kontostand, Änderung (negativ bei Ausgaben), Währung.
- **Sparziel erreicht**: Ein Sparbereich hat sein Ziel erreicht. Variablen: Name des Sparbereichs, gesparter Betrag, Ziel, Währung.
- **Verbindung zu Starling verloren**: Die Kontostände können nicht mehr gelesen werden. Filter: Grund (Token abgelehnt, API nicht erreichbar).

Für einen Schwellenwert („Kontostand unter 50 £“) verwenden Sie den Standardauslöser **Gerätezustand** von Gladys auf der Funktion _Verfügbarer Kontostand_.

**Szenenaktionen**

- **Kontostände aktualisieren**: liest die API sofort. Ausgaben: Anzahl der Konten und der Sparbereiche.
- **Kontostand abrufen**: gibt den Stand eines Kontos (verfügbar oder gebucht) oder eines Sparbereichs an die nächsten Aktionen weiter, z. B. um ihn in einer Nachricht zu senden. Ausgaben: Kontostand, Währung, Name.

**Dashboard-Widget**

Das Widget **Starling-Kontostände** zeigt eine Kachel pro Konto, den Fortschritt jedes Sparbereichs (grün, wenn das Ziel erreicht ist) und eine Schaltfläche **Aktualisieren**. Schlägt eine Aktualisierung fehl, wird der Grund über den zuletzt bekannten Kontoständen angezeigt.

## Datenschutz

Das Token wird in Ihrem Gladys gespeichert und nur an die Starling-API gesendet. Nichts anderes verlässt Ihr Zuhause, und die Integration schreibt das Token nie in ihre Logs.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/prohand/gladys-starling-bank/issues).
