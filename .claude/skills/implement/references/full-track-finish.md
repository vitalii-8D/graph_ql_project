# implement — full-track finish (Steps 7–9)

Read at Step 7 of a full-track run. Steps 7a–7d, 7f, the output rules, the commit question and the commit protocol are in `SKILL.md`. This file adds the full-track checks, the artifacts and the report.

## Step 7 — the rest of the checks

Run them after 7a–7d (and 7f, if the user agreed). Record every row in the checklist's *Validation* table. Tick Step 7 only when every row is PASS, N/A, or a justified `NOT RUN — <reason>`.

| # | Check | How |
|---|---|---|
| 7e | **Generated artifacts drift** | Only if the project generates files (code-first GraphQL schema, API client, OpenAPI) and a contract changed. Regenerate (build / boot / codegen) and confirm the generated output matches the change (`git diff --stat`). Never hand-edit it. None → `N/A` |
| 7g | **Runtime smoke** | Optional; run when cheap and the needed local services (DB, search, …) are up. With the app running (7d), hit each new or changed operation: a query / request / socket emit as an authorized user, as an anonymous or wrong-role user (expect 401 / 403), with invalid input (expect a validation error) and for a missing record (expect 404 / not-found). Grep the server log for error lines only; never read the whole log. Stop the app afterwards. Services down → `NOT RUN — <reason>` |
| 7h | **Acceptance cross-check** | For each AC, name the file(s) / symbol(s) that satisfy it, or write `NOT MET` + why. An AC you can't point at code for isn't met |
| 7i | **Best-practices self-review** | Re-read the whole diff against the rules loaded in Step 3 and the house rules. Check: auth on every new operation; validation on every input; no secrets logged or returned; transactions where multi-write consistency matters; no N+1 introduced; no circular imports / `forwardRef` added; no business logic in controllers, resolvers or gateways; new providers registered and exported correctly; errors use the project's exception types |
| 7j | **Cross-cutting sync** | Every item in the design's cross-cutting list (`design.md` §7, or the checklist's list when a DFA is the design) is actually done (registration lists, seeders, search index / reindex, caches, `.env.example`, `CLAUDE.md`) |
| 7k | **Design conformance** | Compare the final diff (`git diff --stat <base>` plus untracked files, then the content) with the design. List every deviation: planned but not done, done but not planned, or done differently (signature, route, column, module touched). None → `none`. Never silently change the design or the code to hide one |

## Step 8 — Impact summary + consumer handoff

Only after Step 7 is green: the set of changed modules isn't final until then.

**8a. `docs/tasks/<name>/impact_summary.md`**, from [`../assets/impact_summary.md`](../assets/impact_summary.md). Build it from the **actual** diff against the base (tracked changes plus new files), not from the plan. Name every module exactly, including ones only touched (wiring, seeders, config, shared services). If 7k found deviations, ask with `AskUserQuestion` how to resolve each: **update the design / change the code / accept and document**. Don't edit a DFA without that answer.

**8b. `docs/tasks/<name>/consumer_handoff.md`**, from [`../assets/consumer_handoff.md`](../assets/consumer_handoff.md). It is the note whoever consumes this change (a frontend, another service, a library user) builds against. Copy operations, shapes and errors from the **final code**, not from the design. If there is no consumer-facing change, still create it, with the single line `No consumer-facing contract changes in this task.`

Both files get frontmatter with `version`, `updated`, and `inputs:` pinned to the design (`design.md@<version>`, or the DFA as `<path>@sha256:<12 chars>`) and to the branch state (`feature/<name>`, base `<base>@<short-sha>`, `uncommitted`).

**✅** Tick Step 8, then close out the checklist: every box ticked or annotated, final `version` bump.

## Step 9 — Hand back

Report:

```
IMPLEMENT: <name>
  Branch .......... feature/<name> (from <base>@<sha>) · uncommitted · not pushed
  Artifacts ....... docs/tasks/<name>/implementation_checklist.md@x.y.z  (<n>/<n> ticked)
                    docs/tasks/<name>/NNN_dfa_<feature>.md  (or design.md@x.y.z when there was no DFA)
                    docs/tasks/<name>/impact_summary.md@x.y.z
                    docs/tasks/<name>/consumer_handoff.md@x.y.z  (<n> operations | no consumer-facing changes)
  Inputs .......... <n> files (<n> copied into inputs/)
  ACs ............. <n>/<n> met  (list any NOT MET)
  Design deviations <none | n — see impact_summary.md; resolution: <design updated | code changed | accepted>>
  Validation ...... lint/format · build · migrations · boot · generated files · tests · runtime smoke · AC cross-check · review · design conformance — each PASS | N/A | NOT RUN (<why>) | DEVIATIONS
  Tests ........... no new tests written<, or: written at the user's request — list>
  Assumptions ..... <list or none>
  Open questions .. <list or none>
  Follow-ups ...... <list or none>
  Manual check .... <the 3–5 most important flows from impact_summary.md's regression list>
```

Then ask the commit question (`SKILL.md` → *Commit*) and record the answer in the checklist's *Commit* section.
