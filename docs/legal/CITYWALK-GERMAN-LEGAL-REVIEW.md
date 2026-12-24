# German legal pages: points for legal review (#494)

`/datenschutz`, `/agb`, `/impressum` and `/hilfe` are translations of `/privacy`, `/terms`, `/imprint` and `/support`. They describe the implemented behavior. They are drafts and not legal advice; a qualified person must review both languages before release.

**The German pages are hidden.** They redirect to the English pages, German links lead to the English pages and say "(Englisch)", and the sitemap leaves them out. After the review, set `GERMAN_LEGAL_PAGES_PUBLISHED` to `true` in `src/lib/germanLegalRelease.ts` and update the tests that cover the hidden state. `CITYWALK_LEGAL_PUBLICATION_APPROVED` still controls both languages.

Open questions:

1. **Partner totals:** is legitimate interest (Article 6(1)(f) GDPR) the right basis for counting, and for the keyed IP hash kept for about 48 hours? Counting does not depend on the analytics choice.
2. **App totals:** the native apps send the same totals. Is this acceptable without a separate choice, and do the store privacy answers need a change?
3. **Roles:** is the partner only a recipient of anonymous totals, or is an agreement needed?
4. **Device storage:** should the privacy notice name § 25 TDDDG for storage on the device and for the analytics consent?
5. **Consumer disputes:** the imprint and terms contain no statement on consumer arbitration (§ 36 VSBG).
6. **Editorial responsibility:** does the imprint need a responsible person under § 18(2) MStV?
7. **Language:** which version applies if the German and English texts differ? Neither says so today.
8. **Account deletion:** `/account-deletion` exists in English only. The German pages label the link accordingly.
