# German legal pages: points for legal review (#494)

`/datenschutz`, `/agb`, `/impressum` and `/hilfe` are translations of `/privacy`, `/terms`, `/imprint` and `/support`. They describe the implemented behavior. They are drafts and not legal advice; a qualified person must review both languages before release.

They use the existing publication gate: when `CITYWALK_LEGAL_PUBLICATION_APPROVED=1` and the operator identity are set, a deployment publishes the German pages together with the English ones. `cloudflare.config.ts` already sets that approval for production.

Open questions:

1. **Partner totals:** is legitimate interest (Article 6(1)(f) GDPR) the right basis for counting, and for the keyed IP hash kept for about 48 hours? Counting does not depend on the analytics choice.
2. **App totals:** the native apps send the same totals. Is this acceptable without a separate choice, and do the store privacy answers need a change?
3. **Roles:** is the partner only a recipient of anonymous totals, or is an agreement needed?
4. **Device storage:** should the privacy notice name § 25 TDDDG for storage on the device and for the analytics consent?
5. **Consumer disputes:** the imprint and terms contain no statement on consumer arbitration (§ 36 VSBG).
6. **Editorial responsibility:** does the imprint need a responsible person under § 18(2) MStV?
7. **Language:** which version applies if the German and English texts differ? Neither says so today.
8. **Account deletion:** `/account-deletion` exists in English only. The German pages label the link accordingly.
