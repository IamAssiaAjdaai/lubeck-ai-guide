# CITYWALK: بلان الإطلاق من A حتى Z (27 دجنبر 2026 → 1 يناير 2027)

## 0. الحالة الحقيقية اليوم

| الحاجة | الحالة (تفحصات اليوم) |
|---|---|
| App Store / Google Play | التطبيق ما باينش للعموم فحتى واحد فيهم |
| آخر build | 1.0.1: iOS 44 و Android versionCode 23 (26 دجنبر، commit `c022028`)، ناجحين فـ EAS |
| Production | `getcitywalk.com` خدام، privacy / terms / support / account-deletion كيجاوبو 200 |
| المدن المنشورة | **Lübeck بوحدها** |
| المدن الأخرى | مسودات: بلا صور مرخصة، بلا صوت، بلا مراجعة. Berlin أقرب وحدة (20 مكان) |
| AI Guide | خدام: سؤال تجريبي بالألمانية على Holstentor جاب جواب مع المصدر |
| البيع | City Pass لـ Lübeck فقط (4.99€ / 72 ساعة) |
| حد "route وحدة" للمجاني | **ما كاينش فالكود** |

ما تفحصش: App Store Connect و Play Console من الداخل، الشراء على جهاز حقيقي، Android على جهاز حقيقي.

## 1. الهدف 5000€: الحساب بصراحة

من 4.99€ كيبقى تقريباً 3.56€ (بعد TVA 19% وعمولة 15%). يعني 5000€ = حوالي **1400 عملية شراء**. حتى مع 2% ديال الناس اللي كيشريو، خاص حوالي **70 000 تحميل**. هاد الشي ما غاديش يوقع فـ 5 أيام بتطبيق جديد.

**الطريق الوحيدة اللي تقدر تقرب من الرقم هي البيع المباشر للشركاء (فنادق، hostels، متاحف، مقاهي):** فاتورة مباشرة، بلا Apple وبلا Google.

- اقتراح عرض "Gründungspartner": **490€ للسنة** (QR ديالهم، المحتوى ديالهم مجاني للزوار، تقرير شهري بسيط). 10 شركاء = 4900€.
- فأسبوع العطلة، التوقع المعقول هو 0 حتى 2 شركاء، وموعد مع آخرين فيناير.
- قبل أول فاتورة: تأكدي بلي عندك Gewerbe / رقم ضريبي.

## 2. بلان الإطلاق

### A. اليوم (27)
1. **Play Console:** واش الحساب شخصي ومتخلق بعد 13 نونبر 2023؟ إلى آه: خاص 12 tester فـ closed test لمدة 14 يوم متتابعة قبل production. يعني Android للعموم من حوالي 11–15 يناير. نبداو الـ closed test **اليوم**.
2. **App Store Connect:** نشوفو شنو ناقص (وصف DE/EN، screenshots، App Privacy، age rating، DSA trader status، اتفاقية Paid Apps + البنك والضريبة).
3. **iPad:** التطبيق مصرح بـ `supportsTablet: true`، يعني Apple كتطلب screenshots ديال iPad وكتجربو على iPad. يا نصاوبوهم ونتيستيو، يا نحيدو iPad ونديرو build جديد.

### B. قبل الإرسال (27–28)
4. ندمجو ونديبلويو الإصلاح الأمني PR 646، ومن بعد PR 643 (sitemap).
5. حد الـ route المجانية (القسم 3).
6. **خطر رفض حقيقي:** الـ reviewer ديال Apple كيشري فـ sandbox، والسيرفر كيتجاهل sandbox إلا للحسابات اللي فـ `COMMERCE_REVENUECAT_SANDBOX_USER_IDS`. خاص حساب review، نزيدو الـ id ديالو فهاد اللائحة، ونعطيو الدخول ديالو فـ Review Notes.
7. City Pass فـ App Store Connect خاصو يترسل **مع** أول version.
8. Device test: شراء، restore، صوت والشاشة مسدودة، QR، حذف الحساب.

