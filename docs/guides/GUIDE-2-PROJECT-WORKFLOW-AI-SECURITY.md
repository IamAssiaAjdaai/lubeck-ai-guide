# الدليل 2: المشروع كامل: الهيكل، الأدوات، كيفاش تبدل وتزيد، AI، والأمان

> مكتوب بالدارجة. مبني على الكود الحالي. اللي ما تأكدتش منو مكتوب "غير مؤكد".

## 1. هيكل المشروع

```
.
├─ src/            الموقع + الأدمن + الشريك + الـ API (Next.js/vinext)
│  ├─ app/         الصفحات والـ API (api/, admin/, partner/ ...)
│  ├─ lib/         المنطق (auth, commerce, admin, partners, guide*, rateLimit ...)
│  ├─ db/          مخططات Drizzle (*Schema.ts)
│  ├─ translations/ ترجمات الموقع
│  └─ proxy.ts     كيختار الصفحة حسب العنوان (admin/partner/public)
├─ mobile/         تطبيق Expo / React Native (iOS + Android)
│  ├─ src/app/     كل ملف = شاشة
│  ├─ src/components/ ، src/design/ ، src/lib/
│  ├─ tests/       اختبارات (vitest)
│  ├─ eas.json     بروفايلات البناء والرفع
│  └─ android/، modules/، plugins/
├─ drizzle/        هجرات SQL (إضافية)
├─ packages/       i18n, traveler-core, marketing-core (كود مشترك)
├─ scripts/        أوامر عملياتية (seed, import, verify, backup ...)
├─ docs/           الوثائق (agent/, deployment/, operations/, qa/ ...)
├─ .github/workflows/  CI
├─ cloudflare.config.ts  نشر Cloudflare (Worker + الدومينات)
└─ AGENTS.md       القواعد الهندسية (خاص تقراها قبل أي تغيير)
```

## 2. الأدوات
| الأداة | فاش |
|---|---|
| Next.js 16 / vinext (Next على Vite) | الموقع والـ API |
| Cloudflare Workers (`cf deploy`) | النشر ديال الإنتاج |
| PostgreSQL + Drizzle (Neon فالإنتاج) | قاعدة البيانات |
| Better Auth | تسجيل الدخول |
| Expo + EAS | بناء التطبيق ورفعو للمتاجر |
| RevenueCat | الشراء داخل التطبيق |
| Groq SDK | نموذج الـ AI |
| PostHog | تحليلات (غير حرجة) |
| MapLibre | الخرائط |
| Vitest | الاختبارات |
| GitHub Actions | CI |
| Docker | Postgres محلي (`npm run db:up`) |

## 3. تخدم محلياً
```bash
npm ci
npm run db:up          # Docker Postgres
npm run db:migrate
npm run db:seed
npm run dev            # الموقع/الأدمن
```
- التطبيق:
```bash
cd mobile
EXPO_PUBLIC_CITYWALK_API_ORIGIN=https://getcitywalk.com npx expo start --dev-client --port 8081 --scheme citywalk
```
- **ما تقربش** لـ Postgres الموجود ديال Docker على 5432 إلا بإذن.
- ما نكتبو ولا نطبعو قيم `.env`. التفاصيل: `docs/CITYWALK_LOCAL_SETUP.md`.

## 4. كيفاش تبدل شاشة فالتطبيق
1. فرع جديد من `develop`: `git checkout -b fix/اسم-التغيير origin/develop`.
2. لقا الملف: الشاشة فـ `mobile/src/app/...`. المكونات فـ `mobile/src/components/`.
3. الألوان والمسافات: `mobile/src/design/tokens.ts` (تبدل مرة وحدة وتتبدل فكلشي).
4. **النصوص:** بدل 7 لغات (en, de, ar, da, es, nl, sv). ما تبدلش وحدة بوحدها.
5. فكر فـ **RTL** (العربية) و**النص الكبير** (Dynamic Type): الشاشات عندها تخطيطين (عادي/كبير)، وبدل واحد كيتنسى الآخر (هادشي هو اللي وقع مع Walks).
6. جرب فـ simulator، من بعد الفحوصات:
```bash
cd mobile
CI=1 npx vitest run
npx tsc --noEmit
npm run lint
```
7. إلا الاختبار كيفشل على نص أو زر بدلتيه عمداً، حدّث الاختبار.

## 5. كيفاش تزيد شي
**شاشة جديدة فالتطبيق:** ملف جديد فـ `mobile/src/app/` (الاسم = المسار)، وتاخد نمط شاشة قريبة منها وتستعمل `components/ui.tsx`.

**API جديد:** `src/app/api/<شي>/route.ts`. القواعد:
- تحقق من المدخلات فالسيرفر.
- ما تثقش فـ دور/ID/صلاحية جاية من العميل.
- DTO عام ما فيه بيانات موظفين ولا مسودات.
- معاملة (transaction) إلا كتكتب فأكثر من جدول.

**جدول/عمود جديد:** عدّل `src/db/*Schema.ts`، ومن بعد `npm run db:generate`. الهجرة **إضافية فقط**. ما تدمجش هجرتين بالغلط: إلا `db:generate` عطى هجرة ما كنتي منتظرها، وقف وفتش.

**صفحة أدمن جديدة:** تحت `src/app/admin/(protected)/`، وتزيد capability فـ `src/lib/admin/permissions.ts` و`navigation.ts`، والسيرفر كيتحقق منها.

**الموقع العام:** `src/app`، مع تذكير أن الموقع العام للتسويق/SEO/القانون، ماشي نسخة من التطبيق (AGENTS.md).

