import io
import os
import re
from datetime import date
from xml.sax.saxutils import escape

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor
from docx.table import Table as DocxTable
from docx.text.paragraph import Paragraph as DocxParagraph
from docxtpl import DocxTemplate
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT, TA_RIGHT
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import cm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober",
         "November", "Desember"]
HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
PEMOHON_NOTE = "(diisi oleh instansi pemohon)"
DRAFT_NOTE = ("DRAF – Surat permohonan dari pemohon yang dihasilkan otomatis oleh sistem, belum ditandatangani. "
              "Bukan surat balasan atau persetujuan BHGK.")

_LIBERATION_DIR = "/usr/share/fonts/truetype/liberation/"
_WIN_FONTS = os.path.join(os.environ.get("WINDIR", r"C:\Windows"), "Fonts")
if os.path.exists(os.path.join(_LIBERATION_DIR, "LiberationSerif-Regular.ttf")):
    pdfmetrics.registerFont(TTFont("LSerif", _LIBERATION_DIR + "LiberationSerif-Regular.ttf"))
    pdfmetrics.registerFont(TTFont("LSerif-B", _LIBERATION_DIR + "LiberationSerif-Bold.ttf"))
    pdfmetrics.registerFont(TTFont("LSerif-I", _LIBERATION_DIR + "LiberationSerif-Italic.ttf"))
    pdfmetrics.registerFont(TTFont("LSerif-BI", _LIBERATION_DIR + "LiberationSerif-BoldItalic.ttf"))
    pdfmetrics.registerFontFamily("LSerif", normal="LSerif", bold="LSerif-B", italic="LSerif-I", boldItalic="LSerif-BI")
    _FONT_REGULAR, _FONT_BOLD = "LSerif", "LSerif-B"
elif os.path.exists(os.path.join(_WIN_FONTS, "times.ttf")):
    pdfmetrics.registerFont(TTFont("LSerif", os.path.join(_WIN_FONTS, "times.ttf")))
    pdfmetrics.registerFont(TTFont("LSerif-B", os.path.join(_WIN_FONTS, "timesbd.ttf")))
    pdfmetrics.registerFont(TTFont("LSerif-I", os.path.join(_WIN_FONTS, "timesi.ttf")))
    pdfmetrics.registerFont(TTFont("LSerif-BI", os.path.join(_WIN_FONTS, "timesbi.ttf")))
    pdfmetrics.registerFontFamily("LSerif", normal="LSerif", bold="LSerif-B", italic="LSerif-I", boldItalic="LSerif-BI")
    _FONT_REGULAR, _FONT_BOLD = "LSerif", "LSerif-B"
else:
    _FONT_REGULAR, _FONT_BOLD = "Times-Roman", "Times-Bold"


def fmt_date(s: str) -> str:
    if not s:
        return ""
    d = date.fromisoformat(s[:10])
    return f"{d.day} {BULAN[d.month - 1]} {d.year}"


def fmt_day_date(s: str) -> str:
    if not s:
        return ""
    d = date.fromisoformat(s[:10])
    return f"{HARI[d.weekday()]}, {fmt_date(s)}"


def duration_text(start: str, end: str) -> str:
    if not start or not end:
        return ""
    days = (date.fromisoformat(end) - date.fromisoformat(start)).days + 1
    if days < 1:
        return ""
    months, rest = divmod(days, 30)
    approx = ""
    if months:
        approx = f" (± {months} bulan" + (f" {rest} hari)" if rest else ")")
    elif days >= 7:
        w, r = divmod(days, 7)
        approx = f" (± {w} minggu" + (f" {r} hari)" if r else ")")
    return f"{days} hari{approx}"


def _s(v) -> str:
    return "" if v is None else str(v).strip()


def _prefixed(value: str, prefix: str, keywords) -> str:
    v = _s(value)
    if not v:
        return ""
    return v if any(k in v.lower() for k in keywords) else f"{prefix} {v}"


def join_parts(parts) -> str:
    return ", ".join(p for p in parts if p)


