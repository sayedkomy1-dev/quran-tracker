import math, re, os

def star_path(cx, cy, r, inner=0.45):
    d = ''
    for i in range(8):
        a1 = math.pi/4*i - math.pi/2
        a2 = a1 + math.pi/8
        o = (cx + r*math.cos(a1), cy + r*math.sin(a1))
        n = (cx + r*inner*math.cos(a2), cy + r*inner*math.sin(a2))
        d += ('M' if i == 0 else 'L') + '%.2f %.2f L%.2f %.2f ' % (o[0], o[1], n[0], n[1])
    return d + 'Z'

def ayah(accent, paper, soft):
    s = ['<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">']
    s.append('<circle cx="50" cy="50" r="41" fill="%s" stroke="%s" stroke-width="1.6"/>' % (paper, accent))
    s.append('<circle cx="50" cy="50" r="33" fill="none" stroke="%s" stroke-width="1.1"/>' % soft)
    s.append('<path d="%s" fill="none" stroke="%s" stroke-width="0.9" stroke-opacity="0.55"/>' % (star_path(50, 50, 26, 0.42), accent))
    s.append('</svg>')
    return '\n'.join(s)

def hizb(accent, paper, ochre):
    s = ['<svg xmlns="http://www.w3.org/2000/svg" width="90" height="150" viewBox="0 0 90 150">']
    s.append('<path d="M45 6 V144" stroke="%s" stroke-width="1.2" stroke-opacity="0.5"/>' % accent)
    s.append('<path d="%s" fill="%s" stroke="%s" stroke-width="1.2"/>' % (star_path(45, 30, 16, 0.4), paper, ochre))
    s.append('<circle cx="45" cy="75" r="7" fill="none" stroke="%s" stroke-width="1.1"/>' % accent)
    s.append('<path d="M45 120l9 12-9 12-9-12z" fill="%s" stroke="%s" stroke-width="1.1"/>' % (paper, ochre))
    s.append('</svg>')
    return '\n'.join(s)

os.chdir('/workspace/quran-tracker/mushaf/img')
open('madar/ayah-day.svg', 'w').write(ayah('#0C5F5B', '#FFFDF8', '#9FC4BE'))
open('madar/ayah-night.svg', 'w').write(ayah('#57D9B0', '#0E1519', '#2C5A50'))
open('madar/hizb-day.svg', 'w').write(hizb('#0C5F5B', '#FFFDF8', '#B9812F'))
open('madar/hizb-night.svg', 'w').write(hizb('#57D9B0', '#0E1519', '#C9A85F'))

DAY = {'#17261e': '#0E1F1E', '#177a52': '#0C5F5B', '#12603f': '#07433F', '#c3e5d1': '#DCEAE7',
       '#c38a1e': '#B9812F', '#f5dc98': '#EBD9B4', '#fffdf7': '#FFFDF8', '#e6f4ec': '#EDF4F2'}
NIGHT = {'#17261e': '#9FD8C8', '#177a52': '#57D9B0', '#12603f': '#2E9B7F', '#c3e5d1': '#12312B',
         '#c38a1e': '#C9A85F', '#f5dc98': '#2A3220', '#fffdf7': '#0E1519', '#e6f4ec': '#12211F'}

def recolor(src, out, m):
    t = open(src, encoding='utf-8').read()
    t = re.sub(r'#[0-9a-fA-F]{6}', lambda mo: m.get(mo.group(0).lower(), mo.group(0)), t)
    open(out, 'w', encoding='utf-8').write(t)

for f in ['panel.svg', 'roundel.svg', 'shamsa.svg', 'shamsa-plain.svg']:
    recolor('shamil/' + f, 'madar/' + f.replace('.svg', '-day.svg'), DAY)
    recolor('shamil/' + f, 'madar/' + f.replace('.svg', '-night.svg'), NIGHT)
recolor('cover.svg', 'madar/cover-day.svg', DAY)
recolor('cover.svg', 'madar/cover-night.svg', NIGHT)
print(sorted(os.listdir('madar')))
