---
description: "Astra Harness 消息的 WeCom（企业微信）适配器：回调 API 加 REST。"
kind: "package-reference"
---

# astra-dsh-messaging-wecom

[English](README.md) | 中文

## 概述

Astra Harness 消息的 WeCom 适配器：企业微信机器人 webhook，带签名与加密，向 `astra-dsh-messaging-core` 送入事件并带回其出站消息。只走官方渠道，个人账号自动化不进入分发。

凭据取自环境变量 `WECOM_WEBHOOK_KEY`；缺失时以具名错误让适配器加载失败，而不是启动一个半配置的 bot。真实连接验证属于契约的一部分，**尚未执行**。

工具链就是发行版清单：`guix shell -m ../astra-harness/.guix/manifest.scm`。

契约见 `docs/design/`（中英双语）。

## 目录

## 开发备注

用仓库的标准工作流构建与测试（`pnpm run build`、`pnpm run test`）；循环流程见 `AGENTS.md`。

## 模型体验

本包不定义面向模型的表面：它在平台与 harness 之间搬运消息，模型只在消息所成为的对话里看到它们。

## 已知限制与延后工作

- **真实连接验证未执行** — 测试套件跑在本地 mock 上，没有向真实平台发送过任何消息。
- **只走官方渠道** — 按策略排除个人账号自动化。
- **凭据来自环境变量** — 缺失时以具名错误让加载失败，且 token 永不记录。
