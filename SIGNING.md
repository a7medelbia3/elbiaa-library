# مفتاح توقيع تطبيق الأندرويد

تطبيق «مكتبة القيصر» على أندرويد (APK) بيتوقّع بمفتاح ثابت. أي إصدار جديد لازم يتوقّع بنفس المفتاح،
وإلا الأندرويد يرفض التحديث ويقول إن التطبيق مختلف.

## بيانات ثابتة (لا تتغير أبدًا)

| البند | القيمة |
| --- | --- |
| اسم الحزمة (package id) | `com.a7medelbia3.elbiaalibrary` |
| اسم المفتاح (alias) | `elbiaa` |
| الملف | `assets/signing/elbiaa-library-release.jks.enc` (نسخة مشفّرة) |
| نوع المخزن | JKS |

كلمة سر المخزن **مش موجودة في الريبو**. محفوظة في خزنة Instinct باسم
`Elbiaa library APK keystore` (username: `elbiaa`).

## فك التشفير

```bash
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 \
  -in assets/signing/elbiaa-library-release.jks.enc \
  -out /tmp/elbiaa-release.jks -pass file:/path/to/password-file
```

## الترقيم

- الإصدار الحالي: `versionCode 1` / `versionName 1.0`
- كل بناء جديد ينزل للناس: زوّد `versionCode` واحد (`2`, `3`, ...) وحدّث `versionName` (1.1، 1.2 …).
- الـ APK بيتحط في Release على GitHub بنفس الرابط الثابت، والزر في الصفحة الرئيسية بيشاور عليه.

## إعادة البناء (بدون Gradle)

```bash
BT=$ANDROID_HOME/build-tools/34.0.0
PLAT=$ANDROID_HOME/platforms/android-34/android.jar
$BT/aapt2 compile --dir app/res -o build/res.zip
$BT/aapt2 link -o build/base.apk -I $PLAT --manifest app/AndroidManifest.xml -R build/res.zip \
  --java build/gen --min-sdk-version 24 --target-sdk-version 34 --version-code N --version-name X.Y
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath $PLAT -d build/classes $(find build/gen app/src -name '*.java')
$BT/d8 --lib $PLAT --min-api 24 --output build/dex $(find build/classes -name '*.class')
cd build && cp base.apk unsigned.apk && zip -q -j unsigned.apk dex/classes.dex && cd ..
$BT/zipalign -f -p 4 build/unsigned.apk build/aligned.apk
$BT/apksigner sign --ks /tmp/elbiaa-release.jks --ks-key-alias elbiaa \
  --ks-pass env:KS_PASS --key-pass env:KS_PASS --out build/elbiaa-library.apk build/aligned.apk
```

ملاحظات من البناء الأول:
- لازم `-encoding UTF-8` في javac، وإلا النصوص العربية بتتكسر.
- apksigner 34 فيه مشكلة مع `--ks-pass file:...`؛ استخدم `env:` أو `pass:`.
- المخزن لازم يكون JKS (PKCS12 من JDK 17 بيفشل مع apksigner).
