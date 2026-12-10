#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Tạo file khóa luận MẪU (sample_thesis.docx) có cài sẵn lỗi để thử check_citations.py.

Lỗi được cài sẵn
  Trích dẫn thiếu trong danh mục : UNCTAD (2023), Hoàng (2017), Phạm et al. (2021),
                                   Krugman (1991), Walker (2015)
  Tài liệu không được trích      : Krugman (1990), UNCTAD (2021), Walker (không năm), Zhang (2017)
  Cùng tác giả-năm chưa a/b       : Kim (2019) x2 (và trích dẫn "Kim (2019)" không rõ ràng)
  Sai thứ tự ABC                  : Aitken (đứng sau Borensztein), Mankiw (đứng trước Lee)
  Thiếu dấu chấm sau tác giả      : Smith, J., & Jones, K (2020)
  Thiếu dấu chấm sau (Năm)        : Tran, T. H., & Le, V. (2018) Labour ...
  Thiếu (Năm)                     : Walker, R. Globalization ...
  DOI dạng "doi:"                 : Aitken & Harrison (1999)
  Online: DOI không tồn tại       : Pham (2022) – 10.9999/fake.2022.001
  Online: DOI sai tiêu đề         : Javorcik (2004) mang DOI của bài Aitken & Harrison
  Online: không có DOI            : Hausmann et al. (2007) (Crossref tìm được)
Bẫy KHÔNG được nhận nhầm là trích dẫn
  (Table 2.1), (Figure 3), (2015–2020), January 2020, (January, 2020), (FDI),
  COVID-19 (2020), (p < 0.05), (N = 250), Table 2.1 (2020), dòng "References" trong mục lục.
Đặc biệt
  - Hymer (1976) chỉ được trích trong BẢNG -> kiểm tra việc đọc bảng.
  - (Keynes, 1936, as cited in Mankiw, 2016): Keynes là nguồn thứ cấp, không bắt buộc trong danh mục.
  - GSO (2021) phải khớp "General Statistics Office of Vietnam. (2021)" nhờ "(GSO)" trong bài.
  - Phụ lục sau danh mục không được đọc như tài liệu tham khảo.
