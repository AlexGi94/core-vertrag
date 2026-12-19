// Einstellungen der CORE Vertrags-App.
// clientId und tenantId kommen aus der App-Registrierung in Microsoft Entra
// (portal.azure.com → App-Registrierungen → "CORE Vertrags-App" → Übersicht).
// Solange sie leer sind, funktioniert die App ohne Microsoft: Vertrag ausfüllen,
// unterschreiben und PDF herunterladen geht, Senden und Ablegen nicht.
window.CORE_CONFIG = {
  clientId: "7b7111fc-c62f-4521-857a-9a77ae9a5fbe",
  tenantId: "8a20aee2-cc8d-4dcf-beac-989c64db8775",

  // Von dieser Adresse geht die Kopie an das Mitglied.
  // Das angemeldete Konto braucht dafür "Senden als" auf dieses Postfach.
  absender: "kontakt@core-darmstadt.com",

  // Interne Info "Neuer Vertrag – Virtuagym anlegen" (mit allen Daten und PDF) geht an:
  internAn: "kontakt@core-darmstadt.com",

  // Optional: zusätzliche Kopie an das Studio (leer lassen = keine).
  bccStudio: "",

  // Ablage: Ordner im OneDrive des angemeldeten Kontos.
  // Darunter legt die App automatisch einen Ordner pro Jahr an.
  driveBasis: "/me/drive",
  ablageOrdner: "Mitgliedsverträge"
};