# ---------- Variables ----------
VARIABLES = {
    "pkl": {
        "nomor_surat": "Nomor surat", "lampiran": "Lampiran", "nama_mahasiswa": "Nama mahasiswa", "nim": "NIM",
        "program_studi": "Program studi", "fakultas": "Fakultas", "universitas": "Nama universitas",
        "alamat_universitas": "Alamat perguruan tinggi", "dosen_pembimbing": "Dosen pembimbing",
        "email_institusi": "Email institusi", "bidang_minat": "Bidang minat", "topik_pkl": "Topik PKL",
        "nomor_telepon": "Nomor telepon", "email_mahasiswa": "Email mahasiswa", "tanggal_mulai": "Tanggal mulai",
        "tanggal_selesai": "Tanggal selesai", "durasi_pkl": "Durasi PKL", "keterangan": "Keterangan tambahan",
        "frasa_fakultas_universitas": "Frasa otomatis: Fakultas …, Universitas …",
        "nomor_registrasi": "Nomor registrasi internal", "tanggal_pengajuan": "Tanggal pengajuan",
    },
    "kl": {
        "nomor_surat": "Nomor surat", "lampiran": "Lampiran", "instansi": "Nama instansi",
        "jenjang_pendidikan": "Jenjang pendidikan", "fakultas": "Fakultas", "jurusan": "Jurusan/program studi",
        "alamat_instansi": "Alamat instansi", "kota": "Kota/Kabupaten", "penanggung_jawab": "Penanggung jawab",
        "jenis_kunjungan_1": "Jenis/tujuan kunjungan pertama", "jenis_kunjungan_2": "Jenis/tujuan kunjungan kedua",
        "laboratorium": "Laboratorium/fasilitas", "tujuan_kunjungan": "Tujuan kunjungan",
        "hari_tanggal": "Hari dan tanggal", "waktu": "Waktu kunjungan", "tempat": "Tempat kunjungan",
        "jumlah_peserta": "Jumlah peserta", "jumlah_pendamping": "Jumlah pendamping",
        "keterangan": "Keterangan tambahan", "nama_narahubung": "Nama narahubung",
        "jabatan_narahubung": "Jabatan narahubung", "email_narahubung": "Email narahubung",
        "telepon_narahubung": "Telepon narahubung",
        "frasa_kunjungan": "Frasa otomatis: kunjungan … dan kunjungan …",
        "frasa_peserta": "Frasa otomatis: jurusan, fakultas, jenjang & instansi",
        "nomor_registrasi": "Nomor registrasi internal", "tanggal_pengajuan": "Tanggal pengajuan",
    },
}

SAMPLE = {
    "pkl": {"universitas": "Universitas Contoh", "fakultas": "Teknik", "program_studi_pt": "Teknik Sipil",
            "alamat": "Jl. Contoh No. 1", "nama": "Nama Mahasiswa Contoh", "nim": "2024001234",
            "program_studi": "Teknik Sipil", "bidang_minat": "Hidrolika", "topik": "Uji Model Fisik Bendung",
            "telepon": "081234567890", "email": "mahasiswa@contoh.ac.id", "tanggal_mulai": "2027-02-01",
            "tanggal_selesai": "2027-03-31"},
    "kl": {"instansi": "Universitas Contoh", "jenjang": "Perguruan Tinggi", "fakultas": "Teknik",
           "jurusan": "Teknik Sipil", "alamat": "Jl. Contoh No. 1", "kota": "Kota Bandung",
           "penanggung_jawab": "Penanggung Jawab Contoh", "jenis_kunjungan_1": "studi lapangan",
           "jenis_kunjungan_2": "", "laboratorium": "Laboratorium Hidrolika", "tujuan": "Mengenal uji model fisik",
           "tanggal": "2027-02-10", "waktu_mulai": "09:00", "waktu_selesai": "12:00", "jumlah_peserta": 40,
           "jumlah_pendamping": 2, "narahubung_nama": "Narahubung Contoh", "narahubung_jabatan": "Dosen",
           "narahubung_email": "narahubung@contoh.ac.id", "narahubung_telepon": "081234567890"},
}


