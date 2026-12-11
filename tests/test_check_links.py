#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Kiểm thử check_links.py trên "internet giả" (tests/fake_web.py).  Chạy: python -m unittest discover tests"""
import json
import os
import socket
import socketserver
import sys
import tempfile
import threading
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.path.insert(0, HERE)

import check_links as cl  # noqa: E402
import fake_web  # noqa: E402

LINKS_JSON = os.path.join(HERE, "sample_thesis_links_links.json")


def ref(no, apa, title, links, year="2020", first="X"):
    return {"no": no, "apa": apa, "title": title, "year": year, "first_author": first, "location": f"Trang {no}",
            "links": [{"url": u, "kind": "doi" if cl.doi_of(u) else "url", "doi": cl.doi_of(u), "from": "text"} for u in links],
            "cited_at": [{"location": "Trang 6 (số in 4)", "sentence": "…"}]}


class FakeWebCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv, cls.world, cls.remap = fake_web.serve()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()

    def fetcher(self, timeout=5, gap=0.0):
        return cl.Fetcher(timeout=timeout, gap=gap, remap=self.remap)

    def page(self, url, title, timeout=5):
        return cl.check_page(self.fetcher(timeout), url, {"title": title, "apa": "", "year": "2020"})


class TestPages(FakeWebCase):
    def test_live_and_permanent_redirect(self):
        r = self.page("https://www.example.org/publications/viet-nam-private-sector-led-growth", "Viet Nam: Fostering private sector-led growth")
        self.assertEqual(r["status"], cl.SONG)
        self.assertEqual(r["suggest_update"], "https://www.example.org/publications/2020/viet-nam-fostering-private-sector-led-growth")

    def test_broken(self):
        self.assertEqual(self.page("https://mpi.example.gov.vn/reports/fdi-2021", "Report on foreign direct investment in 2021")["status"], cl.HONG)
        self.assertEqual(self.page("https://test.example.org/gone", "x")["status"], cl.HONG)
        soft = self.page("https://news.example.com/vietnam-fdi-attraction-2022-key-figures", "Vietnam's FDI attraction in 2022: Key figures")
        self.assertEqual(soft["status"], cl.HONG)
        self.assertIn("404 giả", soft["reason"])
        self.assertEqual(self.page("https://test.example.org/notfound200", "Productivity in Vietnam")["status"], cl.HONG)
        self.assertEqual(self.page("https://test.example.org/search-redirect", "Productivity in Vietnam")["status"], cl.HONG)

    def test_review(self):
        for path, why in [("/ratelimit", "giới hạn"), ("/cloudflare", "Cloudflare"), ("/wrong-title", "không khớp"), ("/paywall", "trả phí")]:
            with self.subTest(path=path):
                r = self.page("https://test.example.org" + path, "Productivity spillovers in Vietnamese manufacturing")
                self.assertEqual(r["status"], cl.XEMLAI)
                self.assertIn(why, r["reason"])
        self.assertEqual(self.page("https://journal.example.com/article/S1049007819300123", "Productivity spillovers in Vietnam")["status"], cl.XEMLAI)
        login = self.page("https://data.example.org/dataset/fdi-provinces", "Provincial FDI dataset, 2010–2017")
        self.assertEqual(login["status"], cl.XEMLAI)
        self.assertIn("đăng nhập", login["reason"])

    def test_pdf_title(self):
        r = self.page("https://papers.example.net/working-papers/2020/fdi-and-wages-in-vietnamese-provinces-evidence-from-enterprise-census-data.pdf",
                      "FDI and wages in Vietnamese provinces")
        self.assertEqual(r["status"], cl.SONG)

    def test_retry_500_and_timeout(self):
        before = self.world.count.get(("test.example.org", "/err500"), 0)
        self.assertEqual(self.page("https://test.example.org/err500", "x")["status"], cl.XEMLAI)
        self.assertEqual(self.world.count[("test.example.org", "/err500")] - before, 2)   # thử lại 1 lần
        r = self.page("https://test.example.org/slow", "Slow page", timeout=1)
        self.assertEqual(r["status"], cl.XEMLAI)
        self.assertIn("Quá thời gian", r["reason"])

    def test_reads_at_most_64kb(self):
        r = self.fetcher().get("https://test.example.org/big")
        self.assertEqual(r.status, 200)
        self.assertLessEqual(len(r.body), 64 * 1024)

    def test_gap_between_calls_same_host(self):
        F = cl.Fetcher(timeout=5, gap=0.5, remap=self.remap)
        F.get("https://www.example.org/")
        F.get("https://www.example.org/")
        t = [h[0] for h in self.world.hits if h[1] == "www.example.org" and h[2] == "/"][-2:]
        self.assertGreaterEqual(t[1] - t[0], 0.45)

    def test_refused_and_dns(self):
        s = socket.socket()
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
        s.close()
        F = cl.Fetcher(timeout=3, gap=0)
        r = cl.check_page(F, f"http://127.0.0.1:{port}/x", {"title": "x"})
        self.assertEqual((r["status"], r["_err"]), (cl.HONG, "refused"))
        r = cl.check_page(F, "http://no-such-host.invalid/x", {"title": "x"})
        self.assertEqual(r["status"], cl.HONG)
        self.assertEqual(r["_err"], "dns")


