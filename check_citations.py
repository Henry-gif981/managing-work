#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
check_citations.py - Kiểm tra trích dẫn và danh mục tài liệu tham khảo (APA 7)
trong khóa luận viết bằng Word (.docx).

CÁCH DÙNG
    python check_citations.py KhoaLuan.docx
    python check_citations.py KhoaLuan.docx --online
    python check_citations.py KhoaLuan.docx --online --mailto ten@email.com
    python check_citations.py --online      (tự tìm file .docx duy nhất trong thư mục hiện tại)

CÀI ĐẶT
    pip install python-docx openpyxl

Công cụ chỉ ĐỌC file .docx, không ghi hay sửa file gốc. Kết quả gồm:
    - Bản tóm tắt tiếng Việt in ra màn hình
    - File Excel <tên file>_kiem_tra_trich_dan.xlsx đặt cạnh file .docx

Những gì được kiểm tra
    1. Trích dẫn trong bài (trong ngoặc và dạng kể) đối chiếu với danh mục TLTK
       theo họ tác giả đầu tiên + năm (bỏ dấu tiếng Việt khi so sánh).
    2. Trích dẫn không có trong danh mục / tài liệu không được trích lần nào.
    3. Cùng tác giả, cùng năm, nhiều tài liệu nhưng chưa đánh a/b.
    4. Định dạng APA: (Năm), dấu chấm sau tác giả và sau (Năm), thứ tự ABC, ...
    5. (--online) DOI có tồn tại trên Crossref không, tiêu đề/năm có khớp không;
       tài liệu không có DOI thì tìm trên Crossref để gợi ý DOI.
