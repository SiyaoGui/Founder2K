# Founder2K

哥本哈根创业快闪俱乐部。参与者把一个问题带进一期活动，把原型、用户反馈和贡献记录带走。女性共创、AI 服务、生物与 AI、AI 硬件围绕这段过程提供同伴和资源。

协作者先读 [九种视角与建设规划](docs/plan.md)、[活动与页面说明书](docs/product.md)、[网站架构与验收](docs/architecture.md)。线上站点为 [founder2k.com](https://founder2k.com)（app.founder2k.com 和 www.founder2k.com 指向同一个站），运行在 Cloudflare Worker 上，用站内账号登录（注册要通过防机器人验证和邮箱确认，不需要邀请码），提供丹麦语、英语和中文。`deploy/founder2k-app-src.tgz` 就是线上源码：合并到 `main` 后，Cloudflare 自动构建并发布，步骤见[网站架构与验收](docs/architecture.md)「协作与发布」。根域名 founder2k.com 已于 2026-12-20 从 Sites 评审站切到这个站。
本轮改版的测试方法、结果与可领取任务见[验收记录](docs/acceptance.md)。
经验资产化（在用户同意下记录流水线的生成与修改，用来建评测集）阶段 0 的计划与验收记录见[流水线埋点说明](docs/model-assets.md)，已合并，随 2026-12-19 的版本上线；记录开关默认关闭。
