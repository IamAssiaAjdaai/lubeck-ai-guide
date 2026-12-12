import type { Pack } from "./pack.contract";
import { confirmedContactChannels, contactChannelPatterns } from "./copy-contact";

function sentence(text: string) {
  return /[.!?]$/.test(text) ? text : text + ".";
}

export function writeOfflineCopy(pack: Pack): Pack {
  const contact = confirmedContactChannels(pack.facts).find(channel => channel === "email" || channel === "form");
  const contactFact = contact && pack.facts.find(fact => contactChannelPatterns[contact].test(fact.statement));
  const hooks: string[] = [];
  const closings: string[] = [];
  const posts = pack.posts.map(post => {
    const formal = post.channel === "linkedin";
    const ids = new Set(post.factIds);
    const statements = post.factIds.map(id => pack.facts.find(fact => fact.id === id)!.statement.trim());
    const primary = statements[0];
    const canNameContact = contactFact && (ids.has(contactFact.id) || ids.size < 3);
    const alreadyNamesContact = contact && statements.some(statement => contactChannelPatterns[contact].test(statement));
    const contactTopic = !!contactFact && post.factIds[0] === contactFact.id;
    const preparation = /^Bitte halte .+ bereit\.$/u.test(primary);

    let hook = formal ? "Was bieten wir an?" : "Was findest du bei uns?";
    if (/^Wir reinigen Büros/iu.test(primary)) hook = "Suchst du eine Reinigung für dein Büro?";
    if (/^Wir bieten .+schulung/iu.test(primary)) hook = formal ? "Planen Sie eine Schulung für Ihr Team?" : "Plant ihr eine Schulung fürs Team?";
    if (/^Wir bieten .+Notizhefte/iu.test(primary)) hook = "Suchst du ein Notizheft für deine Aufzeichnungen?";
    if (contactTopic) {
      hook = contact === "form" && /sortiment/iu.test(primary)
        ? "Hast du Fragen zum Sortiment?"
        : formal ? "Interesse an unserem Angebot?" : "Du möchtest eine Anfrage stellen?";
    }
    if (preparation) {
      hook = formal ? "Damit wir Ihre Kursanfrage einordnen können" : "Das hilft uns bei deiner Anfrage";
      if (formal && !/kursanfrage/iu.test(primary)) hook = "Was sollten Sie vor Ihrer Anfrage bereithalten?";
      if (/artikelname/iu.test(primary)) hook = "Welchen Artikel meinst du?";
    }

    let cta = "";
    if (contactTopic) {
      // A short contact post can end with the verified answer itself.
      cta = sentence(primary.replace(/^Fragen (.+) nehmen wir über das Kontaktformular als Anfrage entgegen\.$/u,
        "Für Fragen $1 nutze unser Kontaktformular."));
      statements.shift();
      const offer = pack.facts.find(fact => /^(?:Wir bieten |Wir reinigen Büros)/iu.test(fact.statement));
      if (offer && !ids.has(offer.id) && ids.size < 3 && (!contact || !contactChannelPatterns[contact].test(offer.statement))) {
        ids.add(offer.id);
        statements.push(offer.statement.trim());
      }
    } else if (canNameContact && !alreadyNamesContact) {
      ids.add(contactFact.id);
      if (contact === "email") {
        cta = preparation
          ? formal ? "Senden Sie uns diese Angaben per E-Mail." : "Schick uns diese Angaben per E-Mail."
          : formal ? "Bei Interesse können Sie uns per E-Mail anfragen." : "Interesse? Frag uns per E-Mail an.";
      } else {
        cta = preparation
          ? "Nutze dafür unser Kontaktformular."
          : "Fragen dazu? Nutze unser Kontaktformular.";
      }
    }

    const body = statements.map(statement => sentence(formal
      ? statement.replace(/^Bitte halte (.+) bereit\.$/u, "Bitte halten Sie $1 bereit.")
      : statement));
    hooks.push(hook);
    closings.push(cta);
    return { ...post, factIds: [...ids], text: [hook, ...body, cta].filter(Boolean).join("\n\n") };
  });
  // The frozen Pack contract has one shared suggestion. Post-specific closings
  // are part of the saved post and the export only prints matching excerpts.
  return { ...pack, posts, hooks, cta: closings.find(Boolean) ?? "Prüfe, ob das Angebot zu deinem Bedarf passt." };
}
