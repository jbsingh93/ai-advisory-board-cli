# arXiv API client — research tooling

Stdlib-only Python client used by the AAB decision-intelligence literature sweep.
No `pip install` needed (uses `urllib` + `xml.etree`). Verified against Python 3.12.

**Official docs:** <https://info.arxiv.org/help/api/basics.html> · <https://info.arxiv.org/help/api/user-manual.html>

## Endpoint

```
http://export.arxiv.org/api/query
```

Returns an **Atom 1.0 XML** feed. The script parses it into JSON + a markdown digest.

## Query syntax (`search_query`)

| Prefix | Field      | Prefix | Field        |
|--------|------------|--------|--------------|
| `ti:`  | title      | `cat:` | category     |
| `au:`  | author     | `all:` | all fields   |
| `abs:` | abstract   | `jr:`  | journal ref  |

- **Boolean** (UPPERCASE): `AND`, `OR`, `ANDNOT`
- **Phrases:** wrap in real double-quotes — `abs:"chain of thought"` (the script encodes once; do NOT pre-encode `%22`)
- **Grouping:** parentheses — `(abs:"tree of thoughts" OR abs:"graph of thoughts") AND cat:cs.CL`
- **Relevant categories:** `cs.AI` (AI), `cs.CL` (computation & language / NLP), `cs.LG` (machine learning), `cs.MA` (multi-agent), `cs.HC` (human-computer interaction), `econ.GN`, `q-fin`, `stat.ML`

`sortBy` ∈ `relevance | lastUpdatedDate | submittedDate` · `sortOrder` ∈ `ascending | descending`

## Usage

```bash
# from docs/research/raw-findings/arxiv/
python arxiv_query.py 'all:superforecasting calibration' --max 40 --sort relevance \
    --out results/forecasting.json --md results/forecasting.md

python arxiv_query.py '(abs:"multi-agent debate" OR abs:"LLM debate") AND cat:cs.CL' \
    --max 50 --sort submittedDate --md results/llm-debate.md
```

Flags: `--max N` (default 30, auto-pages at 100/req) · `--sort` · `--order` · `--out <json>` · `--md <markdown>`.
With no `--out`/`--md` it prints the digest to stdout.

## Etiquette (enforced by the script)

The user manual asks for ~**1 request per 3 seconds**. The client sleeps 3s between
paged requests automatically and sends a descriptive `User-Agent`. Prefer paging via
`--max` over enormous single pulls.
