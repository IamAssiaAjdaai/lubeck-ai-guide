# الدليل 1: كيفاش خدام التطبيق، بوابة الشريك، والأدمن

> مكتوب بالدارجة. مبني على الكود والوثائق الموجودة فالمشروع (`docs/agent/*`، `docs/deployment/STAFF-HOSTS.md`).
> اللي ما تأكدتش منو كتبتو "غير مؤكد".

## 0. الصورة الكبيرة

CITYWALK دليل مدينة بعدة لغات. المدينة الأولى: Lübeck.

| الواجهة | لمن | العنوان | فين الكود |
|---|---|---|---|
| التطبيق (iOS وAndroid) | المسافر | المتاجر | `mobile/` |
| الموقع العام | الزوار، SEO، الصفحات القانونية، المعاينات | `getcitywalk.com` | `src/app` |
| الأدمن | فريق CITYWALK | `admin.getcitywalk.com` | `src/app/admin` |
| بوابة الشريك | متحف/فندق شريك | `partner.getcitywalk.com` | `src/app/partner` |

- **Worker واحد وقاعدة بيانات وحدة** كيخدمو العناوين الثلاثة. `src/proxy.ts` كيختار الصفحة حسب العنوان.
- العنوان ما كيعطي حتى صلاحية. كل صفحة وكل API كتتحقق من العضوية بوحدها.
- التطبيق كيهضر مع نفس الـ API ديال الموقع (`/api/...`)، ما عندو سيرفر خاص.
- قاعدة البيانات هي PostgreSQL (Neon فالإنتاج)، والوصول ليها عبر Drizzle.

## 1. التطبيق (المسافر)

### 1.1 المسار ديال المستعمل
1. **أول فتح:** سؤال الموقع (Location-first) واللغة (7 لغات: en, de, ar, da, es, nl, sv).
2. **Explore** (`mobile/src/app/city/[citySlug]/index.tsx`): اختصارات (Places، Near me، Walks، Ask)، بطاقة City Pass، Suggested walks، About، Places.
3. **Map:** الخريطة ونقط الأماكن.
4. **Guide:** المساعد AI (AskGuide).
5. **Saved (Merkliste):** الأماكن المحفوظة.
6. **Profile:** الحساب، اللغة، Feedback، القانونيات.

الشاشات كتتقسم هكا: **ملف = شاشة** فـ `mobile/src/app/` (Expo Router).
مثال: `saved.tsx` = Saved، `profile.tsx` = Profile، `feedback.tsx` = Feedback، `premium.tsx` = الشراء.

### 1.2 المحتوى من فين كيجي
- التطبيق كيجيب المدن والأماكن والجولات من `GET /api/content/...`.
- المحتوى كيتكتب فالأدمن، وكيتحفظ فـ PostgreSQL، وما كيبان للمسافر حتى يتنشر (`published`).
- الصور والصوت: فـ object storage (S3-compatible)، وفقاعدة البيانات غير المعرفات والميتاداتا.
- **الصوت exact-locale:** ما كيتعرض صوت إنجليزي كأنو عربي.

### 1.3 الشراء (City Pass)
- المنتج: **Lübeck City Pass، 4.99 €، 72 ساعة**. فـ Android معرف المنتج `com.citywalk.lubeck.pass72h`.
- الشراء كيدوز عبر RevenueCat، والتفعيل (entitlement) كيتسجل فالسيرفر (`src/lib/commerce`).
- ماشي التطبيق اللي كيقرر واش عندك Pass: السيرفر هو اللي كيقرر.
- 1–2 جولات مجانية.

### 1.4 المساعد AI (Guide)
- التطبيق كيصيفط السؤال لـ `POST /api/guide` (`src/app/api/guide/route.ts`).
- السيرفر كيدير: rate limit، حد يومي (`guideAllowance`)، تحقق من الأهلية (`guideEligibility`)، جلب معرفة موثقة، ومن بعد كيسول النموذج.
- النموذج كيتنادى من السيرفر بـ Groq SDK (`groq-sdk`). المفتاح فـ env سيرفر، وما كيوصلش للتطبيق.
- **القاعدة الذهبية:** الجواب خاصو يعتمد على `verified_knowledge_chunks` (معرفة موثقة). نشر المحتوى فـ CMS ما كيعني حتى توثيق RAG.
- الإحداثيات الدقيقة والمواعيد كتخبى على النموذج.

