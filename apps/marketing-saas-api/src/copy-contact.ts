import type { AllowedFact } from "./pack.contract";

export const contactChannelPatterns = {
  email: /\b(?:e[ -]?mail|mail)\b/iu,
  form: /\b(?:kontakt|anfrage)formular\b/iu,
  phone: /\b(?:telefon(?:isch|nummer)?|anruf(?:en)?)\b|\bruf(?:e|en)?\b.*\ban\b/iu,
  direct: /\b(?:direktnachricht\w*|privatnachricht\w*|dm)\b/iu,
  whatsapp: /\bwhatsapp\b/iu,
};

export function confirmedContactChannels(facts: readonly AllowedFact[]) {
  const contactFacts = facts.filter(({ statement }) =>
    /anfrag|kontakt|meld|erreich|rückfrag|fragen|schreib/iu.test(statement) &&
    !/\b(?:kein\w*|nicht|nie|ohne|falls|wenn|eventuell|geplant)\b|\?/iu.test(statement),
  );
  return (Object.keys(contactChannelPatterns) as (keyof typeof contactChannelPatterns)[]).filter(channel => {
    const pattern = contactChannelPatterns[channel];
    const mentions = facts.filter(({ statement }) => pattern.test(statement));
    return mentions.length > 0 && mentions.every(fact => contactFacts.includes(fact));
  });
}

export function hasUnsupportedContact(cta: string, channels: readonly string[]) {
  // Generated CTAs use channel names only. Addresses, links and phone numbers
  // belong in the independently reviewed profile, not in generated copy.
  return /@|(?:https?:\/\/|www\.)|\b[\p{L}\d-]+\.[a-z]{2,}\b|(?:\+?\d[\d ()/-]{5,}\d)|\blink\b|\b(?:nachricht|bio|postfach|sms|signal|telegram)\b/iu.test(cta) ||
    Object.entries(contactChannelPatterns).some(([channel, pattern]) =>
      pattern.test(cta) && !channels.includes(channel),
    );
}
