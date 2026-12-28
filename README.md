# دفتر محاسبة الهواري

المستودع يحتوي على دفتر الحسابات الرئيسي وتطبيق دفتر اليومية.

## ربط Firebase الجديد

- Firebase Project ID: `hawary-a4a5b`
- Authentication: Email/Password
- Database: Cloud Firestore
- مستند الدفتر الرئيسي: `users/{uid}/account/main`
- حسابات المشاهدة: `viewerAccess/{email}`

## الفروع

- `main`: النسخة السابقة محفوظة دون تغيير.
- `hawary-firebase`: نسخة العمل المعزولة لربط هواري بمشروع Firebase الجديد.

## قبل النشر

1. نشر `firestore.rules` على مشروع `hawary-a4a5b`.
2. إضافة نطاق الاستضافة الفعلي إلى Firebase Authentication > Settings > Authorized domains.
3. إنشاء حساب المالك بالبريد المعتمد والتحقق منه.
4. اختبار تسجيل الدخول والحفظ والمزامنة وحسابات المشاهدة.
5. تصدير بيانات النسخة القديمة واستيرادها إلى Firestore الجديد عند الحاجة.

**مهم:** بيانات Cloudflare D1 القديمة لم تُنقل تلقائيًا. احتفظ بالخدمة القديمة حتى تتأكد من النسخة الاحتياطية والاستيراد.