# GitHub Issues

工单和规格统一放在 `lzm0x219/zig-way` 的 GitHub Issues。使用 `gh` CLI。首次创建工单前，用 `gh repo view --json nameWithOwner` 核对目标仓库。

- 创建用 `gh issue create`，查看用 `gh issue view <编号>`，按状态或标签筛选用 `gh issue list`。
- 用 `gh issue comment` 留下处理说明，用 `gh issue edit` 更新标签或负责人。关闭前先说明原因。
- 父子关系优先使用 GitHub 子工单。若不可用，在子工单顶部写 `Part of #<父工单>`。
- 阻塞关系优先使用 GitHub 原生依赖。若不可用，在工单顶部写 `Blocked by: #<编号>`。所有阻塞项关闭后才可开始。
- `gh` 支持时，用 `--parent`、`--add-sub-issue`、`--blocked-by` 或 `--add-blocked-by` 管理关系。旧版可用 GitHub API 的 `sub_issues` 和 `dependencies/blocked_by` 接口，传数字数据库 ID。
- 技能要求发布到工单系统时，创建 issue。要求读取工单时，读取正文、标签和评论。

## Pull requests as a triage surface

**PRs as a request surface: no.**

## Wayfinding

用 `wayfinder:map` 标记主工单，以子工单承载各项待解决的问题。优先领取未分配且无未关闭阻塞项的工单。解决后在子工单记录结论并关闭，再把结论和链接补回主工单。
