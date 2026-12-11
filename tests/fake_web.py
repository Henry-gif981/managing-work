# -*- coding: utf-8 -*-
"""
"Internet giả" để kiểm thử check_links.py mà không cần mạng: một máy chủ HTTP trên 127.0.0.1 trả lời
theo tên miền ở đầu đường dẫn (/www.example.org/…). check_links.py được chạy với --remap HOST=URL.
Tên miền example.org/.com/.net dành riêng cho ví dụ; các DOI 10.5555/… là DOI thử nghiệm.
Bản ghi Crossref của 2 DOI thật (Borensztein 1998, Aitken 1999) chép đúng tiêu đề thật.
"""
import json
import threading
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HOSTS = ["www.example.org", "data.example.org", "journal.example.com", "mpi.example.gov.vn", "papers.example.net",
         "news.example.com", "openknowledge.example.org", "test.example.org", "api.crossref.org", "api.datacite.org",
         "doi.org", "archive.org", "web.archive.org", "api.openalex.org"]
CROSSREF = {
    "10.1016/S0022-1996(97)00033-0": {"title": ["How does foreign direct investment affect economic growth?"], "issued": {"date-parts": [[1998, 6]]},
                                      "container-title": ["Journal of International Economics"], "author": [{"family": "Borensztein"}]},
    "10.1257/aer.89.3.605": {"title": ["Do Domestic Firms Benefit from Direct Foreign Investment? Evidence from Venezuela"],
                             "issued": {"date-parts": [[1999, 6]]}, "container-title": ["American Economic Review"], "author": [{"family": "Aitken"}]},
    "10.5555/mock.le.2019": {"title": ["Productivity spillovers in Vietnam"], "issued": {"date-parts": [[2019]]},
                             "container-title": ["Journal of Asian Economics"], "author": [{"family": "Le"}]},
}
PDF_BODY = (b"%PDF-1.7\n1 0 obj\n<< /Type /Metadata /Subtype /XML >>\nstream\n<x:xmpmeta><rdf:RDF><rdf:Description>"
            b"<dc:title><rdf:Alt><rdf:li xml:lang=\"x-default\">FDI and wages in Vietnamese provinces: evidence from enterprise census data"
            b"</rdf:li></rdf:Alt></dc:title></rdf:Description></rdf:RDF></x:xmpmeta>\nendstream\nendobj\n" + b"0" * 2000)


def page(title, body="<p>Nội dung.</p>", extra=""):
    return f"<!doctype html><html><head><meta charset='utf-8'><title>{title}</title>{extra}</head><body><h1>{title}</h1>{body}</body></html>"


