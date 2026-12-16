<p align="center">
  <img src="apps/desktop/resources/icon-local.png" width="112" height="112" alt="FoLocal 图标">
</p>

<h1 align="center">FoLocal</h1>

<p align="center"><strong>本地优先 · 无需账号 · 为长文阅读而生</strong></p>

<p align="center">一款把订阅、文章、阅读状态和 AI 配置都留在你电脑上的 RSS 桌面阅读器。</p>

<p align="center">
  <a href="https://github.com/Guyungy/FoLocal/releases"><img src="https://img.shields.io/badge/macOS-Apple_Silicon-111111?logo=apple&amp;logoColor=white" alt="macOS Apple Silicon"></a>
  <a href="https://github.com/Guyungy/FoLocal/releases"><img src="https://img.shields.io/github/v/release/Guyungy/FoLocal?display_name=tag&amp;include_prereleases&amp;color=ff5c35" alt="最新版本"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/Guyungy/FoLocal?color=2ea44f" alt="开源许可证"></a>
  <a href="https://pnpm.io/"><img src="https://img.shields.io/badge/pnpm-workspace-f69220?logo=pnpm&amp;logoColor=white" alt="pnpm workspace"></a>
</p>

<p align="center">
  <a href="https://github.com/Guyungy/FoLocal/releases">下载 FoLocal</a> ·
  <a href="#核心功能">功能介绍</a> ·
  <a href="#-ai-能力">AI 配置</a> ·
  <a href="#本地开发">本地开发</a>
</p>

---

FoLocal 是一款独立维护的桌面应用。打开即可阅读，不需要注册登录，不依赖远程业务
后端，也不会把你的阅读数据同步到默认云服务。

