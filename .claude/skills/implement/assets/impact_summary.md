---
title: <name> — impact summary
version: 1.0.0
updated: <YYYY-MM-DD>
inputs:
  - <design.md@x.y.z | path/to/NNN_dfa_<feature>.md@sha256:<12 chars>>
  - feature/<name> (base <base>@<short-sha>; <uncommitted | task commit>)
---

# <Name> — impact summary

Planned impact = the DFA's *Impact summary* (or `design.md`); this file is the **actual** impact. Built from the final diff against `<base>` (tracked changes plus new files; <n> files, +<a>/−<d>).

## Impacted modules

| Module | Change | AC |
|---|---|---|
| | | |

## Contract changes

| Kind | Name | Added / changed / removed | Breaking? |
|---|---|---|---|
| | | | |

## Database

| Migration | Effect | Reversible |
|---|---|---|
| | | |

Search index / cache / seeder changes: none | <what changed, reindex needed?>

## Configuration

| Env var | Required | Notes |
|---|---|---|

## Breaking changes

none | <list, with what a consumer must do>

## What to regress manually

No new automated tests were written for this task. Existing tests: <PASS (n run) / failures fixed / not run — user declined / no test suite>. Check these flows by hand:

1. <flow — how to trigger it (query / mutation / request / socket emit), expected result>
2. <invalid input — expected validation error>
3. <anonymous / wrong role / not the owner — expected 401 / 403>
4. <missing record / dependency down — expected error or degraded behaviour>
5. <other callers of a touched shared service — still work>

## Deviations from design

Result of the design-conformance check (DFA or `design.md` vs the final diff).

| Planned (design) | Built (diff) | Why | Resolution |
|---|---|---|---|
| none | | | |

Resolution: `design updated` / `code changed` / `accepted — documented here`.
