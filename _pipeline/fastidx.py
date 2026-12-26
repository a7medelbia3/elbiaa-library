"""فهرس التحميل السريع: data/index.json + data/s/<stage>.json من library.json.
بيتستخدم في push_group.py و replace_one.py و del_one.py عشان الفهرس ما يبقاش قديم."""
import json


def build_fast_index(lib):
    books = lib.get('books') or []
    v = str(lib.get('updated') or len(books))
    stages = {}
    sections = {}
    by_stage = {}
    for b in books:
        s = b.get('stage') or 'other'
        sec = b.get('section') or 'other'
        st = stages.setdefault(s, {'n': 0, 'sections': {}, 'subjects': {}})
        st['n'] += 1
        st['sections'][sec] = st['sections'].get(sec, 0) + 1
        sections[sec] = sections.get(sec, 0) + 1
        by_stage.setdefault(s, []).append(b)
    latest = sorted(books, key=lambda b: str(b.get('date') or ''), reverse=True)[:30]
    files = {
        'data/index.json': json.dumps({
            'v': v, 'updated': lib.get('updated'), 'count': len(books),
            'stages': stages, 'sections': sections, 'subjects': {}, 'latest': latest
        }, ensure_ascii=False),
    }
    for s, lst in by_stage.items():
        # ملف الصف كامل (مسار احتياطي للنسخة القديمة من الموقع)
        files['data/s/%s.json' % s] = json.dumps({'v': v, 'stage': s, 'count': len(lst), 'books': lst}, ensure_ascii=False)
        # نفس الصف مقسوم على الأقسام: data/s/<stage>/_index.json + <section>.json
        by_sec = {}
        for b in lst:
            by_sec.setdefault(b.get('section') or 'other', []).append(b)
        meta = {'v': v, 'stage': s, 'count': len(lst), 'sections': {}}
        for sec, sl in by_sec.items():
            files['data/s/%s/%s.json' % (s, sec)] = json.dumps(
                {'v': v, 'stage': s, 'section': sec, 'count': len(sl), 'books': sl}, ensure_ascii=False)
            meta['sections'][sec] = {'n': len(sl)}
        files['data/s/%s/_index.json' % s] = json.dumps(meta, ensure_ascii=False)
    return files


def index_tree_entries(api, files):
    """يرفع الملفات كـ blobs ويرجّع entries جاهزة لـ git trees."""
    out = []
    for path, text in files.items():
        blob = api('POST', '/git/blobs', {'content': text, 'encoding': 'utf-8'})
        if 'sha' not in blob:
            raise SystemExit('blob fail %s %s' % (path, blob))
        out.append({'path': path, 'mode': '100644', 'type': 'blob', 'sha': blob['sha']})
    return out