## 6. الـ AI: كيفاش خدام وكيفاش تحسنو
**المسار:** التطبيق ← `POST /api/guide` ← rate limit ← حد يومي ← أهلية ← جلب معرفة موثقة ← prompt (`guidePrompt.server.ts`) ← Groq (`openai/gpt-oss-20b`) ← فحص grounding (`guideGroundingGuard.server.ts`) ← الجواب.

**قواعد:**
- المعرفة الموثقة (`verified_knowledge_chunks`) هي الدليل الوحيد للوقائع. المحتوى المنشور فـ CMS ماشي دليل.
- جولة AI مخصصة ≠ جولة تحريرية.
- الإحداثيات الدقيقة والمواعيد كيتخباو على النموذج.

**باش تحسن:**
1. زيد معرفة موثقة (`npm run knowledge:manage`) بدل ما تزيد حقائق فالـ prompt.
2. قوي الاسترجاع (`knowledgeRetriever.server.ts`). فـ `docs/architecture/semantic-retrieval-phase2-design.md` كاين تصميم غير مدموج للـ semantic retrieval.
3. زيد حالات فاختبارات التقييم: `guideGroundingEvaluation.audit.test.ts`، `guideAdversarial.audit.test.ts`، `guidePrompt.security.test.ts`.
4. غير تبدل `prompt` أو النموذج، شغل هاد الاختبارات قبل وبعد وقارن.
5. اللغة: النموذج خاصو يجاوب بلغة المسافر، وجرب العربية.
6. ما تزيدش مفتاح فـ `NEXT_PUBLIC_`. المفاتيح فالسيرفر فقط.

## 7. الاختبار الكامل (قبل أي PR)
من الجذر (AGENTS.md):
```bash
npm run test:run
npm run lint
npx tsc --noEmit
npm run build
npm run db:generate
npm run db:migrate   # محلياً فقط
npm run db:verify
git diff --check
```
ومن `mobile/`: `CI=1 npx vitest run`، `npx tsc --noEmit`، `npm run lint`.
اختبارات التكامل حسب الحاجة: `cms:test:integration`، `commerce:test:integration`، `knowledge:test:integration` ...

## 8. الأمان: كيفاش تفحص وتحسن
**اللي كاين من قبل (من الكود):**
- Staff roles وcapabilities كتتحقق فالسيرفر. حساب المسافر ≠ الموظف.
- Rate limit على الـ AI (`rateLimit.ts`)، وحد يومي، وrate limit فـ DB.
- أمان الأدمن: `adminSecurity.server.ts` (passkey حسب docs/qa، التفاصيل غير مؤكدة).
- Prompt-injection: اختبارات `guidePrompt.security.test.ts` وadversarial.
- أسرار فالسيرفر فقط. `.env*` ما كيتكومتاش.
- CI فيه فحص النسخ الاحتياطي (`restore-drill`) واختبار حذف الحساب.

**تفحص بنفسك (قائمة):**
1. **IDOR:** كل API كياخد ID: واش كيتحقق أن المستعمل عندو الحق فهاد المورد؟ (الشريك يشوف غير ديالو.)
2. **صلاحيات:** جرب كل endpoint أدمن بدون login، وبحساب مسافر، وبموظف دور ناقص. خاصو يرجع 401/403 بوضوح.
3. **مدخلات:** كل route كيفحص النوع والطول، ما كيثق فـ `role`/`partnerId` جاي من body.
4. **DTO عام:** ما كاينش `actorId`، مسودة، أسرار، أو بيانات داخلية.
5. **أسرار:** فتش فالـ git بحثاً عن مفاتيح قبل كل push (عندنا سكريبت فحص). ما تلصقش `DATABASE_URL` فأي شات.
6. **تبعيات:** `npm audit` للقراءة فقط. ما نحدثوش تبعيات بلا طلب.
7. **AI:** جرب prompts عدائية (تعليمات مخفية، طلب كشف prompt، أسئلة خارج المدينة) وشوف واش الجواب كيبقى grounded.
8. **Cloudflare:** تأكد أن الـ bindings ما تبدلوش (`scripts/cloudflare-binding-contract.test.ts`).
9. **مراجعة أمنية:** تقدر تطلب `/security-review` على فرعك، وفحص `claude-security` على الكود.
10. **الإنتاج:** ما كنختبروش هجمات على الإنتاج. الفحص كيتدار محلياً أو على Preview معزول.

## 9. الفرع والـ PR والنشر
- `develop` للتجميع، `main` ما يتلمسش من الميزات، PR كيمشي لـ `develop`.
- نفس القواعد: `docs/agent/CITYWALK_WORKFLOW.md`.
- نشر الويب: `npx cf deploy --prebuilt` (فيه سؤال تأكيد تجاوبو Yes). تفاصيل `docs/deployment/CLOUDFLARE.md`.
- التطبيق: `eas build --profile store-beta` ثم `eas submit`. iOS كيمشي لـ TestFlight، وAndroid AAB كيتحط بيد صاحب المشروع فـ Play (مفتاح Google).
- "Submit for Review" فالمتاجر كيبقى قرار صاحب المشروع.

## 10. أخطاء شائعة (جربناها)
- تبدل تخطيط واحد (عادي) وتنسى الكبير → Walks ضاعت (PR #605).
- اسم أيقونة Android ما كيتعرضش (`info_outline` → فارغ، PR #606).
- فتح الـ cache: ما كيتحدثش `main` إلا بدمج، والـ builds كتجي من `develop`.
- نشر Cloudflare strict كيوقف إلا كان فرق فالإعدادات بين اللوحة والكود.
