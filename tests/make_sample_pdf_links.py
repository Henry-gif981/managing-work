#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Khóa luận MẪU có link trong danh mục (sample_thesis_links.pdf) để thử bản web v3 + check_links.py.

Giống sample_thesis.pdf, thêm 7 tài liệu có link (tên miền example.org/.com/.net – dành riêng cho
ví dụ, không phải trang thật) và một đoạn trích chúng:
  - URL trong chữ, URL dài bị xuống dòng, link ẩn sau chữ (chỉ có trong chú thích Link của PDF),
    DOI vừa có trong chữ vừa là link ẩn (phải bỏ trùng).
Máy chủ giả lập trong test_check_links.py trả lời cho các link này: sống, chuyển hẳn sang địa chỉ mới,
404, 404 giả, 403, trang đăng nhập, file PDF.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import make_sample_pdf  # noqa: E402
from make_sample_docx import REFERENCES  # noqa: E402

LINK_REFS = {
    0: "Asian Development Bank. (2020). Viet Nam: Fostering private sector-led growth. "
       "https://www.example.org/publications/viet-nam-private-sector-led-growth",
    "Dunning": "Do, T. (2018). Provincial FDI dataset, 2010–2017 [Data set]. https://data.example.org/dataset/fdi-provinces",
    "Lee, K. (2020a)": "Le, H. (2019). Productivity spillovers in Vietnam. Journal of Asian Economics, 61, 12–25. "
                       "https://journal.example.com/article/S1049007819300123",
    "Nguyen, T. H.": "Ministry of Planning and Investment. (2022). Report on foreign direct investment in 2021. "
                     "https://mpi.example.gov.vn/reports/fdi-2021",
    "Tran, T. H.": "Tran, M. (2020). FDI and wages in Vietnamese provinces [Working paper]. "
                   "https://papers.example.net/working-papers/2020/fdi-and-wages-in-vietnamese-provinces-evidence-from-enterprise-census-data.pdf",
    "Walker": "Vietnam Briefing. (2023, March 15). Vietnam's FDI attraction in 2022: Key figures. "
              "https://news.example.com/vietnam-fdi-attraction-2022-key-figures",
    "Zhang": ["World Bank. (2023). Vietnam country economic update: Unlocking growth. ",
              ("World Bank Open Knowledge Repository", "https://openknowledge.example.org/entities/publication/vietnam-economic-update-2023"), "."],
}
EXTRA_BODY = ["Official reports describe the same upward trend (Asian Development Bank, 2020; Ministry of Planning and "
              "Investment, 2022; Vietnam Briefing, 2023), and the most recent figures come from World Bank (2023). "
              "Firm-level studies reach similar conclusions about wages and productivity (Do, 2018; Le, 2019; Tran, 2020)."]


def references():
    out = [LINK_REFS[0]]
    for ref in REFERENCES:
        for key, val in LINK_REFS.items():
            if isinstance(key, str) and ref.startswith(key):
                out.append(val)   # chèn trước tài liệu này để giữ thứ tự ABC
        if ref.startswith("Pham, Q."):  # DOI vừa trong chữ vừa là link ẩn
            pre, url = ref.rsplit(" ", 1)
            out.append([pre + " ", (url, url)])
            continue
        out.append(ref)
    return out


def build(out_pdf=os.path.join(HERE, "sample_thesis_links.pdf")):
    return make_sample_pdf.build(out_pdf, stem="sample_thesis_links", references=references(), extra_body=EXTRA_BODY)


if __name__ == "__main__":
    print("Đã tạo:", build(*sys.argv[1:]))