### 1.5 Feedback
- `mobile/src/app/feedback.tsx` ← `POST /api/feedback` ← جدول `app_feedback` ← الأدمن (`/admin/support` قسم Traveler feedback).

### 1.6 الحساب
- المسافر ممكن يستعمل التطبيق كضيف (guest-first). الحساب اختياري (Better Auth، Google، Apple).
- حساب المسافر **منفصل** تماماً عن حساب الموظف (staff).
- حذف الحساب كاين (`/account-deletion`).

## 2. بوابة الشريك (`partner.getcitywalk.com`)

الشريك = متحف أو فندق كيدير معانا شراكة.
- الكود: `src/app/partner/(portal)` والـ API `src/app/api/partner`، والمنطق `src/lib/partners`.
- الشريك كيدخل بدعوة (`/partner/invite`) ومن بعد login.
- شنو كيدير: كيعدل البروفايل ديالو، الأماكن والجولات ديالو، يرفع الصور، ويشوف التقرير (`/partner/report`)، والـ QR codes.
- **كل تغيير كيمر على مراجعة:** أعمدة `partners` هي المسودة، و`published_profile` هي آخر نسخة معتمدة، والمسافر كيشوف غير هاد النسخة.
- إيقاف الشراكة (`ended_at`) كيخبي الـ branding، ولكن **ما كيلغيش نشر** الأماكن والجولات.
- الشريك كيشوف غير ما ديالو (مربوط بـ `partner_id`، ونفس المدينة).

## 3. الأدمن (`admin.getcitywalk.com`)

الأقسام (من `src/lib/admin/navigation.ts`): Dashboard، Commerce، Cities، Places، Tours، Media، Partners، Support، Staff، Operations، Marketing، Search، Publishing، Preview.

### 3.1 الأدوار (يتحقق منها السيرفر فقط)
- `super_admin`، `admin`، `content_editor`، `reviewer_publisher`.
- الصلاحيات capability-based (مثلاً `places:view`)، ويمكن تحديدها بمدينة.
- المستعمل المسجل ماشي تلقائياً موظف.
- أي دور أو scope كيجي من المتصفح كيتجاهل.

### 3.2 دورة المحتوى
1. المحرر كيكتب مكان/جولة (`draft`).
2. فيه **pre-publish checklist** (#513) كتشوف واش كلشي كامل.
3. المراجع/الناشر كينشر (`published`)، وهنا كيبان فالتطبيق.
4. `archived` = مخفي.
- جولة منشورة خاصها مدينة منشورة ومحطات منشورة.
- المحتوى فـ DB هو المصدر. اختيار المصدر: `code` / `database` / `auto` (الإعداد الحالي غير مؤكد من هنا).

### 3.3 Media والصوت
- رفع مباشر من المتصفح للـ bucket (لهذا CORS خاصو يشمل 3 العناوين).
- الصورة أو الصوت المرفوع ما كيتعتمدوش تلقائياً: عندهم حالة موافقة مستقلة.

### 3.4 Support
- Traveler feedback + طلبات المساعدة.

## 4. قاعدة البيانات
- ملفات المخطط: `src/db/*Schema.ts`. الهجرات: `drizzle/*.sql` (إضافية فقط).
- **ما كنديروش** `DROP`، `TRUNCATE`، ولا reset.
- استيراد المحتوى كيتدار بأوامر صريحة (`npm run cms:import-lubeck`). ماشي فالـ build.
- نسخة احتياطية: `docs/operations/DATABASE_BACKUP_RESTORE.md`.

## 5. أين نجد كل شي
| بغيت... | شوف |
|---|---|
| شاشة فالتطبيق | `mobile/src/app/` |
| مكون مشترك | `mobile/src/components/` |
| ألوان ومسافات | `mobile/src/design/tokens.ts` |
| نصوص التطبيق | `mobile/locales`، و`mobile/src/localization` |
| API | `src/app/api/` |
| صفحة أدمن | `src/app/admin/(protected)/` |
| صلاحيات | `src/lib/admin/permissions.ts` |
| جداول DB | `src/db/*Schema.ts` وفولدر `drizzle/` |
| الشراء | `src/lib/commerce/` وفوثيقة `docs/agent/REVENUECAT.md` |
