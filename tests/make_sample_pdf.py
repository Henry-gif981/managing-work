#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Tạo khóa luận MẪU dạng PDF (sample_thesis.pdf) để thử bản web v2 (đọc PDF).

Bố cục giống một đề án thật: trang bìa không số, mục lục đánh số i, ii; thân bài đánh
số 1, 2, 3...; dòng đầu trang lặp lại ở mọi trang; đoạn văn thụt dòng đầu, KHÔNG có
khoảng cách giữa các đoạn (phải tách đoạn bằng thụt lề); danh mục References thụt treo,
không có khoảng cách giữa các mục, vài mục cố ý không thụt (phải tách bằng quy tắc
"Tác giả. (Năm)" sau dòng kết thúc bằng dấu chấm); bảng có trích dẫn trong ô.

Lỗi trích dẫn cài sẵn giống sample_thesis.docx (cùng danh mục, cùng các câu có lỗi):
  Trích dẫn thiếu  : UNCTAD (2023), Hoàng (2017), Phạm et al. (2021), Krugman (1991), Walker (2015)
  TLTK không dùng  : Krugman (1990), UNCTAD (2021), Walker (không năm), Zhang (2017)
Văn phong: 2 đoạn viết kiểu AI (phải ra mức cao), 1 đoạn mức trung bình, còn lại tự viết.

Ngoài PDF, script ghi kèm:
  sample_thesis_pdf.docx            – file Word gốc (để so kết quả đường .docx và .pdf)
  sample_thesis_pdf_expected.json   – các đoạn văn/tài liệu đúng, để kiểm tra việc ghép đoạn
Cần LibreOffice (soffice) để chuyển sang PDF.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK, WD_TAB_ALIGNMENT, WD_TAB_LEADER
from docx.oxml import OxmlElement
from docx.opc.constants import RELATIONSHIP_TYPE as RT
from docx.oxml.ns import qn
from docx.shared import Cm, Pt

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from make_sample_docx import BODY_CH1, REFERENCES  # noqa: E402

AI_A = ("In today's rapidly evolving global economy, foreign direct investment plays a crucial role in shaping the "
        "development trajectory of emerging markets. Moreover, it serves as a pivotal catalyst for technology "
        "transfer, fostering innovation and enhancing productivity across a myriad of sectors. Furthermore, it is "
        "important to note that the intricate interplay between multinational enterprises and domestic firms "
        "underscores the multifaceted nature of spillovers, highlighting the need for a holistic policy framework. "
        "Additionally, this study delves into the nuanced mechanisms through which these benefits materialise, "
        "shedding light on their transformative potential.")
AI_B = ("It is worth noting that Vietnam's remarkable transformation stands as a testament to the power of strategic "
        "openness. Moreover, the government has navigated the complexities of global value chains with unwavering "
        "commitment, leveraging its comparative advantages to attract investment. Furthermore, the seamless "
        "integration of foreign firms into local supply networks plays a pivotal role in bolstering "
        "competitiveness, paving the way for sustainable growth. In the realm of policy, a comprehensive approach "
        "remains paramount, ensuring that the benefits are shared widely across regions.")
MEDIUM = ("Moreover, the evidence on backward linkages matters for policy. Studies that rely on input–output tables "
          "find that suppliers gain more than competitors in the same industry. Furthermore, the size of the gain "
          "depends on the absorptive capacity of local firms and on the share of inputs that foreign affiliates buy "
          "locally. Recent work also suggests that spillovers are larger in provinces with better infrastructure, "
          "which points to the value of public investment in roads and ports.")
HUMAN_OBJ = ("This project has three aims. The first is to measure how much the productivity of domestic "
             "manufacturers changes when foreign firms enter their industry or the industries they supply. The "
             "second is to test whether the effect differs between firms inside industrial zones and firms outside "
             "them, a distinction that most Vietnamese studies ignore. The third aim is practical: to draw lessons "
             "for provincial investment promotion agencies, which still compete mainly on tax holidays and cheap "
             "land rather than on the quality of local suppliers.")
