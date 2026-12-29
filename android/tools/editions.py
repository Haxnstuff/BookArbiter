"""Build BookArbiter's three original, offline sample editions."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.colors import HexColor
from textwrap import wrap
from random import Random
from math import pi, sin, cos

root = Path(__file__).resolve().parents[1] / 'app/src/main/assets'
(root/'light.txt').write_text("""The Last Light

For forty years a brass key hung on the wall of the post office on West Quay. Beneath it, a small square of cream card bore a single word in a schoolchild's careful hand.

LIGHTHOUSE.

Every morning at six, Anja would lift the key from its nail and walk the footpath out to the point. She would open the iron door, wind up the clock that turned the lens, and carry a steaming mug of coffee to the little balcony above the bay.

One Thursday the key was gone.

In its place, someone had hung a loop of green fishing line, threaded through a hole in a flat white pebble. A thumbprint of wet sand on the counter was the only other sign of a visitor.

The postmaster was sorting letters into the pigeonholes behind his desk. He looked up over his glasses.

“Try the beach,” he said.

The tide was so far out that the fishing boats lay on their sides, like exhausted animals. Beyond the old pier, a small figure in a yellow coat stood ankle deep in a pool of perfectly still water.

Anja recognized her granddaughter by the way she stood, heels together, toes pointing out, as if the earth might roll beneath her.

“Have you seen my key?”

Ida pointed at the water.

There, in the bottom of the pool, was the lighthouse. Its white walls ran down through a dozen feet of blue sky. A gull flew across the glass of its reflected lamp.

“I've been trying to put the light back,” said Ida.

Beneath her coat she was holding a little jam jar. Inside, caught in a fold of fishing net, something gave off a steady green glow.

Anja knelt down. She knew the small, cold light of the creatures that drifted in with the autumn tides. Her father had called them the night gardeners. Some years the whole bay lit up with them, every oar stroke leaving a path of stars.

“Where did you find this one?”

“In the dark,” said Ida, which was as good an answer as any.

Together they eased the net out of the jar and rinsed it in the pool. For an instant a tiny constellation hung between their hands. Then the water closed over it, and they were looking at the sky again.

Ida pulled the brass key out of her pocket.

“I thought it might open the other door.”

Anja looked down at the upside-down tower. The sea was already climbing back over the rocks, filling the long cracks in the sand with silver.

“It did,” she said.

That evening two figures stood on the little balcony above the bay. Far below them, the first wave broke against the foot of the tower, and a thousand green lights answered the single white one overhead.
""",encoding='utf8')
chapters=[
("A square of sky", """In the town where Sil lived, every envelope was made from an old map. The railway station sold them in bundles of twelve, held together with a narrow strip of blue paper.

Sil could tell what kind of news a letter contained by the country it came wrapped in. Her brother sent mountains when he was happy. For apologies he chose the long flat plains, where there was plenty of room to write an address.

In March she received a square of the night sky.

There was nothing inside. In the upper corner, just above the stamp, a small round hole had been cut so neatly that at first she took it for a missing star."""),
("The journey", """She took the last train north. At every station she held the envelope to the window and looked through the hole. First there was a red signal, then a field of snow, then a small black bird balanced on a wire.

At the end of the line she saw her brother's eye.

He laughed and took her bag. For a long time they walked without speaking, following the railway embankment to a clearing at the edge of the woods.

In the clearing stood a telescope made from a length of drainpipe, two pieces of glass, and a quantity of silver tape."""),
("First light", """“You missed my birthday,” she said.

“I know.”

“And the year before.”

“I know that too.”

He showed her how to turn the little wheel that brought the image into focus. There was a bright disc in the eyepiece, its edges sharp as the rim of a coin. Mountains rose from a plain so white it hurt to look at it.

Sil unfolded the map and laid it over the end of the pipe. The moon fitted the hole exactly.

