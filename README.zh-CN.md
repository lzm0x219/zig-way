<p align="right"><sub><a href="./README.md">English</a></sub></p>

<p align="center">
  <img src="./assets/readme/hero.zh-CN.svg" width="100%" alt="zig-web — 更清楚地读懂 Zig">
</p>

<p align="center">
  <img src="./assets/readme/preview-zh.png" width="100%" alt="zig-web 中文首页">
</p>

Zig 的官方资料专业性强，而且以英文为主。zig-web 是一个独立的社区项目，提供多语言阅读入口，
以及从安装到第一个项目的清晰路径。它不是 Zig 官方站点，内容以 Zig 官方文档为准。

## 网站内容

- **从安装到第一个项目的清晰路径** — 选择版本、安装 Zig、创建并运行项目。
- **参考资料与可运行示例** — 浏览标准库、发行版和小型 Zig 程序。
- **为专注阅读而设计** — 支持浅色、深色和跟随系统主题，响应式布局，无 JavaScript 也可阅读。

## 开发

使用 [mise](https://mise.jdx.dev) 安装固定版本的工具链，然后启动本地站点：

```sh
mise install
pnpm install
mise run dev
```

生产构建需要设置 `SITE_URL`，即站点的公开域名，用于规范链接、站点地图和订阅源：

```sh
export SITE_URL=https://example.org
pnpm build
pnpm verify:build
```

- `mise run check`：检查 lint、格式、Astro 类型和 Zig 测试。
- `mise run examples`：编译并运行 Zig 示例。
- `mise run test`：运行浏览器测试，需要安装 Google Chrome。
- `mise run sync:official`：更新 Zig 官方内容，可用 `ZIG_WEB_OFFICIAL_CACHE` 和
  `ZIG_WEB_OFFICIAL_REVISION` 指向离线快照。
- `TRANSLATION_FEEDBACK_URL`：设置读者提交翻译反馈的地址。

构建时若无法获取 Zig 发行版索引，站点会改用仓库中已提交的 `public/download/index.json`，
并输出警告。

---

本仓库以 [MIT License](./LICENSE) 发布。本项目为独立社区项目，与 Zig 项目及 Zig Software
Foundation 无隶属关系。Zig 图形素材遵循[官方许可](https://github.com/ziglang/logo)：吉祥物为
CC BY 4.0，字标与符号为 CC BY-SA 4.0。
