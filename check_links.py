#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
check_links.py - Kiểm tra link trong danh mục tài liệu tham khảo của khóa luận và tìm nguồn thay thế.

CÁCH DÙNG
    1. Mở kiem_tra_trich_dan_v3.html, kéo khóa luận vào, bấm "Tải danh sách link (.json)" -> links.json
    2. python check_links.py links.json
    3. Trên trang, bấm "Nạp kết quả kiểm tra link (.json)" và chọn link_report.json

    python check_links.py links.json --manual thay_the_tay.json   (thêm nguồn thay thế đã tìm và kiểm tra bằng tay)

    Cần: Python 3.8+, openpyxl (pip install openpyxl) để ghi link_report.xlsx.

TRẠNG THÁI MỖI LINK
    Sống                : mã 2xx và trang đúng là tài liệu đó (tiêu đề APA khớp <title>/og:title/h1...)
    Hỏng                : 404/410, không phân giải được tên miền, bị từ chối kết nối, hoặc "404 giả"
                          (bị chuyển về trang chủ/trang tìm kiếm, trang ghi "not found"...)
    Cần xem lại         : 401/403/429/5xx, quá thời gian, lỗi SSL, trang đăng nhập/trả phí,
                          hoặc trang sống nhưng tiêu đề không khớp tài liệu
    Không kiểm tra được : mạng nơi chạy script chặn request (proxy trả 403...) - KHÔNG phải link hỏng

NGUỒN THAY THẾ (cho link Hỏng / Cần xem lại), theo thứ tự ưu tiên
    1. cùng tài liệu ở địa chỉ mới   (tìm tay, đưa vào bằng --manual, kind "same")
    2. bản lưu trữ Wayback Machine   (tự động: archive.org/wayback/available, CDX)
    3. DOI của bài báo               (tự động: Crossref, OpenAlex)
    4. nguồn khác tương đương        (tìm tay, --manual, kind "other": phải sửa cả trích dẫn trong bài)
    Mọi link đề xuất đều đã được mở và khớp tiêu đề; không tìm được thì ghi "Chưa tìm được – cần tìm tay".