def build_variables(app_type: str, data: dict, meta: dict) -> dict:
    d = {k: _s(v) for k, v in data.items()}
    common = {"nomor_surat": d.get("nomor_surat") or PEMOHON_NOTE, "lampiran": d.get("lampiran") or "-",
              "keterangan": d.get("keterangan", ""), "nomor_registrasi": meta.get("reg_no", ""),
              "tanggal_pengajuan": fmt_date(meta.get("created_at", "")) if meta.get("created_at") else ""}
    if app_type == "pkl":
        fak = _prefixed(d.get("fakultas"), "Fakultas", ["fakultas"])
        univ = _prefixed(d.get("universitas"), "Universitas",
                         ["univ", "institut", "politeknik", "sekolah", "akademi", "college", "stt", "stmik"])
        return {**common, "nama_mahasiswa": d.get("nama", ""), "nim": d.get("nim", ""),
                "program_studi": d.get("program_studi") or d.get("program_studi_pt", ""),
                "fakultas": d.get("fakultas", ""), "universitas": d.get("universitas", ""),
                "alamat_universitas": d.get("alamat", ""), "dosen_pembimbing": d.get("dosen_pembimbing", ""),
                "email_institusi": d.get("email_institusi", ""), "bidang_minat": d.get("bidang_minat", ""),
                "topik_pkl": d.get("topik", ""), "nomor_telepon": d.get("telepon", ""),
                "email_mahasiswa": d.get("email", ""), "tanggal_mulai": fmt_date(d.get("tanggal_mulai", "")),
                "tanggal_selesai": fmt_date(d.get("tanggal_selesai", "")),
                "durasi_pkl": duration_text(d.get("tanggal_mulai", ""), d.get("tanggal_selesai", "")),
                "frasa_fakultas_universitas": join_parts([fak, univ])}
    j1, j2 = d.get("jenis_kunjungan_1", ""), d.get("jenis_kunjungan_2", "")
    frasa_kunjungan = f"kunjungan {j1} dan kunjungan {j2}" if j1 and j2 else f"kunjungan {j1 or j2}"
    jenjang, inst = d.get("jenjang", ""), d.get("instansi", "")
    if jenjang in ("Perguruan Tinggi", "Instansi/Lembaga", "Lainnya", "") or jenjang.lower() in inst.lower():
        jenjang_inst = inst
    else:
        jenjang_inst = f"{jenjang} {inst}"
    jur = _prefixed(d.get("jurusan"), "Program Studi" if jenjang == "Perguruan Tinggi" else "Jurusan",
                    ["jurusan", "program studi", "prodi", "kelas"])
    fak = _prefixed(d.get("fakultas"), "Fakultas", ["fakultas"])
    wm, ws = d.get("waktu_mulai", "").replace(":", "."), d.get("waktu_selesai", "").replace(":", ".")
    waktu = f"{wm} – {ws} WIB" if wm and ws else (f"{wm} WIB" if wm else "")
    return {**common, "instansi": inst, "jenjang_pendidikan": jenjang, "fakultas": d.get("fakultas", ""),
            "jurusan": d.get("jurusan", ""), "alamat_instansi": d.get("alamat", ""), "kota": d.get("kota", ""),
            "penanggung_jawab": d.get("penanggung_jawab", ""), "jenis_kunjungan_1": j1, "jenis_kunjungan_2": j2,
            "laboratorium": d.get("laboratorium", ""), "tujuan_kunjungan": d.get("tujuan", ""),
            "hari_tanggal": fmt_day_date(d.get("tanggal", "")), "waktu": waktu,
            "tempat": d.get("tempat") or meta.get("default_place", ""),
            "jumlah_peserta": f"{d.get('jumlah_peserta')} orang" if d.get("jumlah_peserta") else "",
            "jumlah_pendamping": d.get("jumlah_pendamping", ""), "nama_narahubung": d.get("narahubung_nama", ""),
            "jabatan_narahubung": d.get("narahubung_jabatan", ""), "email_narahubung": d.get("narahubung_email", ""),
            "telepon_narahubung": d.get("narahubung_telepon", ""), "frasa_kunjungan": frasa_kunjungan,
            "frasa_peserta": join_parts([jur, fak, jenjang_inst])}


# ---------- Default templates ----------
def _base_doc():
    doc = Document()
    sec = doc.sections[0]
    sec.page_width, sec.page_height = Cm(21), Cm(29.7)
    sec.left_margin, sec.right_margin, sec.top_margin, sec.bottom_margin = Cm(3), Cm(2.5), Cm(2.5), Cm(2.5)
    st = doc.styles["Normal"]
    st.font.name = "Times New Roman"
    st.font.size = Pt(12)
    st.element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")
    st.paragraph_format.space_after = Pt(6)
    st.paragraph_format.line_spacing = 1.15
    return doc


