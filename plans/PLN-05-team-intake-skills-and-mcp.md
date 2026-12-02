# PLN-05 — Plan for SPC-05

Branch `int-08-team-intake` in `singletrack-skill` and `singletrack-mcp`. Each phase ends at a
gate. Push, tag and merge steps wait for the operator (`SPC-05` §9).

## Phase 1 — `singletrack-skill` files
- [x] `package.json` (`SPC-05` §2.1), `LICENSE` (§8)
- [x] Five `SKILL.md` files (§3), each with the §3.2 record block
- [x] `starter-prompt.md` (§4), `tracker-prompt.md` (§5)
- [x] `README.md` (§7.1). Carry the `haiku` blog link from the uncommitted README change.
- [x] Delete the root `SKILL.md`
- **Gate 1:** criteria 7, 8, 11, 13, and `wc -w starter-prompt.md` ≤ 1,500

## Phase 2 — `singletrack-mcp` code
- [x] `package.json` (§2.2) with `file:../singletrack-skill`; `npm install`
- [x] `src/ids.ts`, `src/frontmatter.ts`, `src/record.ts`, `src/skills.ts`, `src/server.ts`, `src/index.ts` (§6)
- [x] `test/ids.test.ts`, `test/record.test.ts`, `test/server.test.ts` (§6.6)
- **Gate 2:** `npm run build` and `npm test` exit 0; criterion 9

## Phase 3 — `singletrack-mcp` docs
- [x] `README.md` (§7.2), `LICENSE` (§8)
- **Gate 3:** criterion 12 in both repos

## Stop — release step 2
The operator reads the five skills and the starter prompt.