"""
from __future__ import annotations

import argparse
import datetime as _dt
import difflib
import html
import json
import os
import re
import socket
import ssl
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Sequence, Set, Tuple

try:
    import docx  # python-docx
except ImportError:  # pragma: no cover
    sys.stderr.write("Thiếu thư viện python-docx. Cài bằng lệnh: pip install python-docx\n")
    raise SystemExit(2)
try:
    import openpyxl
    from openpyxl.cell.cell import ILLEGAL_CHARACTERS_RE
    from openpyxl.styles import Alignment, Font, PatternFill
    from openpyxl.utils import get_column_letter
except ImportError:  # pragma: no cover
    sys.stderr.write("Thiếu thư viện openpyxl. Cài bằng lệnh: pip install openpyxl\n")
    raise SystemExit(2)
try:  # openpyxl >= 3.1: tô đậm đoạn trích dẫn trong ô Excel
    from openpyxl.cell.rich_text import CellRichText, TextBlock
    from openpyxl.cell.text import InlineFont

    HAS_RICH_TEXT = True
except ImportError:  # pragma: no cover
    HAS_RICH_TEXT = False

VERSION = "1.0"
CURRENT_YEAR = _dt.date.today().year
TITLE_MATCH_THRESHOLD = 0.85
CROSSREF_PAUSE = 0.3  # giây nghỉ giữa các lần gọi Crossref

PAREN = "Trong ngoặc"
NARRATIVE = "Dạng kể"


class CheckError(Exception):
    """Lỗi khiến không thể kiểm tra (không đọc được file, không thấy danh mục...)."""


# ---------------------------------------------------------------------------
# Xử lý chuỗi
# ---------------------------------------------------------------------------
def strip_accents(s: str) -> str:
    """Bỏ dấu tiếng Việt (và các dấu Latin khác): 'Nguyễn Đức' -> 'Nguyen Duc'."""
    s = (s or "").replace("đ", "d").replace("Đ", "D")
    s = unicodedata.normalize("NFD", s)
    return "".join(c for c in s if unicodedata.category(c) != "Mn")


def norm(s: str) -> str:
    """Chuẩn hoá để so khớp: bỏ dấu, chữ thường, bỏ dấu câu, bỏ 'the' ở đầu."""
    s = strip_accents(s).lower()
    s = re.sub(r"['’`´]", "", s)
    s = re.sub(r"[^a-z0-9]+", " ", s).strip()
    s = re.sub(r"^the ", "", s)
    return s


def similarity(a: str, b: str) -> float:
    if not a or not b:
        return 0.0
    return difflib.SequenceMatcher(None, a, b).ratio()


def similar_name(a: str, b: str) -> bool:
    """Hai họ tên (đã chuẩn hoá) có thể là lỗi chính tả của nhau: 'nguyen' ~ 'nguyn'."""
    if not a or not b or a == b:
        return False
    r = similarity(a, b)
    return r >= 0.9 or (a[:1] == b[:1] and r >= 0.8)


def shorten(s: str, n: int = 90) -> str:
    s = re.sub(r"\s+", " ", s or "").strip()
    return s if len(s) <= n else s[: n - 1].rstrip() + "…"


def _upper_class() -> str:
    codes = list(range(0x41, 0x5B)) + list(range(0xC0, 0x250)) + list(range(0x1E00, 0x1F00))
    return "[" + "".join(re.escape(chr(c)) for c in codes if chr(c).isupper()) + "]"


UP = _upper_class()  # mọi chữ in hoa Latin, gồm cả Đ, Ư, Ơ, Ắ, Ễ...

# --- Năm -------------------------------------------------------------------
YEAR_NUM = r"(?:1[5-9]\d\d|20\d\d)"
YEAR_TOKEN = (
    rf"(?:{YEAR_NUM}[a-rt-z]?(?!\w)|n\.\s?d\.(?:-[a-z])?|(?i:in\s+press)(?:-[a-z])?|(?i:forthcoming))"
)
SUFFIX_ONLY = r"[a-z](?![\w.])"  # "2019a, b"
YEARS_LIST = rf"{YEAR_TOKEN}(?:\s*,\s*(?:{YEAR_TOKEN}|{SUFFIX_ONLY}))*"
LOC = (
    r"(?i:(?:pp?|paras?|chaps?|ch|secs?|tr|vol|no|figs?|nn?|lines?|slides?|sections?|chapters?"
    r"|tables?|figures?|appendix|part|min|tập|trang)\.?\s*\S.*?|\d.*?)"
)
AS_CITED = r"(?i:as\s+cited\s+in|cited\s+in|quoted\s+in)"

PAREN_GROUP_RE = re.compile(r"\(([^()]*)\)")
PAREN_CIT_RE = re.compile(
    rf"^(?P<auth>.+?)\s*,\s*(?P<years>{YEARS_LIST})(?:\s*[,:]\s*(?P<loc>{LOC}))?\s*\.?$"
)
NARR_YEARS_RE = re.compile(
    rf"^(?P<years>{YEARS_LIST})(?:\s*[,:]\s*(?P<loc>{LOC}))??"
    rf"(?:\s*,?\s*{AS_CITED}\s+(?P<rest>.+))?\s*\.?$"
)
YEAR_PAREN_RE = re.compile(
    rf"\(\s*(?P<y>{YEAR_NUM}[a-z]?|n\.\s?d\.(?:-[a-z])?|(?i:in\s+press)(?:-[a-z])?|(?i:forthcoming))"
    r"\s*(?:[,;]\s*(?P<extra>[^()]*))?\)"
)

# --- Tên tác giả -------------------------------------------------------------
PARTICLES = {"van", "von", "der", "den", "de", "del", "della", "di", "da", "du", "dos", "das",
             "la", "le", "ten", "ter", "bin", "al", "el"}
CONNECTORS = {"of", "for", "on", "the", "and", "&", "de", "du", "des", "la", "le", "van", "von",
              "der", "den", "da", "di", "dos", "das", "del", "y", "và"}
CONN = "(?:" + "|".join(re.escape(w) for w in sorted(CONNECTORS, key=len, reverse=True)) + ")"
LEADP = r"(?:(?:van|von|de|der|den|du|da|di|le|la|dos|das|del|ten|ter)\s+)*"
TOKEN = rf"(?:{UP}\.(?:{UP}\.)+|{UP}[\w'’\-]*)"
PHRASE = rf"{LEADP}{TOKEN}(?:\s+(?:{CONN}\s+)*{TOKEN})*"
NARR_AUTH_RE = re.compile(
    rf"(?<![\w'’\-])(?P<auth>{PHRASE}(?:\s*,\s*(?:(?:and|&)\s+)?{PHRASE})*(?:,?\s+et\s+al\.?)?)"
    r"(?P<poss>['’]s?)?(?P<alias>\s*\[[^\]]{1,15}\])?\s*$"
)
ALIAS_RE = re.compile(
    rf"(?P<full>{TOKEN}(?:\s+(?:{CONN}\s+)*{TOKEN}){{1,12}})\s*[(\[](?P<abbr>{UP}[\w&\-]{{1,11}})[)\],;]"
)
TOKEN_OK_RE = re.compile(rf"^(?:{UP}[\w'’\-.]*|\[[^\]]+\]|&|et|al\.?)$")

# Từ đứng đầu KHÔNG thể là tên tác giả: (Table 2.1), (Figure 3), (January, 2020)...
NOT_AUTHOR_FIRST = {
    "table", "tables", "figure", "figures", "fig", "figs", "chart", "graph", "equation", "eq",
    "eqs", "model", "models", "appendix", "appendices", "section", "chapter", "part", "step",
    "phase", "stage", "panel", "column", "row", "hypothesis", "source", "sources", "note", "notes",
    "hinh", "bang", "bieu", "phu", "nguon", "box", "map", "annex", "exhibit", "scenario",
    "period", "quarter", "wave", "round", "sample", "case", "group", "version", "vol", "volume",
    "no", "number", "item", "items", "variable", "variables", "jan", "january", "feb",
    "february", "apr", "april", "jun", "june", "jul", "july", "aug", "august", "sep", "sept",
    "september", "oct", "october", "nov", "november", "dec", "december", "spring", "summer",
    "autumn", "winter", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday",
    "sunday", "fy", "q", "n", "p", "r", "t", "f", "h", "et", "al", "ibid", "id",
}
# Cả cụm là đơn vị/ký hiệu kinh tế chứ không phải tác giả: (USD, 2020)...
NOT_AUTHOR_WHOLE = {"usd", "vnd", "eur", "jpy", "cny", "gdp", "gnp", "gni", "fdi", "oda", "cpi",
                    "ppp", "hdi", "tfp", "roa", "roe", "sme", "smes", "soe", "soes", "covid",
                    "us", "usd million", "usd billion", "vnd billion"}
# Từ nối/trạng từ đầu câu bị bỏ khi đứng trước tên tác giả dạng kể: "However, Smith (2020)"
LEADING_STOP = {
    "however", "similarly", "moreover", "furthermore", "additionally", "also", "thus",
    "therefore", "hence", "accordingly", "consequently", "nevertheless", "nonetheless",
    "meanwhile", "likewise", "conversely", "notably", "interestingly", "importantly",
    "recently", "previously", "earlier", "later", "finally", "first", "firstly", "second",
    "secondly", "third", "thirdly", "lastly", "overall", "indeed", "specifically",
    "particularly", "especially", "in", "on", "at", "by", "for", "from", "with", "as",
    "according", "following", "unlike", "like", "while", "whereas", "although", "though",
    "since", "because", "when", "after", "before", "the", "this", "these", "those", "that",
    "and", "but", "or", "yet", "so", "then", "both", "all", "some", "many", "most", "several",
    "further", "besides", "instead", "here", "there", "it", "we", "our", "their", "his", "her",
    "its", "they", "he", "she", "recent", "similar", "other", "another", "such", "applying",
    "using", "based", "building", "drawing", "adopting", "citing", "extending", "contrary",
    "notwithstanding", "if", "even", "only", "still", "despite", "regarding", "concerning",
    "within", "per", "via", "among", "between", "whether", "what", "which", "who", "how",
    "where", "why", "each", "every", "previous", "prior", "early", "seminal", "classic",
    "classical", "traditional", "empirical", "theoretical", "studies", "study", "research",
    "work", "works", "scholars", "researchers", "authors", "author", "data", "evidence",
    "source", "sources", "nguon", "theo",
}
# Các từ trong LEADING_STOP vẫn có thể là họ người khi đứng MỘT MÌNH trước (Năm): "Prior (2019)"
_NOUNLIKE_STOP = {"studies", "study", "research", "work", "works", "scholars", "researchers", "authors",
                  "author", "data", "evidence", "source", "sources", "recent", "similar", "other",
                  "another", "such", "previous", "prior", "early", "seminal", "classic", "classical",
                  "traditional", "empirical", "theoretical", "applying", "using", "based", "building",
                  "drawing", "adopting", "citing", "extending", "contrary", "notwithstanding", "both",
                  "all", "some", "many", "most", "several", "each", "every", "still", "even", "young"}
FUNCTION_STOP = LEADING_STOP - _NOUNLIKE_STOP
PAREN_PREFIX_RE = re.compile(
    r"^\s*(?:(?:e\.\s?g\.|i\.\s?e\.|cf\.|see\s+also|see|also|for\s+example|for\s+instance"
    r"|for\s+a\s+review|for\s+reviews?|for\s+details|for\s+more\s+details|reviewed\s+in"
    r"|adapted\s+from|modified\s+from|derived\s+from|data\s+sources?|sources?|nguồn|data\s+from"
    r"|based\s+on|following|according\s+to|in|from|by|and)(?![^\W\d_])\s*[,:]?\s*)+",
    re.I,
)
CUE_WORDS = {"see", "with", "by", "in", "from", "to", "of", "also", "cf", "eg", "ie", "including",
             "like", "as", "and", "following", "after", "per", "unlike", "than", "reviewed",
             "summarized", "summarised", "discussed", "documented", "reported", "noted", "shown",
             "argued", "found", "suggested", "proposed", "developed", "defined", "described",
             "used", "employed", "adopted", "applied", "adapted", "notably", "especially"}
STOP_KEY = {"of", "for", "and", "the", "on", "de", "du", "des", "y", "va"}
# Cụm "tác giả" chứa các từ này thường là tên sự kiện/văn bản chứ không phải trích dẫn
EVENT_WORDS = {"crisis", "war", "law", "laws", "decree", "act", "revolution", "agreement", "plan",
               "strategy", "program", "programme", "survey", "census", "election", "summit", "reform",
               "reforms", "pandemic", "treaty", "partnership", "resolution", "constitution", "code",
               "circular", "decision", "vision", "index", "report", "yearbook", "olympics", "games",
               "covid", "doi", "moi", "renovation", "cptpp", "evfta", "rcep", "wto", "asean", "apec"}

INITIALS_RE = re.compile(rf"^(?:{UP}[a-z]?\.\s*(?:-\s*)?)*(?:{UP}[a-z]?\.|{UP})$")
DOI_RE = re.compile(r"\b(10\.\d{4,9}/[^\s\"<>]+)", re.I)
LEADING_NUM_RE = re.compile(r"^\s*(?:\[\d{1,3}\]|\d{1,3}[.)])\s+")
REF_HEADINGS = {"references", "reference list", "list of references", "bibliography",
                "tai lieu tham khao", "danh muc tai lieu tham khao", "references cited",
                "works cited", "danh muc tham khao"}
APPENDIX_RE = re.compile(r"^(?:appendix|appendices|annex|annexes|phu luc)\b")


# ---------------------------------------------------------------------------
# Cấu trúc dữ liệu
# ---------------------------------------------------------------------------
@dataclass
class Block:
    """Một đoạn văn (ngoài văn bản hoặc trong ô bảng) theo đúng thứ tự trong file."""
    idx: int
    text: str
    location: str
    section: str
    is_heading: bool
    is_toc: bool
    in_table: bool
    links: List[str] = field(default_factory=list)


@dataclass
class Reference:
    no: int
    text: str
    block: Block
    group: int
    links: List[str] = field(default_factory=list)
    author_part: str = ""
    author_clean: str = ""
    first_author: str = ""
    surnames: List[str] = field(default_factory=list)
    aliases: List[str] = field(default_factory=list)
    is_person: bool = False
    year: str = ""
    after_year: str = ""
    title: str = ""
    doi: str = ""
    errors: List[str] = field(default_factory=list)
    notes: List[str] = field(default_factory=list)
    abc_error: str = ""
    ab_issue: str = ""
    cite_count: int = 0
    suggestions: List[str] = field(default_factory=list)
    online: str = ""
    online_level: str = ""  # "ok" | "warn" | "error"
    strong_keys: Set[str] = field(default_factory=set)
    weak_keys: Set[str] = field(default_factory=set)

    @property
    def year_base(self) -> str:
        return year_parts(self.year)[0]

    @property
    def year_suffix(self) -> str:
        return year_parts(self.year)[1]

    @property
    def first_key(self) -> str:
        return norm(self.first_author)

    def short(self) -> str:
        return f"{self.first_author or shorten(self.text, 30)} ({self.year or 'không có năm'}) [#{self.no}]"


@dataclass
class Citation:
    authors: str
    year: str
    kind: str
    block: Block
    span: Tuple[int, int]
    raw: str
    etal: bool = False
    secondary: bool = False
    alias: str = ""
    status: str = ""  # ok | missing | ambiguous | secondary
    level: str = ""   # "" | warn | error
    matches: List[Reference] = field(default_factory=list)
    note: str = ""
    suggestion: str = ""

    @property
    def year_base(self) -> str:
        return year_parts(self.year)[0]

    @property
    def year_suffix(self) -> str:
        return year_parts(self.year)[1]

    @property
    def label(self) -> str:
        return f"{self.authors}{' et al.' if self.etal else ''} ({self.year})"

    @property
    def key(self) -> Tuple[str, str]:
        names = split_names(self.authors)
        return norm(names[0] if names else self.authors), self.year


@dataclass
class Report:
    docx_path: str
    blocks: List[Block]
    body_blocks: List[Block]
    ref_heading: Block
    ref_end: Optional[Block]
    refs: List[Reference]
    citations: List[Citation]
    aliases: Dict[str, Set[str]]
    ab_rows: List[dict]
    online_done: bool = False
    online_stats: Dict[str, int] = field(default_factory=dict)

    @property
    def missing(self) -> List[Citation]:
        return [c for c in self.citations if c.status == "missing"]

    @property
    def unused(self) -> List[Reference]:
        return [r for r in self.refs if r.cite_count == 0]


# ---------------------------------------------------------------------------
# Đọc file .docx (đoạn văn + bảng, theo đúng thứ tự)
# ---------------------------------------------------------------------------
W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
R_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
MC_NS = "http://schemas.openxmlformats.org/markup-compatibility/2006"


def _w(tag: str) -> str:
    return "{%s}%s" % (W_NS, tag)


W_P, W_TBL, W_TR, W_TC = _w("p"), _w("tbl"), _w("tr"), _w("tc")
W_SDT, W_SDTCONTENT, W_CUSTOMXML, W_SMARTTAG = _w("sdt"), _w("sdtContent"), _w("customXml"), _w("smartTag")
W_T, W_TAB, W_PTAB, W_BR, W_CR = _w("t"), _w("tab"), _w("ptab"), _w("br"), _w("cr")
W_NBHYPHEN, W_PPR, W_RPR, W_PSTYLE = _w("noBreakHyphen"), _w("pPr"), _w("rPr"), _w("pStyle")
W_OUTLINE, W_VAL, W_STYLE, W_STYLEID = _w("outlineLvl"), _w("val"), _w("style"), _w("styleId")
W_NAME, W_BASEDON, W_HYPERLINK, W_INSTR = _w("name"), _w("basedOn"), _w("hyperlink"), _w("instrText")
SKIP_TAGS = {_w("delText"), _w("delInstrText"), W_INSTR, "{%s}Fallback" % MC_NS, W_RPR,
             _w("footnoteReference"), _w("endnoteReference"), _w("commentReference")}


def _para_text(p_el) -> str:
    out: List[str] = []

    def rec(el):
        for ch in el:
            tag = ch.tag
            if not isinstance(tag, str):
                continue
            if tag == W_T:
                out.append(ch.text or "")
            elif tag in (W_TAB, W_PTAB):
                out.append("\t")
            elif tag in (W_BR, W_CR):
                out.append("\n")
            elif tag == W_NBHYPHEN:
                out.append("-")
            elif tag in SKIP_TAGS or tag == W_PPR:
                continue
            else:
                rec(ch)

    rec(p_el)
    return unicodedata.normalize("NFC", "".join(out))


def _style_info(document) -> Tuple[Set[str], Set[str]]:
    """Trả về (id các style tiêu đề, id các style mục lục)."""
    names: Dict[str, str] = {}
    outline: Dict[str, int] = {}
    based: Dict[str, str] = {}
    for st in document.styles.element.iterchildren(W_STYLE):
        sid = st.get(W_STYLEID)
        if not sid:
            continue
        name_el = st.find(W_NAME)
        names[sid] = name_el.get(W_VAL) if name_el is not None else sid
        ppr = st.find(W_PPR)
        if ppr is not None:
            lvl = ppr.find(W_OUTLINE)
            if lvl is not None and (lvl.get(W_VAL) or "").isdigit():
                outline[sid] = int(lvl.get(W_VAL))
        b = st.find(W_BASEDON)
        if b is not None:
            based[sid] = b.get(W_VAL)
    heading_ids, toc_ids = set(), set()
    for sid, name in names.items():
        low = (name or "").lower()
        if low.startswith("toc") or low.startswith("table of contents") or low.startswith("mục lục"):
            toc_ids.add(sid)
            continue
        cur, seen = sid, set()
        while cur and cur not in seen:
            seen.add(cur)
            nm = (names.get(cur) or "").lower()
            if re.match(r"^(heading|title|tiêu đề|tieu de)\b", nm) or outline.get(cur, 9) < 9:
                heading_ids.add(sid)
                break
            cur = based.get(cur)
    return heading_ids, toc_ids


def read_docx_blocks(path: str) -> List[Block]:
    try:
        document = docx.Document(path)
    except Exception as exc:  # file hỏng, không phải .docx, đang bị khoá...
        raise CheckError(f"Không mở được file Word '{path}': {exc}") from exc
    heading_ids, toc_ids = _style_info(document)
    rels = document.part.rels
    blocks: List[Block] = []
    state = {"p": 0, "tbl": 0, "section": ""}

    def links_of(p_el) -> List[str]:
        out = []
        for h in p_el.iter(W_HYPERLINK):
            rid = h.get("{%s}id" % R_NS)
            if rid and rid in rels:
                try:
                    out.append(rels[rid].target_ref)
                except Exception:
                    pass
        for ins in p_el.iter(W_INSTR):
            m = re.search(r'HYPERLINK\s+"([^"]+)"', ins.text or "")
            if m:
                out.append(m.group(1))
        return out

    def para(p_el, table_loc: Optional[str]):
        text = _para_text(p_el)
        ppr = p_el.find(W_PPR)
        sid, direct_outline = None, False
        if ppr is not None:
            ps = ppr.find(W_PSTYLE)
            sid = ps.get(W_VAL) if ps is not None else None
            ol = ppr.find(W_OUTLINE)
            direct_outline = ol is not None and (ol.get(W_VAL) or "9").isdigit() and int(ol.get(W_VAL)) < 9
        is_toc = sid in toc_ids
        is_heading = (sid in heading_ids or direct_outline) and not is_toc
        if table_loc is None:
            if text.strip():
                state["p"] += 1
            loc = f"Đoạn {state['p']}"
            if is_heading and text.strip():
                state["section"] = re.sub(r"\s+", " ", text).strip()
        else:
            loc = table_loc
        blocks.append(Block(len(blocks), text, loc, state["section"], is_heading, is_toc,
                            table_loc is not None, links_of(p_el)))

    def table(tbl_el):
        state["tbl"] += 1
        tno = state["tbl"]
        for r, tr in enumerate(tbl_el.iterchildren(W_TR), 1):
            for c, tc in enumerate(tr.iterchildren(W_TC), 1):
                walk(tc, f"Bảng {tno} (hàng {r}, cột {c})")

    def walk(parent, table_loc: Optional[str] = None):
        for child in parent.iterchildren():
            tag = child.tag
            if tag == W_P:
                para(child, table_loc)
            elif tag == W_TBL:
                table(child)
            elif tag == W_SDT:
                content = child.find(W_SDTCONTENT)
                if content is not None:
                    walk(content, table_loc)
            elif tag in (W_CUSTOMXML, W_SMARTTAG):
                walk(child, table_loc)

    walk(document.element.body)
    return blocks


def heading_key(text: str) -> str:
    t = norm(text)
    t = re.sub(r"^(?:(?:chapter|chuong|part|phan|muc|section)\s+)?(?:[0-9]+(?:\s[0-9]+)*|[ivxlcdm]+|[a-z])\s+(?=\S)",
               "", t)
    return t


def find_reference_headings(blocks: Sequence[Block]) -> List[int]:
    out = []
    for i, b in enumerate(blocks):
        if b.is_toc or not b.text.strip() or len(b.text.strip()) > 60:
            continue
        if heading_key(b.text) in REF_HEADINGS:
            out.append(i)
    return out


def find_section_end(blocks: Sequence[Block], start: int) -> int:
    for i in range(start + 1, len(blocks)):
        b = blocks[i]
        t = b.text.strip()
        if t and len(t.split()) <= 15 and APPENDIX_RE.match(heading_key(t)):
            return i
    return len(blocks)


# ---------------------------------------------------------------------------
# Năm
# ---------------------------------------------------------------------------
def year_parts(y: str) -> Tuple[str, str]:
    y = re.sub(r"\s+", " ", (y or "").strip().lower())
    if not y:
        return "", ""
    m = re.match(r"^(\d{4})([a-z]?)$", y)
    if m:
        return m.group(1), m.group(2)
    m = re.match(r"^n\. ?d\.(?:-([a-z]))?$", y)
    if m:
        return "n.d.", m.group(1) or ""
    m = re.match(r"^in press(?:-([a-z]))?$", y)
    if m:
        return "in press", m.group(1) or ""
    if y == "forthcoming":
        return "forthcoming", ""
    return y, ""


def normalize_year(y: str) -> str:
    base, suf = year_parts(y)
    if base in ("n.d.", "in press") and suf:
        return f"{base}-{suf}"
    return base + suf


def parse_years(years_str: str) -> List[str]:
    out: List[str] = []
    last_base = None
    for tok in re.findall(rf"{YEAR_TOKEN}|{SUFFIX_ONLY}", years_str):
        tok = tok.strip()
        if re.fullmatch(r"[a-z]", tok):
            if last_base and last_base.isdigit():
                out.append(last_base + tok)
            continue
        y = normalize_year(tok)
        out.append(y)
        last_base = year_parts(y)[0]
    return out


# ---------------------------------------------------------------------------
# Nhận diện tác giả
# ---------------------------------------------------------------------------
def split_names(auth: str) -> List[str]:
    a = re.sub(r"\s*\[[^\]]*\]", "", auth or "")
    a = re.sub(r",?\s+et\s+al\.?", "", a).strip(" ,")
    parts = re.split(r"\s*,\s*(?:(?:and|&)\s+)?|\s+(?:and|&|và)\s+|\s*&\s*", a)
    return [p.strip() for p in parts if p and p.strip()]


def looks_like_author(a: str) -> bool:
    a = (a or "").strip()
    if not a or len(a) > 160:
        return False
    if re.search(r"\d", re.sub(r"\[[^\]]*\]", "", a)):
        return False
    if re.search(r"[=<>%+±×/\\|@#$*§]", a):
        return False
    toks = [t.strip(",;") for t in a.split() if t.strip(",;")]
    if not toks or len(toks) > 16:
        return False
    first = toks[0]
    if not first[0].isupper() and first.lower() not in PARTICLES:
        return False
    if norm(first) in NOT_AUTHOR_FIRST:
        return False
    capitals = 0
    for t in toks:
        tl = t.lower()
        if TOKEN_OK_RE.match(t):
            if t[0].isupper() or t.startswith("["):
                capitals += 1
            continue
        if tl in CONNECTORS or tl in PARTICLES or tl in ("and", "et", "al.", "al", "và"):
            continue
        return False
    if capitals == 0:
        return False
    core = re.sub(r"\[[^\]]*\]|\bet al\.?", "", a).strip(" ,")
    if norm(core) in NOT_AUTHOR_WHOLE:
        return False
    return True


def split_author_extras(auth: str) -> Tuple[str, bool, str]:
    """Tách 'et al.', sở hữu cách 's và tên viết tắt [GSO] khỏi chuỗi tác giả."""
    a = (auth or "").strip()
    alias = ""
    m = re.search(r"\s*\[([^\]]+)\]", a)
    if m:
        alias = m.group(1).strip()
        a = (a[: m.start()] + a[m.end():]).strip()
    etal = False
    m = re.search(r",?\s+et\s+al\.?(?:['’]s?)?$", a)
    if m:
        etal = True
        a = a[: m.start()]
    a = re.sub(r"['’]s?$", "", a.strip()).strip(" ,")
    return a, etal, alias


