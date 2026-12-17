#!/bin/sh
# نشر مكتبة القيصر: بيفحص الواجهة الأول وبعدين يرفع. لو الفحص فشل مش بيرفع خالص.
# الاستخدام:  scripts/deploy.sh            (بيرفع الفرع الحالي)
#            scripts/deploy.sh origin main  (أي وسائط بتتبعت لـ git push زي ما هي)
set -e
node scripts/check-frontend.mjs --all
echo ""
echo "الفحص عدّى — برفع على جيت هاب…"
if [ "$#" -eq 0 ]; then
  git push
else
  git push "$@"
fi
