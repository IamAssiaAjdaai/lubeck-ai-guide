import { CITYWALK_SUPPORT_EMAIL } from "@/lib/legal";
import type { LegalLocale } from "@/lib/legalPages";

/** Every statement here must be true of the product. Sample numbers are labelled as samples on the page. */
export const PARTNER_HOME_COPY = {
  de: {
    metaTitle: "CITYWALK | Hörstationen für Museen und Hotels",
    metaDescription: "Hörstationen für Museen und Hotels: Gäste scannen einen QR-Code und hören im Browser zu, ohne App und ohne Anmeldung.",
    nav: [{ href: "#ablauf", label: "Ablauf" }, { href: "#leistung", label: "Was Sie bekommen" }, { href: "#fragen", label: "Fragen" }],
    demoCta: "Demo vereinbaren",
    title: "Ihre Geschichte hört man jetzt auf jedem Handy",
    lead: "Wir machen aus Ihren Räumen, Objekten und Lieblingsorten kurze Hörstationen. Ihre Gäste scannen einen QR-Code und hören zu, ohne App und ohne Anmeldung.",
    howCta: "So funktioniert es",
    sign: { title: "Hören Sie rein", place: "Holstentor", hint: "Mit der Handykamera scannen. Keine App nötig." },
    player: { partner: "Ihr Logo, Ihr Name", caption: "Hörbeispiel. Wählen Sie eine Sprache und drücken Sie auf Abspielen. Deutsch und Englisch spricht eine KI-Stimme.", play: "Abspielen", pause: "Pause", back: "15 Sekunden zurück", forward: "15 Sekunden vor", position: "Position in der Aufnahme", language: "Sprache", error: "Die Aufnahme lässt sich gerade nicht abspielen." },
    howTitle: "Vom Schild zur Geschichte",
    steps: [
      { title: "Scannen", text: "Ihr Gast hält die Kamera auf das Schild am Objekt, an der Rezeption oder im Zimmer." },
      { title: "Zuhören", text: "Eine schlanke Seite öffnet sich mit Text und Ton. Zur Auswahl stehen nur Sprachen, für die es eine eigene Aufnahme gibt." },
      { title: "Weitergehen", text: "Wer mehr möchte, öffnet in der CITYWALK-App einen Rundgang durch die Stadt. Ihre Inhalte bleiben auch dort kostenlos." },
    ],
    walk: { title: "Aus einer Station wird ein Stadtrundgang", text: "CITYWALK startet in Lübeck. In der App werden Ihre Stationen zu einem Teil des Weges durch die Altstadt." },
    audienceTitle: "Für Häuser mit etwas zu erzählen",
    audiences: [
      { title: "Museen", points: ["Objekte erklären, für die auf der Wandtafel kein Platz ist", "Gäste in ihrer eigenen Sprache erreichen", "Neue Stationen ergänzen, ohne Leihgeräte zu verwalten"] },
      { title: "Hotels", points: ["Geschichte des Hauses und Empfehlungen an einem Ort", "Ein Schild im Zimmer statt einer Mappe voller Flyer", "Ein Spaziergang, der vor Ihrer Tür beginnt"] },
    ],
    offerTitle: "Das bekommen Sie",
    offers: [
      { title: "Ihr Auftritt", text: "Name, Logo, Kontakt und Öffnungszeiten stehen bei Ihren Stationen." },
      { title: "Ihr eigener Zugang", text: "Sie schreiben Texte und laden Fotos hoch. Wir prüfen jede Änderung, bevor Gäste sie sehen." },
      { title: "Fertige QR-Codes", text: "Für jede veröffentlichte Station gibt es einen Code zum Ausdrucken." },
      { title: "Kostenlos für Gäste", text: "Ihre Inhalte sind frei zugänglich, ohne Kauf und ohne Konto." },
    ],
    report: {
      title: "Jeden Monat sehen Sie, was gehört wird",
      text: "Der Bericht zeigt Scans, gestartete und zu Ende gehörte Aufnahmen, für jede Station und jede Sprache. Als Tabelle für Excel oder zum Drucken.",
      sample: "Beispieldaten, kein echter Partner",
      columns: ["Station", "Sprache", "Scans", "Gestartet", "Zu Ende gehört"],
      rows: [
        { stop: "Alte Küche", language: "Deutsch", scans: 64, started: 41, completed: 29 },
        { stop: "Alte Küche", language: "Englisch", scans: 38, started: 27, completed: 18 },
        { stop: "Festsaal", language: "Deutsch", scans: 52, started: 30, completed: 21 },
        { stop: "Festsaal", language: "Dänisch", scans: 17, started: 12, completed: 9 },
      ],
      total: "Gesamt",
    },
    trustTitle: "Vertrauen ist Teil des Angebots",
    trust: [
      { title: "Keine Cookies beim Zuhören", text: "Die Hörseite setzt keine Cookies und erstellt keine Profile. Wir zählen nur Summen pro Station, Sprache und Monat." },
      { title: "Von Menschen geprüft", text: "Kein Text und kein Foto erscheint automatisch. Jede Station wird vor der Veröffentlichung freigegeben." },
      { title: "KI mit klaren Grenzen", text: "Der KI-Guide in der App antwortet auf Grundlage geprüfter Quellen. Fehlen sie für einen Ort, bleibt er dort ausgeschaltet." },
    ],
    faqTitle: "Häufige Fragen",
    faq: [
      { title: "Brauchen unsere Gäste die App?", text: "Nein. Der QR-Code öffnet die Station im Browser. Die App ist für alle, die danach einen ganzen Rundgang machen möchten." },
      { title: "Wer schreibt die Texte?", text: "Sie können selbst schreiben oder uns Ihr Material geben. Vor der Veröffentlichung prüfen wir jeden Text." },
      { title: "Was passiert, wenn wir aufhören?", text: "Ihr Name und Ihr Logo verschwinden. Die Stationen selbst bleiben in CITYWALK veröffentlicht." },
    ],
    closing: { title: "Zeigen Sie uns einen Ort, den Ihre Gäste verstehen sollen", text: "In der Demo sehen Sie eine Station aus Sicht Ihrer Gäste und den Zugang, mit dem Sie arbeiten würden." },
    photoCredit: "Foto Holstentor: Christian Wolf (www.c-w-design.de), CC BY-SA 3.0 DE, Ausschnitt",
  },
  en: {
    metaTitle: "CITYWALK | Audio stops for museums and hotels",
    metaDescription: "Audio stops for museums and hotels: guests scan a QR code and listen in the browser, with no app and no account.",
    nav: [{ href: "#ablauf", label: "How it works" }, { href: "#leistung", label: "What you get" }, { href: "#fragen", label: "Questions" }],
    demoCta: "Book a demo",
    title: "Your story, now on every visitor’s phone",
    lead: "We turn your rooms, objects and favorite places into short audio stops. Guests scan a QR code and listen, with no app and no account.",
    howCta: "How it works",
    sign: { title: "Listen in", place: "Holstentor", hint: "Scan with your phone camera. No app needed." },
    player: { partner: "Your logo, your name", caption: "Audio example. Choose a language and press play. German and English are spoken by an AI voice.", play: "Play", pause: "Pause", back: "Back 15 seconds", forward: "Forward 15 seconds", position: "Position in the recording", language: "Language", error: "The recording cannot be played right now." },
    howTitle: "From the sign to the story",
    steps: [
      { title: "Scan", text: "Your guest points the camera at the sign by the object, at reception or in the room." },
      { title: "Listen", text: "A light page opens with text and audio. It offers only languages that have their own recording." },
      { title: "Keep walking", text: "Guests who want more open a city walk in the CITYWALK app. Your content stays free there too." },
    ],
    walk: { title: "One stop becomes a city walk", text: "CITYWALK starts in Lübeck. In the app, your stops become part of the route through the Old Town." },
    audienceTitle: "For places with something to tell",
    audiences: [
      { title: "Museums", points: ["Explain objects that the wall label has no room for", "Reach guests in their own language", "Add stops without managing rental devices"] },
      { title: "Hotels", points: ["The story of your house and your tips in one place", "One sign in the room instead of a folder of flyers", "A walk that starts at your front door"] },
    ],
    offerTitle: "What you get",
    offers: [
      { title: "Your presence", text: "Your name, logo, contact details and opening hours appear with your stops." },
      { title: "Your own access", text: "You write texts and upload photos. We review every change before guests see it." },
      { title: "Ready-made QR codes", text: "Every published stop has a code for you to print." },
      { title: "Free for guests", text: "Your content is open to everyone, with no purchase and no account." },
    ],
    report: {
      title: "See what guests listen to, every month",
      text: "The report shows scans, started and completed recordings for each stop and language. As a table for Excel or to print.",
      sample: "Sample data, not a real partner",
      columns: ["Stop", "Language", "Scans", "Started", "Completed"],
      rows: [
        { stop: "Old kitchen", language: "German", scans: 64, started: 41, completed: 29 },
        { stop: "Old kitchen", language: "English", scans: 38, started: 27, completed: 18 },
        { stop: "Ballroom", language: "German", scans: 52, started: 30, completed: 21 },
        { stop: "Ballroom", language: "Danish", scans: 17, started: 12, completed: 9 },
      ],
      total: "Total",
    },
    trustTitle: "Trust is part of the offer",
    trust: [
      { title: "No cookies while listening", text: "The listening page sets no cookies and builds no profiles. We only count totals per stop, language and month." },
      { title: "Reviewed by people", text: "No text or photo goes live automatically. Every stop is approved before it is published." },
      { title: "AI with clear limits", text: "The AI guide in the app answers from reviewed sources. Where a place has none, it stays switched off." },
    ],
    faqTitle: "Common questions",
    faq: [
      { title: "Do our guests need the app?", text: "No. The QR code opens the stop in the browser. The app is for anyone who then wants a full walk." },
      { title: "Who writes the texts?", text: "Write them yourself or give us your material. We review every text before it is published." },
      { title: "What happens if we stop?", text: "Your name and logo disappear. The stops themselves stay published in CITYWALK." },
    ],
    closing: { title: "Show us a place you want your guests to understand", text: "In the demo you see a stop the way your guests do, and the access you would work with." },
    photoCredit: "Holstentor photo: Christian Wolf (www.c-w-design.de), CC BY-SA 3.0 DE, cropped",
  },
} as const satisfies Readonly<Record<LegalLocale, unknown>>;

export const DEMO_MAILTO = `mailto:${CITYWALK_SUPPORT_EMAIL}?subject=CITYWALK%20Demo`;