def clean_narrative_author(raw: str) -> Optional[Tuple[str, bool]]:
    a, etal, _ = split_author_extras(raw)
    parts = [p.strip() for p in a.split(",") if p.strip()]
    # "In Vietnam, Nguyen (2020)" -> chỉ lấy phần cuối nếu không phải danh sách tác giả
    if len(parts) > 1 and (etal or not re.match(r"^(?:and|&)\s", parts[-1])):
        parts = parts[-1:]
    while parts:
        toks = parts[0].split()
        # bỏ từ nối đầu câu ("However", "According"...) nhưng luôn giữ ít nhất 1 từ
        while len(toks) > 1 and (norm(toks[0]) in LEADING_STOP or (toks[0].islower() and toks[0] not in PARTICLES)):
            toks.pop(0)
        if toks and not (len(toks) == 1 and norm(toks[0]) in FUNCTION_STOP):
            parts[0] = " ".join(toks)
            break
        parts.pop(0)
        if parts:
            parts[0] = re.sub(r"^(?:and|&)\s+", "", parts[0])
    if not parts:
        return None
    author = ", ".join(parts)
    if not looks_like_author(author):
        return None
    return author, etal


def find_narrative_author(text: str, paren_start: int):
    window_start = max(0, paren_start - 160)
    window = text[window_start:paren_start]
    m = NARR_AUTH_RE.search(window)
    if not m:
        return None
    raw = m.group("auth") + (m.group("poss") or "")
    alias = (m.group("alias") or "").strip().strip("[]").strip()
    cleaned = clean_narrative_author(raw)
    if not cleaned:
        return None
    author, etal = cleaned
    a_start = window_start + m.start("auth")
    pos = text.find(author.split()[0], a_start, paren_start)
    if pos >= 0:
        a_start = pos
    return author, etal, alias, a_start