class _Proxy403(socketserver.StreamRequestHandler):
    def handle(self):
        self.rfile.readline()
        while self.rfile.readline() not in (b"\r\n", b""):
            pass
        self.wfile.write(b"HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\n\r\n")


class TestEnvironmentBlocked(unittest.TestCase):
    def test_proxy_403_is_not_broken(self):
        srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), _Proxy403)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        old = {k: os.environ.get(k) for k in ("https_proxy", "HTTPS_PROXY")}
        os.environ["https_proxy"] = os.environ["HTTPS_PROXY"] = f"http://127.0.0.1:{srv.server_address[1]}"
        try:
            doc = {"references": [ref(1, "A. (2020). T. https://blocked-a.example.org/x", "T", ["https://blocked-a.example.org/x"]),
                                  ref(2, "B. (2020). U. https://blocked-b.example.org/y", "U", ["https://blocked-b.example.org/y"])]}
            rep = cl.check_all(doc, cl.Fetcher(timeout=5, gap=0), alternatives=False, say=lambda *_: None)
        finally:
            for k, v in old.items():
                os.environ.pop(k, None) if v is None else os.environ.__setitem__(k, v)
            srv.shutdown()
        self.assertEqual([x["status"] for it in rep["references"] for x in it["links"]], [cl.KKT, cl.KKT])
        self.assertIn("chạy lại check_links.py", rep["environment"]["note"])

    def test_all_hosts_unreachable_means_environment(self):
        ports = []
        for _ in range(2):
            s = socket.socket()
            s.bind(("127.0.0.1", 0))
            ports.append(s.getsockname()[1])
            s.close()
        doc = {"references": [ref(i + 1, f"A{i}. (2020). T.", "T", [f"http://127.0.0.{i + 1}:{p}/x"]) for i, p in enumerate(ports)]}
        rep = cl.check_all(doc, cl.Fetcher(timeout=3, gap=0), alternatives=False, say=lambda *_: None)
        self.assertEqual({x["status"] for it in rep["references"] for x in it["links"]}, {cl.KKT})


