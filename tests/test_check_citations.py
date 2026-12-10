#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Kiểm thử check_citations.py trên file mẫu có cài sẵn lỗi.  Chạy:  python -m unittest discover tests"""
import hashlib
import os
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.path.insert(0, HERE)

import openpyxl  # noqa: E402

import check_citations as cc  # noqa: E402
import make_sample_docx  # noqa: E402


def found(text):
    return [(d["authors"], d["year"]) for d in cc.extract_citations(text)]


class TestExtraction(unittest.TestCase):
    def test_traps_are_not_citations(self):
        traps = ["(Table 2.1)", "(Figure 3)", "over the period (2015–2020).", "In January 2020, the law passed.",
                 "Foreign direct investment (FDI) grew.", "(January, 2020)", "COVID-19 (2020) hit",
                 "(p < 0.05)", "(N = 250)", "(USD, 2020)", "Table 2.1 (2020) shows", "(see Table 2.1)",
                 "the 1990s (Doi Moi)", "(H1)", "(Model 1, 2020)", "(2020)", "in (2019)"]
        for t in traps:
            with self.subTest(t=t):
                self.assertEqual(found(t), [])

    def test_parenthetical(self):
        self.assertEqual(found("(Author, 2020)"), [("Author", "2020")])
        self.assertEqual(found("(Author & Other, 2020, p. 5)"), [("Author & Other", "2020")])
        self.assertEqual(found("(Author et al., 2019)"), [("Author", "2019")])
        self.assertEqual(found("(e.g., A, 2020a; B, 2021)"), [("A", "2020a"), ("B", "2021")])
        self.assertEqual(found("(Smith, 2019a, b)"), [("Smith", "2019a"), ("Smith", "2019b")])
        self.assertEqual(found("(Smith, n.d.)"), [("Smith", "n.d.")])
        self.assertEqual(found("(Trần & Lê, 2018, p. 45)"), [("Trần & Lê", "2018")])
        # họ bắt đầu bằng "In/By/And/See/From/Also" không được bị cắt mất
        for name in ("Anderson", "Byrne", "Inoue", "Seeley", "Fromm", "Alsop"):
            self.assertEqual(found(f"({name}, 2020)"), [(name, "2020")])
        self.assertEqual(found("(e.g., Anderson, 2020; see Byrne & Lee, 2019)"),
                         [("Anderson", "2020"), ("Byrne & Lee", "2019")])
        self.assertEqual(found("(Ministry of Planning and Investment [MPI], 2020)"),
                         [("Ministry of Planning and Investment", "2020")])

    def test_narrative(self):
        self.assertEqual(found("Author (2020) shows"), [("Author", "2020")])
        self.assertEqual(found("Author et al. (2019) argue"), [("Author", "2019")])
        self.assertEqual(found("World Bank (2022) reports"), [("World Bank", "2022")])
        self.assertEqual(found("the World Bank (2022) reports"), [("World Bank", "2022")])
        self.assertEqual(found("OECD (2021) and UNCTAD (2023) note"), [("OECD", "2021"), ("UNCTAD", "2023")])
        self.assertEqual(found("Nguyễn Văn Thắng (2018) cho rằng"), [("Nguyễn Văn Thắng", "2018")])
        self.assertEqual(found("However, Smith (2020) finds"), [("Smith", "2020")])
        self.assertEqual(found("Similarly, Smith and Jones (2020) find"), [("Smith and Jones", "2020")])
        self.assertEqual(found("Smith's (2020) model"), [("Smith", "2020")])
        self.assertEqual(found("Le (2019) and Do (2020)"), [("Le", "2019"), ("Do", "2020")])

    def test_secondary_source(self):
        res = cc.extract_citations("(Keynes, 1936, as cited in Mankiw, 2016)")
        self.assertEqual([(d["authors"], d["secondary"]) for d in res], [("Keynes", True), ("Mankiw", False)])


