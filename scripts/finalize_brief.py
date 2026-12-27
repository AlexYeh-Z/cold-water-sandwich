"""Fix printed CJK extraction and add blank offline fields to the trial grid."""
import io
import json
import re
import sys
import unicodedata
from pypdf import PdfReader, PdfWriter
from pypdf.generic import (
    ArrayObject, BooleanObject, DecodedStreamObject, DictionaryObject,
    NameObject as Key, NumberObject as Number, RectangleObject,
    TextStringObject as Text,
)


def pdf_dict(**items):
    return DictionaryObject({Key("/" + k): v for k, v in items.items()})


def normalize_fonts(writer):
    # A few platform CJK fonts map ordinary Chinese characters to matching
    # radical forms. Fix only ToUnicode destinations, never glyph outlines.
    extra = {"⻰": "龙", "⻓": "长", "⻅": "见", "⻚": "页"}

    def replace(match):
        glyph = chr(int(match[2], 16))
        if not 0x2E80 <= ord(glyph) <= 0x2FD5:
            return match[0]
        unified = extra.get(glyph, unicodedata.normalize("NFKC", glyph))
        return match[1] + f"<{ord(unified):04X}>".encode("ascii")

    for page in writer.pages:
        for ref in page["/Resources"].get("/Font", {}).get_object().values():
            font = ref.get_object()
            if "/ToUnicode" not in font:
                continue
            stream = font["/ToUnicode"]
            old = stream.get_data()
            new = re.sub(rb"^(<[0-9A-Fa-f]+>\s+)<([0-9A-Fa-f]{4})>$", replace, old, flags=re.M)
            if old != new:
                stream.set_data(new)


def add_fields(writer, cells):
    if len(cells) != 36:
        raise ValueError("Expected twelve observations for three trials")
    page = writer.pages[6]
    font = writer._add_object(pdf_dict(Type=Key("/Font"), Subtype=Key("/Type1"),
                                       BaseFont=Key("/Helvetica"), Encoding=Key("/WinAnsiEncoding")))
    fields = ArrayObject()
    resources = pdf_dict(Font=pdf_dict(Helv=font))
    appearance = Text("/Helv 10 Tf 0.07 0.18 0.26 rg")
    form = pdf_dict(Fields=fields, NeedAppearances=BooleanObject(False), DA=appearance, DR=resources)
    writer.root_object[Key("/AcroForm")] = writer._add_object(form)
    if "/Annots" not in page:
        page[Key("/Annots")] = ArrayObject()
    for info in cells:
        x, y, w, h = (v * 0.75 for v in info["rect"])
        top = float(page.mediabox.height) - y
        rect = [x + 2.5, top - h + 3, x + w - 2.5, top - 3]
        normal = DecodedStreamObject()
        normal.set_data(b"q Q")
        normal.update(pdf_dict(Type=Key("/XObject"), Subtype=Key("/Form"),
                               BBox=RectangleObject([0, 0, rect[2]-rect[0], rect[3]-rect[1]]),
                               Resources=resources))
        widget = pdf_dict(Type=Key("/Annot"), Subtype=Key("/Widget"), FT=Key("/Tx"),
                          T=Text(info["key"]), TU=Text(info["description"]), V=Text(""), DV=Text(""),
                          Rect=RectangleObject(rect), DA=appearance, F=Number(4), Ff=Number(0),
                          MaxLen=Number(18), P=page.indirect_reference,
                          AP=pdf_dict(N=writer._add_object(normal)), Border=ArrayObject([Number(0)]*3))
        ref = writer._add_object(widget)
        fields.append(ref)
        page["/Annots"].append(ref)


def finish(data, cells):
    writer = PdfWriter(clone_from=io.BytesIO(data))
    normalize_fonts(writer)
    add_fields(writer, cells)
    buf = io.BytesIO()
    writer.write(buf)
    buf.seek(0)
    doc = PdfReader(buf)
    if len(doc.pages) != 8 or "冷水夹心" not in doc.pages[7].extract_text():
        raise ValueError("Check the print font and text extraction")
    fields = doc.get_fields()
    widgets = [ref.get_object() for p in doc.pages for ref in p.get("/Annots", [])
               if ref.get_object().get("/Subtype") == "/Widget"]
    if len(widgets) != 36 or set(fields) != {c["key"] for c in cells}:
        raise ValueError("Check the interactive trial grid")
    if any(f["/V"] != "" or fields[f["/T"]]["/V"] != "" or "/AP" not in f for f in widgets):
        raise ValueError("Only blank trial forms may be published")
    return buf.getvalue()


if __name__ == "__main__":
    metadata = json.loads(sys.argv[1])
    sys.stdout.buffer.write(finish(sys.stdin.buffer.read(), metadata))
