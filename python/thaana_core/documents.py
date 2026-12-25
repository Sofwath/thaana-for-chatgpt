"""Rebuild image-only scans with an invisible, searchable Unicode text layer."""
import argparse
import difflib
import json
import math
from unicodedata import bidirectional
from pathlib import Path


def compare(before, after):
    """Return line edits with zero-based half-open ranges. Preserve fili and whitespace."""
    # Split at line feeds only, so a changed line ending or final newline is an edit.
    left, right = before.split('\n'), after.split('\n')
    # Without the default heuristic, a long run of one repeated line takes minutes.
    matcher = difflib.SequenceMatcher(None, left, right)
    return [dict(kind=kind, before=[i, j], after=[a, b],
                 removed=left[i:j], added=right[a:b])
            for kind, i, j, a, b in matcher.get_opcodes() if kind != 'equal']


def searchable(source, pages, output, jpeg=None):
    """Rasterize each input page before adding its matching Lens text."""
    import pymupdf as pdf
    if not isinstance(pages, list) or not 1 <= len(pages) <= 25:
        raise ValueError('Expected 1 to 25 pages')
    with pdf.open(source) as original, pdf.open() as result:
        if original.needs_pass or not original.is_pdf or len(original) != len(pages):
            raise ValueError('Select the matching unencrypted PDF')
        for index, (page, info) in enumerate(zip(original, pages), 1):
            try:
                width, height, _ = info['width'], info['height'], info['page']
                bounds = [[line['bbox'][key] for key in ('x0','y0','x1','y1')] for line in info['lines']]
                if not all(isinstance(line['text'], str) for line in info['lines']) or \
                        not all(isinstance(n, (int, float)) for box in bounds for n in box):
                    raise TypeError
            except (KeyError, TypeError, IndexError):
                raise ValueError('Check page data: width, height, lines with text and bbox') from None
            if (info['page'] != index or info.get('area') or
                    not all(type(n) is int and 0 < n <= 2600 for n in (width, height)) or
                    abs((width / height) / (page.rect.width / page.rect.height) - 1) > .02):
                raise ValueError('Check page order, dimensions and cropping')
            target = result.new_page(width=width, height=height)
            pixels = page.get_pixmap(matrix=pdf.Matrix(width/page.rect.width, height/page.rect.height))
            if jpeg:target.insert_image(target.rect, stream=pixels.tobytes('jpeg', jpg_quality=jpeg), keep_proportion=False)
            else:target.insert_image(target.rect, pixmap=pixels, keep_proportion=False)
            # A page with no lines, such as a blank side of a scan, stays an image.
            lines = info['lines']
            order = info.get('order', list(range(len(lines))))
            if (not isinstance(lines, list) or not isinstance(order, list) or
                    not all(type(i) is int for i in order) or sorted(order) != list(range(len(lines)))):
                raise ValueError('Invalid OCR lines or reading order')
            for i in order:
                line = lines[i]
                x, y, r, b = (line['bbox'][key] for key in ('x0','y0','x1','y1'))
                text = line['text'].strip()
                if (not all(math.isfinite(n) for n in (x,y,r,b)) or
                        not (0 <= x < r <= width and 0 <= y < b <= height)
                        or not text or len(text) > 4000 or '\n' in text):
                    raise ValueError('Check line text and bounds')
                # One invisible glyph per code point. ActualText preserves logical
                # Unicode order across mixed RTL/LTR runs in supporting readers.
                size = (b-y)/1.374
                # Anchor at the first strong direction. This approximates word
                # locations from line bounds while retaining logical ActualText.
                directions = map(bidirectional, text)
                rtl = next((d for d in directions if d in ('L','R','AL')), 'L') != 'L'
                origin = pdf.Point(r if rtl else x,y+size*1.075)
                matrix = pdf.Matrix((-1 if rtl else 1)*(r-x)/(.5*size*len(text)),1)
                target.insert_text(origin,'x'*len(text),fontsize=size,render_mode=3,
                                   morph=(origin,matrix))
                stream = target.get_contents()[-1]
                value = text.encode('utf-16-be').hex().encode()
                result.update_stream(stream,b'/Span <</ActualText <FEFF'+value+
                                     b'>>> BDC\n'+result.xref_stream(stream)+b'\nEMC')
        with Path(output).open('xb') as handle:
            handle.write(result.tobytes(deflate=True,garbage=4))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('command',choices=['compare','searchable'])
    parser.add_argument('first',type=Path)
    parser.add_argument('second',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('--jpeg',type=int,choices=range(40,96),metavar='40-95',help='store page images as JPEG at this quality')
    args = parser.parse_args()
    second = args.second.read_text(encoding='utf8')
    if args.command == 'searchable':
        searchable(args.first,json.loads(second),args.output,args.jpeg)
    else:
        changes = compare(args.first.read_text(encoding='utf8'),second)
        with args.output.open('x',encoding='utf8') as handle:
            json.dump(changes,handle,ensure_ascii=False,indent=2)


if __name__ == '__main__':
    main()
