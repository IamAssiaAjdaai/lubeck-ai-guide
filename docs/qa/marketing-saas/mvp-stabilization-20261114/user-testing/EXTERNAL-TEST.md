# Externer Produkttest · Voraussetzungen

Der lokale Produktdurchlauf nutzt zwei getrennte Browserprofile und Konten, isoliertes PostgreSQL, privaten Medienspeicher, lokales Mailverzeichnis, geschlossene Registrierung und gesperrten Provider-Netzwerkzugriff. Der Rechner bindet an Loopback. Er eignet sich für die manuelle Prüfung am Mac.

Vor einem externen Test sind drei Dinge offen:

1. **Freigabe und Zugang.** Der Owner wählt die Teilnehmenden und autorisiert eine befristete Testumgebung. Bereitstellung nur hinter einem HTTPS-Zugang für einzeln freigegebene Personen. Jede Person erhält ein separates Wirkfaden-Konto. Öffentliche Registrierung bleibt geschlossen. Die beiden lokalen QA-Zugangsdaten bleiben lokal.
2. **Betriebsprofil.** Die aktuelle API erzwingt Loopback, Better Auth erwartet die lokale Origin, sichere Cookies sind für diesen Modus abgeschaltet und Verifizierungslinks landen im privaten lokalen Mailverzeichnis. Für den externen Test eine eigene Konfiguration für die genehmigte HTTPS-Origin, sichere Cookies, vertrauenswürdige Proxy-Header, einen privaten Einladungsweg, isolierte Datenbank und private Medien vorbereiten und überprüfen. Keine Weiterleitung auf den lokalen Vite-Entwicklungsserver. Nur gebaute statische Assets und der isolierte API-Prozess erhalten Zugriff hinter der Zugangsschicht.
3. **Abnahme der konkreten Umgebung.** Prüfe Anmeldung und Zugangsentzug, Fremdmandanten-Denials, Image- und Exportzugriff, Backup und Wiederherstellung, Datenschutzregeln und Löschfrist mit synthetischen Daten. Halte den Providerzugriff, Zahlungen und Veröffentlichung gesperrt. Bei Problemen Zugang schließen, Prozesse stoppen, Sitzungen widerrufen und Testdaten nach der vereinbarten Frist löschen.

Code und Tester-Feedbackfluss sind lokal bereit. Externe Infrastruktur wurde nicht bereitgestellt. Die getrennte redaktionelle Human Acceptance bleibt PENDING.
