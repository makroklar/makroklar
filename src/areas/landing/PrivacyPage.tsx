import { LegalPage, LegalSection } from './components/shared/LegalPage';
import { Todo } from './components/shared/Todo';

export function PrivacyPage() {
  return (
    <LegalPage
      title="Datenschutz"
      notice="Entwurf ohne rechtliche Prüfung. Die markierten Angaben fehlen noch. Vor der Veröffentlichung ergänzen und prüfen lassen, besonders sobald weitere Dienste dazukommen."
    >
      <LegalSection title="Verantwortliche Stelle">
        <p>Verantwortlich für die Datenverarbeitung auf dieser Website ist:</p>
        <p><Todo>Name, Anschrift und E-Mail der Verantwortlichen (wie im Impressum)</Todo></p>
      </LegalSection>

      <LegalSection title="Überblick">
        <p>
          makroklar hat zwei Bereiche. Gäste können Speisekarten mit Nährwert- und Allergenangaben ohne Konto ansehen.
          Restaurants legen ein Konto an und pflegen darin ihre Gerichte, Rezepte und Lebensmittel. Wir verarbeiten
          nur die Daten, die für diese Funktionen nötig sind. Wir verkaufen keine Daten und nutzen sie nicht für Werbung.
        </p>
      </LegalSection>

      <LegalSection title="Hosting und Server-Logs">
        <p>
          Diese Website wird bei Vercel Inc. gehostet. Bei jedem Aufruf verarbeitet der Hoster technisch notwendige
          Daten wie IP-Adresse, Zeitpunkt, aufgerufene Seite und Browsertyp, um die Website auszuliefern und vor
          Angriffen zu schützen. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Unser berechtigtes Interesse ist
          ein sicherer und stabiler Betrieb.{' '}
          <Todo>Region der Vercel-Funktionen, Auftragsverarbeitungsvertrag und Drittlandtransfer (z. B. EU-US Data Privacy Framework) ergänzen</Todo>
        </p>
      </LegalSection>

      <LegalSection title="Restaurant-Konto und Datenbank">
        <p>
          Wenn du ein Restaurant-Konto anlegst, speichern wir deine E-Mail-Adresse und dein Passwort (nur verschlüsselt
          als Hash). Außerdem speichern wir die Daten, die du eingibst: Name, Anschrift und Website des Restaurants,
          Gerichte, Rezepte, Lebensmittel, Allergen- und Zusatzstoffangaben sowie hochgeladene Fotos von Gerichten.
          Veröffentlichte Gerichte sind für Gäste sichtbar.
        </p>
        <p>
          Konto und Daten liegen bei Supabase Inc., die für uns Datenbank, Anmeldung und Dateispeicher betreibt.
          Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO, weil wir die Daten brauchen, um dir den Dienst bereitzustellen.{' '}
          <Todo>Region des Supabase-Projekts, Auftragsverarbeitungsvertrag und Drittlandtransfer ergänzen</Todo>
        </p>
        <p>
          Die Daten bleiben gespeichert, solange dein Konto besteht. Wenn du dein Konto löschen möchtest, schreib uns;
          dann löschen wir Konto und Restaurantdaten. <Todo>Ablauf und Frist der Kontolöschung festlegen</Todo>
        </p>
      </LegalSection>

      <LegalSection title="Cookies und lokale Speicherung">
        <p>
          Wenn du dich als Restaurant anmeldest, setzen wir Cookies, die dich angemeldet halten. Ohne sie funktioniert
          die Anmeldung nicht. Diese Cookies sind technisch notwendig (§ 25 Abs. 2 Nr. 2 TDDDG). Sie werden gelöscht,
          wenn du dich abmeldest oder die Sitzung abläuft.
        </p>
        <p>
          Beim Freistellen von Fotos merkt sich dein Browser im lokalen Speicher, ob die Grafikkarte dafür funktioniert
          hat. Dieser Eintrag enthält keine personenbezogenen Daten und bleibt auf deinem Gerät.
        </p>
        <p>Wir setzen keine Tracking-Cookies, keine Analyse-Dienste und keine Werbung ein.</p>
      </LegalSection>

      <LegalSection title="Fotos freistellen">
        <p>
          Du kannst den Hintergrund eines Gericht-Fotos automatisch entfernen lassen. Das Foto wird dabei nur in deinem
          Browser bearbeitet und nicht an Dritte gesendet. Beim ersten Mal lädt dein Browser dafür ein KI-Modell von
          Hugging Face (Hugging Face Inc., USA) und die nötige Rechensoftware von jsDelivr. Dabei sehen diese Anbieter
          deine IP-Adresse und den Zeitpunkt. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Die Funktion startet nur,
          wenn du sie selbst auswählst.
        </p>
      </LegalSection>

      <LegalSection title="Lebensmittelsuche">
        <p>
          Bei der Suche nach Lebensmitteln nutzen wir den Bundeslebensmittelschlüssel (BLS) und die offene Datenbank
          Open Food Facts. Die Anfrage an Open Food Facts stellt unser Server, nicht dein Browser. Dabei wird nur der
          Barcode oder Suchbegriff übermittelt, nicht deine IP-Adresse oder deine Kontodaten.
        </p>
      </LegalSection>

      <LegalSection title="Kontaktformular">
        <p>
          Wenn du uns über das Formular schreibst, verarbeiten wir deine Angaben (Name, E-Mail-Adresse, optional
          Betrieb, Nachricht), um deine Anfrage zu beantworten. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO, wenn
          es um eine Zusammenarbeit geht, sonst Art. 6 Abs. 1 lit. f DSGVO. Die Nachricht wird über den E-Mail-Dienst
          Resend (Resend Inc., USA) an uns zugestellt und nicht in unserer Datenbank gespeichert. Wir löschen sie,
          sobald deine Anfrage erledigt ist und keine Aufbewahrungspflicht besteht.{' '}
          <Todo>Angaben zu Resend (Region, Auftragsverarbeitungsvertrag) ergänzen</Todo>
        </p>
      </LegalSection>

      <LegalSection title="Schriftarten">
        <p>Die Schrift Poppins wird lokal von unserem Server geladen. Es werden dafür keine Daten an Google übertragen.</p>
      </LegalSection>

      <LegalSection title="Deine Rechte">
        <p>
          Du hast das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der
          Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20) und Widerspruch gegen Verarbeitungen auf Grundlage
          berechtigter Interessen (Art. 21). Schreib uns dafür einfach an die oben genannte Adresse.
        </p>
        <p>
          Außerdem kannst du dich bei einer Datenschutz-Aufsichtsbehörde beschweren, zum Beispiel bei der Behörde
          deines Wohnorts oder der für uns zuständigen Behörde. <Todo>Zuständige Aufsichtsbehörde ergänzen</Todo>
        </p>
      </LegalSection>
    </LegalPage>
  );
}
