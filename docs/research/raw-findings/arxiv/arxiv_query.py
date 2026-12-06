#!/usr/bin/env python3
"""
arXiv API client for the AAB decision-intelligence research program.

Stdlib-only (urllib + xml.etree). No pip installs required. Works on the
Python 3.12 on this machine.

arXiv API reference:
  - https://info.arxiv.org/help/api/basics.html
  - https://info.arxiv.org/help/api/user-manual.html

Endpoint:  http://export.arxiv.org/api/query
Returns:   Atom 1.0 XML feed.

search_query field prefixes:
  ti:  title        au:  author       abs: abstract
  cat: category     all: all fields   co:  comment    jr: journal ref
Boolean operators (UPPERCASE):  AND  OR  ANDNOT
Grouping: use %22 for quotes around phrases, parentheses for grouping.
sortBy:    relevance | lastUpdatedDate | submittedDate
sortOrder: ascending | descending

Etiquette (from the user manual): keep to ~1 request / 3 seconds, and
prefer paging with start/max_results over giant single pulls. This script
sleeps 3s between paged requests automatically.

USAGE
  python arxiv_query.py "all:chain of thought reasoning" --max 40 --sort relevance \
      --out results/llm-cot.json --md results/llm-cot.md

  # phrase + field-scoped + boolean:
  python arxiv_query.py 'abs:%22tree of thoughts%22 OR abs:%22self-consistency%22' --max 30

  # category-scoped (cs.AI, cs.CL, cs.LG are the relevant ones):
  python arxiv_query.py 'cat:cs.CL AND abs:calibration' --max 50 --sort submittedDate
"""
from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

API = "http://export.arxiv.org/api/query"
ATOM = "{http://www.w3.org/2005/Atom}"
ARXIV = "{http://arxiv.org/schemas/atom}"
USER_AGENT = "aab-research/1.0 (decision-intelligence literature sweep; contact: local)"
PAGE_SLEEP_S = 3.0  # arXiv asks for ~3s between calls


def fetch_page(query: str, start: int, page_size: int, sort_by: str, sort_order: str) -> bytes:
    # Encode the search_query EXACTLY ONCE. Callers pass real double-quotes for
    # phrases — e.g. abs:"tree of thoughts" — and parentheses for grouping.
    # quote_plus turns spaces into '+' and quotes into %22 without the
    # double-encoding bug that urlencode hits when a '%' is already present.
    sq = urllib.parse.quote_plus(query)
    url = (
        f"{API}?search_query={sq}"
        f"&start={start}&max_results={page_size}"
        f"&sortBy={sort_by}&sortOrder={sort_order}"
    )
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=60) as resp:
        return resp.read()


def parse_feed(xml_bytes: bytes) -> list[dict]:
    root = ET.fromstring(xml_bytes)
    out: list[dict] = []
    for entry in root.findall(f"{ATOM}entry"):
        def text(tag: str) -> str:
            el = entry.find(tag)
            return (el.text or "").strip() if el is not None else ""

        authors = [
            (a.find(f"{ATOM}name").text or "").strip()
            for a in entry.findall(f"{ATOM}author")
            if a.find(f"{ATOM}name") is not None
        ]
        cats = [c.attrib.get("term", "") for c in entry.findall(f"{ATOM}category")]
        primary = entry.find(f"{ARXIV}primary_category")
        pdf = ""
        abs_url = text(f"{ATOM}id")
        for link in entry.findall(f"{ATOM}link"):
            if link.attrib.get("title") == "pdf":
                pdf = link.attrib.get("href", "")
        out.append(
            {
                "id": abs_url,
                "title": " ".join(text(f"{ATOM}title").split()),
                "authors": authors,
                "published": text(f"{ATOM}published"),
                "updated": text(f"{ATOM}updated"),
                "summary": " ".join(text(f"{ATOM}summary").split()),
                "primary_category": primary.attrib.get("term", "") if primary is not None else "",
                "categories": cats,
                "pdf": pdf,
                "comment": text(f"{ARXIV}comment"),
            }
        )
    return out


def query(query_str: str, max_results: int, sort_by: str, sort_order: str) -> list[dict]:
    page_size = min(100, max_results)
    results: list[dict] = []
    start = 0
    while len(results) < max_results:
        want = min(page_size, max_results - len(results))
        raw = fetch_page(query_str, start, want, sort_by, sort_order)
        page = parse_feed(raw)
        if not page:
            break
        results.extend(page)
        start += len(page)
        if len(page) < want:
            break
        time.sleep(PAGE_SLEEP_S)
    return results[:max_results]


def to_markdown(query_str: str, items: list[dict]) -> str:
    lines = [f"# arXiv results — `{query_str}`", "", f"_{len(items)} papers_", ""]
    for i, it in enumerate(items, 1):
        arxiv_id = it["id"].rsplit("/", 1)[-1]
        authors = ", ".join(it["authors"][:6]) + (" et al." if len(it["authors"]) > 6 else "")
        lines += [
            f"## {i}. {it['title']}",
            f"- **arXiv:** {arxiv_id}  ·  **published:** {it['published'][:10]}  ·  **cat:** {it['primary_category']}",
            f"- **authors:** {authors}",
            f"- **abstract:** {it['summary']}",
        ]
        if it["comment"]:
            lines.append(f"- **comment:** {it['comment']}")
        lines.append("")
    return "\n".join(lines)


def main() -> int:
    ap = argparse.ArgumentParser(description="Query the arXiv API (stdlib only).")
    ap.add_argument("query", help="arXiv search_query, e.g. 'all:superforecasting'")
    ap.add_argument("--max", type=int, default=30, dest="max_results")
    ap.add_argument("--sort", default="relevance",
                    choices=["relevance", "lastUpdatedDate", "submittedDate"])
    ap.add_argument("--order", default="descending", choices=["ascending", "descending"])
    ap.add_argument("--out", default="", help="write JSON to this path")
    ap.add_argument("--md", default="", help="write markdown digest to this path")
    args = ap.parse_args()

    items = query(args.query, args.max_results, args.sort, args.order)
    if args.out:
        with open(args.out, "w", encoding="utf-8") as f:
            json.dump({"query": args.query, "count": len(items), "results": items}, f, indent=2)
    if args.md:
        with open(args.md, "w", encoding="utf-8") as f:
            f.write(to_markdown(args.query, items))
    if not args.out and not args.md:
        print(to_markdown(args.query, items))
    else:
        print(f"[arxiv] {len(items)} results for: {args.query}")
        if args.out:
            print(f"[arxiv] json -> {args.out}")
        if args.md:
            print(f"[arxiv] md   -> {args.md}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
