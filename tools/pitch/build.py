"""Build the portable presentation from the real trainer. Run with Python 3 and ReportLab."""
import base64, json, re
from pathlib import Path
from reportlab.graphics.barcode.qrencoder import QRCode, QRErrorCorrectLevel

here = Path(__file__).resolve().parent
repo = here.parents[1]
dist = repo/'dist'
url = 'https://diskretno-mai.onrender.com/'

def encoded(path):
    return base64.b64encode(path.read_bytes()).decode()

def qr_svg(link):
    code = QRCode(4, QRErrorCorrectLevel.M)
    code.addData(link)
    code.make()
    n = len(code.modules) + 8
    d = ''.join(f'M{x+4} {y+4}h1v1h-1z' for y,row in enumerate(code.modules)
                for x,cell in enumerate(row) if cell)
    return (f'<svg viewBox="0 0 {n} {n}" shape-rendering="crispEdges" aria-label="QR-код тренажёра">'
            f'<rect width="{n}" height="{n}" fill="white"/><path d="{d}" fill="#082d26"/></svg>')

def embedded_app():
    # Keep trainer functions and the app's own ranking code. The presentation has
    # a private in-memory store and route, independent of user progress and URLs.
    js = '\n'.join((dist/file).read_text() for file in ('bank.js','materials.js','engine.js','app.js'))
    js = re.sub(r'^import .*\n', '', js, flags=re.M)
    js = re.sub('^export ', '', js, flags=re.M)
    assert js.count('localStorage.') == 2 and 'location.hash' in js
    js = js.replace('localStorage.', 'demoStore.').replace('location.hash','demoRoute.hash')
    js = js.replace('Прогресс в этом браузере','Демонстрационные данные')
    js = js.replace('Данные сохраняются в этом браузере.','Показаны данные примера.')
    js = js.replace('href="' + '$' + '{esc(path)}"', 'href="' + '$' + '{esc(pdfFiles[path])}"')
    js = js.replace("window.addEventListener('hashchange',()=>render(true));\nrender();",
                    (here/'demo.js').read_text())
    assert 'function pickProfile' in js and 'esc(pdfFiles[path])' in js
    pdfs = {str(f.relative_to(dist)):encoded(f) for f in sorted((dist/'materials').glob('*.pdf'))}
    init = ('const demoStore={getItem:()=>null,setItem:()=>{}};\n'
            'const rawPDF='+json.dumps(pdfs)+';\n'
            'const pdfFiles=Object.fromEntries(Object.entries(rawPDF).map(([k,v])=>[k,'
            'URL.createObjectURL(new Blob([Uint8Array.from(atob(v),c=>c.charCodeAt(0))],'
            '{type:"application/pdf"}))]));\n')
    app = (dist/'index.html').read_text()
    css = (dist/'styles.css').read_text()+'\n'+(here/'demo.css').read_text()
    app = app.replace(' autofocus','')
    js = js.replace('↗','<svg viewBox="0 0 24 24" aria-hidden="true" style="display:inline-block;width:.92em;height:.92em;vertical-align:-.08em;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round"><path d="M5 19 19 5M5 5h14v14"/></svg>')
    app = app.replace('<link rel="stylesheet" href="styles.css">','<style>'+css+'</style>')
    app = app.replace('<script type="module" src="app.js"></script>',
                      '<script>"use strict";\n'+init+js+'</script>')
    return json.dumps(app,ensure_ascii=False).replace('<','\\u003c')

s = (here/'slides.html').read_text()
for key,value in {
    'FONT':encoded(here/'manrope.ttf'),
    'OFL':(here/'OFL.txt').read_text().replace('--','–'),
    'CSS':(here/'slides.css').read_text(),
    'SCRIPT':(here/'slides.js').read_text(),
    'QR':qr_svg(url), 'URL':url,
    'APP':embedded_app(),
}.items():
    s = s.replace('@@'+key+'@@',value)
assert not re.search('@@[A-Z]+@@',s)
out = dist/'defense/index.html'
out.write_text(s)
(repo/'docs/defense/diskretno-defense-final-updated.html').write_text(s)
print('Presentation size',out.stat().st_size)