def parse_paren_piece(piece: str):
    s = piece.strip()
    if s.endswith(".") and not re.search(r"n\.\s?d\.$", s):
        s = s[:-1].strip()
    s = PAREN_PREFIX_RE.sub("", s)
    m = PAREN_CIT_RE.match(s)
    if not m:
        return None
    auth = m.group("auth").strip()
    toks = auth.split()
    if toks and not toks[0][0].isupper() and toks[0].lower() not in PARTICLES:
        idx = next((i for i, t in enumerate(toks) if t[:1].isupper()), None)
        if idx is None or idx > 8:
            return None
        cue = re.sub(r"[^a-z]", "", toks[idx - 1].lower())
        if cue not in CUE_WORDS:
            return None
        auth = " ".join(toks[idx:])
    auth_core, etal, alias = split_author_extras(auth)
    if not looks_like_author(auth_core):
        return None
    years = parse_years(m.group("years"))
    if not years:
        return None
    raw = s[s.find(auth.split()[0]):] if auth.split() and auth.split()[0] in s else s
    return auth_core, etal, alias, years, raw


def extract_citations(text: str) -> List[dict]:
    """Tìm mọi trích dẫn trong một đoạn văn. Trả về list dict (dùng được độc lập để thử)."""
    out: List[dict] = []
    if "(" not in text:
        return out
    for g in PAREN_GROUP_RE.finditer(text):
        content = g.group(1)
        if not re.search(r"\d|n\.\s?d\.|(?i:in\s+press|forthcoming)", content):
            continue
        base = g.start(1)
        segs = [(m.group(0), base + m.start()) for m in re.finditer(r"[^;]+", content)]
        for si, (seg, off) in enumerate(segs):
            s = seg.strip()
            if not s:
                continue
            off += len(seg) - len(seg.lstrip())
            seg_span = (off, off + len(s))
            if si == 0:
                nm = NARR_YEARS_RE.match(s)
                if nm:
                    na = find_narrative_author(text, g.start())
                    if na:
                        author, etal, alias, a_start = na
                        for y in parse_years(nm.group("years")):
                            out.append(dict(authors=author, year=y, kind=NARRATIVE, span=(a_start, g.end()),
                                            raw=text[a_start:g.end()], etal=etal,
                                            secondary=bool(nm.group("rest")), alias=alias))
                    if nm.group("rest"):
                        out.extend(_paren_segment(nm.group("rest"), seg_span))
                    continue
            out.extend(_paren_segment(s, seg_span))
    return out


def _paren_segment(s: str, span: Tuple[int, int]) -> List[dict]:
    res = []
    pieces = re.split(rf",?\s*{AS_CITED}\s+", s)
    for j, piece in enumerate(pieces):
        parsed = parse_paren_piece(piece)
        if not parsed:
            continue
        author, etal, alias, years, raw = parsed
        for y in years:
            res.append(dict(authors=author, year=y, kind=PAREN, span=span, raw=f"({raw})",
                            etal=etal, secondary=j < len(pieces) - 1, alias=alias))
    return res


def build_alias_map(body_blocks: Sequence[Block], refs: Sequence[Reference],
                    citations: Sequence[Citation]) -> Dict[str, Set[str]]:
    """Ghép tên viết tắt với tên đầy đủ: 'General Statistics Office (GSO)' -> gso."""
    aliases: Dict[str, Set[str]] = defaultdict(set)

    def add(abbr: str, full: str):
        letters = [c for c in abbr if c.isupper()]
        if len(letters) < 2:
            return
        words = full.split()
        for i, w in enumerate(words):
            if strip_accents(w[:1]).upper() == strip_accents(abbr[:1]).upper():
                k = norm(" ".join(words[i:]))
                if k and k != norm(abbr):
                    aliases[norm(abbr)].add(k)

    for b in body_blocks:
        for m in ALIAS_RE.finditer(b.text):
            add(m.group("abbr"), m.group("full"))
    for c in citations:
        if c.alias:
            add(c.alias, c.authors)
    for r in refs:
        for a in r.aliases:
            add(a, r.author_clean)
    return aliases


# ---------------------------------------------------------------------------
# Danh mục tài liệu tham khảo
# ---------------------------------------------------------------------------
def _is_subheading(line: str, block: Block) -> bool:
    if YEAR_PAREN_RE.search(line):
        return False
    if block.is_heading:
        return True
    return len(line.split()) <= 6 and not line.endswith(".") and not re.search(r"\d", line)


def _is_continuation(line: str) -> bool:
    if re.match(r"^(?:https?://|doi:|www\.|retrieved\b|available\b|\(?accessed\b|truy cập)", line, re.I):
        return True
    if line[:1].islower() and not re.match(r"^(?:van|von|de|der|den|du|da|di|le|la|dos|das|del|ten|ter)\s",
                                           line):
        return not YEAR_PAREN_RE.search(line[:250])
    return False


def collect_reference_entries(blocks: Sequence[Block]) -> List[Tuple[str, Block, int, List[str]]]:
    entries: List[list] = []
    group = 0
    for b in blocks:
        for line in b.text.replace("\t", " ").split("\n"):
            line = re.sub(r"\s+", " ", line).strip()
            if not line:
                continue
            if _is_subheading(line, b):
                group += 1
                continue
            if entries and _is_continuation(line):
                entries[-1][0] += " " + line
                entries[-1][3].extend(b.links)
                continue
            entries.append([line, b, group, list(b.links)])
    return [tuple(e) for e in entries]


def _guess_author_part(body: str) -> str:
    m = re.match(rf"^((?:[^,.]+,\s*(?:{UP}[a-z]?\.\s*(?:-\s*)?)+,?\s*(?:&\s*)?)+)", body)
    if m:
        return m.group(1)
    i = body.find(". ")
    return body[: i + 1] if i > 0 else body


def parse_author_part(ref: Reference, author_part: str) -> None:
    a = author_part.strip()
    ref.aliases = [x.strip() for x in re.findall(r"\[([^\]]+)\]", a)]
    a = re.sub(r"\s*\[[^\]]*\]", "", a)
    a = re.sub(r"\s*\((?:eds?|ed|comps?|trans|dirs?|producers?|hosts?|coords?|chủ biên|cb)\.?\)",
               "", a, flags=re.I)
    a = a.strip().rstrip(".").strip().rstrip(",").strip()
    a_noetal = re.sub(r",?\s*et\s+al\.?", "", a).replace("…", "").replace("...", "")
    ref.author_clean = a_noetal.strip(" ,")
    toks = [t.strip() for t in a_noetal.split(",") if t.strip()]

    def clean_tok(t):
        return re.sub(r"^(?:&|and)\s+", "", t).strip()

    ref.is_person = len(toks) >= 2 and bool(INITIALS_RE.match(clean_tok(toks[1])))
    if ref.is_person:
        surnames, i = [], 0
        while i < len(toks):
            t = clean_tok(toks[i])
            if not t or INITIALS_RE.match(t):
                i += 1
                continue
            surnames.append(t)
            i += 2 if i + 1 < len(toks) and INITIALS_RE.match(clean_tok(toks[i + 1])) else 1
        ref.surnames = surnames or [toks[0]]
    else:
        parts = [p.strip() for p in re.split(r"\s*,\s*(?:&\s*)?|\s+&\s+", a_noetal) if p.strip()]
        ref.surnames = parts or [a_noetal]
    ref.first_author = ref.surnames[0] if ref.surnames else ""
    ref.strong_keys = {k for k in (norm(ref.first_author), norm(ref.author_clean)) if k}
    ref.strong_keys |= {norm(x) for x in ref.aliases if norm(x)}
    words = norm(ref.first_author).split()
    if not ref.is_person and len(words) >= 2:
        ref.weak_keys = {w for w in (words[0], words[-1]) if w not in STOP_KEY} - ref.strong_keys


def parse_reference(no: int, text: str, block: Block, group: int, links: List[str]) -> Reference:
    ref = Reference(no=no, text=text, block=block, group=group, links=links)
    body = text
    m_num = LEADING_NUM_RE.match(body)
    if m_num:
        ref.errors.append("APA không đánh số thứ tự trong danh mục (bỏ số ở đầu)")
        body = body[m_num.end():]

    m = YEAR_PAREN_RE.search(body)
    if m and m.start() <= 600:
        author_part = body[: m.start()]
        ref.year = normalize_year(m.group("y"))
        ref.after_year = body[m.end():].lstrip(" .")
        if not author_part.strip():
            ref.errors.append("Thiếu tác giả trước (Năm)")
        else:
            if not author_part.rstrip().endswith("."):
                ref.errors.append("Thiếu dấu chấm sau tên tác giả – APA: Tác giả. (Năm).")
            if not author_part[-1:].isspace():
                ref.errors.append("Thiếu khoảng trắng trước (Năm)")
        if not body[m.end():].lstrip().startswith("."):
            ref.errors.append("Thiếu dấu chấm sau (Năm) – APA: (Năm). Tiêu đề")
    else:
        bare = re.match(rf"^(?P<auth>.{{2,250}}?)[\s,.]+(?P<y>{YEAR_NUM}[a-z]?)\s*[.,]\s", body)
        if bare:
            author_part = bare.group("auth") + "."
            ref.year = normalize_year(bare.group("y"))
            ref.after_year = body[bare.end():].lstrip(" .")
            ref.errors.append(f"Năm chưa đặt trong ngoặc đơn – APA: Tác giả. ({ref.year}).")
        else:
            author_part = _guess_author_part(body)
            ref.after_year = body[len(author_part):].lstrip(" .")
            ref.errors.append("Thiếu (Năm) – APA: Tác giả. (Năm). Không có năm thì ghi (n.d.)")
    parse_author_part(ref, author_part)

    # tiêu đề: đoạn ngay sau (Năm). đến dấu . ? ! tiếp theo
    tm = re.match(r"^(.+?[.?!])(?=\s+[\w\[(“\"]|\s*$)", ref.after_year)
    ref.title = (tm.group(1) if tm else ref.after_year).strip().rstrip(".")

    # DOI
    for src in [text] + list(links):
        dm = DOI_RE.search(urllib.parse.unquote(src or ""))
        if dm:
            doi = dm.group(1).rstrip(".,;")
            while doi.endswith(")") and doi.count("(") < doi.count(")"):
                doi = doi[:-1]
            ref.doi = doi
            break

    # các lỗi định dạng khác
    if ref.is_person and len(ref.surnames) >= 2:
        if re.search(r"\band\b", author_part):
            ref.errors.append("Dùng '&' thay cho 'and' giữa các tác giả")
        elif "&" not in author_part and "…" not in author_part and "..." not in author_part:
            ref.errors.append("Thiếu '&' trước tên tác giả cuối")
    if re.search(r"\bdoi:\s*10\.|dx\.doi\.org", text, re.I):
        ref.errors.append("DOI nên ghi dạng https://doi.org/10.xxxx")
    if not re.search(r"(?:https?://\S+|doi:\s*\S+|[.?!])\s*$", text.strip(), re.I):
        ref.errors.append("Thiếu dấu chấm ở cuối tài liệu")
    if re.search(r"\bRetrieved from\b", text) and not re.search(r"Retrieved\s+\w+\s+\d", text):
        ref.notes.append("APA 7 bỏ 'Retrieved from' (chỉ dùng khi có ngày truy cập)")
    if ref.year_base.isdigit() and int(ref.year_base) > CURRENT_YEAR + 1:
        ref.errors.append(f"Năm {ref.year_base} không hợp lệ")
    ref.author_part = author_part.strip()
    return ref