THEORY = ("The modern theory of the multinational enterprise starts from a simple puzzle. A foreign firm pays extra "
          "costs when it operates abroad: it does not know local laws, it lacks contacts with suppliers and its "
          "managers must work far from headquarters. It can only survive if it owns some advantage that local "
          "firms lack, such as a technology, a brand or a way of organising production. The eclectic paradigm "
          "(Dunning & Lundan, 2008) adds that the host country must offer location advantages and that the firm "
          "must prefer to exploit its advantage inside the firm rather than license it. Standard macroeconomic "
          "textbooks treat the resulting capital inflow as one more source of investment (Mankiw, 2016), but for "
          "the host economy the knowledge that comes with the capital is often worth more than the capital "
          "itself, because it can leak to local firms through imitation, labour turnover and supplier contracts.")
DATA = ("We use firm-level data from the annual enterprise survey for 2015–2020. The sample covers 12,450 "
        "manufacturing firms, of which about 9% have some foreign ownership. Productivity is measured as total "
        "factor productivity estimated with the Levinsohn–Petrin method; results using labour productivity are "
        "similar and are reported in the appendix. Firms in Hanoi and Ho Chi Minh City account for almost half of "
        "the observations, so we also re-run every model without them. Two caveats matter. First, ownership is "
        "recorded only once a year. Second, some small firms exit and re-enter the survey, which makes their "
        "histories hard to follow.")
METHOD = ("The baseline model regresses the log of firm productivity on three spillover measures. Horizontal "
          "spillovers are the output share of foreign firms in the firm's own industry and province. Backward "
          "spillovers weight the foreign share of each downstream industry by how much of the firm's output it "
          "buys, using the national input–output table for 2018. Forward spillovers do the same for upstream "
          "industries. All models include firm fixed effects and province-year dummies, and standard errors are "
          "clustered by industry. We lag the spillover measures by one year because a new foreign plant needs "
          "time before its suppliers can adjust, and we check that the results do not change when the lag is "
          "two years or when the sample excludes firms that changed industry during the period.")
LIMITS = ("Several limits should be kept in mind when reading the results. The survey does not record what firms "
          "buy from whom, so backward linkages are inferred from industry averages rather than observed. Some "
          "foreign affiliates report their output under a domestic partner, which would make the foreign share "
          "look smaller than it is and bias the estimates towards zero. Finally, the period includes the first "
          "year of the pandemic, when many plants closed for weeks; we keep 2020 in the sample but show in the "
          "appendix that dropping it leaves the main coefficients almost unchanged, although the estimates for "
          "small firms become less precise.")

FLUSH_REFS = ("General Statistics Office", "Hausmann", "Javorcik")  # mục không thụt treo


def _font(run, size=None, bold=None, italic=None):
    run.font.name = "Times New Roman"
    rpr = run._element.get_or_add_rPr()
    fonts = rpr.find(qn("w:rFonts"))
    if fonts is None:
        fonts = OxmlElement("w:rFonts")
        rpr.insert(0, fonts)
    for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        fonts.set(qn(attr), "Times New Roman")
    if size:
        run.font.size = Pt(size)
    if bold is not None:
        run.bold = bold
    if italic is not None:
        run.italic = italic


def para(doc, text, *, size=13, bold=False, italic=False, align=WD_ALIGN_PARAGRAPH.JUSTIFY, indent=1.27,
         left=0.0, before=0, after=0, spacing=1.5, keep_next=False):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.alignment = align
    pf.first_line_indent = Cm(indent) if indent else None
    pf.left_indent = Cm(left) if left else None
    pf.space_before = Pt(before)
    pf.space_after = Pt(after)
    pf.line_spacing = spacing
    pf.widow_control = False
    if keep_next:
        pf.keep_with_next = True
    _font(p.add_run(text), size, bold, italic)
    return p


def para_parts(doc, parts, **kw):
    """Đoạn gồm nhiều mẩu: chuỗi thường hoặc (chữ, url) = link ẩn sau chữ."""
    p = para(doc, parts[0] if isinstance(parts[0], str) else "", **kw)
    for part in parts[1:] if isinstance(parts[0], str) else parts:
        if isinstance(part, str):
            _font(p.add_run(part), kw.get("size", 13))
            continue
        text, url = part
        h = OxmlElement("w:hyperlink")
        h.set(qn("r:id"), p.part.relate_to(url, RT.HYPERLINK, is_external=True))
        run, rpr, fonts, sz, t = (OxmlElement(x) for x in ("w:r", "w:rPr", "w:rFonts", "w:sz", "w:t"))
        for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
            fonts.set(qn(attr), "Times New Roman")
        sz.set(qn("w:val"), str(kw.get("size", 13) * 2))
        rpr.append(fonts)
        rpr.append(sz)
        t.text = text
        t.set(qn("xml:space"), "preserve")
        run.append(rpr)
        run.append(t)
        h.append(run)
        p._p.append(h)
    return p