def _p(doc, parts, align=WD_ALIGN_PARAGRAPH.JUSTIFY, after=6):
    p = doc.add_paragraph()
    p.alignment = align
    p.paragraph_format.space_after = Pt(after)
    for part in parts if isinstance(parts, list) else [parts]:
        text, bold = (part, False) if isinstance(part, str) else part
        p.add_run(text).bold = bold
    return p


def _kv_table(doc, rows, widths=(4.2, 0.5, 10.8)):
    t = doc.add_table(rows=0, cols=3)
    t.autofit = False
    for label, value in rows:
        cells = t.add_row().cells
        for i, txt in enumerate([label, ":", value]):
            cells[i].width = Cm(widths[i])
            para = cells[i].paragraphs[0]
            para.paragraph_format.space_after = Pt(0)
            para.add_run(txt)
    for i, w in enumerate(widths):
        t.columns[i].width = Cm(w)
    return t


def _signature(doc):
    _p(doc, [("Hormat kami,", True)], WD_ALIGN_PARAGRAPH.LEFT, 0)
    for _ in range(4):
        _p(doc, "", WD_ALIGN_PARAGRAPH.LEFT, 0)
    _p(doc, "(.......................................................)", WD_ALIGN_PARAGRAPH.LEFT, 0)
    _p(doc, "Nama, jabatan, dan tanda tangan pejabat instansi pemohon", WD_ALIGN_PARAGRAPH.LEFT, 0)


def build_default_template(app_type: str) -> bytes:
    doc = _base_doc()
    if app_type == "pkl":
        _kv_table(doc, [("Nomor", "{{ nomor_surat }}"), ("Lampiran", "{{ lampiran }}"),
                        ("Perihal", "Permohonan Praktik Kerja Lapangan")], (2.5, 0.5, 12.5))
        _p(doc, "")
        _p(doc, "Dengan hormat,", WD_ALIGN_PARAGRAPH.LEFT)
        _p(doc, ["Dengan ini kami menyampaikan bahwa mahasiswa dari ", ("{{ frasa_fakultas_universitas }}", True),
                 ", dengan identitas sebagai berikut:"])
        _kv_table(doc, [("Nama", "{{ nama_mahasiswa }}"), ("NIM", "{{ nim }}"),
                        ("Program Studi", "{{ program_studi }}"), ("Bidang Minat", "{{ bidang_minat }}"),
                        ("Topik", "{{ topik_pkl }}"), ("Nomor Telepon", "{{ nomor_telepon }}")])
        _p(doc, "")
        _p(doc, ["Mahasiswa tersebut akan melakukan Praktik Kerja Lapangan (PKL) yang rencananya akan dilaksanakan "
                 "mulai tanggal ", ("{{ tanggal_mulai }}", True), " hingga ", ("{{ tanggal_selesai }}", True), "."])
        _p(doc, "Sehubungan dengan hal tersebut, kami mohon kepada pihak BHGK agar yang bersangkutan dapat diberikan "
                "izin untuk melakukan Praktik Kerja Lapangan (PKL).")
        _p(doc, "Demikian atas perhatian dan kerja samanya kami sampaikan terima kasih.")
    else:
        _kv_table(doc, [("Nomor", "{{ nomor_surat }}"), ("Hal", "Permohonan Kunjungan Laboratorium"),
                        ("Lampiran", "{{ lampiran }}")], (2.5, 0.5, 12.5))
        _p(doc, "")
        _p(doc, "Yth.", WD_ALIGN_PARAGRAPH.LEFT, 0)
        _p(doc, "Pimpinan Balai Hidrolika dan Geoteknik Keairan", WD_ALIGN_PARAGRAPH.LEFT, 0)
        _p(doc, "di tempat.", WD_ALIGN_PARAGRAPH.LEFT)
        _p(doc, "")
        _p(doc, "Dengan hormat,", WD_ALIGN_PARAGRAPH.LEFT)
        _p(doc, ["Sehubungan dengan akan diadakannya ", ("{{ frasa_kunjungan }}", True),
                 " yang akan dilaksanakan pada:"])
        _kv_table(doc, [("Hari/Tanggal", "{{ hari_tanggal }}"), ("Waktu", "{{ waktu }}"), ("Tempat", "{{ tempat }}"),
                        ("Jumlah Peserta", "{{ jumlah_peserta }}"), ("Narahubung", "{{ nama_narahubung }}"),
                        ("Email Narahubung", "{{ email_narahubung }}"),
                        ("Nomor Telepon Narahubung", "{{ telepon_narahubung }}")], (5.5, 0.5, 9.5))
        _p(doc, "")
        _p(doc, ["Maka dengan surat ini kami mohon izin kepada Bapak/Ibu Pimpinan agar peserta dari ",
                 ("{{ frasa_peserta }}", True),
                 ", diizinkan untuk mengadakan kunjungan ke Balai Hidrolika dan Geoteknik Keairan."])
        _p(doc, "Besar harapan kami untuk dapat diterima oleh Pimpinan Balai Hidrolika dan Geoteknik Keairan agar para "
                "siswa/mahasiswa dapat mengetahui sejarah, proses, fasilitas, dan peralatan yang digunakan secara "
                "langsung sebagai bahan pembelajaran.")
        _p(doc, "Demikian surat permohonan kunjungan ini kami sampaikan. Atas perhatian dan dikabulkannya permohonan "
                "ini, kami ucapkan terima kasih.")
    _p(doc, "")
    _signature(doc)
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