def ref_sort_key(ref: Reference):
    a = norm(ref.author_clean or ref.text[:80])
    yb, ys = year_parts(ref.year)
    if yb == "n.d.":
        yr = (0, "", ys)
    elif yb.isdigit():
        yr = (1, yb, ys)
    elif yb:
        yr = (2, yb, ys)
    else:
        yr = (3, "", "")
    return (a, yr)


def check_alphabetical(refs: Sequence[Reference]) -> None:
    by_group: Dict[int, List[Reference]] = defaultdict(list)
    for r in refs:
        by_group[r.group].append(r)
    for items in by_group.values():
        keys = [ref_sort_key(r) for r in items]
        n = len(items)
        if n < 2:
            continue
        best, prev = [1] * n, [-1] * n
        for i in range(n):
            for j in range(i):
                if keys[j] <= keys[i] and best[j] + 1 > best[i]:
                    best[i], prev[i] = best[j] + 1, j
        end = max(range(n), key=lambda i: best[i])
        keep, i = set(), end
        while i != -1:
            keep.add(i)
            i = prev[i]
        kept = [k for k in range(n) if k in keep]
        for i in range(n):
            if i in keep:
                continue
            after = next((k for k in kept if keys[k] > keys[i]), None)
            if after is not None:
                where = f"nên đặt ngay trước «{items[after].short()}»"
            else:
                where = f"nên đặt sau «{items[kept[-1]].short()}»" if kept else "nên đặt cuối danh mục"
            items[i].abc_error = f"Sai thứ tự ABC – {where}"


# ---------------------------------------------------------------------------
# So khớp trích dẫn <-> danh mục
# ---------------------------------------------------------------------------
def citation_keys(c: Citation, aliases: Dict[str, Set[str]]) -> Tuple[List[str], List[str]]:
    full = c.authors
    names_amp = [p for p in re.split(r"\s*,\s*(?:&\s*)?|\s*&\s*", full) if p.strip()]
    names_all = split_names(full)
    strong: List[str] = []
    for s in (full, names_amp[0] if names_amp else "", names_all[0] if names_all else "", c.alias):
        k = norm(s)
        if k and k not in strong:
            strong.append(k)
    for k in list(strong):
        for exp in sorted(aliases.get(k, ())):
            if exp not in strong:
                strong.append(exp)
    weak: List[str] = []
    toks = norm(names_all[0] if names_all else full).split()
    if len(toks) >= 2:
        for t in (toks[0], toks[-1]):
            if t not in strong and t not in weak and t not in STOP_KEY:
                weak.append(t)
    return strong, weak


def _disambiguate(c: Citation, cands: List[Reference]) -> List[Reference]:
    names = split_names(c.authors)
    n = len(names)

    def ok(r: Reference) -> bool:
        rn = len(r.surnames) or 1
        if c.etal:
            return rn >= 3
        if n <= 1:
            return rn == 1
        if rn != n:
            return False
        return norm(names[1]) == norm(r.surnames[1])

    filtered = [r for r in cands if ok(r)]
    return filtered or cands


def match_citations(citations: Sequence[Citation], refs: Sequence[Reference],
                    aliases: Dict[str, Set[str]]) -> None:
    strong_idx: Dict[str, List[Reference]] = defaultdict(list)
    weak_idx: Dict[str, List[Reference]] = defaultdict(list)
    for r in refs:
        for k in r.strong_keys:
            strong_idx[k].append(r)
        for k in r.weak_keys:
            weak_idx[k].append(r)

    for c in citations:
        strong, weak = citation_keys(c, aliases)
        same: List[Reference] = []
        for keys, index in ((strong, strong_idx), (strong, weak_idx), (weak, strong_idx)):
            cands: List[Reference] = []
            for k in keys:
                for r in index.get(k, []):
                    if r not in cands:
                        cands.append(r)
            same = [r for r in cands if r.year_base and r.year_base == c.year_base]
            if same:
                break
        if not same:
            c.status = "secondary" if c.secondary else "missing"
            c.level = "" if c.secondary else "error"
            if not c.secondary and set(norm(c.authors).split()) & EVENT_WORDS:
                c.level = "warn"
                c.note = "Có thể là tên sự kiện/văn bản chứ không phải trích dẫn – kiểm tra lại"
            continue

        if c.year_suffix:
            exact = [r for r in same if r.year_suffix == c.year_suffix]
            if exact:
                same = exact
            elif all(not r.year_suffix for r in same):
                c.note = f"Trích dẫn ghi {c.year} nhưng danh mục ghi {same[0].year} (không có a/b)"
                c.level = "warn"
            else:
                c.status = "secondary" if c.secondary else "missing"
                c.level = "" if c.secondary else "error"
                c.note = "Danh mục chỉ có: " + "; ".join(r.short() for r in same)
                continue
        if len(same) > 1:
            same = _disambiguate(c, same)
        c.matches = list(same)
        if len(same) == 1:
            c.status = "ok"
            r = same[0]
            if not c.year_suffix and r.year_suffix:
                c.note = f"Trích dẫn thiếu hậu tố: danh mục ghi {r.year}"
                c.level = "warn"
        else:
            c.status = "ambiguous"
            c.level = "warn"
            c.note = ("Không rõ trích tài liệu nào – cùng tác giả, cùng năm: "
                      + "; ".join(r.short() for r in same))
        for r in same:
            r.cite_count += 1


def add_suggestions(report_refs: Sequence[Reference], citations: Sequence[Citation],
                    aliases: Dict[str, Set[str]]) -> None:
    missing = [c for c in citations if c.status == "missing"]
    for c in missing:
        strong, weak = citation_keys(c, aliases)
        keyset = set(strong)
        out: List[str] = []
        for r in report_refs:
            if r.strong_keys & keyset or r.weak_keys & keyset:
                if not r.year:
                    out.append(f"Danh mục có {r.short()} nhưng tài liệu đó thiếu năm")
                elif r.year_base != c.year_base:
                    out.append(f"Danh mục có {r.short()} – có thể ghi nhầm năm")
        if not out and strong:
            for r in report_refs:
                if r.year_base == c.year_base and any(similar_name(strong[0], k) for k in r.strong_keys):
                    out.append(f"Có thể sai chính tả tên: danh mục có {r.short()}")
        if c.note:
            out.insert(0, c.note)
        c.suggestion = "; ".join(dict.fromkeys(out[:4]))

    for r in report_refs:
        if r.cite_count:
            continue
        found: List[str] = []
        for c in missing:
            strong, _ = citation_keys(c, aliases)
            if (r.strong_keys | r.weak_keys) & set(strong):
                found.append(f"Trong bài có «{c.label}» (không khớp năm) – có thể ghi nhầm năm")
            elif r.year_base == c.year_base and strong and \
                    any(similar_name(strong[0], k) for k in r.strong_keys):
                found.append(f"Trong bài có «{c.label}» – có thể sai chính tả tên")
        if not r.year:
            found.append("Tài liệu thiếu năm nên không thể khớp với trích dẫn nào")
        r.suggestions = list(dict.fromkeys(found))[:3]


