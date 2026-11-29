#!/usr/bin/env python3
"""Merge EnCode DeCodex into one self-contained HTML file.
Inlines css/style.css, js/app.js and every model in models/ (as data URLs),
so the page opens straight from disk. Three.js still loads from the CDN importmap.
Usage: python3 tools/build_single.py [out.html]
"""
import base64, json, os, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, 'dist', 'EnCode-DeCodex.html')
rd = lambda p: open(os.path.join(root, p), encoding='utf-8').read()
def data_url(p, mime):
    with open(os.path.join(root, p), 'rb') as f:
        return f'data:{mime};base64,' + base64.b64encode(f.read()).decode()
glb = 'model/gltf-binary'
models = {
    'A': data_url('models/base-adenine.glb', glb), 'T': data_url('models/base-thymine.glb', glb),
    'G': data_url('models/base-guanine.glb', glb), 'C': data_url('models/base-cytosine.glb', glb),
    'U': data_url('models/base-uracil.glb', glb), 'meta': data_url('models/bases.json', 'application/json'),
    'backbone': data_url('models/backbone-fragment.glb', glb),
    'pol3': data_url('models/dna-pol3.glb', glb), 'pol1': data_url('models/dna-pol1.glb', glb),
    'rnap2': data_url('models/rna-pol2.glb', glb),
}
html = rd('index.html')
css_tag = '<link rel="stylesheet" href="css/style.css">'
js_tag = '<script type="module" src="js/app.js"></script>'
assert css_tag in html and js_tag in html, 'index.html tags changed'
html = html.replace(css_tag, '<style>\n' + rd('css/style.css') + '\n</style>')
js = rd('js/app.js').replace('</script', '<\\/script')
html = html.replace(js_tag, '<script>window.DECODEX_MODELS = ' + json.dumps(models) + ';</script>\n'
                    '<script type="module">\n' + js + '\n</script>')
os.makedirs(os.path.dirname(out), exist_ok=True)
open(out, 'w', encoding='utf-8').write(html)
print(out, round(os.path.getsize(out) / 1e6, 2), 'MB')