def heading(doc, text, level):
    if level == 1:
        return para(doc, text, size=14, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, indent=0, before=12, after=12,
                    keep_next=True)
    return para(doc, text, size=13, bold=True, align=WD_ALIGN_PARAGRAPH.LEFT, indent=0, before=6, after=6,
                keep_next=True)


def page_field(paragraph):
    fld = OxmlElement("w:fldSimple")
    fld.set(qn("w:instr"), "PAGE")
    r = OxmlElement("w:r")
    t = OxmlElement("w:t")
    t.text = "1"
    r.append(t)
    fld.append(r)
    paragraph._p.append(fld)


def number_pages(section, fmt):
    section.footer.is_linked_to_previous = False
    fp = section.footer.paragraphs[0]
    fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    page_field(fp)
    sect = section._sectPr
    for old in sect.findall(qn("w:pgNumType")):  # add_section() chép cả cách đánh số của phần trước
        sect.remove(old)
    pg = OxmlElement("w:pgNumType")
    pg.set(qn("w:fmt"), fmt)
    pg.set(qn("w:start"), "1")
    mar = sect.find(qn("w:pgMar"))
    (mar.addnext if mar is not None else sect.append)(pg)


def build_docx(path, references=None, extra_body=()):
    doc = Document()
    sec = doc.sections[0]
    sec.page_width, sec.page_height = Cm(21), Cm(29.7)
    sec.left_margin, sec.right_margin, sec.top_margin, sec.bottom_margin = Cm(3), Cm(2), Cm(2.5), Cm(2.5)
    expected = {"paragraphs": [], "references": [], "headings": []}

    # --- Bìa (không số trang)
    para(doc, "UNIVERSITY OF ECONOMICS", size=14, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, indent=0, after=120)
    para(doc, "FOREIGN DIRECT INVESTMENT AND PRODUCTIVITY SPILLOVERS IN VIETNAMESE MANUFACTURING", size=18,
         bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, indent=0, after=60)
    para(doc, "Course project (Đề án môn học)", size=13, align=WD_ALIGN_PARAGRAPH.CENTER, indent=0, after=200)
    para(doc, "Hanoi, 2026", size=13, align=WD_ALIGN_PARAGRAPH.CENTER, indent=0)

    # --- Mục lục (i, ii)
    s2 = doc.add_section(WD_SECTION.NEW_PAGE)
    number_pages(s2, "lowerRoman")
    heading(doc, "TABLE OF CONTENTS", 1)
    for line, page in [("CHAPTER 1. INTRODUCTION", "1"), ("1.1. Background of the study", "1"),
                       ("1.2. Research objectives", "2"), ("CHAPTER 2. LITERATURE REVIEW", "3"),
                       ("2.1. Theoretical background", "3"), ("2.2. Empirical evidence", "4"),
                       ("CHAPTER 3. DATA AND METHOD", "6"), ("REFERENCES", "8"), ("APPENDIX", "10")]:
        p = para(doc, f"{line}\t{page}", indent=0, align=WD_ALIGN_PARAGRAPH.LEFT)
        p.paragraph_format.tab_stops.add_tab_stop(Cm(16), WD_TAB_ALIGNMENT.RIGHT, WD_TAB_LEADER.DOTS)
    heading(doc, "LIST OF ABBREVIATIONS", 1)
    for a in ["FDI\tForeign direct investment", "GSO\tGeneral Statistics Office of Vietnam",
              "TFP\tTotal factor productivity"]:
        para(doc, a, indent=0, align=WD_ALIGN_PARAGRAPH.LEFT)

    # --- Thân bài (1, 2, 3...), có dòng đầu trang
    s3 = doc.add_section(WD_SECTION.NEW_PAGE)
    number_pages(s3, "decimal")
    s3.header.is_linked_to_previous = False
    hp = s3.header.paragraphs[0]
    hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    _font(hp.add_run("Đề án môn học – FDI và năng suất doanh nghiệp"), 10, italic=True)

    def body(text):
        para(doc, text)
        expected["paragraphs"].append(text)

    def head(text, level):
        heading(doc, text, level)
        expected["headings"].append(text)

    head("CHAPTER 1. INTRODUCTION", 1)
    head("1.1. Background of the study", 2)
    body(BODY_CH1[0])
    body(AI_A)
    body(BODY_CH1[1])
    head("1.2. Research objectives", 2)
    body(HUMAN_OBJ)
    body(BODY_CH1[2])
    head("CHAPTER 2. LITERATURE REVIEW", 1)
    head("2.1. Theoretical background", 2)
    body(THEORY)
    body(BODY_CH1[3])
    body(AI_B)
    head("2.2. Empirical evidence", 2)
    body(BODY_CH1[4])
    body(BODY_CH1[5])
    para(doc, "Table 2.1: Summary of selected empirical studies", size=12, italic=True,
         align=WD_ALIGN_PARAGRAPH.CENTER, indent=0, before=6, after=6, keep_next=True)
    table = doc.add_table(rows=4, cols=3)
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    for r, row in enumerate([("Author (Year)", "Context", "Main finding"),
                             ("Hymer (1976)", "Global", "Firm-specific advantages drive FDI"),
                             ("Dunning & Lundan (2008)", "Global", "OLI paradigm"),
                             ("Mankiw (2016)", "United States", "Capital accumulation")]):
        for c, val in enumerate(row):
            cell = table.cell(r, c)
            cell.paragraphs[0].paragraph_format.line_spacing = 1.15
            _font(cell.paragraphs[0].add_run(val), 12, bold=(r == 0))
    para(doc, "Source: Author's compilation; GSO (2021).", size=11, align=WD_ALIGN_PARAGRAPH.LEFT, indent=0,
         before=6, after=6)
    body(BODY_CH1[6])
    body(MEDIUM)
    para(doc, "Figure 2.1: FDI inflows into Vietnam, 2015–2020 (USD billion)", size=12, italic=True,
         align=WD_ALIGN_PARAGRAPH.CENTER, indent=0, before=6, after=6)
    head("CHAPTER 3. DATA AND METHOD", 1)
    body(DATA)
    body(METHOD)
    body(BODY_CH1[7])
    body(BODY_CH1[8])
    for t in extra_body:
        body(t)
    body(LIMITS)

    # --- References: thụt treo, không có khoảng cách giữa các mục
    p = heading(doc, "REFERENCES", 1)
    p.paragraph_format.page_break_before = True
    for ref in REFERENCES if references is None else references:
        parts = ref if isinstance(ref, (list, tuple)) else [ref]
        text = "".join(x if isinstance(x, str) else x[0] for x in parts)
        flush = text.startswith(FLUSH_REFS)
        para_parts(doc, list(parts), indent=0 if flush else -1.27, left=0 if flush else 1.27)
        expected["references"].append(text)

    # --- Phụ lục
    p = heading(doc, "APPENDIX A. SURVEY QUESTIONNAIRE", 1)
    p.paragraph_format.page_break_before = True
    for q in ["Q1. How many years has your firm operated in Vietnam?",
              "Items Q2–Q6 were adapted from Smith and Jones (2020)."]:
        para(doc, q, indent=0)
    doc.save(path)
    return expected


def build(out_pdf=os.path.join(HERE, "sample_thesis.pdf"), stem="sample_thesis_pdf", references=None, extra_body=()):
    out_dir = os.path.dirname(os.path.abspath(out_pdf))
    docx_path = os.path.join(out_dir, stem + ".docx")
    expected = build_docx(docx_path, references, extra_body)
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["soffice", "--headless", "--convert-to", "pdf", "--outdir", tmp, docx_path],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=180)
        shutil.move(os.path.join(tmp, stem + ".pdf"), out_pdf)
    with open(os.path.join(out_dir, stem + "_expected.json"), "w", encoding="utf-8") as fh:
        json.dump(expected, fh, ensure_ascii=False, indent=1)
    return out_pdf


if __name__ == "__main__":
    print("Đã tạo:", build(*sys.argv[1:]))
