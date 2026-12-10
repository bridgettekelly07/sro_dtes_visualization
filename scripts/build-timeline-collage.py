"""The collaged timeline for a 10 x 7.5 in screen with 0.25 in margins (144 px/in): the chapters and cards in story
order, wrapped onto three lines, with the photographs chosen in docs/collage/timeline/SELECTION.json in equal boxes
stacked over their card, never overlapping. Cards with no photograph keep only their dot. Only chapter names are written.
Writes docs/collage/timeline-collage.html and renders timeline-collage.png with Chrome (the dev server must be running).
Run: python3 scripts/build-timeline-collage.py"""
import json, os, re, subprocess
T = "docs/collage/timeline"
CH = ["Mill and terminus", "The hotel boom", "Neighbours and exclusion", "The centre moves west",
      "Naming the Downtown Eastside", "Compounding crises", "Speculation and loss"]
NCARDS = [5, 4, 5, 5, 5, 3, 7]
ROWS = [[0, 1], [2, 3], [4, 5, 6]]   # chapters on each line
SEL = json.load(open(f"{T}/SELECTION.json"))   # the chosen photographs per card, at most three
folders = sorted(d for d in os.listdir(T) if re.match(r"\d-\d\d-", d))
data = []
for i, name in enumerate(CH):
    cards = []
    for j in range(NCARDS[i]):
        d = next((x for x in folders if x.startswith(f"{i+1}-{j+1:02d}-")), None)
        cards.append([f"timeline/{d}/{f}" for f in SEL.get(d, [])] if d else [])
    data.append([name, cards])

html = r'''<!doctype html>
<!-- Built by scripts/build-timeline-collage.py: do not edit by hand. -->
<html><head><meta charset="utf-8"><link rel="stylesheet" href="https://use.typekit.net/qjk2yqs.css">
<style>html,body{margin:0;background:#fff}#c{position:relative;width:1440px;height:1080px;overflow:hidden;font-family:'din-2014','DIN 2014',sans-serif;color:#2b2b2b}
img{position:absolute;filter:grayscale(1) contrast(1.06);object-fit:cover}
.ch{position:absolute;line-height:1.05}.ch .n{font-size:10.5px;font-weight:200;letter-spacing:1.6px}.ch .t{font-size:13.5px;font-weight:600;margin-top:5px}</style></head>
<body><div id="c"><svg id="s" width="1440" height="1080" style="position:absolute;inset:0"></svg></div><script>
const D=__DATA__, ROWS=__ROWS__
const M=36, W=1440-2*M, H=1080-2*M, GAP=4, RH=H/ROWS.length
const slots=r=>r.reduce((a,i)=>a+D[i][1].length+1,0)
const step=(W-14)/(Math.max(...ROWS.map(slots))-1), BW=step-GAP, BH=Math.floor((RH-58-16-2*GAP)/3)
const c=document.getElementById('c'); let svg='', marks=''
ROWS.forEach((row,ri)=>{const LY=M+(ri+1)*RH-52, XA=M+7; let k=0
  svg+=`<line x1="${XA}" y1="${LY}" x2="${XA+(slots(row)-1)*step}" y2="${LY}" stroke="#2b2b2b" stroke-width="1.4" stroke-dasharray=".1 5.5" stroke-linecap="round"/>`
  row.forEach(i=>{const [name,cs]=D[i], x0=XA+k*step
    marks+=`<circle cx="${x0}" cy="${LY}" r="6.3" fill="#2b2b2b"/>`
    const d=document.createElement('div');d.className='ch';Object.assign(d.style,{left:(x0-6)+'px',top:(LY+18)+'px',width:((cs.length+1)*step-8)+'px'})
    d.innerHTML=`<div class="n">CHAPTER ${i+1}</div><div class="t">${name}</div>`;c.appendChild(d)
    cs.forEach((files,j)=>{const cx=XA+(k+1+j)*step; marks+=`<circle cx="${cx}" cy="${LY}" r="2.9" fill="#2b2b2b"/>`
      if(files.length)svg+=`<line x1="${cx}" y1="${LY-4}" x2="${cx}" y2="${LY-13}" stroke="#2b2b2b" stroke-width="1" stroke-dasharray=".1 3" stroke-linecap="round"/>`
      // every photograph in a box of the same size, stacked upward from the line
      files.forEach((f,m)=>{const im=new Image();im.src=f
        Object.assign(im.style,{left:(cx-BW/2)+'px',top:(LY-16-(m+1)*BH-m*GAP)+'px',width:BW+'px',height:BH+'px'});c.appendChild(im)})})
    k+=cs.length+1})})
document.getElementById('s').innerHTML=svg+marks
</script></body></html>'''
open("docs/collage/timeline-collage.html", "w").write(html.replace("__DATA__", json.dumps(data)).replace("__ROWS__", json.dumps(ROWS)))
print("photos:", sum(len(f) for _, cs in data for f in cs), "cards with photos:", sum(1 for _, cs in data for f in cs if f))
subprocess.run(["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "--headless=new", "--disable-gpu", "--hide-scrollbars",
    "--window-size=1440,1080", "--force-device-scale-factor=2", "--virtual-time-budget=40000",
    "--screenshot=" + os.path.abspath("docs/collage/timeline-collage.png"), "http://localhost:5173/docs/collage/timeline-collage.html"],
    stderr=subprocess.DEVNULL, check=False)
