# AGENTS.md — astra-dsh-messaging-wecom

## Scope

The wecom adapter of the Astra harness messaging stack: the thin translation
layer that feeds platform events into `@astra-lab-group/astra-dsh-messaging-core`
and ships its outbound messages back. Published as
`@astra-lab-group/astra-dsh-messaging-wecom`.

Out of scope, deliberately: the messaging core itself (admission, dedup,
chunking, the outbound queue, the loop shapes) — that is its own package.

## Working style

- `npm run build` compiles; `npm run typecheck` checks without emitting;
  `npm test` runs the suite.
- Changes go to `development`. `main` takes pull requests only; a release is a
  tag on `main` whose version matches `package.json`.
- `README.md` / `README.zh.md` stay paired: after restructuring headings, run
  `python3 scripts/check-pairing.py --write` to re-record.
- The toolchain is declared, not discovered: every gate runs through
  `sh scripts/ci/intoolchain.sh <command>`, which resolves `pnpm`, `node` and
  `python` from `.guix/manifest.scm` at the commit `.guix/channel-pin` names.
- Official channel only; the credential comes from the environment and is never
  logged.