def analyze_ab(refs: Sequence[Reference], citations: Sequence[Citation]) -> List[dict]:
    rows: List[dict] = []
    groups: Dict[Tuple[str, str], List[Reference]] = defaultdict(list)
    for r in refs:
        if r.year_base:
            groups[(r.first_key, r.year_base)].append(r)
    for (_, yb), rs in sorted(groups.items()):
        if len(rs) == 1:
            r = rs[0]
            if r.year_suffix:
                msg = f"Có hậu tố '{r.year_suffix}' nhưng không có tài liệu nào khác cùng tác giả, cùng năm"
                r.ab_issue = msg
                rows.append(dict(kind="Hậu tố thừa", author=r.first_author, year=r.year,
                                 items=r.short(), location=f"Danh mục #{r.no}",
                                 suggestion=f"{msg} – bỏ hậu tố, ghi ({yb}).", level="warn"))
            continue
        same_authors = len({tuple(norm(s) for s in r.surnames) for r in rs}) == 1
        sufs = [r.year_suffix for r in rs]
        items = "\n".join(f"#{r.no}: {shorten(r.text, 140)}" for r in rs)
        if same_authors:
            if any(not s for s in sufs) or len(set(sufs)) < len(sufs):
                ordered = sorted(rs, key=lambda x: norm(x.title))
                sugg = "; ".join(f"{yb}{chr(97 + i)} – «{shorten(x.title, 60)}»" for i, x in enumerate(ordered))
                for r in rs:
                    r.ab_issue = f"Cùng tác giả, cùng năm {yb} với tài liệu khác nhưng chưa đánh a/b"
                rows.append(dict(kind="Chưa đánh a/b", author=rs[0].first_author, year=yb, items=items,
                                 location=", ".join(f"Danh mục #{r.no}" for r in rs),
                                 suggestion=f"Đánh hậu tố theo ABC tiêu đề: {sugg}. "
                                            f"Sửa cả trích dẫn trong bài tương ứng.",
                                 level="warn"))
            else:
                by_suffix = sorted(rs, key=lambda x: x.year_suffix)
                if [norm(x.title) for x in by_suffix] != sorted(norm(x.title) for x in by_suffix):
                    rows.append(dict(kind="Thứ tự a/b", author=rs[0].first_author, year=yb, items=items,
                                     location=", ".join(f"Danh mục #{r.no}" for r in rs),
                                     suggestion="APA: hậu tố a, b, c gán theo thứ tự ABC của tiêu đề.",
                                     level="warn"))
        else:
            etal = [r for r in rs if len(r.surnames) >= 3]
            if len(etal) >= 2:
                rows.append(dict(kind="Trùng dạng et al.", author=rs[0].first_author, year=yb, items=items,
                                 location=", ".join(f"Danh mục #{r.no}" for r in etal),
                                 suggestion=f"Các tài liệu khác đồng tác giả nhưng đều trích là "
                                            f"'{rs[0].first_author} et al. ({yb})' – APA 7: ghi thêm tên "
                                            f"tác giả cho đến khi phân biệt được (không dùng a/b).",
                                 level="warn"))
    for c in citations:
        if c.status == "ambiguous" or (c.status == "ok" and c.level == "warn" and c.note):
            rows.append(dict(kind="Trích dẫn không rõ ràng" if c.status == "ambiguous" else "Trích dẫn lệch hậu tố",
                             author=c.authors, year=c.year,
                             items="\n".join(r.short() for r in c.matches),
                             location=f"{c.block.location} – {c.raw}", suggestion=c.note, level="warn",
                             citation=c))
    return rows


# ---------------------------------------------------------------------------
# Phân tích toàn bộ file
# ---------------------------------------------------------------------------
def analyze(path: str) -> Report:
    blocks = read_docx_blocks(path)
    if not any(b.text.strip() for b in blocks):
        raise CheckError("File không có nội dung văn bản.")
    heads = find_reference_headings(blocks)
    if not heads:
        raise CheckError("Không tìm thấy tiêu đề danh mục tài liệu tham khảo "
                         "('References', 'Reference list', 'Bibliography', 'Tài liệu tham khảo').")
    ref_i, end_i, entries = heads[-1], len(blocks), []
    for hi in reversed(heads):  # lấy tiêu đề cuối cùng; nếu ngay sau nó trống thì lùi lại
        end_i = find_section_end(blocks, hi)
        entries = collect_reference_entries(blocks[hi + 1:end_i])
        ref_i = hi
        if entries:
            break
    refs = [parse_reference(i, e[0], e[1], e[2], e[3]) for i, e in enumerate(entries, 1)]

    body_blocks = [b for b in blocks[:ref_i] + blocks[end_i:] if not b.is_toc and b.text.strip()]
    citations: List[Citation] = []
    for b in body_blocks:
        for d in extract_citations(b.text):
            citations.append(Citation(block=b, **d))
    aliases = build_alias_map(body_blocks, refs, citations)
    match_citations(citations, refs, aliases)
    check_alphabetical(refs)
    add_suggestions(refs, citations, aliases)
    ab_rows = analyze_ab(refs, citations)
    return Report(docx_path=path, blocks=blocks, body_blocks=body_blocks, ref_heading=blocks[ref_i],
                  ref_end=blocks[end_i] if end_i < len(blocks) else None, refs=refs,
                  citations=citations, aliases=dict(aliases), ab_rows=ab_rows)


# ---------------------------------------------------------------------------
# Kiểm tra online qua Crossref
# ---------------------------------------------------------------------------
class CrossrefClient:
    BASE = "https://api.crossref.org"

    def __init__(self, mailto: Optional[str] = None, timeout: float = 20.0, pause: float = CROSSREF_PAUSE):
        self.mailto = mailto
        self.timeout = timeout
        self.pause = pause
        self.calls = 0
        ua = f"check_citations.py/{VERSION} (thesis citation checker; Python urllib)"
        if mailto:
            ua += f" mailto:{mailto}"
        self.user_agent = ua

    def _get(self, path: str, params: Optional[dict] = None) -> Tuple[Optional[int], Optional[dict]]:
        params = dict(params or {})
        if self.mailto:
            params["mailto"] = self.mailto
        url = self.BASE + path + ("?" + urllib.parse.urlencode(params) if params else "")
        backoff = [3, 8, 15]  # giây chờ khi Crossref báo quá tải (429/503)
        status: Optional[int] = None
        for attempt in range(len(backoff) + 1):
            if self.calls:
                time.sleep(self.pause)  # nghỉ giữa các lần gọi
            self.calls += 1
            try:
                req = urllib.request.Request(url, headers={"User-Agent": self.user_agent,
                                                           "Accept": "application/json"})
                with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                    return 200, json.loads(resp.read().decode("utf-8"))
            except urllib.error.HTTPError as exc:
                status = exc.code
                if exc.code == 404:
                    return 404, None
                if exc.code in (429, 500, 502, 503, 504) and attempt < len(backoff):
                    wait = backoff[attempt]
                    retry_after = (exc.headers or {}).get("Retry-After", "")
                    if str(retry_after).strip().isdigit():
                        wait = min(max(int(retry_after), 1), 60)
                    time.sleep(wait)
                    continue
                return exc.code, None
            except (urllib.error.URLError, socket.timeout, TimeoutError, ConnectionError,
                    ssl.SSLError, OSError, ValueError):
                status = None
                if attempt == 0:
                    time.sleep(2)
                    continue
                return None, None
        return status, None

    def work(self, doi: str):
        return self._get("/works/" + urllib.parse.quote(doi, safe="/"))

    def search(self, query: str, rows: int = 5):
        return self._get("/works", {"query.bibliographic": query, "rows": rows,
                                    "select": "DOI,title,subtitle,issued,published-print,"
                                              "published-online,published,author,type"})