"""
from __future__ import annotations

import argparse
import datetime as _dt
import difflib
import errno
import gzip
import html
import html.parser
import http.client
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
import zlib

VERSION = "1.0"
SONG, HONG, XEMLAI, KKT = "Sống", "Hỏng", "Cần xem lại", "Không kiểm tra được"
STATUSES = (SONG, HONG, XEMLAI, KKT)
BROWSER_UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) "
              "Chrome/131.0.0.0 Safari/537.36")
API_UA = f"check_links.py/{VERSION} (kiem tra tai lieu tham khao khoa luan; Python urllib)"
PAGE_BYTES = 64 * 1024          # chỉ đọc tối đa 64 KB mỗi trang
API_BYTES = 4 * 1024 * 1024     # bản ghi Crossref có thể dài (danh sách tài liệu dẫn)
TITLE_MATCH = 0.7
API = {
    "crossref": "https://api.crossref.org",
    "datacite": "https://api.datacite.org",
    "doi": "https://doi.org",
    "wayback_available": "https://archive.org/wayback/available",
    "wayback_cdx": "https://web.archive.org/cdx/search/cdx",
    "wayback_web": "https://web.archive.org/web",
    "openalex": "https://api.openalex.org",
}


# ---------------------------------------------------------------------------
# Chuỗi
# ---------------------------------------------------------------------------
def norm(s: str) -> str:
    s = (s or "").replace("đ", "d").replace("Đ", "D")
    s = "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn").lower()
    s = re.sub(r"['’`´]", "", s)
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


STOP = set("the of and a an in on for to with from by at as is are be its into vs via de la et van der "
           "von du des y va cua cac nhung trong voi".split())


def tokens(s: str) -> set:
    return {w for w in norm(s).split() if len(w) > 2 and w not in STOP}


def bare_title(t: str) -> str:
    """Bỏ phần mô tả của APA khỏi tiêu đề: [Working paper], [Data set], (2nd ed.), (Report No. 5)."""
    t = re.sub(r"\s*\[[^\]]*\]", "", t or "")
    return re.sub(r"\s*\((?:\d+(?:st|nd|rd|th)\s+ed\.?|rev\.\s*ed\.?|[^)]*\b(?:No|Vol|Report|Working Paper)\.?\s*[\w.-]+)\)", "", t, flags=re.I).strip()


def title_score(ref_title: str, page_title: str) -> float:
    ref_title = bare_title(ref_title)
    a, b = norm(ref_title), norm(page_title)
    if not a or not b:
        return 0.0
    if len(b) >= 12 and len(a) >= 12 and (a in b or b in a):
        return 1.0
    ta, tb = tokens(ref_title), tokens(page_title)
    cov = len(ta & tb) / min(len(ta), len(tb)) if min(len(ta), len(tb)) >= 3 else 0.0
    return max(cov, difflib.SequenceMatcher(None, a, b).ratio())


def short(s: str, n: int = 120) -> str:
    s = re.sub(r"\s+", " ", s or "").strip()
    return s if len(s) <= n else s[: n - 1] + "…"


def clean_url(u: str) -> str:
    u = (u or "").strip().rstrip(".,;:'\"”’>")
    while u and u[-1] in ")]" and u.count("(" if u[-1] == ")" else "[") < u.count(u[-1]):
        u = u[:-1].rstrip(".,;:")
    return u


def doi_of(u: str) -> str:
    s = urllib.parse.unquote(u or "")
    m = re.search(r"(?:dx\.)?doi\.org/(10\.\d{4,9}/\S+)", s, re.I) or re.match(r"^\s*(?:doi:\s*)?(10\.\d{4,9}/\S+)\s*$", s, re.I)
    return clean_url(m.group(1)) if m else ""


def url_key(u: str) -> str:
    d = doi_of(u)
    if d:
        return "doi:" + d.lower()
    u = re.sub(r"^https?://", "", u.strip(), flags=re.I)
    u = re.sub(r"^www\.", "", u, flags=re.I)
    return re.sub(r"#.*$", "", u).rstrip("/").lower()


def same_page(a: str, b: str) -> bool:
    return url_key(a) == url_key(b)


MONTHS = {m: i for i, m in enumerate(["january", "february", "march", "april", "may", "june", "july", "august",
                                      "september", "october", "november", "december"], 1)}


def ref_date(apa: str, year: str) -> str:
    """Ngày ghi trong tài liệu (YYYYMMDD hoặc YYYY) để chọn bản lưu trữ gần nhất."""
    m = re.search(r"\((\d{4})[a-z]?,\s*([A-Za-z]+)\s*(\d{1,2})?", apa or "")
    if m and m.group(2).lower() in MONTHS:
        return f"{m.group(1)}{MONTHS[m.group(2).lower()]:02d}{int(m.group(3) or 15):02d}"
    m = re.search(r"\d{4}", year or "")
    return m.group(0) if m else ""


# ---------------------------------------------------------------------------
# Gọi mạng
# ---------------------------------------------------------------------------
class Resp:
    def __init__(self, url):
        self.url = url
        self.final_url = url
        self.status = None
        self.chain = []          # [(mã chuyển hướng, URL mới)]
        self.headers = {}
        self.body = b""
        self.error = None        # (loại, thông báo)
        self.attempts = 0

    @property
    def ok(self):
        return self.status is not None and 200 <= self.status < 300

    def json(self):
        try:
            return json.loads(self.body.decode("utf-8", "replace"))
        except ValueError:
            return None


class _Redirects(urllib.request.HTTPRedirectHandler):
    def __init__(self):
        super().__init__()
        self.chain = []

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        self.chain.append((code, newurl))
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def classify_error(exc):
    """(loại, thông báo tiếng Việt) cho lỗi mạng."""
    reason = getattr(exc, "reason", exc)
    text = f"{exc} {reason}"
    if "Tunnel connection failed" in text or "ProxyError" in text:
        code = re.search(r"Tunnel connection failed:\s*(\d{3}[^'\"]*)", text)
        return "blocked", f"Mạng nơi chạy script chặn request (proxy trả {code.group(1).strip() if code else 'lỗi'})"
    if isinstance(reason, socket.gaierror) or "Name or service not known" in text or "nodename nor servname" in text \
            or "getaddrinfo failed" in text:
        return "dns", "Không phân giải được tên miền"
    if isinstance(reason, ConnectionRefusedError) or "Connection refused" in text:
        return "refused", "Máy chủ từ chối kết nối"
    if isinstance(reason, (socket.timeout, TimeoutError)) or "timed out" in text:
        return "timeout", "Quá thời gian chờ"
    if isinstance(reason, (ssl.SSLError, ssl.CertificateError)) or "CERTIFICATE_VERIFY_FAILED" in text or "SSL" in text:
        return "ssl", "Lỗi SSL/chứng chỉ"
    if isinstance(reason, OSError) and getattr(reason, "errno", None) in (errno.ENETUNREACH, errno.EHOSTUNREACH):
        return "network", "Không tới được máy chủ (mạng không thông)"
    return "network", f"Lỗi mạng: {short(str(reason), 80)}"


def _decompress(body, enc):
    try:
        if enc == "gzip":
            return gzip.decompress(body)
        if enc == "deflate":
            return zlib.decompress(body)
    except (OSError, zlib.error, EOFError):
        try:
            return zlib.decompressobj(16 + zlib.MAX_WBITS).decompress(body)
        except zlib.error:
            return body
    return body


class Fetcher:
    def __init__(self, timeout=15.0, gap=0.5, remap=None, log=None):
        self.timeout = timeout
        self.gap = gap
        self.remap = remap or {}       # {"host": "http://127.0.0.1:8000/host"} – chỉ dùng khi kiểm thử
        self.last = {}
        self.log = log or (lambda *_: None)
        self.ctx = ssl.create_default_context()
        if os.environ.get("SSL_CERT_FILE"):
            self.ctx.load_verify_locations(os.environ["SSL_CERT_FILE"])

    def _map(self, url):
        p = urllib.parse.urlsplit(url)
        base = self.remap.get((p.hostname or "").lower())
        return base + (p.path or "/") + (("?" + p.query) if p.query else "") if base else url

    def _unmap(self, url):
        for host, base in self.remap.items():
            if url.startswith(base):
                return "https://" + host + url[len(base):]
        return url

    def _throttle(self, url):
        host = (urllib.parse.urlsplit(url).hostname or "").lower()
        wait = self.gap - (time.monotonic() - self.last.get(host, -1e9))
        if wait > 0:
            time.sleep(wait)
        self.last[host] = time.monotonic()

    def get(self, url, *, api=False, max_bytes=None, retry=True):
        r = Resp(url)
        max_bytes = max_bytes or (API_BYTES if api else PAGE_BYTES)
        headers = {"User-Agent": API_UA, "Accept": "application/json"} if api else {
            "User-Agent": BROWSER_UA,
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,application/pdf;q=0.8,*/*;q=0.7",
            "Accept-Language": "en-US,en;q=0.9,vi;q=0.8", "Accept-Encoding": "gzip, deflate"}
        for attempt in (1, 2) if retry else (1,):
            r.attempts = attempt
            self._throttle(url)
            red = _Redirects()
            opener = urllib.request.build_opener(red, urllib.request.HTTPSHandler(context=self.ctx))
            req = urllib.request.Request(self._map(url), headers=headers)
            try:
                with opener.open(req, timeout=self.timeout) as resp:
                    r.status, r.final_url = resp.status, self._unmap(resp.geturl())
                    r.headers = {k.lower(): v for k, v in resp.headers.items()}
                    r.body = _decompress(resp.read(max_bytes), r.headers.get("content-encoding", ""))
                    r.chain, r.error = [(c, self._unmap(u)) for c, u in red.chain], None
                    return r
            except urllib.error.HTTPError as e:
                r.status, r.final_url = e.code, self._unmap(e.geturl() or req.full_url)
                r.headers = {k.lower(): v for k, v in (e.headers or {}).items()}
                try:
                    r.body = _decompress(e.read(max_bytes), r.headers.get("content-encoding", ""))
                except (OSError, http.client.HTTPException):
                    r.body = b""
                r.chain, r.error = [(c, self._unmap(u)) for c, u in red.chain], None
                e.close()
                if e.code >= 500 and attempt == 1 and retry:
                    time.sleep(1)
                    continue
                return r
            except (urllib.error.URLError, OSError, http.client.HTTPException, ValueError) as e:
                r.status, r.error = None, classify_error(e)
                if r.error[0] == "timeout" and attempt == 1 and retry:
                    continue
                return r
        return r


# ---------------------------------------------------------------------------
# Đọc trang
# ---------------------------------------------------------------------------
class _PageParser(html.parser.HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.title, self.h1, self.metas, self.text, self.refresh = "", "", {}, [], ""
        self._in, self._skip, self._len = None, 0, 0

    def handle_starttag(self, tag, attrs):
        a = {k.lower(): (v or "") for k, v in attrs}
        if tag in ("script", "style", "noscript", "svg"):
            self._skip += 1
        elif tag == "title" and not self.title:
            self._in = "title"
        elif tag == "h1" and not self.h1:
            self._in = "h1"
        elif tag == "meta":
            key = (a.get("property") or a.get("name") or "").lower()
            if key in ("og:title", "twitter:title", "citation_title", "dc.title", "dcterms.title"):
                self.metas.setdefault(key, a.get("content", "").strip())
            if a.get("http-equiv", "").lower() == "refresh":
                m = re.search(r"url\s*=\s*['\"]?([^'\"]+)", a.get("content", ""), re.I)
                self.refresh = m.group(1).strip() if m else ""

    def handle_endtag(self, tag):
        if tag in ("script", "style", "noscript", "svg") and self._skip:
            self._skip -= 1
        elif tag in ("title", "h1") and self._in == tag:
            self._in = None

    def handle_data(self, data):
        if self._skip:
            return
        if self._in == "title":
            self.title += data
        elif self._in == "h1":
            self.h1 += data
        if self._len < 6000 and data.strip():
            self.text.append(data.strip())
            self._len += len(data)


def decode_body(r: Resp) -> str:
    m = re.search(r"charset=([\w-]+)", r.headers.get("content-type", ""), re.I) or \
        re.search(rb"<meta[^>]+charset=['\"]?([\w-]+)", r.body[:4096], re.I)
    enc = m.group(1) if m else "utf-8"
    enc = enc.decode() if isinstance(enc, bytes) else enc
    try:
        return r.body.decode(enc, "replace")
    except LookupError:
        return r.body.decode("utf-8", "replace")


def parse_page(r: Resp) -> dict:
    p = _PageParser()
    try:
        p.feed(decode_body(r))
    except Exception:  # HTML hỏng: lấy được gì thì lấy
        pass
    titles = [t for t in [p.metas.get("citation_title"), p.metas.get("og:title"), p.metas.get("dc.title"),
                          p.metas.get("dcterms.title"), p.metas.get("twitter:title"), p.title, p.h1] if t]
    return {"title": re.sub(r"\s+", " ", html.unescape(p.title)).strip(), "h1": re.sub(r"\s+", " ", p.h1).strip(),
            "titles": [re.sub(r"\s+", " ", t).strip() for t in titles], "text": " ".join(p.text)[:6000],
            "refresh": p.refresh}


def pdf_title(body: bytes) -> str:
    t = body.decode("latin-1", "replace")
    m = re.search(r"<dc:title>.*?<rdf:li[^>]*>(.*?)</rdf:li>", t, re.S) or re.search(r"/Title\s*\((.{3,300}?)\)", t, re.S)
    return html.unescape(m.group(1)).strip() if m else ""


NOT_FOUND = ["page not found", "not found", "404", "doesn t exist", "does not exist", "no longer available",
             "cannot be found", "can t be found", "could not be found", "khong tim thay", "khong ton tai",
             "trang ban tim", "error 404", "nothing found", "page unavailable", "trang khong ton tai"]
NOT_FOUND_TEXT = ["page not found", "404 not found", "page doesn t exist", "page does not exist", "the page you requested",
                  "khong tim thay trang", "trang khong ton tai", "trang ban tim khong"]
LOGIN_TEXT = ["sign in to continue", "log in to continue", "please log in", "please sign in", "subscribe to continue",
              "subscribe to read", "subscribers only", "purchase this article", "buy this article", "access denied",
              "you do not have access", "institutional login", "dang nhap de", "vui long dang nhap"]
LOGIN_URL = re.compile(r"(?:^|[/.?&=_-])(?:login|log-in|logon|signin|sign-in|sign_in|shibboleth)(?:[/.?&=_-]|$)|/(?:sso|idp|cas|auth)/", re.I)
SEARCH_URL = re.compile(r"/search(?:[/?#]|$)|[?&](?:q|s|query|search|keyword|keywords)=", re.I)


def soft404_redirect(orig: str, final: str, chain) -> bool:
    if not chain or same_page(orig, final):
        return False
    po, pf = urllib.parse.urlsplit(orig), urllib.parse.urlsplit(final)
    deep = po.path.strip("/") not in ("", "index.html", "index.php")
    home = pf.path.strip("/") == "" and not pf.query or re.search(r"/(?:index|home|default)\.(?:s?html?|php|aspx?)$", pf.path, re.I)
    return deep and (bool(home) or (bool(SEARCH_URL.search(final)) and not SEARCH_URL.search(orig)))


def says_not_found(page: dict) -> bool:
    heads = " | ".join(norm(t) for t in [page["title"], page["h1"]] if t)
    if any(re.search(rf"(?:^|\s){re.escape(k)}(?:\s|$)", heads) for k in NOT_FOUND):
        return True
    body = norm(page["text"][:2500])
    return any(k in body for k in NOT_FOUND_TEXT)


def ref_title_of(ref: dict) -> str:
    t = (ref.get("title") or "").strip()
    if len(t) >= 8:
        return t
    m = re.search(r"\(\d{4}[^)]*\)\.?\s*(.+?)[.?!](?:\s|$)", ref.get("apa", ""))
    return m.group(1) if m else ref.get("apa", "")


def after_year(ref: dict) -> str:
    m = re.search(r"\(\s*(?:\d{4}[a-z]?|n\.\s?d\.)[^)]*\)\.?\s*(.*)$", ref.get("apa", "") or "", re.S)
    return m.group(1) if m else ""


def match(ref: dict, found_title: str) -> float:
    """Độ khớp giữa tài liệu và một tiêu đề tìm thấy. Ngoài tiêu đề đã tách, so thêm với đúng chừng ấy từ
    ngay sau (Năm) trong mục APA – tiêu đề có dấu ? hoặc : ở giữa thường bị tách thiếu."""
    variants = [ref_title_of(ref)]
    n, words = len(tokens(found_title)), after_year(ref).split()
    if n >= 4 and words:
        k0 = len(norm(found_title).split())
        variants += [" ".join(words[:k]) for k in (k0 - 1, k0, k0 + 1) if 0 < k <= len(words)]
    return max(title_score(v, found_title) for v in variants)


def check_page(F: Fetcher, url: str, ref: dict) -> dict:
    r = F.get(url)
    out = {"url": url, "kind": "url", "final_url": r.final_url, "redirects": r.chain, "code": "", "reason": "",
           "page_title": "", "suggest_update": "", "_err": r.error[0] if r.error else ""}
    if r.error:
        kind, msg = r.error
        out["status"] = {"blocked": KKT, "dns": HONG, "refused": HONG}.get(kind, XEMLAI)
        out["reason"] = msg + (" (đã thử lại 1 lần)" if kind == "timeout" else "")
        return out
    code = r.status
    out["code"] = f"HTTP {code}"
    page = parse_page(r) if b"<" in r.body[:2048] else {"title": "", "h1": "", "titles": [], "text": "", "refresh": ""}
    challenge = re.search(r"just a moment|attention required|captcha|are you a robot|verify you are human", norm(page["title"] + " " + page["text"][:800]))
    if code in (404, 410):
        out.update(status=HONG, reason="Trang không tồn tại" if code == 404 else "Trang đã bị gỡ vĩnh viễn")
        return out
    if code >= 400 or code < 200:
        why = {401: "Yêu cầu đăng nhập", 403: "Bị từ chối truy cập (thường do trang chặn truy cập tự động)",
               429: "Bị giới hạn số lần truy cập"}.get(code, "Lỗi máy chủ (đã thử lại 1 lần)" if code >= 500 else "Lỗi HTTP")
        if challenge:
            why = "Trang chặn truy cập tự động (Cloudflare/captcha) – mở bằng trình duyệt để xem"
        out.update(status=XEMLAI, reason=why)
        return out
    # 2xx
    ctype = r.headers.get("content-type", "").lower()
    if "pdf" in ctype or r.body[:5] == b"%PDF-":
        t = pdf_title(r.body)
        out["page_title"] = t
        if t and match(ref, t) >= TITLE_MATCH:
            out.update(status=SONG, reason="File PDF, tiêu đề khớp")
        else:
            out.update(status=XEMLAI, reason="File PDF mở được nhưng không đọc được tiêu đề để đối chiếu" if not t else f"File PDF có tiêu đề khác: «{short(t)}»")
        return _perm_redirect(out, url, r)
    if LOGIN_URL.search(urllib.parse.urlsplit(r.final_url).path + "?" + urllib.parse.urlsplit(r.final_url).query) and not same_page(url, r.final_url):
        out.update(status=XEMLAI, reason="Bị chuyển tới trang đăng nhập", page_title=page["title"])
        return out
    if soft404_redirect(url, r.final_url, r.chain) or (page["refresh"] and soft404_redirect(url, urllib.parse.urljoin(r.final_url, page["refresh"]), [(200, page["refresh"])])):
        out.update(status=HONG, reason="404 giả: bị chuyển về trang chủ hoặc trang tìm kiếm", page_title=page["title"])
        return out
    if says_not_found(page):
        out.update(status=HONG, reason=f"404 giả: trang ghi «{short(page['title'] or page['h1'], 80)}»", page_title=page["title"])
        return out
    if challenge:
        out.update(status=XEMLAI, reason="Trang chặn truy cập tự động (Cloudflare/captcha) – mở bằng trình duyệt để xem", page_title=page["title"])
        return out
    best, score = "", 0.0
    for t in page["titles"]:
        s = match(ref, t)
        if s > score:
            best, score = t, s
    out["page_title"] = best or page["title"]
    paywall = any(k in norm(page["text"]) for k in LOGIN_TEXT)
    if score >= TITLE_MATCH:
        out.update(status=SONG, reason=f"Trang đúng tài liệu (tiêu đề khớp {score:.0%})" + ("; có thể cần đăng nhập để đọc toàn văn" if paywall else ""))
        return _perm_redirect(out, url, r)
    if "html" not in ctype and not page["titles"]:
        out.update(status=XEMLAI, reason=f"Mở được ({ctype or 'không rõ kiểu tệp'}) nhưng không có tiêu đề để đối chiếu")
        return out
    if paywall:
        out.update(status=XEMLAI, reason="Trang yêu cầu đăng nhập hoặc trả phí")
        return out
    out.update(status=XEMLAI, reason=f"Trang sống nhưng tiêu đề không khớp tài liệu: «{short(best or page['title'] or '(không có tiêu đề)', 100)}»")
    return out


def _perm_redirect(out, url, r):
    if out["status"] == SONG and any(c in (301, 308) for c, _ in r.chain) and not same_page(url, r.final_url):
        po, pf = urllib.parse.urlsplit(url), urllib.parse.urlsplit(r.final_url)
        if (po.hostname or "").replace("www.", "") != (pf.hostname or "").replace("www.", "") or po.path.rstrip("/") != pf.path.rstrip("/"):
            out["suggest_update"] = r.final_url
            out["reason"] += " · đã chuyển hẳn (301/308) sang địa chỉ mới"
    return out


# ---------------------------------------------------------------------------
# DOI
# ---------------------------------------------------------------------------
def _year_of(d):
    for k in ("issued", "published-print", "published-online", "published"):
        dp = (d.get(k) or {}).get("date-parts") or []
        if dp and dp[0] and dp[0][0]:
            return str(dp[0][0])
    return ""


def crossref_meta(data):
    m = (data or {}).get("message") or {}
    return {"title": " ".join((m.get("title") or [""])[:1] + (m.get("subtitle") or [])[:1]).strip(), "year": _year_of(m),
            "container": (m.get("container-title") or [""])[0], "authors": [a.get("family") or a.get("name") or "" for a in m.get("author") or []]}


def datacite_meta(data):
    a = ((data or {}).get("data") or {}).get("attributes") or {}
    return {"title": ((a.get("titles") or [{}])[0] or {}).get("title", ""), "year": str(a.get("publicationYear") or ""),
            "container": a.get("publisher") if isinstance(a.get("publisher"), str) else (a.get("publisher") or {}).get("name", ""),
            "authors": [c.get("familyName") or c.get("name") or "" for c in a.get("creators") or []], "url": a.get("url", "")}


def check_doi(F: Fetcher, doi: str, ref: dict) -> dict:
    q = urllib.parse.quote(doi, safe="/")
    out = {"url": "https://doi.org/" + doi, "kind": "doi", "doi": doi, "final_url": "", "redirects": [], "code": "",
           "reason": "", "page_title": "", "suggest_update": "", "_err": ""}
    cr = F.get(f"{API['crossref']}/works/{q}", api=True)
    meta, src, dc = None, "", None
    if cr.ok and cr.json():
        meta, src = crossref_meta(cr.json()), "Crossref"
    else:
        dc = F.get(f"{API['datacite']}/dois/{q}", api=True)
        if dc.ok and dc.json():
            meta, src = datacite_meta(dc.json()), "DataCite"
    hd = F.get(f"{API['doi']}/api/handles/{q}", api=True)
    hj = hd.json() or {}
    if hd.ok and hj.get("responseCode") == 1:
        urls = [v.get("data", {}).get("value") for v in hj.get("values", []) if v.get("type") == "URL"]
        out["final_url"] = urls[0] if urls else ""
    registered = bool(meta) or (hd.ok and hj.get("responseCode") == 1)
    absent = cr.status == 404 and dc is not None and dc.status == 404 and (hd.status == 404 or hj.get("responseCode") == 100)
    blocked = [n for n, x in (("Crossref", cr), ("DataCite", dc), ("doi.org", hd)) if x is not None and x.error]
    if registered and meta:
        s = match(ref, meta["title"])
        out["page_title"], out["code"] = meta["title"], f"DOI ({src})"
        if s >= TITLE_MATCH:
            yr = re.search(r"\d{4}", ref.get("year") or "")
            note = f"; năm trên {src} là {meta['year']}" if yr and meta["year"] and abs(int(meta["year"]) - int(yr.group(0))) > 1 else ""
            out.update(status=SONG, reason=f"DOI hợp lệ, tiêu đề khớp ({src}){note}" + (" · doi.org chuyển tới " + out["final_url"] if out["final_url"] else ""))
        else:
            out.update(status=XEMLAI, reason=f"DOI tồn tại nhưng thuộc tài liệu khác: «{short(meta['title'], 110)}» ({src})")
    elif registered:
        out.update(status=XEMLAI, code="DOI (doi.org)", reason="DOI đã đăng ký trên doi.org nhưng không lấy được thông tin để đối chiếu tiêu đề")
    elif absent:
        out.update(status=HONG, code="DOI 404", reason="DOI không tồn tại: Crossref, DataCite và doi.org đều không có")
    else:
        part = "Crossref không có DOI này; " if cr.status == 404 else ""
        out.update(status=KKT, reason=f"{part}chưa kiểm tra được {', '.join(blocked) or 'đủ các dịch vụ DOI'} (mạng nơi chạy script chặn)")
        out["_err"] = "blocked"
    return out


# ---------------------------------------------------------------------------
# Nguồn thay thế
# ---------------------------------------------------------------------------
def apa_with(apa: str, old_url: str, new_url: str) -> str:
    """Mục APA mới: thay link cũ bằng link mới; link ẩn (không có trong chữ) thì thêm vào cuối."""
    d = doi_of(old_url)
    variants = [old_url, re.sub(r"^https?://", "", old_url)] + ([f"https://doi.org/{d}", f"http://doi.org/{d}", f"https://dx.doi.org/{d}",
                                                                   f"http://dx.doi.org/{d}", f"doi:{d}", f"doi: {d}", d] if d else [])
    for v in sorted(set(variants), key=len, reverse=True):
        if v and v in apa:
            return apa.replace(v, new_url, 1)
    base = apa.rstrip()
    return (base if base.endswith(".") else base + ".") + " " + new_url


def verify_url(F: Fetcher, url: str, ref: dict):
    """Mở link đề xuất: chỉ nhận khi mở được (2xx), không phải 404 giả và tiêu đề khớp."""
    r = check_page(F, url, ref)
    return r["status"] == SONG, r


def wayback(F: Fetcher, url: str, ref: dict):
    ts = ref_date(ref.get("apa", ""), ref.get("year", ""))
    av = F.get(f"{API['wayback_available']}?url={urllib.parse.quote(url, safe='')}" + (f"&timestamp={ts}" if ts else ""), api=True)
    if av.error:
        return None, f"Wayback: {av.error[1]}"
    cands = []
    c = ((av.json() or {}).get("archived_snapshots") or {}).get("closest") or {}
    if c.get("available") and str(c.get("status")) == "200" and c.get("timestamp"):
        cands.append(c["timestamp"])
    if not cands:
        cdx = F.get(f"{API['wayback_cdx']}?url={urllib.parse.quote(url, safe='')}&output=json&filter=statuscode:200&limit=3"
                    + (f"&closest={ts}&sort=closest" if ts else ""), api=True)
        rows = cdx.json() if cdx.ok else None
        if isinstance(rows, list):
            cands += [row[1] for row in rows[1:] if len(row) > 2]
    for t in cands[:3]:
        snap = f"{API['wayback_web']}/{t}/{url}"
        ok, chk = verify_url(F, f"{API['wayback_web']}/{t}id_/{url}", ref)
        if ok:
            day = f"{t[6:8]}/{t[4:6]}/{t[:4]}" if len(t) >= 8 else t
            return {"kind": "wayback", "url": snap.replace("http://", "https://", 1), "title": chk["page_title"],
                    "note": f"Bản lưu trữ Wayback Machine chụp ngày {day} (gần ngày ghi trong tài liệu nhất); APA 7 cho phép dẫn URL bản lưu trữ"}, ""
    return None, "Wayback: không có bản lưu trữ khớp tiêu đề" if cands else "Wayback: không có bản lưu trữ"


ARTICLE_RE = re.compile(r",\s*\d+\s*(?:\([^)]*\))?\s*,\s*(?:[A-Za-z]?\d+)\s*[–-]")


def find_doi(F: Fetcher, ref: dict):
    title, year = ref_title_of(ref), re.search(r"\d{4}", ref.get("year") or "")
    year = year.group(0) if year else ""
    fa = norm(ref.get("first_author") or "")
    cands = []
    cr = F.get(f"{API['crossref']}/works?query.bibliographic={urllib.parse.quote(' '.join(x for x in (title, ref.get('first_author', ''), year) if x))}"
               f"&rows=5&select=DOI,title,issued,author,container-title", api=True)
    for it in ((cr.json() or {}).get("message") or {}).get("items") or [] if cr.ok else []:
        cands.append(("Crossref", it.get("DOI", ""), (it.get("title") or [""])[0], _year_of(it), [a.get("family") or "" for a in it.get("author") or []]))
    oa = F.get(f"{API['openalex']}/works?search={urllib.parse.quote(title)}&per-page=5", api=True)
    for it in (oa.json() or {}).get("results") or [] if oa.ok else []:
        cands.append(("OpenAlex", doi_of(it.get("doi") or ""), it.get("title") or it.get("display_name") or "", str(it.get("publication_year") or ""),
                      [(((a.get("author") or {}).get("display_name") or "").split() or [""])[-1] for a in it.get("authorships") or []]))
    for src, doi, t, y, authors in cands:
        k = len(norm(t).split())
        tries = [title] + ([" ".join(after_year(ref).split()[:j]) for j in (k - 1, k, k + 1) if j > 0] if len(tokens(t)) >= 4 else [])
        if not doi or max(difflib.SequenceMatcher(None, norm(bare_title(v)), norm(t)).ratio() for v in tries) < 0.9:
            continue
        if year and y and abs(int(y) - int(year)) > 1:
            continue
        if fa and authors and not any(norm(a) and (norm(a) in fa or fa in norm(a)) for a in authors):
            continue
        if src == "OpenAlex":   # DOI lấy từ OpenAlex: xác nhận đã đăng ký
            hd = F.get(f"{API['doi']}/api/handles/{urllib.parse.quote(doi, safe='/')}", api=True)
            if not (hd.ok and (hd.json() or {}).get("responseCode") == 1):
                continue
        return {"kind": "doi", "url": f"https://doi.org/{doi}", "title": t, "note": f"DOI của đúng bài này (tìm qua {src}: tiêu đề, năm và tác giả khớp)"}, ""
    blocked = [n for n, x in (("Crossref", cr), ("OpenAlex", oa)) if x.error]
    return None, f"DOI: chưa tra được qua {', '.join(blocked)}" if blocked else "DOI: không tìm thấy bài khớp"


def search_hint(ref: dict) -> str:
    t = ref_title_of(ref)
    who = ref.get("first_author") or ""
    return f"\"{short(t, 90)}\" {who} {ref.get('year', '')}".strip()


# ---------------------------------------------------------------------------
# Chạy
# ---------------------------------------------------------------------------
def load_manual(path):
    if not path:
        return {}
    with open(path, encoding="utf-8") as fh:
        data = json.load(fh)
    out = {}
    for m in data if isinstance(data, list) else data.get("replacements", []):
        out.setdefault((int(m["no"]), url_key(m["url"])), []).append(m)
    return out


def check_all(links_doc: dict, F: Fetcher, manual=None, alternatives=True, say=print) -> dict:
    manual = manual or {}
    refs = links_doc.get("references") or []
    total = sum(len(r.get("links") or []) for r in refs)
    report = {"tool": "check_links.py", "version": VERSION, "generated": _dt.datetime.now().strftime("%d/%m/%Y %H:%M"),
              "source_file": links_doc.get("file", ""), "references": []}
    i = 0
    for ref in refs:
        item = {"no": ref.get("no"), "apa": ref.get("apa", ""), "title": ref.get("title", ""), "location": ref.get("location", ""),
                "cited_at": ref.get("cited_at") or [], "links": []}
        for ln in ref.get("links") or []:
            i += 1
            url = clean_url(ln.get("url", ""))
            doi = ln.get("doi") or doi_of(url)
            res = check_doi(F, doi, ref) if doi else check_page(F, url, ref)
            res["from"] = ln.get("from", "")
            say(f"  [{i}/{total}] {res['status']:<20} {short(url, 70)}  {short(res['reason'], 60)}")
            item["links"].append(res)
        report["references"].append(item)
    _environment_pass(report, say)
    if alternatives:
        for item, ref in zip(report["references"], refs):
            for res in item["links"]:
                if res["status"] in (HONG, XEMLAI):
                    _alternatives(F, res, ref, manual, say)
    for item in report["references"]:
        for res in item["links"]:
            res.pop("_err", None)
    report["summary"] = {s: sum(1 for it in report["references"] for x in it["links"] if x["status"] == s) for s in STATUSES}
    return report


def _environment_pass(report, say):
    """Nếu không trang nào trả lời được (mạng nơi chạy có vấn đề) thì lỗi mạng không được tính là 'Hỏng'."""
    pages = [x for it in report["references"] for x in it["links"] if x["kind"] == "url"]
    hosts = {}
    for x in pages:
        h = (urllib.parse.urlsplit(x["url"]).hostname or "").lower()
        hosts.setdefault(h, []).append(x)
    answered = [h for h, xs in hosts.items() if any(not x["_err"] for x in xs)]
    netfail = {"dns", "refused", "network", "timeout", "blocked"}
    if len(hosts) >= 2 and not answered:
        for x in pages:
            if x["_err"] in netfail:
                x.update(status=KKT, reason=f"Không trang nào trả lời được – mạng nơi chạy script có vấn đề ({x['reason']})")
    allx = [x for it in report["references"] for x in it["links"]]
    kkt = sum(1 for x in allx if x["status"] == KKT)
    report["environment"] = {"links": len(allx), "not_checked": kkt,
                             "blocked_hosts": sorted({(urllib.parse.urlsplit(x['url']).hostname or '') for x in allx if x['status'] == KKT})}
    if allx and kkt / len(allx) >= 0.5:
        report["environment"]["note"] = (f"{kkt}/{len(allx)} link không kiểm tra được vì mạng nơi chạy script chặn. "
                                         "Hãy chạy lại check_links.py trên máy có mạng thông thường.")
    elif kkt:
        report["environment"]["note"] = f"{kkt} link không kiểm tra được vì mạng nơi chạy script chặn."


def _alternatives(F, res, ref, manual, say):
    """Nguồn thay thế theo thứ tự: cùng tài liệu ở địa chỉ mới > Wayback > DOI > nguồn khác."""
    tried = []
    man = manual.get((int(ref.get("no") or 0), url_key(res["url"])), [])
    for kind in ("same",):
        for m in [x for x in man if x.get("kind") == kind]:
            rep = _manual(F, m, ref)
            if rep:
                res["replacement"] = rep
                return
    if res["kind"] == "url":
        rep, why = wayback(F, res["url"], ref)
        if rep:
            rep["apa"] = apa_with(ref.get("apa", ""), res["url"], rep["url"])
            res["replacement"] = rep
            say(f"      -> Wayback: {rep['url']}")
            return
        tried.append(why)
    if ARTICLE_RE.search(ref.get("apa", "")) or res["kind"] == "doi":
        rep, why = find_doi(F, ref)
        if rep and not same_page(rep["url"], res["url"]):
            rep["apa"] = apa_with(ref.get("apa", ""), res["url"], rep["url"])
            res["replacement"] = rep
            say(f"      -> DOI: {rep['url']}")
            return
        tried.append(why if not rep else "DOI tìm được trùng DOI đang dùng")
    for m in [x for x in man if x.get("kind") == "other"]:
        rep = _manual(F, m, ref)
        if rep:
            res["replacement"] = rep
            return
    res["replacement"] = {"kind": "none", "url": "", "title": "", "apa": "",
                          "note": "Chưa tìm được – cần tìm tay" + (f" ({'; '.join(t for t in tried if t)})" if any(tried) else "")}
    res["search_hint"] = search_hint(ref)


def _manual(F, m, ref):
    """Nguồn thay thế tìm bằng tay: mở lại để kiểm tra; nếu mạng ở đây chặn thì chỉ nhận khi đã ghi rõ đã kiểm tra ở đâu."""
    url = m.get("replacement_url", "")
    if not url:
        return None
    ok, chk = verify_url(F, url, {**ref, "title": m.get("title") or ref.get("title", "")})
    if not ok and chk["status"] != KKT:
        return None
    if not ok and not m.get("checked_by"):
        return None
    note = m.get("note") or ("Cùng tài liệu ở địa chỉ mới" if m.get("kind") == "same" else "")
    if m.get("kind") == "other":
        note = "Nguồn khác – phải sửa cả trích dẫn trong bài. " + note
    if not ok:
        note += f" (đã mở và đối chiếu tiêu đề: {m['checked_by']})"
    return {"kind": m.get("kind", "same"), "url": url, "title": chk.get("page_title") or m.get("title", ""), "note": note.strip(),
            "apa": m.get("apa") or apa_with(ref.get("apa", ""), m.get("url", ""), url)}


# ---------------------------------------------------------------------------
# Excel
# ---------------------------------------------------------------------------
def write_xlsx(report: dict, path: str) -> str:
    try:
        import openpyxl
        from openpyxl.styles import Alignment, Font, PatternFill
        from openpyxl.utils import get_column_letter
    except ImportError:
        print("(Không có openpyxl nên bỏ qua link_report.xlsx – cài bằng: pip install openpyxl)")
        return ""
    fills = {HONG: "FFC7CE", XEMLAI: "FFD8A8", KKT: "E5E7EB"}
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Link"
    heads = ["STT", "Tài liệu", "Link", "Trạng thái", "Mã HTTP / lý do", "Nguồn thay thế", "Mục APA mới", "Chỗ trong bài trích tài liệu này"]
    ws.append(heads)
    for it in report["references"]:
        where = "; ".join(dict.fromkeys(c.get("location", "") for c in it.get("cited_at") or []))
        for x in it["links"]:
            rp = x.get("replacement") or {}
            reason = " – ".join(v for v in (x.get("code"), x.get("reason")) if v) + (f" · Nên cập nhật sang: {x['suggest_update']}" if x.get("suggest_update") else "")
            alt = (rp.get("url", "") + (" – " + rp["note"] if rp.get("note") else "")) if rp else ""
            if rp and rp.get("kind") == "none" and x.get("search_hint"):
                alt += f" (từ khoá: {x['search_hint']})"
            ws.append([it["no"], it["apa"], x["url"], x["status"], reason, alt.strip(" –"), rp.get("apa", "") if rp else "", where])
            if x["status"] in fills:
                for c in ws[ws.max_row]:
                    c.fill = PatternFill("solid", start_color=fills[x["status"]], end_color=fills[x["status"]])
    ov = wb.create_sheet("Tổng quan")
    ov.append(["Hạng mục", "Số link"])
    for s in STATUSES:
        ov.append([s, report["summary"].get(s, 0)])
    ov.append(["Ghi chú", (report.get("environment") or {}).get("note", "")])
    for sh, widths in ((ws, [6, 60, 45, 16, 50, 55, 60, 30]), (ov, [28, 80])):
        for cell in sh[1]:
            cell.font = Font(bold=True)
            cell.fill = PatternFill("solid", start_color="D9E1F2", end_color="D9E1F2")
        for row in sh.iter_rows(min_row=2):
            for cell in row:
                cell.alignment = Alignment(wrap_text=True, vertical="top")
        for i, w in enumerate(widths, 1):
            sh.column_dimensions[get_column_letter(i)].width = w
        sh.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions
    wb.save(path)
    return path


def main(argv=None) -> int:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass
    ap = argparse.ArgumentParser(description="Kiểm tra link trong danh mục tài liệu tham khảo (đọc links.json từ trang kiểm tra trích dẫn v3)")
    ap.add_argument("links", nargs="?", default="links.json", help="links.json tải từ trang web (mặc định: links.json)")
    ap.add_argument("-o", "--output", default="link_report.json", help="file kết quả JSON (mặc định: link_report.json)")
    ap.add_argument("--xlsx", default=None, help="file Excel (mặc định: cùng tên với file JSON, đuôi .xlsx)")
    ap.add_argument("--manual", help="JSON các nguồn thay thế đã tìm bằng tay (kind: same | other)")
    ap.add_argument("--timeout", type=float, default=15.0, help="thời gian chờ mỗi request, giây (mặc định 15)")
    ap.add_argument("--no-alternatives", action="store_true", help="chỉ kiểm tra, không tìm nguồn thay thế")
    ap.add_argument("--remap", action="append", default=[], metavar="HOST=URL", help=argparse.SUPPRESS)  # chỉ dùng khi kiểm thử
    a = ap.parse_args(argv)
    if not os.path.isfile(a.links):
        print(f"LỖI: không thấy {a.links}. Trên trang kiểm tra trích dẫn v3, bấm “Tải danh sách link (.json)” trước.", file=sys.stderr)
        return 2
    with open(a.links, encoding="utf-8") as fh:
        doc = json.load(fh)
    remap = dict(x.split("=", 1) for x in a.remap)
    F = Fetcher(timeout=a.timeout, remap={k.lower(): v.rstrip("/") for k, v in remap.items()})
    n = sum(len(r.get("links") or []) for r in doc.get("references") or [])
    print(f"Kiểm tra {n} link của {len(doc.get('references') or [])} tài liệu trong {doc.get('file', a.links)} …")
    report = check_all(doc, F, load_manual(a.manual), alternatives=not a.no_alternatives)
    with open(a.output, "w", encoding="utf-8") as fh:
        json.dump(report, fh, ensure_ascii=False, indent=1)
    xlsx = write_xlsx(report, a.xlsx or os.path.splitext(a.output)[0] + ".xlsx")
    s = report["summary"]
    print(f"\nSống: {s[SONG]} · Hỏng: {s[HONG]} · Cần xem lại: {s[XEMLAI]} · Không kiểm tra được: {s[KKT]}")
    print(f"Đã ghi {a.output}" + (f" và {xlsx}" if xlsx else "") + ". Nạp link_report.json vào trang bằng nút “Nạp kết quả kiểm tra link (.json)”.")
    env = report.get("environment") or {}
    if env.get("links") and env.get("not_checked", 0) / env["links"] >= 0.5:
        print("\nCẢNH BÁO: " + env["note"])
        print("Các tên miền bị chặn: " + ", ".join(env.get("blocked_hosts") or []))
        return 3
    return 0


if __name__ == "__main__":
    sys.exit(main())
