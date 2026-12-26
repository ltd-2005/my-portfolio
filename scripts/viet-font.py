# Instrument Serif has no ạ (the name in the greeting needs it), so this adds the letter: the font's
# own "a" with the font's own full stop centred beneath it. Writes src/assets/instrument-serif-viet.woff2,
# which holds only Ạ and ạ. The font is under the SIL Open Font License, which allows this.
# pip install fonttools brotli && python3 scripts/viet-font.py
from pathlib import Path
from fontTools import subset
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2'
OUT = ROOT / 'src/assets/instrument-serif-viet.woff2'
DOT_TOP = -78  # font units below the baseline (1000 to the em)

font = TTFont(SRC)
glyphs, cmap = font.getGlyphSet(), font.getBestCmap()


def bounds(name):
    pen = BoundsPen(glyphs)
    glyphs[name].draw(pen)
    return pen.bounds


dot = cmap[ord('.')]
dx0, _, dx1, dy1 = bounds(dot)
made = {}
for base, code in (('A', 0x1EA0), ('a', 0x1EA1)):
    name = cmap[ord(base)]
    x0, _, x1, _ = bounds(name)
    pen = TTGlyphPen(None)
    glyphs[name].draw(pen)
    glyphs[dot].draw(TransformPen(pen, (1, 0, 0, 1, round((x0 + x1 - dx0 - dx1) / 2), DOT_TOP - dy1)))
    made[code] = (f'{base}dotbelow', pen.glyph(), font['hmtx'][name])

font.setGlyphOrder(font.getGlyphOrder() + [m[0] for m in made.values()])
for code, (name, glyph, metrics) in made.items():
    font['glyf'][name] = glyph
    font['hmtx'][name] = metrics
    for table in font['cmap'].tables:
        if table.isUnicode():
            table.cmap[code] = name

opts = subset.Options(flavor='woff2', layout_features=[], hinting=False)
sub = subset.Subsetter(opts)
sub.populate(unicodes=list(made))
sub.subset(font)
subset.save_font(font, str(OUT), opts)
print(OUT.name, OUT.stat().st_size, 'bytes')