"""
import os
import sys

from docx import Document
from docx.enum.text import WD_BREAK

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_PATH = os.path.join(HERE, "sample_thesis.docx")

BODY_CH1 = [
    "Foreign direct investment (FDI) is widely regarded as a channel of technology transfer "
    "(Borensztein et al., 1998; World Bank, 2022). In January 2020, the new Law on Investment took "
    "effect, and FDI inflows grew steadily over the period (2015–2020).",

    "Inflows were concentrated in manufacturing (Table 2.1) and in the northern provinces (Figure 3). "
    "The General Statistics Office of Vietnam (GSO) reports similar figures (GSO, 2021). "
    "Table 2.1 (2020) summarises the data; all coefficients are significant (p < 0.05) in a sample of "
    "firms (N = 250). The second survey wave ended in early 2020 (January, 2020), shortly before "
    "COVID-19 (2020) disrupted production.",

    "According to Nguyễn (2019), spillovers depend on absorptive capacity. Similarly, Smith and Jones "
    "(2020) find positive wage effects, whereas Aitken and Harrison (1999) report negative spillovers "
    "in Venezuela.",

    "OECD (2021) and UNCTAD (2023) highlight the role of global value chains, and Javorcik (2004) "
    "shows that backward linkages matter.",

    "Domestic firms benefit through labour mobility (Trần & Lê, 2018, p. 45), although the evidence "
    "is mixed (e.g., Lee, 2020a; Lee, 2020b; Hoàng, 2017).",

    "Phạm et al. (2021) argue that institutional quality moderates the effect. Earlier, Krugman (1991) "
    "emphasised increasing returns.",

    "Kim (2019) documents productivity gains among exporters, a finding consistent with "
    "Hausmann et al. (2007).",

    "Classical theory (Keynes, 1936, as cited in Mankiw, 2016) emphasises aggregate demand. "
    "Smith's (2020) model is extended by Walker (2015).",

    "Wage data come from Nguyễn Văn Thắng (2018). A recent working paper (Pham, 2022) reaches a "
    "similar conclusion, in line with the eclectic paradigm (Dunning & Lundan, 2008).",
]

REFERENCES = [
    "Borensztein, E., De Gregorio, J., & Lee, J.-W. (1998). How does foreign direct investment affect "
    "economic growth? Journal of International Economics, 45(1), 115–135. "
    "https://doi.org/10.1016/S0022-1996(97)00033-0",
    "Aitken, B. J., & Harrison, A. E. (1999). Do domestic firms benefit from direct foreign investment? "
    "Evidence from Venezuela. American Economic Review, 89(3), 605–618. doi:10.1257/aer.89.3.605",
    "Dunning, J. H., & Lundan, S. M. (2008). Multinational enterprises and the global economy "
    "(2nd ed.). Edward Elgar.",
    "General Statistics Office of Vietnam. (2021). Statistical yearbook of Vietnam 2020. "
    "Statistical Publishing House.",
    "Hausmann, R., Hwang, J., & Rodrik, D. (2007). What you export matters. Journal of Economic "
    "Growth, 12(1), 1–25.",
    "Hymer, S. H. (1976). The international operations of national firms: A study of direct foreign "
    "investment. MIT Press.",
    "Javorcik, B. S. (2004). Does foreign direct investment increase the productivity of domestic "
    "firms? In search of spillovers through backward linkages. American Economic Review, 94(3), "
    "605–627. https://doi.org/10.1257/aer.89.3.605",
    "Kim, S. (2019). Trade openness and firm productivity in East Asia. Asian Economic Journal, "
    "33(2), 101–120.",
    "Kim, S. (2019). Exporting and productivity: Evidence from Korean manufacturing. Journal of "
    "Asian Economics, 60, 45–58.",
    "Krugman, P. (1990). Rethinking international trade. MIT Press.",
    "Mankiw, N. G. (2016). Macroeconomics (9th ed.). Worth Publishers.",
    "Lee, K. (2020a). Global value chains and industrial upgrading. Seoul University Press.",
    "Lee, K. (2020b). Catch-up strategies in latecomer economies. Cambridge University Press.",
    "Nguyen, T. H. (2019). Absorptive capacity and FDI spillovers in Vietnam. Journal of Asian "
    "Business and Economic Studies, 26(2), 1–20.",
    "Nguyễn Văn Thắng. (2018). Giáo trình kinh tế lượng. NXB Đại học Kinh tế Quốc dân.",
    "OECD. (2021). OECD investment policy reviews: Viet Nam 2021. OECD Publishing.",
    "Pham, Q. (2022). A fabricated study of investment incentives. Journal of Imaginary Economics, "
    "1(1), 1–10. https://doi.org/10.9999/fake.2022.001",
    "Smith, J., & Jones, K (2020). Foreign ownership and wages. Labour Economics, 64, 101–115.",
    "Tran, T. H., & Le, V. (2018) Labour mobility and knowledge spillovers. Vietnam Economic Review, "
    "5(3), 33–50.",
    "UNCTAD. (2021). World investment report 2021: Investing in sustainable recovery. United Nations.",
    "Walker, R. Globalization and labor markets. Routledge.",
    "World Bank. (2022). World development report 2022: Finance for an equitable recovery. World Bank.",
    "Zhang, L. (2017). Special economic zones and regional development. China Economic Review, 45, 1–15.",
]


def build(path: str = DEFAULT_PATH) -> str:
    d = Document()
    d.add_heading("The impact of foreign direct investment on economic growth in Vietnam", level=0)

    # Mục lục giả: có dòng "References" để thử việc lấy tiêu đề CUỐI CÙNG
    d.add_paragraph("TABLE OF CONTENTS")
    for line in ["Chapter 1. Introduction\t1", "Chapter 2. Literature review\t5", "References\t20",
                 "References", "Appendix A. Survey questionnaire\t25"]:
        d.add_paragraph(line)
    d.add_paragraph().add_run().add_break(WD_BREAK.PAGE)

    d.add_heading("Chapter 1. Introduction", level=1)
    for para in BODY_CH1:
        d.add_paragraph(para)

    d.add_heading("Chapter 2. Literature review", level=1)
    d.add_paragraph("Table 2.1 summarises the main empirical studies reviewed in this chapter.")
    table = d.add_table(rows=4, cols=3)
    table.style = "Table Grid"
    cells = [
        ("Author (Year)", "Context", "Main finding"),
        ("Hymer (1976)", "Global", "Firm-specific advantages drive FDI"),
        ("Dunning & Lundan (2008)", "Global", "OLI paradigm (Figure 3)"),
        ("Mankiw (2016)", "United States", "Source: GSO (2021); see (Table 2.1)"),
    ]
    for r, row in enumerate(cells):
        for c, val in enumerate(row):
            table.cell(r, c).text = val

    d.add_heading("References", level=1)
    for ref in REFERENCES:
        d.add_paragraph(ref)

    d.add_heading("Appendix A. Survey questionnaire", level=1)
    d.add_paragraph("Q1. How many years has your firm operated in Vietnam?")
    d.add_paragraph("Items Q2–Q6 were adapted from Smith and Jones (2020).")

    d.save(path)
    return path


if __name__ == "__main__":
    out = build(sys.argv[1] if len(sys.argv) > 1 else DEFAULT_PATH)
    print(f"Đã tạo file mẫu: {out}")