class World:
    def __init__(self):
        self.hits = []            # (thời điểm, host, đường dẫn)
        self.lock = threading.Lock()
        self.count = {}

    def route(self, host, path, query):
        q = urllib.parse.parse_qs(query)
        P = lambda p: f"/{host}{p}"  # noqa: E731 – Location phải giữ tên miền ở đầu đường dẫn
        # --- trang trong khóa luận mẫu
        if host == "www.example.org":
            if path == "/publications/viet-nam-private-sector-led-growth":
                return 301, {"Location": P("/publications/2020/viet-nam-fostering-private-sector-led-growth")}, ""
            if path == "/publications/2020/viet-nam-fostering-private-sector-led-growth":
                return 200, {}, page("Viet Nam: Fostering Private Sector-Led Growth | Asian Development Bank")
            if path in ("/", ""):
                return 200, {}, page("Example Org – Home")
        if host == "data.example.org":
            if path == "/dataset/fdi-provinces":
                return 302, {"Location": P("/accounts/login?next=/dataset/fdi-provinces")}, ""
            if path == "/accounts/login":
                return 200, {}, page("Sign in", "<p>Please sign in to continue.</p>")
        if host == "journal.example.com" and path.startswith("/article/"):
            return 403, {}, page("Access denied")
        if host == "mpi.example.gov.vn":
            return 404, {}, page("404 Not Found")
        if host == "papers.example.net" and path.endswith(".pdf"):
            return 200, {"Content-Type": "application/pdf"}, PDF_BODY
        if host == "news.example.com":
            if path == "/vietnam-fdi-attraction-2022-key-figures":
                return 302, {"Location": P("/")}, ""
            if path == "/":
                return 200, {}, page("News Example – Business news from Vietnam")
            if path == "/news/2023/03/vietnam-fdi-attraction-2022":
                return 200, {}, page("Vietnam's FDI Attraction in 2022: Key Figures - News Example")
        if host == "openknowledge.example.org" and path == "/entities/publication/vietnam-economic-update-2023":
            return 200, {}, page("Vietnam Country Economic Update: Unlocking Growth", extra="<meta property='og:title' content='Vietnam Country Economic Update: Unlocking Growth'>")
        # --- các tình huống lẻ cho kiểm thử đơn vị
        if host == "test.example.org":
            if path == "/gone":
                return 410, {}, page("Gone")
            if path == "/notfound200":
                return 200, {}, page("Page not found – Test", "<p>Sorry, the page you requested does not exist.</p>")
            if path == "/err500":
                return 500, {}, page("Server error")
            if path == "/slow":
                time.sleep(2.5)
                return 200, {}, page("Slow page")
            if path == "/ratelimit":
                return 429, {}, page("Too many requests")
            if path == "/cloudflare":
                return 403, {}, page("Just a moment...", "<p>Checking your browser before accessing.</p>")
            if path == "/wrong-title":
                return 200, {}, page("Quarterly sales dashboard")
            if path == "/big":
                return 200, {}, page("Big page about FDI spillovers", "<p>" + "x" * 1_000_000 + "</p>")
            if path == "/search-redirect":
                return 302, {"Location": P("/search?q=fdi")}, ""
            if path == "/search":
                return 200, {}, page("Search results")
            if path == "/paywall":
                return 200, {}, page("Journal home", "<p>Purchase this article to read the full text.</p>")
        # --- API
        if host == "api.crossref.org":
            if path.startswith("/works/"):
                doi = urllib.parse.unquote(path[len("/works/"):])
                return (200, {"Content-Type": "application/json"}, json.dumps({"status": "ok", "message": CROSSREF[doi]})) if doi in CROSSREF \
                    else (404, {}, "Resource not found.")
            if path == "/works":
                qq = (q.get("query.bibliographic") or [""])[0].lower()
                items = [dict(CROSSREF[d], DOI=d) for d in CROSSREF if CROSSREF[d]["title"][0].lower() in qq]
                return 200, {"Content-Type": "application/json"}, json.dumps({"message": {"items": items}})
        if host == "api.datacite.org" and path.startswith("/dois/"):
            return 404, {"Content-Type": "application/json"}, json.dumps({"errors": [{"status": "404", "title": "The resource you are looking for doesn't exist."}]})
        if host == "doi.org" and path.startswith("/api/handles/"):
            doi = urllib.parse.unquote(path[len("/api/handles/"):])
            if doi in CROSSREF:
                return 200, {"Content-Type": "application/json"}, json.dumps({"responseCode": 1, "handle": doi, "values": [
                    {"index": 1, "type": "URL", "data": {"format": "string", "value": f"https://publisher.example.com/{doi}"}}]})
            return 404, {"Content-Type": "application/json"}, json.dumps({"responseCode": 100, "handle": doi})
        if host == "archive.org" and path == "/wayback/available":
            url = (q.get("url") or [""])[0]
            if "mpi.example.gov.vn/reports/fdi-2021" in url:
                return 200, {"Content-Type": "application/json"}, json.dumps({"url": url, "archived_snapshots": {"closest": {
                    "status": "200", "available": True, "url": f"http://web.archive.org/web/20220310101010/{url}", "timestamp": "20220310101010"}}})
            return 200, {"Content-Type": "application/json"}, json.dumps({"url": url, "archived_snapshots": {}})
        if host == "web.archive.org":
            if path == "/cdx/search/cdx":
                return 200, {"Content-Type": "application/json"}, "[]"
            if path.startswith("/web/20220310101010id_/") and "mpi.example.gov.vn" in path:
                return 200, {}, page("Report on Foreign Direct Investment in 2021 – Ministry of Planning and Investment")
        if host == "api.openalex.org" and path == "/works":
            return 200, {"Content-Type": "application/json"}, json.dumps({"results": []})
        return 404, {}, page("404 Not Found")


def serve(world=None):
    world = world or World()

    class H(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def do_GET(self):
            sp = urllib.parse.urlsplit(self.path)
            parts = sp.path.split("/", 2)
            host = parts[1] if len(parts) > 1 else ""
            path = urllib.parse.unquote("/" + (parts[2] if len(parts) > 2 else ""), errors="replace") if not host.startswith("web.archive.org") else "/" + (parts[2] if len(parts) > 2 else "")
            with world.lock:
                world.hits.append((time.monotonic(), host, path))
                world.count[(host, path)] = world.count.get((host, path), 0) + 1
            code, headers, body = world.route(host, path, sp.query)
            data = body if isinstance(body, bytes) else body.encode("utf-8")
            try:
                self.send_response(code)
                headers.setdefault("Content-Type", "text/html; charset=utf-8")
                for k, v in headers.items():
                    self.send_header(k, v)
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
            except (BrokenPipeError, ConnectionResetError):
                pass

    srv = ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}"
    remap = {h: f"{base}/{h}" for h in HOSTS}
    return srv, world, remap


if __name__ == "__main__":   # chạy tay: in --remap để dùng với check_links.py
    srv, _, remap = serve()
    print(" ".join(f"--remap {h}={u}" for h, u in remap.items()))
    try:
        threading.Event().wait()
    except KeyboardInterrupt:
        pass