For the rest of the evening they sat on an upturned box, passing the sky back and forth between them.""")]
with ZipFile(root/'moons.epub','w',ZIP_DEFLATED) as z:
    z.writestr('mimetype','application/epub+zip',compress_type=0)
    z.writestr('META-INF/container.xml','<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
    items=spine=''
    for i,(name,body) in enumerate(chapters):
        items+=f'<item id="c{i}" href="{i}.xhtml" media-type="application/xhtml+xml"/>'
        spine+=f'<itemref idref="c{i}"/>'
        z.writestr(f'{i}.xhtml','<html xmlns="http://www.w3.org/1999/xhtml"><head><title>'+name+'</title></head><body><h1>'+name+'</h1>'+''.join('<p>'+s+'</p>' for s in body.split('\n\n'))+'</body></html>')
    z.writestr('book.opf',f'<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">urn:bookarbiter:moons</dc:identifier><dc:title>Paper Moons</dc:title><dc:language>en</dc:language></metadata><manifest>{items}</manifest><spine>{spine}</spine></package>')

pdf=Canvas(str(root/'atlas.pdf'),pagesize=(420,600),invariant=1)
pdf.setTitle("Night Atlas")
pdf.setAuthor("BookArbiter Editions")
rng=Random(34)
for n,(title,desc) in enumerate([
    ("Night Atlas","A pocket atlas of imaginary constellations. Follow the fine lines between the stars to find three stories in the dark."),
    ("The Lantern","On cloudless nights the lantern crosses the bay just before the fishing boats leave. The two stars at the handle are called the Sisters."),
    ("The Swift","Seven bright stars form the wings of a bird returning home. The faint double star below its tail marks the island where it sleeps."),
    ("The Compass","A sailor once hung a compass from a strand of moonlight. Its needle still trembles at the sound of distant thunder.")]):
    ink=HexColor('#162142')
    cream=HexColor('#f6e3b8')
    pdf.setFillColor(ink);pdf.rect(0,0,420,600,fill=1,stroke=0)
    pdf.setFillColor(cream)
    pdf.setFont('Helvetica-Bold',10);pdf.drawString(32,561,'B O O K A R B I T E R    /    E D I T I O N S')
    pdf.drawRightString(388,561,'0'+str(n+1)+'   /   04')
    pdf.setFont('Times-Roman',43);pdf.drawCentredString(210,491,title)
    pdf.setStrokeColor(HexColor('#687293'))
    for r in range(25,151,25):
        pdf.setLineWidth(.5);pdf.circle(210,297,r)
    for i in range(120):
        t=i*pi/60
        r=138 if i%5==0 else 146
        pdf.line(210+cos(t)*r,297+sin(t)*r,210+cos(t)*150,297+sin(t)*150)
    for i in range(240):
        t=rng.random()*2*pi;r=134*rng.random()**.5
        pdf.circle(210+r*cos(t),297+r*sin(t),rng.random()+.2,fill=1,stroke=0)
    points=[
        [(-120,-30),(-45,57),(0,32),(47,60),(109,13),(30,-53),(-46,-65),(-120,-30)],
        [(-25,70),(0,105),(25,70),(50,55),(31,-77),(-31,-77),(-50,55),(-25,70),(25,70)],
        [(-116,41),(-32,0),(0,25),(33,0),(116,41),(0,-52),(-116,41)],
        [(0,116),(19,20),(90,0),(20,-19),(0,-116),(-19,-20),(-90,0),(-20,19),(0,116)]
    ][n]
    pdf.setStrokeColor(cream);pdf.setLineWidth(1)
    for j,(x,y) in enumerate(points):
        if j:pdf.line(210+a,297+b,210+x,297+y)
        a,b=x,y
        pdf.circle(210+x,297+y,4,fill=1,stroke=0)
    pdf.setFont('Times-Roman',16)
    for j,line in enumerate(wrap(desc,47)):pdf.drawCentredString(210,96-21*j,line)
    pdf.showPage()
pdf.save()
