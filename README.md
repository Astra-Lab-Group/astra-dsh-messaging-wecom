# astra-dsh-messaging-wecom

The WeCom (企业微信) adapter for Astra Harness messaging: the callback API plus REST, one of the platform adapters
that feed `astra-dsh-messaging-core` and ship its outbound messages back. Official channel
only — personal-account automation does not enter the distribution.

The credential comes from `WECOM_SECRET` in the environment; a missing token fails the adapter's
load with a named error rather than starting a half-configured bot. Real-connection
verification is part of the contract and is currently **not verified**.

Toolchain: `guix shell -m ../astra-harness/.guix/manifest.scm`. Contract: `docs/design/main.md`.