# ---------- Fill & analyze ----------
def template_variables(tpl_bytes: bytes) -> set:
    return set(DocxTemplate(io.BytesIO(tpl_bytes)).get_undeclared_template_variables())


def fill_docx(tpl_bytes: bytes, context: dict, draft: bool = True) -> bytes:
    tpl = DocxTemplate(io.BytesIO(tpl_bytes))
    tpl.render(context, autoescape=True)
    if draft:
        header = tpl.docx.sections[0].header
        p = header.paragraphs[0] if header.paragraphs else header.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = p.add_run(DRAFT_NOTE)
        run.font.size, run.bold = Pt(8), True
        run.font.color.rgb = RGBColor(0xB9, 0x1C, 0x1C)
    buf = io.BytesIO()
    tpl.save(buf)
    return buf.getvalue()


def make_context(app_type: str, data: dict, meta: dict, mapping: dict) -> dict:
    ctx = build_variables(app_type, data, meta)
    for placeholder, source in (mapping or {}).items():
        if source in ctx:
            ctx[placeholder] = ctx[source]
    return ctx


# ---------- DOCX -> blocks (shared by PDF and HTML preview) ----------
_ALIGN = {WD_ALIGN_PARAGRAPH.CENTER: "center", WD_ALIGN_PARAGRAPH.RIGHT: "right",
          WD_ALIGN_PARAGRAPH.JUSTIFY: "justify"}


def _para_block(p: DocxParagraph) -> dict:
    runs = []
    for r in p.runs:
        text = r.text.replace("\t", "    ")
        if not text:
            continue
        size = r.font.size.pt if r.font.size else None
        runs.append({"t": text, "b": bool(r.bold), "i": bool(r.italic), "u": bool(r.underline), "s": size})
    align = _ALIGN.get(p.alignment) or _ALIGN.get(p.style.paragraph_format.alignment) or "left"
    after = p.paragraph_format.space_after
    heading = p.style.name.lower().startswith(("heading", "title"))
    return {"type": "p", "align": align, "runs": runs, "after": after.pt if after is not None else 6,
            "heading": heading}


def _has_borders(tbl) -> bool:
    if tbl.style is not None and "grid" in (tbl.style.name or "").lower():
        return True
    borders = tbl._tbl.tblPr.find(qn("w:tblBorders"))
    if borders is None:
        return False
    return any(b.get(qn("w:val")) not in (None, "none", "nil") for b in borders)


def docx_to_blocks(doc_bytes: bytes) -> dict:
    d = Document(io.BytesIO(doc_bytes))
    sec = d.sections[0]
    page = {"w": sec.page_width.cm, "h": sec.page_height.cm, "ml": sec.left_margin.cm, "mr": sec.right_margin.cm,
            "mt": sec.top_margin.cm, "mb": sec.bottom_margin.cm}
    blocks = []
    for el in d.element.body.iterchildren():
        tag = el.tag.split("}")[-1]
        if tag == "p":
            blocks.append(_para_block(DocxParagraph(el, d)))
        elif tag == "tbl":
            t = DocxTable(el, d)
            grid = [int(g.get(qn("w:w")) or 0) for g in el.findall(qn("w:tblGrid") + "/" + qn("w:gridCol"))]
            rows = []
            for r in t.rows:
                seen, cells = set(), []
                for c in r.cells:
                    if id(c._tc) in seen:
                        continue
                    seen.add(id(c._tc))
                    cells.append([_para_block(p) for p in c.paragraphs])
                rows.append(cells)
            blocks.append({"type": "table", "widths": grid, "rows": rows, "borders": _has_borders(t)})
    return {"page": page, "blocks": blocks}


