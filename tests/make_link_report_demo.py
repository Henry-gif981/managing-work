#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Tạo link_report.json MẪU cho sample_thesis_links.pdf bằng "internet giả" (fake_web.py), đủ cả 4 trạng thái,
để thử phần "Nạp kết quả kiểm tra link" của trang v3. Có 1 nguồn thay thế "tìm tay" (cùng tài liệu ở địa chỉ mới).
    python tests/make_link_report_demo.py   ->  tests/sample_thesis_links_report.json (+ .xlsx)
"""
import json
import os
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.dirname(HERE), HERE]
import check_links  # noqa: E402
import fake_web  # noqa: E402

MANUAL = [{"no": 26, "url": "https://news.example.com/vietnam-fdi-attraction-2022-key-figures", "kind": "same",
           "replacement_url": "https://news.example.com/news/2023/03/vietnam-fdi-attraction-2022",
           "note": "Cùng bài báo, trang tin đã đổi địa chỉ"}]


def main(out=os.path.join(HERE, "sample_thesis_links_report.json")):
    srv, _, remap = fake_web.serve()
    try:
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as fh:
            json.dump(MANUAL, fh)
        args = [os.path.join(HERE, "sample_thesis_links_links.json"), "-o", out, "--manual", fh.name]
        for h, u in remap.items():
            args += ["--remap", f"{h}={u}"]
        code = check_links.main(args)
    finally:
        srv.shutdown()
        os.unlink(fh.name)
    return code


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:]))