class TestSampleThesis(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.docx = make_sample_docx.build(os.path.join(cls.tmp.name, "sample_thesis.docx"))
        with open(cls.docx, "rb") as fh:
            cls.hash_before = hashlib.sha256(fh.read()).hexdigest()
        cls.report = cc.analyze(cls.docx)

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def test_reference_section(self):
        r = self.report
        self.assertEqual(r.ref_heading.text.strip(), "References")
        self.assertEqual(len(r.refs), 23)  # phụ lục không bị đọc thành TLTK
        self.assertTrue(r.ref_end.text.startswith("Appendix A"))

    def test_missing_citations(self):
        got = {(cc.norm(c.authors.split()[0]), c.year) for c in self.report.missing}
        self.assertEqual(got, {("unctad", "2023"), ("hoang", "2017"), ("pham", "2021"),
                               ("krugman", "1991"), ("walker", "2015")})

    def test_no_trap_citations(self):
        bad = {"table", "figure", "january", "fdi", "covid", "n", "p"}
        for c in self.report.citations:
            self.assertNotIn(cc.norm(c.authors.split()[0]), bad, c.label)

    def test_unused_references(self):
        self.assertEqual({r.first_author for r in self.report.unused}, {"Krugman", "UNCTAD", "Walker", "Zhang"})

    def test_table_and_alias_and_secondary(self):
        refs = {r.first_author: r for r in self.report.refs}
        self.assertGreaterEqual(refs["Hymer"].cite_count, 1)  # chỉ được trích trong bảng
        self.assertGreaterEqual(refs["General Statistics Office of Vietnam"].cite_count, 1)  # GSO
        self.assertEqual(refs["Nguyen"].cite_count, 1)  # "Nguyễn (2019)" khớp "Nguyen, T. H. (2019)"
        sec = [c for c in self.report.citations if c.status == "secondary"]
        self.assertEqual([c.authors for c in sec], ["Keynes"])

    def test_same_author_year(self):
        kinds = {(d["kind"], cc.norm(d["author"])) for d in self.report.ab_rows}
        self.assertIn(("Chưa đánh a/b", "kim"), kinds)
        self.assertIn(("Trích dẫn không rõ ràng", "kim"), kinds)

    def test_format_and_order(self):
        refs = {r.first_author: r for r in self.report.refs}
        self.assertTrue(any("dấu chấm sau tên tác giả" in e for e in refs["Smith"].errors))
        self.assertTrue(any("dấu chấm sau (Năm)" in e for e in refs["Tran"].errors))
        self.assertTrue(any("Thiếu (Năm)" in e for e in refs["Walker"].errors))
        self.assertTrue(any("https://doi.org" in e for e in refs["Aitken"].errors))
        self.assertEqual({r.first_author for r in self.report.refs if r.abc_error}, {"Aitken", "Mankiw"})
        clean = [r for r in self.report.refs if r.first_author in ("Borensztein", "OECD", "World Bank",
                                                                   "Nguyễn Văn Thắng", "Hymer")]
        for r in clean:
            self.assertEqual(r.errors, [], r.text)

    def test_excel_output_and_original_untouched(self):
        out = os.path.join(self.tmp.name, "out.xlsx")
        cc.write_excel(self.report, out)
        wb = openpyxl.load_workbook(out)
        self.assertEqual(wb.sheetnames, ["Tổng quan", "Trích dẫn thiếu", "TLTK không dùng",
                                         "Trùng năm a-b", "Toàn bộ TLTK"])
        for ws in wb.worksheets:
            self.assertEqual(ws.freeze_panes, "A2")
            self.assertTrue(ws["A1"].font.b)
        ws = wb["Toàn bộ TLTK"]
        fills = {ws.cell(row=i, column=2).value.split(",")[0]: ws.cell(row=i, column=1).fill.start_color.rgb
                 for i in range(2, ws.max_row + 1)}
        self.assertTrue(fills["Zhang"].endswith("FFC7CE"))   # không được trích -> đỏ
        self.assertTrue(fills["Tran"].endswith("FFD8A8"))    # lỗi định dạng -> cam
        self.assertTrue(ws["B2"].alignment.wrap_text)
        miss = wb["Trích dẫn thiếu"]
        self.assertEqual(miss.max_row - 1, 5)
        with open(self.docx, "rb") as fh:
            self.assertEqual(hashlib.sha256(fh.read()).hexdigest(), self.hash_before)


class FakeCrossref:
    """Giả lập Crossref để thử logic online mà không cần mạng."""

    def work(self, doi):
        if doi.startswith("10.9999"):
            return 404, None
        if doi == "10.1016/S0022-1996(97)00033-0":
            return 200, {"message": {"title": ["How does foreign direct investment affect economic growth?"],
                                     "issued": {"date-parts": [[1998, 6]]}}}
        if doi == "10.1257/aer.89.3.605":
            return 200, {"message": {"title": ["Do Domestic Firms Benefit from Direct Foreign Investment? "
                                               "Evidence from Venezuela"], "issued": {"date-parts": [[1999]]}}}
        return None, None

    def search(self, query, rows=5):
        if query.startswith("Hausmann"):
            return 200, {"message": {"items": [{"DOI": "10.1007/s10887-006-9009-4",
                                                "title": ["What you export matters"],
                                                "issued": {"date-parts": [[2006, 12]]},
                                                "published-print": {"date-parts": [[2007, 3]]}}]}}
        if query.startswith("Zhang"):
            return None, None
        if query.startswith("Krugman"):  # tiêu đề trùng nhưng khác tác giả -> phải cảnh báo
            return 200, {"message": {"items": [{"DOI": "10.1/other", "title": ["Rethinking international trade"],
                                                "author": [{"family": "Someone"}],
                                                "issued": {"date-parts": [[1990]]}}]}}
        return 200, {"message": {"items": [{"DOI": "10.1/x", "title": ["Something unrelated"]}]}}


class TestOnlineLogic(unittest.TestCase):
    def test_online_results(self):
        with tempfile.TemporaryDirectory() as tmp:
            report = cc.analyze(make_sample_docx.build(os.path.join(tmp, "s.docx")))
        cc.check_online(report, FakeCrossref(), progress=False)
        refs = {r.first_author: r for r in report.refs}
        self.assertEqual(refs["Pham"].online_level, "error")
        self.assertIn("không tồn tại", refs["Pham"].online)
        self.assertEqual(refs["Borensztein"].online_level, "ok")
        self.assertEqual(refs["Aitken"].online_level, "ok")
        self.assertEqual(refs["Javorcik"].online_level, "warn")       # DOI của bài khác
        self.assertIn("KHÔNG khớp", refs["Javorcik"].online)
        self.assertIn("Tìm thấy", refs["Hausmann"].online)
        self.assertIn("10.1007/s10887-006-9009-4", refs["Hausmann"].online)
        self.assertIn("tác giả KHÔNG khớp", refs["Krugman"].online)
        self.assertEqual(refs["Krugman"].online_level, "warn")
        self.assertIn("Không tìm thấy – kiểm tra tay", refs["Mankiw"].online)
        self.assertEqual(refs["Zhang"].online, "Lỗi kết nối")
        self.assertEqual(report.online_stats["doi_404"], 1)


if __name__ == "__main__":
    unittest.main()
