"""Render public/og.png (1200x630) from the atlas data with headless Chrome.

Usage: python3 scripts/og-image.py   (macOS Chrome path; override with CHROME=...)
"""
import json, math, os, subprocess, tempfile, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
D = lambda n: json.load(open(ROOT / 'src/data' / n, encoding='utf-8'))
sites, campuses, markets, states, factories = D('sites.json'), D('campuses.json'), D('markets.json'), D('states.json'), D('factories.json')

# Map box on the right half; simple equal-area-ish projection for CONUS.
X0, X1, Y0, Y1 = 590, 1170, 120, 545
def proj(lng, lat):
    x = (lng + 125) / 58.5
    y = (49.5 - lat) / 25
    x = 0.5 + (x - 0.5) * (0.92 + 0.08 * math.cos(math.radians(lat)))
    return X0 + x * (X1 - X0), Y0 + y * (Y1 - Y0)

conus = lambda r: r.get('lng') is not None and -125 <= r['lng'] <= -66 and 24 <= r['lat'] <= 50
svg = []
for st in filter(conus, states):
    x, y = proj(st['lng'], st['lat'])
    svg.append(f'<text x="{x:.0f}" y="{y:.0f}" class="st">{st["abbr"]}</text>')
for m in filter(conus, markets):
    mw = m['points'][-1]['mw'] if m['points'] else 0
    if not mw: continue
    x, y = proj(m['lng'], m['lat'])
    r = 4 + math.sqrt(mw) / 2.2
    svg.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" class="dc"/>')
for c in filter(conus, campuses):
    x, y = proj(c['lng'], c['lat'])
    r = 4 + math.sqrt(c['mw'] or 100) / 4
    svg.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" class="campus"/>')
fac = {f['id']: f for f in factories}
for s in filter(conus, sites):
    x, y = proj(s['lng'], s['lat'])
    f = fac.get(s['factory'])
    if f and conus(f):
        fx, fy = proj(f['lng'], f['lat'])
        mx, my = (fx + x) / 2, min(fy, y) - abs(fx - x) * 0.18
        svg.append(f'<path d="M{fx:.0f},{fy:.0f} Q{mx:.0f},{my:.0f} {x:.0f},{y:.0f}" class="arc {s["company"]}"/>')
    svg.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="5" class="site {s["company"]}"/>')
for f in filter(conus, factories):
    x, y = proj(f['lng'], f['lat'])
    svg.append(f'<rect x="{x-6:.0f}" y="{y-6:.0f}" width="12" height="12" rx="2" class="fac {f["company"]}"/>')

n_sites, n_camp, n_mk = len(sites), len(campuses), sum(1 for m in markets if m['points'])
html = f"""<!doctype html><meta charset="utf-8"><style>
html,body{{margin:0;width:1200px;height:630px;background:#000;overflow:hidden;font-family:"Apple SD Gothic Neo","Noto Sans KR",Inter,sans-serif;color:#e8eaee}}
.glow{{position:absolute;inset:0;background:radial-gradient(ellipse 60% 70% at 72% 55%,rgba(52,245,197,.10),transparent 70%),radial-gradient(ellipse 40% 50% at 20% 100%,rgba(255,159,67,.10),transparent 70%)}}
svg{{position:absolute;inset:0}}
.st{{fill:#2b3140;font:700 13px Inter,sans-serif;text-anchor:middle}}
.dc{{fill:rgba(140,190,255,.16);stroke:rgba(140,190,255,.55);stroke-width:1}}
.campus{{fill:rgba(190,140,255,.18);stroke:rgba(190,140,255,.8);stroke-width:1.2}}
.arc{{fill:none;stroke-width:1.4;opacity:.55}} .arc.bloom{{stroke:#34f5c5}} .arc.fcel{{stroke:#ff9f43}}
.site{{stroke:#fff;stroke-width:1.5}} .site.bloom{{fill:#34f5c5}} .site.fcel{{fill:#ff9f43}}
.fac{{stroke:#fff;stroke-width:2}} .fac.bloom{{fill:#34f5c5}} .fac.fcel{{fill:#ff9f43}}
.copy{{position:absolute;left:64px;top:70px;width:500px}}
.eyebrow{{font:600 15px "JetBrains Mono",Menlo,monospace;letter-spacing:.14em;color:#9aa1ad;text-transform:uppercase}}
h1{{font-size:56px;line-height:1.02;margin:20px 0 22px;font-weight:800;letter-spacing:-.02em}}
h1 b{{color:#34f5c5}} h1 i{{font-style:normal;color:#ff9f43}}
p{{font-size:25px;line-height:1.45;color:#c4c9d2;margin:0}}
.kpis{{position:absolute;left:64px;bottom:62px;display:flex;gap:34px}}
.kpis div{{font:500 15px "JetBrains Mono",Menlo,monospace;color:#9aa1ad}}
.kpis b{{display:block;font:700 38px Inter,sans-serif;color:#e8eaee}}
</style><div class="glow"></div><svg width="1200" height="630">{''.join(svg)}</svg>
<div class="copy"><div class="eyebrow">Fuel Cells × AI Data Centers</div>
<h1>FuelCell <b>×</b><br>Data Center <i>Atlas</i></h1>
<p>Bloom Energy · FuelCell Energy 공급망과<br>미국 AI 데이터센터 확산을 지도로 추적</p></div>
<div class="kpis"><div><b>{n_sites}</b>연료전지 사이트</div><div><b>{n_camp}</b>AI 캠퍼스</div><div><b>{n_mk}</b>DC 시장 재고</div></div>"""

chrome = os.environ.get('CHROME', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
with tempfile.TemporaryDirectory() as tmp:
    page = pathlib.Path(tmp) / 'og.html'
    page.write_text(html, encoding='utf-8')
    out = ROOT / 'public/og.png'
    subprocess.run([chrome, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
                    '--window-size=1200,630', f'--screenshot={out}', page.as_uri()], check=True, capture_output=True)
print('wrote', out)