> [!NOTE]
> FoLocal 是基于 [RSSNext/Folo](https://github.com/RSSNext/Folo) 开发的社区分支版本，
> 现作为独立项目维护。它不是 RSSNext 或 Folo 官方发行版，也未获得其背书。

## 一眼看懂 FoLocal

| 能力           | 说明                                                                 |
| -------------- | -------------------------------------------------------------------- |
| 🔒 完全本地    | Electron 内嵌本地 API，SQLite 保存订阅、文章、已读、收藏、摘要和设置 |
| ✨ 开箱即用    | 移除注册、登录、退出和会话 Cookie，安装后直接使用                    |
| 📡 RSSHub 兼容 | 支持普通 RSS/Atom 与 `rsshub://`，实例异常时自动切换并记录健康状态   |
| 🤖 自选 AI     | 配置任意 OpenAI-compatible 服务，支持发现模型与连接测试              |
| 📦 数据可迁移  | 支持 Follow/Folo 数据库导入、OPML 导入导出、完整备份与恢复           |
| 📖 长文优化    | 过滤过短内容、净化列表摘要、改善正文抽取和摘要回退                   |

## 核心功能

### 📚 阅读与订阅

- 添加 RSS、Atom、非标准 Feed 页面及 `rsshub://` 路由。
- RSSHub 实例池支持探活、延迟统计、故障转移、暂停和恢复默认配置。
- 后台刷新采用限流队列与退避重试；断网恢复后自动继续，不会反复轰击订阅源。
- 记录最近刷新批次、失败分类、最近成功时间和单个订阅重试状态。
- 文章列表不显示原始 HTML 标签，并优先保留适合长文阅读的内容。

### 🤖 AI 能力

在“设置 → OpenAI 接口”中填写兼容服务地址，例如：

```text
https://api.openai.com/v1
http://127.0.0.1:11434/v1
http://127.0.0.1:1234/v1
```

点击“获取模型”即可从 `/models` 拉取可用模型；点击“测试连接”可在保存前验证配置。
同一套配置统一用于：

- AI 摘要与标题生成
- 文章翻译
- AI 对话
- 语音合成
- 音频转写

API Key 仅保存在本机应用数据目录中；本地兼容服务可留空。启用 AI 后，相关内容会发送到
你主动配置的服务，请自行确认其隐私政策和费用。

### 🗄️ 数据与恢复

- macOS 默认数据目录：`~/Library/Application Support/FoLocal/`
- 数据库文件：`local-api.db`
- AI 配置：`openai.json`
- 支持 OPML 导入与导出。
- 支持完整配置备份、完整性校验、升级前快照和恢复失败回滚。
- 与官方 Folo 使用独立的应用标识、URL 协议和数据目录，可同时安装。
- Electron 桌面版不初始化上游网页的 PostHog 和 Google Analytics 统计。

## 下载与安装

从 [GitHub Releases](https://github.com/Guyungy/FoLocal/releases/latest) 下载适合本机的安装包。
建议先对照同一版本的 `SHA256SUMS.txt` 核对文件校验值。

- **Windows x64** 请选择 `windows-x64.exe`。安装包未进行代码签名。
- **macOS** 可选择 DMG 或 ZIP。Apple 芯片请选择 `macos-arm64`，Intel 芯片请选择
  `macos-x64`。应用使用 ad-hoc 签名，尚未经过 Apple 公证。
- **Linux x64** 可使用 AppImage，Debian 和 Ubuntu 用户也可选择 DEB 包。

FoLocal 使用独立的应用标识、URL 协议和数据目录，可以与官方 Folo 同时安装。

## 本地开发

项目使用 **pnpm workspace** 与 Turbo。请勿使用 npm 安装依赖。

推送到 `dev` 会运行自动检查和桌面构建。分支项目默认跳过面向上游站点的 Cloudflare 部署。
如需自行部署，请先调整目标域名和凭据，再将仓库变量 `ENABLE_CLOUDFLARE_DEPLOY` 设为 `true`。

FoLocal 默认保留移动端类型检查，修改共享锁文件不会自动打包 Android 和 iOS。
如需打包，请先配置 Expo 项目、签名凭据和仓库密钥 `EXPO_TOKEN`，再从 Actions 手动运行
`Build Android` 或 `Build iOS`。将仓库变量 `ENABLE_MOBILE_BUILDS` 设为 `true` 可开启自动打包。

```bash
# 安装依赖
pnpm install --frozen-lockfile

# 浏览器模式
pnpm --dir apps/desktop run dev:web

# 完整 Electron 桌面版
pnpm --dir apps/desktop run dev:electron

# 类型检查、格式与测试
pnpm run typecheck
pnpm run format:check
pnpm run test

# 使用独立临时数据库测试本地阅读性能（100 个订阅、12,000 篇文章，无需联网）
pnpm --filter @follow/server run benchmark:local

# 构建并打包桌面应用
pnpm --dir apps/desktop run build:electron-vite
pnpm --dir apps/desktop exec electron-forge package --platform=darwin --arch=arm64
```

导入已有数据库：

```bash
DATABASE_PATH="/path/to/local-api.db" \
  pnpm --dir apps/server import:follow-db -- "/path/to/follow.db"
```

导入或恢复前请退出 FoLocal，并保留原始数据副本。

<details>
<summary><strong>查看项目结构</strong></summary>

## 项目结构

- `apps/server`：本地 API、SQLite、RSS/RSSHub、AI、刷新队列及导入导出。
- `apps/desktop/layer/main`：Electron 主进程、本地服务、代理和备份恢复。
- `apps/desktop/layer/renderer`：阅读界面、本地设置、AI 设置和运行状态。
- `packages/internal`：共享组件、状态、数据库、模型与工具。

</details>

## 开源说明

FoLocal 是 [RSSNext/Folo](https://github.com/RSSNext/Folo) 的社区分支版本，现作为独立的
本地优先项目维护。感谢上游项目作者及所有贡献者。

“Folo”名称和原项目美术资源归其各自权利人所有。为遵守上游附加条款，FoLocal 桌面构建
不再分发上游 `icons/mgc` 中受限制的资源；界面优先使用 Apache-2.0 许可的 MingCute 图标及
其他依赖各自许可的资源。

## 许可证

FoLocal 依据 [GNU AGPL-3.0](LICENSE) 发布，附加说明见 [NOTICE.md](NOTICE.md)。每个发布包
对应的完整源码可通过同名 Release 标签获取。

本软件按“原样”提供，不附带任何明示或默示担保。数据迁移、第三方 RSS/RSSHub 服务和
用户配置的 AI 服务所产生的风险与费用由使用者自行承担。