class TestDoiAndAlternatives(FakeWebCase):
    def test_doi(self):
        F = self.fetcher()
        ok = cl.check_doi(F, "10.1016/S0022-1996(97)00033-0", {"title": "How does foreign direct investment affect economic growth?", "year": "1998"})
        self.assertEqual(ok["status"], cl.SONG)
        wrong = cl.check_doi(F, "10.1257/aer.89.3.605", {"title": "Does foreign direct investment increase the productivity of domestic firms?", "year": "2004"})
        self.assertEqual(wrong["status"], cl.XEMLAI)
        self.assertIn("tài liệu khác", wrong["reason"])
        gone = cl.check_doi(F, "10.9999/fake.2022.001", {"title": "A fabricated study", "year": "2022"})
        self.assertEqual(gone["status"], cl.HONG)

    def test_report_on_link_fixture(self):
        """Toàn bộ quy trình trên links.json xuất từ trang v3 cho sample_thesis_links.pdf."""
        with open(LINKS_JSON, encoding="utf-8") as fh:
            doc = json.load(fh)
        manual = {(26, cl.url_key("https://news.example.com/vietnam-fdi-attraction-2022-key-figures")): [{
            "no": 26, "url": "https://news.example.com/vietnam-fdi-attraction-2022-key-figures", "kind": "same",
            "replacement_url": "https://news.example.com/news/2023/03/vietnam-fdi-attraction-2022"}]}
        rep = cl.check_all(doc, cl.Fetcher(timeout=5, gap=0, remap=self.remap), manual, say=lambda *_: None)
        by = {it["no"]: it["links"][0] for it in rep["references"] if it["links"]}
        expect = {1: cl.SONG, 2: cl.SONG, 3: cl.SONG, 4: cl.XEMLAI, 9: cl.XEMLAI, 14: cl.XEMLAI, 17: cl.HONG, 21: cl.HONG,
                  23: cl.SONG, 26: cl.HONG, 29: cl.SONG}
        self.assertEqual({k: v["status"] for k, v in by.items()}, expect)
        self.assertEqual(rep["summary"], {cl.SONG: 5, cl.HONG: 3, cl.XEMLAI: 3, cl.KKT: 0})
        self.assertTrue(by[1]["suggest_update"].endswith("/publications/2020/viet-nam-fostering-private-sector-led-growth"))
        self.assertEqual(by[29]["from"], "hyperlink")
        wb = by[17]["replacement"]   # 404 -> bản lưu trữ Wayback gần ngày tài liệu
        self.assertEqual(wb["kind"], "wayback")
        self.assertEqual(wb["url"], "https://web.archive.org/web/20220310101010/https://mpi.example.gov.vn/reports/fdi-2021")
        self.assertIn(wb["url"], wb["apa"])
        self.assertNotIn("https://mpi.example.gov.vn/reports/fdi-2021 ", wb["apa"])
        doi = by[14]["replacement"]  # 403 -> DOI của đúng bài
        self.assertEqual((doi["kind"], doi["url"]), ("doi", "https://doi.org/10.5555/mock.le.2019"))
        self.assertTrue(doi["apa"].endswith("https://doi.org/10.5555/mock.le.2019"))
        same = by[26]["replacement"]  # 404 giả -> cùng tài liệu ở địa chỉ mới (tìm tay, đã mở lại để kiểm tra)
        self.assertEqual((same["kind"], same["url"]), ("same", "https://news.example.com/news/2023/03/vietnam-fdi-attraction-2022"))
        none = by[21]["replacement"]  # DOI bịa: không có nguồn thay thế
        self.assertEqual(none["kind"], "none")
        self.assertIn("Chưa tìm được – cần tìm tay", none["note"])
        self.assertIn("A fabricated study", by[21]["search_hint"])
        with tempfile.TemporaryDirectory() as tmp:
            path = cl.write_xlsx(rep, os.path.join(tmp, "r.xlsx"))
            import openpyxl
            ws = openpyxl.load_workbook(path)["Link"]
            self.assertEqual([c.value for c in ws[1]][:7], ["STT", "Tài liệu", "Link", "Trạng thái", "Mã HTTP / lý do", "Nguồn thay thế", "Mục APA mới"])
            self.assertEqual(ws.freeze_panes, "A2")

    def test_never_invents_link(self):
        """Nguồn tìm tay không mở được hoặc tiêu đề không khớp thì bị loại."""
        r = {"no": 5, "apa": "Q. (2020). Productivity spillovers in Vietnamese manufacturing. https://test.example.org/gone", "title": "Productivity spillovers in Vietnamese manufacturing", "year": "2020"}
        F = self.fetcher()
        self.assertIsNone(cl._manual(F, {"replacement_url": "https://test.example.org/wrong-title", "kind": "same"}, r))
        self.assertIsNone(cl._manual(F, {"replacement_url": "https://test.example.org/gone", "kind": "other"}, r))


class TestApa(unittest.TestCase):
    def test_apa_with(self):
        self.assertEqual(cl.apa_with("A. (2020). T. https://x.org/a", "https://x.org/a", "https://web.archive.org/web/1/https://x.org/a"),
                         "A. (2020). T. https://web.archive.org/web/1/https://x.org/a")
        self.assertEqual(cl.apa_with("A. (2020). T. Repository.", "https://hidden.example/b", "https://hidden.example/b"),
                         "A. (2020). T. Repository. https://hidden.example/b")
        self.assertEqual(cl.apa_with("A. (2020). T. J, 1(2), 3–4. doi:10.1234/xyz", "https://doi.org/10.1234/xyz", "https://doi.org/10.5678/new"),
                         "A. (2020). T. J, 1(2), 3–4. https://doi.org/10.5678/new")

    def test_ref_date(self):
        self.assertEqual(cl.ref_date("Vietnam Briefing. (2023, March 15). X.", "2023"), "20230315")
        self.assertEqual(cl.ref_date("A. (2021). X.", "2021"), "2021")


if __name__ == "__main__":
    unittest.main()
