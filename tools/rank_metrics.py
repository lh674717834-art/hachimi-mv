"""Rank sheet.py console output by C and Yc (BRIEF v2.1 §4.7).
Usage: python tools/rank_metrics.py out/scan_metrics.txt [--mark 12192]
"""
import argparse
import re

PAT = re.compile(r"f\s*(\d+)\s+(\S+)\s+bar.*?Y ([\d.]+)\s+C ([\d.]+)\s+Yc ([\d.]+)\s+Smax ([\d.]+)")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("log")
    ap.add_argument("--mark", type=int, default=12192)
    ap.add_argument("--top", type=int, default=6)
    a = ap.parse_args()
    rows = []
    for line in open(a.log, encoding="utf-8-sig", errors="replace"):
        m = PAT.search(line)
        if m:
            f, sec, y, c, yc, s = m.groups()
            rows.append((int(f), sec, float(y), float(c), float(yc), float(s)))
    rows = sorted({r[0]: r for r in rows}.values())
    print(f"{len(rows)} frames parsed")
    for key, idx in (("C", 3), ("Yc", 4), ("Y", 2)):
        ranked = sorted(rows, key=lambda r: -r[idx])
        mark = next((i + 1 for i, r in enumerate(ranked) if r[0] == a.mark), None)
        print(f"--- top {a.top} by {key}  (f{a.mark} rank: {mark}/{len(rows)})")
        for r in ranked[: a.top]:
            print(f"  f{r[0]:6d} {r[1]:3s}  Y {r[2]:.3f}  C {r[3]:.3f}  Yc {r[4]:.3f}  Smax {r[5]:.2f}")
    by_sec = {}
    for r in rows:
        d = by_sec.setdefault(r[1], [9, 0, 9, 0])
        d[0], d[1] = min(d[0], r[3]), max(d[1], r[3])
        d[2], d[3] = min(d[2], r[4]), max(d[3], r[4])
    print("--- per section  C min-max   Yc min-max")
    for sec, (c0, c1, y0, y1) in by_sec.items():
        print(f"  {sec:3s}  C {c0:.3f}-{c1:.3f}   Yc {y0:.3f}-{y1:.3f}")


if __name__ == "__main__":
    main()
