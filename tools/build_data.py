# Génère www/data.js à partir des fichiers .md du livre
import markdown, re, json, glob, os
os.chdir(os.path.dirname(os.path.abspath(__file__)) + '/..')
ch = []
for f in sorted(glob.glob('[01]*.md')):
    s = open(f, encoding='utf-8').read()
    m = re.search(r'^# (.+)$', s, re.M)
    t = m.group(1).strip() if m else f
    m2 = re.search(r'^\*\*(.+?)\*\*$', s, re.M)
    fr = m2.group(1) if m2 else ''
    s = re.sub(r'^# .+\n', '', s, count=1, flags=re.M)
    s = re.sub(r'^\*\*.+?\*\*\n', '', s, count=1, flags=re.M)
    s = re.sub(r'\*التالي:.*\*\s*$', '', s.strip())
    ch.append({'id': f[:-3], 't': t, 'f': fr, 'h': markdown.markdown(s, extensions=['tables'])})
open('www/data.js', 'w', encoding='utf-8').write('window.BOOK=' + json.dumps(ch, ensure_ascii=False) + ';')
print(len(ch), 'chapitres')