def _clean_cr_title(t: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", t or ""))).strip()


def title_similarity(ref: Reference, cr_title: str, cr_subtitle: str = "") -> float:
    cr_title = _clean_cr_title(cr_title)
    variants = [cr_title]
    if cr_subtitle:
        variants.append(f"{cr_title}: {_clean_cr_title(cr_subtitle)}")
    words = norm(ref.after_year or ref.text).split()
    best = 0.0
    for v in variants:
        a = norm(v)
        if not a:
            continue
        n = len(a.split())
        cands = {norm(ref.title)} | {" ".join(words[:k]) for k in (n - 1, n, n + 1) if k > 0}
        for c in cands:
            best = max(best, similarity(a, c))
    return best


def _crossref_years(item: dict) -> Set[str]:
    years = set()
    for key in ("issued", "published-print", "published-online", "published"):
        dp = (item.get(key) or {}).get("date-parts") or []
        if dp and dp[0] and dp[0][0]:
            years.add(str(dp[0][0]))
    return years


def is_acronym_of(abbr: str, name: str) -> bool:
    """'UNCTAD' là viết tắt của 'United Nations Conference on Trade and Development'?"""
    letters = norm(abbr).replace(" ", "")
    initials = [w[0] for w in norm(name).split() if w]
    if len(letters) < 2 or len(initials) < 2 or letters[0] != initials[0]:
        return False
    i = 0
    for ch in initials:
        if i < len(letters) and ch == letters[i]:
            i += 1
    return i == len(letters)


def _author_match(ref: Reference, item: dict) -> Optional[bool]:
    """Họ tác giả đầu trong danh mục có nằm trong danh sách tác giả Crossref không (None = không rõ)."""
    authors = item.get("author") or []
    raw_names = [(a.get("family") or a.get("name") or "").strip() for a in authors]
    raw_names = [x for x in raw_names if norm(x)]
    if not raw_names:
        return None
    mine = norm(ref.first_author)
    if not mine:
        return None
    mine_words = set(mine.split())
    mine_is_acr = ref.first_author.replace(" ", "").isupper()
    for raw in raw_names:
        n = norm(raw)
        if n == mine or similar_name(n, mine) or set(n.split()) & mine_words:
            return True
        if (mine_is_acr and is_acronym_of(ref.first_author, raw)) or \
                (raw.replace(" ", "").isupper() and is_acronym_of(raw, ref.first_author)):
            return True
    return False


def _year_note(ref: Reference, years: Set[str]) -> Tuple[str, bool]:
    if not ref.year_base.isdigit() or not years:
        return "", True
    if ref.year_base in years:
        return "năm khớp", True
    return f"năm KHÔNG khớp: danh mục {ref.year_base}, Crossref {', '.join(sorted(years))}", False


def check_online(report: Report, client: CrossrefClient, progress: bool = True) -> None:
    stats = defaultdict(int)
    n = len(report.refs)
    for i, ref in enumerate(report.refs, 1):
        if progress:
            print(f"\r  Đang kiểm tra Crossref: {i}/{n} ", end="", file=sys.stderr, flush=True)
        if ref.doi:
            status, data = client.work(ref.doi)
            if status == 404:
                ref.online, ref.online_level = ("DOI không tồn tại (Crossref trả về 404). Lưu ý: DOI của "
                                                "DataCite/Zenodo cũng không có trên Crossref – kiểm tra tay "
                                                "tại https://doi.org/" + ref.doi, "error")
                stats["doi_404"] += 1
                continue
            if status != 200 or not data:
                ref.online = "Lỗi kết nối" + (f" (HTTP {status})" if status else "")
                ref.online_level = "warn"
                stats["conn_error"] += 1
                continue
            item = data.get("message") or {}
            cr_title = (item.get("title") or [""])[0]
            sub = (item.get("subtitle") or [""])[0]
            sim = title_similarity(ref, cr_title, sub)
            ynote, yok = _year_note(ref, _crossref_years(item))
            if sim >= TITLE_MATCH_THRESHOLD:
                parts = [f"DOI tồn tại, tiêu đề khớp ({sim:.0%})"]
            else:
                parts = [f"DOI tồn tại nhưng tiêu đề KHÔNG khớp ({sim:.0%}) – Crossref: "
                         f"«{shorten(_clean_cr_title(cr_title), 150)}»"]
            if ynote:
                parts.append(ynote)
            ref.online = "; ".join(parts)
            if sim >= TITLE_MATCH_THRESHOLD and yok:
                ref.online_level = "ok"
                stats["doi_ok"] += 1
            else:
                ref.online_level = "warn"
                stats["doi_mismatch"] += 1
        else:
            query = re.sub(r"https?://\S+", " ", ref.text)
            query = re.sub(r"\s+", " ", query).strip()[:300]
            status, data = client.search(query)
            if status != 200 or not data:
                ref.online = "Lỗi kết nối" + (f" (HTTP {status})" if status else "")
                ref.online_level = "warn"
                stats["conn_error"] += 1
                continue
            items = (data.get("message") or {}).get("items") or []
            best, best_sim, best_score = None, 0.0, -1.0
            for it in items:
                sim = title_similarity(ref, (it.get("title") or [""])[0], (it.get("subtitle") or [""])[0])
                a_ok = _author_match(ref, it)
                _, y_ok = _year_note(ref, _crossref_years(it))
                # ưu tiên kết quả khớp cả tiêu đề, tác giả và năm
                score = sim + (0.1 if a_ok else 0) + (0.05 if y_ok else 0)
                if score > best_score:
                    best, best_sim, best_score = it, sim, score
            if best is not None and best_sim >= TITLE_MATCH_THRESHOLD:
                ynote, yok = _year_note(ref, _crossref_years(best))
                a_ok = _author_match(ref, best)
                text = (f"Tìm thấy (tiêu đề khớp {best_sim:.0%}) – DOI gợi ý: https://doi.org/{best.get('DOI')}"
                        f" (APA 7: nên bổ sung DOI)")
                if ynote:
                    text += f"; {ynote}"
                if a_ok is False:
                    fam = ", ".join((a.get("family") or a.get("name") or "") for a in (best.get("author") or [])[:3])
                    text += f"; tác giả KHÔNG khớp (Crossref: {fam})"
                if a_ok is False or not yok:
                    text += " – có thể là tài liệu/ấn bản khác, kiểm tra trước khi dùng DOI này"
                ref.online = text
                ref.online_level = "ok" if (yok and a_ok is not False) else "warn"
                stats["found"] += 1
            else:
                near = ""
                if best is not None and best_sim > 0:
                    near = (f" (gần nhất {best_sim:.0%}: «{shorten(_clean_cr_title((best.get('title') or [''])[0]), 90)}»)")
                ref.online = "Không tìm thấy – kiểm tra tay" + near
                ref.online_level = "warn"
                stats["not_found"] += 1
    if progress:
        print(file=sys.stderr)
    report.online_done = True
    report.online_stats = dict(stats)


# ---------------------------------------------------------------------------
# Xuất Excel
# ---------------------------------------------------------------------------
RED_FILL = PatternFill("solid", start_color="FFC7CE", end_color="FFC7CE")
ORANGE_FILL = PatternFill("solid", start_color="FFD8A8", end_color="FFD8A8")
HEADER_FILL = PatternFill("solid", start_color="D9E1F2", end_color="D9E1F2")
WRAP_TOP = Alignment(wrap_text=True, vertical="top")
MAX_CELL = 32000


def _xl(v):
    if isinstance(v, str):
        v = ILLEGAL_CHARACTERS_RE.sub("", v)
        if len(v) > MAX_CELL:
            v = v[:MAX_CELL] + "…"
    return v


def _context(c: Citation, limit: int = 1500):
    text = re.sub(r"[\t\n]", " ", c.block.text)
    s, e = c.span
    s, e = max(0, min(s, len(text))), max(0, min(e, len(text)))
    pre, mid, post = text[:s], text[s:e], text[e:]
    if len(text) > limit:
        pre = ("…" + pre[-(limit // 2):]) if len(pre) > limit // 2 else pre
        post = (post[: limit // 2] + "…") if len(post) > limit // 2 else post
    if HAS_RICH_TEXT and mid:
        parts = []
        if pre:
            parts.append(_xl(pre))
        parts.append(TextBlock(InlineFont(b=True, color="C00000"), _xl(mid)))
        if post:
            parts.append(_xl(post))
        return CellRichText(parts)
    return _xl(f"{pre}«{mid}»{post}")


def _write_sheet(wb, title: str, headers: List[str], rows: List[list], widths: List[int],
                 levels: Optional[List[str]] = None):
    ws = wb.create_sheet(title)
    ws.append(headers)
    for cell in ws[1]:
        cell.font = Font(bold=True)
        cell.fill = HEADER_FILL
        cell.alignment = Alignment(wrap_text=True, vertical="center")
    for i, row in enumerate(rows):
        r = i + 2
        for j, v in enumerate(row, 1):
            cell = ws.cell(row=r, column=j)
            try:
                cell.value = _xl(v)
            except Exception:
                cell.value = _xl(str(v))
            if isinstance(cell.value, str) and cell.value.startswith("="):
                cell.data_type = "s"
            cell.alignment = WRAP_TOP
        lvl = levels[i] if levels else ""
        fill = RED_FILL if lvl == "error" else ORANGE_FILL if lvl == "warn" else None
        if fill:
            for j in range(1, len(headers) + 1):
                ws.cell(row=r, column=j).fill = fill
    for j, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(j)].width = w
    ws.freeze_panes = "A2"
    if rows:
        ws.auto_filter.ref = f"A1:{get_column_letter(len(headers))}{len(rows) + 1}"
    return ws


def write_excel(report: Report, out_path: str) -> str:
    wb = openpyxl.Workbook()
    wb.remove(wb.active)
    missing = report.missing
    unused = report.unused
    fmt_refs = [r for r in report.refs if r.errors or r.abc_error]

    # --- Tổng quan
    s = summary_numbers(report)
    ov_rows, ov_levels = [], []

    def ov(label, value, note="", level=""):
        ov_rows.append([label, value, note])
        ov_levels.append(level)

    ov("File kiểm tra", os.path.basename(report.docx_path))
    ov("Thời điểm kiểm tra", _dt.datetime.now().strftime("%d/%m/%Y %H:%M"))
    ov("Tiêu đề danh mục TLTK", report.ref_heading.text.strip(),
       f"{report.ref_heading.location}; kết thúc trước: "
       f"{shorten(report.ref_end.text, 50) if report.ref_end else 'cuối văn bản'}")
    ov("Số đoạn văn/ô bảng đã quét tìm trích dẫn", len(report.body_blocks))
    ov("Số lượt trích dẫn tìm thấy", s["n_cit"], f"Trong ngoặc: {s['n_paren']}; dạng kể: {s['n_narr']}")
    ov("Số nguồn khác nhau được trích", s["n_sources"])
    ov("Số tài liệu trong danh mục", len(report.refs))
    ov("Trích dẫn KHÔNG có trong danh mục", f"{len(missing)} lượt / {s['n_missing_sources']} nguồn",
       "Xem sheet 'Trích dẫn thiếu'", "error" if missing else "")
    ov("Tài liệu trong danh mục KHÔNG được trích", len(unused), "Xem sheet 'TLTK không dùng'",
       "error" if unused else "")
    ov("Cùng tác giả-năm chưa đánh a/b / trích dẫn không rõ ràng", len(report.ab_rows),
       "Xem sheet 'Trùng năm a-b'", "warn" if report.ab_rows else "")
    ov("Tài liệu có lỗi định dạng APA", len([r for r in report.refs if r.errors]),
       "Xem cột 'Lỗi định dạng' sheet 'Toàn bộ TLTK'", "warn" if any(r.errors for r in report.refs) else "")
    ov("Tài liệu sai thứ tự ABC", len([r for r in report.refs if r.abc_error]), "",
       "warn" if any(r.abc_error for r in report.refs) else "")
    ov("Trích dẫn thứ cấp (as cited in) không có trong danh mục",
       len([c for c in report.citations if c.status == "secondary"]),
       "APA: nguồn gốc trích qua 'as cited in' không bắt buộc có trong danh mục")
    if report.online_done:
        st = report.online_stats
        ov("Online – DOI hợp lệ, tiêu đề & năm khớp", st.get("doi_ok", 0))
        ov("Online – DOI KHÔNG tồn tại", st.get("doi_404", 0), "", "error" if st.get("doi_404") else "")
        ov("Online – DOI tồn tại nhưng lệch tiêu đề/năm", st.get("doi_mismatch", 0), "",
           "warn" if st.get("doi_mismatch") else "")
        ov("Online – Không có DOI, tìm thấy trên Crossref", st.get("found", 0), "Có DOI gợi ý")
        ov("Online – Không có DOI, không tìm thấy", st.get("not_found", 0), "Kiểm tra tay",
           "warn" if st.get("not_found") else "")
        ov("Online – Lỗi kết nối", st.get("conn_error", 0), "Chạy lại sau",
           "warn" if st.get("conn_error") else "")
    else:
        ov("Kiểm tra online (Crossref)", "Chưa chạy", "Chạy lại với tham số --online")
    ov("Chú thích màu", "Đỏ = lỗi nặng; Cam = cần xem lại", "")
    _write_sheet(wb, "Tổng quan", ["Hạng mục", "Kết quả", "Ghi chú"], ov_rows, [52, 38, 70], ov_levels)

    # --- Trích dẫn thiếu
    counts: Dict[Tuple[str, str], int] = defaultdict(int)
    for c in missing:
        counts[c.key] += 1
    m_sorted = sorted(missing, key=lambda c: (c.key, c.block.idx))
    rows = [[i, c.raw, c.authors + (" et al." if c.etal else ""), c.year, c.kind, c.block.location,
             c.block.section, _context(c), counts[c.key], c.suggestion]
            for i, c in enumerate(m_sorted, 1)]
    _write_sheet(wb, "Trích dẫn thiếu",
                 ["STT", "Trích dẫn", "Tác giả", "Năm", "Dạng", "Vị trí", "Mục (tiêu đề gần nhất)",
                  "Đoạn văn chứa trích dẫn", "Số lần xuất hiện", "Gợi ý"],
                 rows, [6, 30, 22, 9, 12, 18, 28, 80, 10, 45], [c.level or "error" for c in m_sorted])

    # --- TLTK không dùng
    rows = [[r.no, r.text, r.year or "(thiếu)", "\n".join(r.suggestions)] for r in unused]
    _write_sheet(wb, "TLTK không dùng", ["STT trong danh mục", "Tài liệu", "Năm", "Gợi ý"],
                 rows, [10, 90, 10, 55], ["error"] * len(rows))

    # --- Trùng năm a-b
    rows = [[i, d["kind"], d["author"], d["year"], d["items"], d["location"], d["suggestion"]]
            for i, d in enumerate(report.ab_rows, 1)]
    _write_sheet(wb, "Trùng năm a-b", ["STT", "Loại", "Tác giả", "Năm", "Tài liệu liên quan",
                                       "Vị trí", "Gợi ý sửa"],
                 rows, [6, 22, 22, 9, 70, 35, 60], [d["level"] for d in report.ab_rows])

    # --- Toàn bộ TLTK
    rows, levels = [], []
    for r in report.refs:
        fmt = list(r.errors) + ([r.abc_error] if r.abc_error else [])
        notes = list(r.notes) + ([r.ab_issue] if r.ab_issue else []) + list(r.suggestions)
        if r.cite_count == 0:
            notes.insert(0, "Không được trích lần nào trong bài")
        online = r.online if report.online_done else "(chưa kiểm tra – chạy với --online)"
        rows.append([r.no, r.text, r.year or "(thiếu)", r.cite_count,
                     f"https://doi.org/{r.doi}" if r.doi else "", "\n".join(f"• {x}" for x in fmt),
                     online, "\n".join(f"• {x}" for x in notes)])
        if r.cite_count == 0 or r.online_level == "error":
            levels.append("error")
        elif fmt or r.ab_issue or r.online_level == "warn":
            levels.append("warn")
        else:
            levels.append("")
    _write_sheet(wb, "Toàn bộ TLTK", ["STT", "Tài liệu", "Năm", "Số lần được trích", "DOI",
                                      "Lỗi định dạng", "Kết quả online", "Ghi chú"],
                 rows, [6, 80, 10, 10, 32, 45, 50, 45], levels)

    try:
        wb.save(out_path)
    except PermissionError:
        base, ext = os.path.splitext(out_path)
        out_path = f"{base}_{_dt.datetime.now():%Y%m%d_%H%M%S}{ext}"
        wb.save(out_path)
        print(f"(File Excel cũ đang mở nên đã lưu sang tên mới: {out_path})")
    return out_path


# ---------------------------------------------------------------------------
# Tóm tắt ra màn hình
# ---------------------------------------------------------------------------
def summary_numbers(report: Report) -> dict:
    cits = report.citations
    sources = {c.key for c in cits if c.status != "secondary"}
    return dict(n_cit=len(cits), n_paren=sum(c.kind == PAREN for c in cits),
                n_narr=sum(c.kind == NARRATIVE for c in cits), n_sources=len(sources),
                n_missing_sources=len({c.key for c in report.missing}))


def print_summary(report: Report, out_path: str, max_items: int = 15) -> None:
    s = summary_numbers(report)
    p = print
    line = "=" * 78
    p(line)
    p(f"KẾT QUẢ KIỂM TRA TRÍCH DẪN – {os.path.basename(report.docx_path)}")
    p(line)
    p(f"Danh mục TLTK: tiêu đề \"{report.ref_heading.text.strip()}\" ({report.ref_heading.location}), "
      f"{len(report.refs)} tài liệu.")
    p(f"Trích dẫn trong bài: {s['n_cit']} lượt ({s['n_paren']} trong ngoặc, {s['n_narr']} dạng kể), "
      f"{s['n_sources']} nguồn khác nhau.")

    def more(n):
        if n > max_items:
            p(f"     … và {n - max_items} mục khác (xem file Excel)")

    missing = report.missing
    groups: Dict[Tuple[str, str], List[Citation]] = defaultdict(list)
    for c in missing:
        groups[c.key].append(c)
    p("")
    if groups:
        p(f"[LỖI] {len(groups)} nguồn được trích nhưng KHÔNG có trong danh mục ({len(missing)} lượt):")
        for i, (k, cs) in enumerate(sorted(groups.items())):
            if i >= max_items:
                break
            c = cs[0]
            extra = f" – {c.suggestion}" if c.suggestion else ""
            p(f"   - {c.label}: {len(cs)} lần, vd. {c.block.location}"
              f"{' (' + shorten(c.block.section, 40) + ')' if c.block.section else ''}{extra}")
        more(len(groups))
    else:
        p("[OK] Mọi trích dẫn trong bài đều có trong danh mục.")

    unused = report.unused
    if unused:
        p(f"[LỖI] {len(unused)} tài liệu trong danh mục KHÔNG được trích lần nào:")
        for r in unused[:max_items]:
            extra = f" – {r.suggestions[0]}" if r.suggestions else ""
            p(f"   - #{r.no} {shorten(r.text, 80)}{extra}")
        more(len(unused))
    else:
        p("[OK] Mọi tài liệu trong danh mục đều được trích.")

    if report.ab_rows:
        p(f"[XEM LẠI] {len(report.ab_rows)} vấn đề trùng tác giả-năm / a-b:")
        for d in report.ab_rows[:max_items]:
            p(f"   - {d['kind']}: {d['author']} ({d['year']}) – {shorten(d['suggestion'], 110)}")
        more(len(report.ab_rows))

    fmt = [r for r in report.refs if r.errors or r.abc_error]
    if fmt:
        p(f"[XEM LẠI] {len(fmt)} tài liệu có lỗi định dạng APA / thứ tự ABC:")
        for r in fmt[:max_items]:
            errs = list(r.errors) + ([r.abc_error] if r.abc_error else [])
            p(f"   - #{r.no} {r.short()}: {'; '.join(errs)}")
        more(len(fmt))
    else:
        p("[OK] Không phát hiện lỗi định dạng APA cơ bản.")

    if report.online_done:
        st = report.online_stats
        p("")
        p("Kiểm tra online (Crossref):")
        p(f"   DOI hợp lệ & khớp: {st.get('doi_ok', 0)} | DOI không tồn tại: {st.get('doi_404', 0)} | "
          f"DOI lệch tiêu đề/năm: {st.get('doi_mismatch', 0)}")
        p(f"   Không DOI – tìm thấy: {st.get('found', 0)} | không tìm thấy: {st.get('not_found', 0)} | "
          f"lỗi kết nối: {st.get('conn_error', 0)}")
        bad = [r for r in report.refs if r.online_level == "error"]
        for r in bad[:max_items]:
            p(f"   [LỖI] #{r.no} {r.short()}: DOI {r.doi} không tồn tại")
        mism = [r for r in report.refs if r.doi and r.online_level == "warn"]
        for r in mism[:max_items]:
            p(f"   [XEM LẠI] #{r.no} {r.short()}: {shorten(r.online, 130)}")
    else:
        p("")
        p("(Chưa kiểm tra online – thêm tham số --online để kiểm tra DOI qua Crossref.)")
    p("")
    p(f"Đã xuất báo cáo Excel: {out_path}")
    p(line)


# ---------------------------------------------------------------------------
# Dòng lệnh
# ---------------------------------------------------------------------------
def _setup_console() -> None:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass


def default_output_path(docx_path: str) -> str:
    folder = os.path.dirname(os.path.abspath(docx_path))
    stem = os.path.splitext(os.path.basename(docx_path))[0]
    return os.path.join(folder, f"{stem}_kiem_tra_trich_dan.xlsx")


def _autodetect_docx() -> str:
    files = sorted(f for f in os.listdir(".") if f.lower().endswith(".docx") and not f.startswith("~$"))
    if len(files) == 1:
        return files[0]
    if not files:
        raise CheckError("Không có file .docx nào trong thư mục hiện tại. "
                         "Hãy chỉ rõ: python check_citations.py duong_dan/KhoaLuan.docx")
    raise CheckError("Có nhiều file .docx, hãy chỉ rõ file cần kiểm tra:\n  " + "\n  ".join(files))


def main(argv: Optional[Sequence[str]] = None) -> int:
    _setup_console()
    ap = argparse.ArgumentParser(
        description="Kiểm tra trích dẫn & danh mục tài liệu tham khảo (APA 7) trong file Word .docx")
    ap.add_argument("docx", nargs="?", help="File .docx cần kiểm tra (bỏ trống: tự tìm trong thư mục hiện tại)")
    ap.add_argument("--online", action="store_true", help="Kiểm tra DOI / tìm tài liệu qua Crossref API")
    ap.add_argument("--mailto", help="Email gửi kèm khi gọi Crossref (tuỳ chọn)")
    ap.add_argument("-o", "--output", help="Đường dẫn file Excel kết quả")
    ap.add_argument("--timeout", type=float, default=20.0, help="Thời gian chờ mỗi lần gọi Crossref (giây)")
    args = ap.parse_args(argv)
    try:
        path = args.docx or _autodetect_docx()
        if not os.path.isfile(path):
            raise CheckError(f"Không tìm thấy file: {path}")
        if not path.lower().endswith(".docx"):
            raise CheckError("Chỉ hỗ trợ file .docx (Word 2007 trở lên). Hãy 'Save As' sang .docx.")
        out = args.output or default_output_path(path)
        if not out.lower().endswith(".xlsx"):
            out += ".xlsx"
        if os.path.abspath(out) == os.path.abspath(path):
            raise CheckError("File kết quả trùng với file khóa luận – hãy chọn tên khác.")
        print(f"Đang đọc {path} ...")
        report = analyze(path)
        if args.online:
            print(f"Đang kiểm tra {len(report.refs)} tài liệu qua Crossref (nghỉ {CROSSREF_PAUSE}s giữa các lần gọi)...")
            check_online(report, CrossrefClient(mailto=args.mailto, timeout=args.timeout))
        out = write_excel(report, out)
        print_summary(report, out)
        return 0
    except CheckError as exc:
        print(f"LỖI: {exc}", file=sys.stderr)
        return 2
    except KeyboardInterrupt:
        print("\nĐã dừng.", file=sys.stderr)
        return 130


if __name__ == "__main__":
    sys.exit(main())
