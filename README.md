---
description: "The WeCom adapter for Astra Harness messaging: the callback API plus REST."
kind: "package-reference"
---

# astra-dsh-messaging-wecom

English | [中文](README.zh.md)

## Summary

The WeCom (企业微信) adapter for Astra Harness messaging: the callback API plus REST, one of the platform adapters that feed `astra-dsh-messaging-core` and ship its outbound messages back. Official channel only — personal-account automation does not enter the distribution.

The credential comes from `WECOM_SECRET` in the environment; a missing token fails the adapter's load with a named error rather than starting a half-configured bot. Real-connection verification is part of the contract and is currently **not verified**.

The toolchain is the distribution manifest: `guix shell -m ../astra-harness/.guix/manifest.scm`.

See `docs/design/` for the contract (English and Chinese).

## Table of Contents

## Dev Note

Build and test with the repository's standard workflow (`pnpm run build`, `pnpm run test`); see `AGENTS.md` for the loop.

## Model Experience

This package defines no model-facing surface: it moves messages between the platform and the harness, and the model sees them only as the conversation they become.

## Known Limitations and Deferred Work

- **Real-connection verification is not performed** — the suite runs against a local mock; nothing has been sent to the real platform.
- **Official channel only** — personal-account automation is out of scope by policy.
- **The credential comes from the environment** — a missing token fails the load with a named error, and the token is never logged.
