---
"ai-advisory-board": minor
---

Decision intelligence: a concluded discussion now gets a Board Verdict (`aab discuss verdict`) with a forced recommendation, confidence from the spread of the members' own probabilities, preserved dissent and a grounded red-team pre-mortem. `aab decide` tracks the decisions that follow (from-discussion, record, outcome, review) and scores them (`aab decide calibration`: Brier, reliability buckets, per-member calibration). The dashboard shows the same. Malformed calibration fields from a model are dropped one by one instead of discarding a member's whole answer or the whole verdict; a decision is resolved once; decisions without a forecast are not scored; a lone dissenter can no longer win the surprisingly-popular vote.
