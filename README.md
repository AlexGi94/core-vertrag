# CORE Vertrags-App

Web-App für den Mitgliedsvertrag des CORE Sportclub Darmstadt (Gym One CS GmbH).
Läuft im Browser auf Tablet und Handy und lässt sich zum Startbildschirm hinzufügen.

**Ablauf:** Formular ausfüllen → Unterschriften (Antippen öffnet großes Unterschriftsfeld) →
Vertrags-PDF inkl. AGB → Kopie per E-Mail an das Mitglied und Ablage in OneDrive.

## Datenschutz
- In diesem Repository liegt nur der Programmcode. Keine Mitgliederdaten, keine Passwörter.
- Formular, Unterschriften und PDF entstehen im Browser des Geräts.
- Das PDF geht direkt vom Gerät an Microsoft 365 (Microsoft Graph): Mail und OneDrive.
- Auf dem Gerät bleibt nur die Microsoft-Anmeldung gespeichert. Formulardaten werden nur während
  einer Microsoft-Anmeldung kurz im Tab zwischengespeichert und danach gelöscht.

## Einstellungen
`config.js`: `clientId` und `tenantId` aus der App-Registrierung in Microsoft Entra, Absenderadresse,
Ablageordner.

## Vorlage ändern
`vertrag-vorlage.pdf` ist der Druck-Entwurf (2 Seiten mit AGB). Die App schreibt die Eingaben an feste
Positionen (`POS`, `CB`, `SIGPOS` in `app.js`). Bei geändertem Layout die Positionen anpassen.
`agb.html` ist die AGB-Ansicht in der App und muss zur Vorlage passen.
