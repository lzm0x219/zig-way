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
- **完整的 Zig 中文课程** — 33 节课，从第一行语法走到 allocator、comptime、标准库、
  并发、网络、时区、C 互操作和 WASM。
- **为专注阅读而设计** — 支持浅色、深色和跟随系统主题，响应式布局，无 JavaScript 也可阅读。

## 开发

使用 [mise](https://mise.jdx.dev) 安装固定版本的工具链，然后启动本地站点：

```sh
mise install
pnpm install
pnpm content:fetch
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
- `TRANSLATION_FEEDBACK_URL`：设置读者提交翻译反馈的地址。

## 部署

推送到 `main` 后，`.github/workflows/website.yml` 会构建站点并发布 `dist/` 到腾讯云 COS。

- 存储桶：广州地域的 `zig-way-1257461956`
- 公开地址：https://zig-way.0x219.com
- `website-production` 环境提供 `TENCENT_SECRET_ID` 和 `TENCENT_SECRET_KEY`

## 更新官方内容

正文、发行索引、标准库查看器、性能页和文章内媒体都由同一份
`src/content/official/content.lock.json` 锁定。运行 `pnpm content:fetch` 后，可离线开发或构建，
也可以直接打开命令打印的正文目录。归档和解包内容保存在被 Git 忽略的 `.cache/official/`。

- `mise run sync:official` 在 `output/` 生成候选目录。当前版本继续可用。
- `pnpm content:publish --check <候选目录>` 构建候选站点，检查译文、章节链接和本地媒体。
- `pnpm content:publish <候选目录>` 校验并上传归档，确认远端 SHA-256 后更新本地锁文件。
  发布期间若其他进程已经切换版本，本次发布会退出。保留 GitHub Release 上已有的归档，
  历史检出仍会请求自己的版本。
- 已有候选目录及其归档时，可用
  `ZIG_WEB_CONTENT_LOCK=<候选目录>/content.lock.json pnpm content:fetch --local` 离线装入缓存。

如果强制终止进程后留下 `src/content/official/content.lock.json.activating/`，确认没有其他进程正在发布，
再用 `rmdir` 移除这个空目录。

---

本仓库以 [MIT License](./LICENSE) 发布。本项目为独立社区项目，与 Zig 项目及 Zig Software
Foundation 无隶属关系。Zig 图形素材遵循[官方许可](https://github.com/ziglang/logo)：吉祥物为
CC BY 4.0，字标与符号为 CC BY-SA 4.0。
