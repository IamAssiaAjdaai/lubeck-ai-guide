MKT.ai — Phase 1 Onboarding Design Prototype (2026-10-15)

STATUS: DESIGN PROPOSAL for detailed onboarding. NOT APPROVED for implementation yet.
Approved overall visual direction: light neutral cards, purple accent, dark sidebar.
Current working name "MKT.ai" is a placeholder, not approved branding.

Files:
- phase1_onboarding_v1.html: standalone interactive design concept, open locally in a browser.
- desktop_onboarding.png: 1440px onboarding entry
- desktop_confirmation.png: 1440px confirmation stage
- mobile_onboarding.png: 390px onboarding entry
- mobile_details.png: 390px project details stage
- mobile_confirmation.png: 390px confirmation stage

Workflow:
1. Select Website, Local Business or App
2. Enter project details, goal and illustrative monthly budget
3. Demo analysis progress; no fetching or actual AI requests
4. Review fact summary and explicitly tick the confirmation checkbox
5. See first-time dashboard empty state

Notes:
- No API calls, publishing, payments, accounts or persistence.
- Verification is only of supplied fields; website/competitor research not implemented.
- Human fact confirmation is not content approval or publish permission.
- User must approve detailed desktop/mobile UX and remaining empty/loading/error/accessibility designs before production coding.

Smoke screenshots tested at desktop 1440x900 and mobile 390x844 with no horizontal overflow; navigation paths for Website and Local Business pass in local headless Chromium using Playwright set_content.
