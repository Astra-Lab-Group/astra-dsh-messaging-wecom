# astra-dsh-messaging-wecom

The WeCom (企业微信) adapter for Astra Harness messaging: the callback API plus REST, one of the platform adapters
that feed `astra-dsh-messaging-core` and ship its outbound messages back. Official channel
only — personal-account automation does not enter the distribution.

The credential comes from `WECOM_SECRET` in the environment; a missing token fails the adapter's
load with a named error rather than starting a half-configured bot. Real-connection
verification is part of the contract and is currently **not verified**.

Toolchain: `guix shell -m ../astra-harness/.guix/manifest.scm`. Contract: `docs/design/main.md`.

---

## 中文摘要

Astra Harness 消息的 WeCom 适配器：企业微信机器人 webhook，带签名与加密，向 `astra-dsh-messaging-core` 送入事件并带回其出站消息。只走官方渠道，个人账号自动化不进入分发。凭据取自环境变量 `WECOM_WEBHOOK_KEY`；缺失时以具名错误让适配器加载失败，而不是启动一个半配置的 bot。真实连接验证属于契约的一部分，**尚未执行**。