### C. الإرسال (28)
9. build جديد بـ profile `store-beta` (فيه City Pass شاعل؛ `production` فيه طافي).
10. iOS: Submit for Review مع manual release. غالباً 1–3 أيام، وما مضمونش فالعطلة.
11. بالموازاة: رابط TestFlight عام باش الناس يجربو قبل الموافقة.
12. Android: closed test (ولا production إلى الحساب ماشي خاضع للشرط).

### D. المدن (بعد الإطلاق)
13. ما نحبسوش الإطلاق على المدن. نطلقو بـ Lübeck.
14. التذكرة 644 (المدن كتتفتح من السيرفر بلا build) حسن تدخل **قبل** build ديال المتجر إلى كان ممكن، وإلا فـ 1.0.2.
15. من بعد: Berlin، ثم Hamburg. كل مدينة خاصها صور برخصة، مراجعة de/en، وصوت.

## 3. قاعدة الـ route المجانية (اقتراح)

- مجاني: **route شخصية وحدة**. تعديلها أثناء المشي ما كيتحسبش.
- City Pass: بلا حد.
- الحد كيتطبق فقط فالمدينة اللي فيها City Pass للبيع (دابا Lübeck).
- الجولات المنشورة والأماكن والخريطة كيبقاو كيف ما هم.
- الحد على الجهاز؛ إلى مسح التطبيق كيرجع. مقبول فالإطلاق.
- الـ AI Guide: 3 أسئلة فالنهار مجاني، 20 مع الـ pass (كاين من قبل).

## 4. بلان التسويق

**الرسالة:** "Lübeck بإيقاعك: route فدقيقة، قصص صوتية، ودليل كيجاوبك بمصادر." ما نوعدوش بـ offline ولا AI بلا حدود ولا مدن ما تنشراتش.

| النهار | الشركاء (الأولوية) | الزوار |
|---|---|---|
| 27 | لائحة 40 فندق/hostel/متحف/مقهى فـ Lübeck | صفحة Instagram + TikTok، 3 فيديوهات من التطبيق |
| 28 | 20 اتصال أو زيارة، والإيميل غير لمن وافق | فيديو "Silvester / Winter فـ Lübeck" |
| 29 | زيارة 10 فالبلاصة مع demo و QR | Google Business، منشور فـ r/luebeck (بشفافية، حسب قوانينو) |
| 30 | تتبع اللي ما جاوبوش | QR cards عند الشركاء اللي قبلو |
| 31 | عرض مكتوب وفاتورة للمهتمين | stories من المدينة |
| 1 | مواعيد يناير | نشوفو الأرقام ونكررو اللي خدم |

بلا إعلانات مدفوعة قبل ما نعرفو شحال من واحد كيشري من 100 كيحمل.

**Email للشركاء (ألمانية):**

> **Betreff:** Ein Audio-Stadtrundgang für Ihre Gäste in Lübeck
>
> Guten Tag,
>
> wir haben CITYWALK entwickelt: eine App, mit der Gäste Lübeck in ihrem eigenen Tempo entdecken, mit persönlicher Route, Hörgeschichten und einem KI-Guide, der seine Quellen nennt.
>
> Wir suchen wenige Gründungspartner. Ihre Gäste scannen einen QR-Code an der Rezeption und starten direkt. Das Angebot: 490 € für ein Jahr.
>
> Darf ich es Ihnen in 10 Minuten zeigen?
>
> Viele Grüße

(قبل الإرسال: تأكدي من الأسعار، وزيدي الإسم ومعلومات الشركة. فألمانيا الإيميل الإشهاري البارد للشركات ممنوع بلا موافقة (UWG §7)، لذلك الأحسن الزيارة أو الاتصال أولاً، ومن بعد الإيميل.)

## 5. الأرقام اللي نتبعو
تحميلات، routes متصاوبة، بداية المشي، ضغط على City Pass، شراء، مسح QR لكل شريك.

## المراجع
- [Google Play: شرط 12 tester / 14 يوم](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en)