def _markup(runs) -> str:
    out = []
    for r in runs:
        t = escape(r["t"])
        if r.get("s"):
            t = f'<font size="{r["s"]}">{t}</font>'
        if r["b"]:
            t = f"<b>{t}</b>"
        if r["i"]:
            t = f"<i>{t}</i>"
        if r["u"]:
            t = f"<u>{t}</u>"
        out.append(t)
    return "".join(out)


_PDF_ALIGN = {"left": TA_LEFT, "center": TA_CENTER, "right": TA_RIGHT, "justify": TA_JUSTIFY}


def _pdf_para(b: dict, in_table=False):
    size = 14 if b.get("heading") else 12
    style = ParagraphStyle("p", fontName=_FONT_REGULAR, fontSize=size, leading=size * 1.3,
                           alignment=_PDF_ALIGN[b["align"]], spaceAfter=0 if in_table else b["after"])
    if not b["runs"]:
        return Spacer(1, size * 1.3 if not in_table else 2)
    return Paragraph(_markup(b["runs"]), style)


def blocks_to_pdf(doc: dict, draft: bool = True) -> bytes:
    pg = doc["page"]
    buf = io.BytesIO()
    width, height = pg["w"] * cm, pg["h"] * cm
    frame_w = width - (pg["ml"] + pg["mr"]) * cm

    def on_page(c, _d):
        if not draft:
            return
        c.saveState()
        c.setFillColor(colors.Color(0.85, 0.1, 0.1, alpha=0.08))
        c.setFont(_FONT_BOLD, 130)
        c.translate(width / 2, height / 2)
        c.rotate(40)
        c.drawCentredString(0, -40, "DRAF")
        c.restoreState()
        c.saveState()
        c.setFont(_FONT_BOLD, 7.5)
        c.setFillColor(colors.Color(0.72, 0.11, 0.11))
        cut = DRAFT_NOTE.rfind(" ", 0, 110)
        c.drawCentredString(width / 2, height - 1.3 * cm, DRAFT_NOTE[:cut])
        c.drawCentredString(width / 2, height - 1.65 * cm, DRAFT_NOTE[cut + 1:])
        c.restoreState()

    story = []
    for b in doc["blocks"]:
        if b["type"] == "p":
            story.append(_pdf_para(b))
            continue
        total = sum(b["widths"]) or 1
        ncols = max(len(r) for r in b["rows"]) if b["rows"] else 1
        widths = [frame_w * w / total for w in b["widths"]] if len(b["widths"]) == ncols else [frame_w / ncols] * ncols
        data = [[[_pdf_para(p, True) for p in cell] for cell in row] + [""] * (ncols - len(row)) for row in b["rows"]]
        if not data:
            continue
        t = Table(data, colWidths=widths, hAlign="LEFT")
        cmds = [("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 2),
                ("RIGHTPADDING", (0, 0), (-1, -1), 2), ("TOPPADDING", (0, 0), (-1, -1), 1),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 1)]
        if b["borders"]:
            cmds += [("GRID", (0, 0), (-1, -1), 0.6, colors.black), ("TOPPADDING", (0, 0), (-1, -1), 3),
                     ("BOTTOMPADDING", (0, 0), (-1, -1), 3), ("LEFTPADDING", (0, 0), (-1, -1), 4)]
        t.setStyle(TableStyle(cmds))
        story.append(t)
    if not story:
        story.append(Spacer(1, 12))
    pdf = SimpleDocTemplate(buf, pagesize=(width, height), leftMargin=pg["ml"] * cm, rightMargin=pg["mr"] * cm,
                            topMargin=pg["mt"] * cm, bottomMargin=pg["mb"] * cm, title="Surat Permohonan")
    pdf.build(story, onFirstPage=on_page, onLaterPages=on_page)
    return buf.getvalue()


def leftover_placeholders(doc: dict) -> bool:
    text = " ".join(r["t"] for b in doc["blocks"] if b["type"] == "p" for r in b["runs"])
    return bool(re.search(r"\{\{|\}\}|\bundefined\b|\bNone\b|\bnull\b", text))
