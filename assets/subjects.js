/* ============================================================
   مكتبة القيصر — المواد
   ------------------------------------------------------------
   المادة بتتحدد من عنوان الملف (والعنوان أصله اسم ملف الـ PDF).
   التصنيف بيحصل كل مرة الصفحة بتفتح، مش مخزّن في library.json — يعني أي
   ملف جديد (من لوحة التحكم أو من مجلد pdfs-store) بياخد مادته لوحده على
   طول، من غير ما نعيد بناء الفهرس، ومن غير ما نلمس سجلات الملفات.

   قاعدة واحدة: لو مفيش كلمة مادة واضحة في العنوان، الملف بيروح لـ «أخرى»
   مش لتخمين. عشان كده بنطابق كلمات كاملة (أو بدايات كلمات) مش أي جزء من
   النص: «مدينة» مش «دين»، و«التربية الرياضية» مش رياضيات.
   ============================================================ */
(function (root) {
  'use strict';

  /* تطبيع النص: نشيل التشكيل والتطويل، ونوحّد الهمزات والياء والتاء المربوطة
     (نفس دالة norm في app.js — أي تعديل هنا لازم يتعدل هناك) */
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u0640\u06D6-\u06ED]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ة/g, 'ه')
      .replace(/\s+/g, ' ').trim();
  }

  /* ترتيب المصفوفة = ترتيب ظهور المواد في الصفحة.
     pri = أولوية المطابقة: الأعلى بيتفحص الأول، عشان الكلمة الأدق تكسب
     (مثال: «علم النفس والاجتماع» مادة لوحدها، مش دراسات اجتماعية).
     tokens: كلمات بتطابق توكن كامل أو بداية توكن (بعد شيل «ال» التعريف).
     phrases: عبارات بتطابق جوه النص كامل. */
  var SUBJECTS = [
    { key: 'arabic', label: 'اللغة العربية', pri: 45,
      tokens: ['عربي', 'نحو', 'نحويه', 'صرف', 'بلاغه', 'ادب', 'ادبيه', 'نصوص', 'اعراب', 'املاء', 'قراءه', 'تعبير', 'لغويه'],
      phrases: ['اللغه العربيه'] },

    { key: 'english', label: 'اللغة الإنجليزية', pri: 25,
      tokens: ['انجليزي', 'انجلش', 'english', 'grammar', 'vocabulary', 'writing', 'reading', 'literature', 'esl', 'comprehension'],
      phrases: ['اللغه الانجليزيه'] },

    { key: 'math', label: 'الرياضيات', pri: 45,
      tokens: ['رياضيات', 'ماث', 'math', 'algebra', 'geometry', 'calculus', 'statistics', 'trigonometry',
               'جبر', 'هندسه', 'حساب', 'مثلثات', 'تفاضل', 'تكامل', 'استاتيكا', 'ديناميكا', 'احصاء', 'ميكانيكا'],
      phrases: ['حساب المثلثات', 'الهندسه الفراغيه', 'الرياضيات البحته', 'الرياضيات التطبيقيه'] },

    { key: 'science', label: 'العلوم', pri: 40,
      tokens: ['علوم', 'science', 'ساينس'],
      phrases: ['العلوم المتكامله'] },

    { key: 'physics', label: 'الفيزياء', pri: 60,
      tokens: ['فيزياء', 'فيزيكس', 'physics'], phrases: [] },

    { key: 'chemistry', label: 'الكيمياء', pri: 60,
      tokens: ['كيمياء', 'كيمستري', 'chemistry'], phrases: [] },

    { key: 'biology', label: 'الأحياء', pri: 60,
      tokens: ['احياء', 'biology', 'بيولوجي'], phrases: [] },

    { key: 'geology', label: 'الجيولوجيا', pri: 60,
      tokens: ['جيولوجيا', 'geology'], phrases: ['العلوم البيئيه'] },

    { key: 'social', label: 'الدراسات الاجتماعية', pri: 40,
      tokens: ['دراسات', 'اجتماعيه', 'social'], phrases: ['الدراسات الاجتماعيه'] },

    { key: 'history', label: 'التاريخ', pri: 60,
      tokens: ['تاريخ', 'history'], phrases: [] },

    { key: 'geography', label: 'الجغرافيا', pri: 60,
      tokens: ['جغرافيا', 'geography', 'خرائط'], phrases: [] },

    { key: 'philosophy', label: 'الفلسفة والمنطق', pri: 50,
      tokens: ['فلسفه', 'منطق', 'philosophy', 'logic'], phrases: [] },

    { key: 'psychology', label: 'علم النفس والاجتماع', pri: 60,
      tokens: ['psychology', 'سيكولوجي'], phrases: ['علم النفس', 'علم الاجتماع'] },

    { key: 'french', label: 'اللغة الفرنسية', pri: 25,
      tokens: ['فرنسي', 'فرنساوي', 'french', 'francais'], phrases: [] },

    { key: 'german', label: 'اللغة الألمانية', pri: 25,
      tokens: ['الماني', 'german'], phrases: [] },

    { key: 'spanish', label: 'اللغة الإسبانية', pri: 25,
      tokens: ['اسباني', 'spanish'], phrases: [] },

    { key: 'italian', label: 'اللغة الإيطالية', pri: 25,
      tokens: ['ايطالي', 'italian'], phrases: [] },

    { key: 'computer', label: 'الحاسب وتكنولوجيا المعلومات', pri: 50,
      tokens: ['حاسب', 'كمبيوتر', 'computer', 'برمجه', 'تكنولوجيا', 'ict', 'programming'],
      phrases: ['تكنولوجيا المعلومات'] },

    { key: 'religion', label: 'التربية الدينية', pri: 50,
      tokens: ['دين', 'دينيه', 'اسلاميه', 'قران', 'تفسير', 'religion', 'islamic'], phrases: ['التربيه الدينيه'] },

    { key: 'civics', label: 'المواطنة وحقوق الإنسان', pri: 50,
      tokens: ['مواطنه', 'civics'], phrases: ['حقوق الانسان'] },

    { key: 'economy', label: 'الاقتصاد', pri: 50,
      tokens: ['اقتصاد', 'economics'], phrases: [] },

    { key: 'arts', label: 'التربية الفنية', pri: 40,
      tokens: ['فنيه', 'رسم'], phrases: [] },

    { key: 'other', label: 'أخرى', pri: 0, tokens: [], phrases: [] }
  ];

  var BY_KEY = {};
  SUBJECTS.forEach(function (s) { BY_KEY[s.key] = s; });

  /* الأعلى أولوية الأول */
  var MATCH_ORDER = SUBJECTS.slice().sort(function (a, b) { return (b.pri || 0) - (a.pri || 0); });

  function stripAl(tok) {
    return tok.replace(/^(وال|بال|كال|فال|لل|ال)/, '');
  }

  function tokenize(t) {
    return t.split(/[^a-z0-9\u0600-\u06FF]+/).filter(Boolean).map(stripAl);
  }

  /* كلمة مفتاحية بتطابق توكن كامل، أو بداية توكن لو الكلمة 4 حروف أو أكتر
     (عشان «انجليزي» تلاقي «انجليزيه»)
     والكلمات القصيرة (دين، جبر، نحو، ادب...) بتطابق كامل بس — عشان «القسم الأدبي» مش لغة عربية. */
  function tokenHit(tok, key) {
    if (tok === key) return true;
    return key.length >= 4 && tok.length >= key.length && tok.indexOf(key) === 0;
  }

  function classify(title) {
    var t = norm(title);
    if (!t) return 'other';
    var toks = tokenize(t);
    for (var i = 0; i < MATCH_ORDER.length; i++) {
      var s = MATCH_ORDER[i];
      if (s.key === 'other') continue;
      var j, k;
      for (j = 0; j < s.phrases.length; j++) {
        if (t.indexOf(s.phrases[j]) >= 0) return s.key;
      }
      for (k = 0; k < toks.length; k++) {
        for (j = 0; j < s.tokens.length; j++) {
          if (tokenHit(toks[k], s.tokens[j])) return s.key;
        }
      }
    }
    return 'other';
  }

  root.QSubjects = {
    list: SUBJECTS,
    order: SUBJECTS.map(function (s) { return s.key; }),
    label: function (k) { return (BY_KEY[k] && BY_KEY[k].label) || 'أخرى'; },
    classify: classify,
    norm: norm
  };
})(typeof window !== 'undefined' ? window : globalThis);
