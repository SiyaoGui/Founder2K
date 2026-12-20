# 站点结构与协作契约

## 信息架构

| Figma 节点 | 当前站点入口 | 负责的对象 |
|---|---|---|
| 首页 1:5071、资料表 1:3151 | home、hub、cohorts | 参与路径、场次、席位、报名决定 |
| 人物 1:215、1:665、1:872，聊天 1:3 | people、teamspace | 自报档案、联系许可、联系申请与回复 |
| 项目 1:1041、社区 1:5829 | projects、teamspace、community、women | 私有证据、可展示摘录、反馈与组队 |
| 学校 1:6395、视频 1:1338、列表 1:1751 | school | 课程、练习、个人进度 |
| 资源 1:5576、联系 1:6222 | opportunities、helpdesk | 资源、收藏、纠错、复核 |
| 快闪新流程 | operations、decisions | 场次与审核、资格快照、投票与结算 |

## 数据流

```mermaid
flowchart LR
  A[首页与角色导航] --> B[场次报名]
  B --> C[运营审核]
  C --> D[团队工作台]
  D --> E[成员私有成果]
  E --> F[经授权提交的展示摘录]
  F --> G[项目展厅]
  G --> H[定向联系]
  D --> I[Callback 与资格投票]
```

项目采用 React/Vinext、Cloudflare Worker、D1 与 Drizzle。网站源码根目录中，app/club.tsx 负责 hash 路由与入口，app/platform.tsx 负责已登录的活动与协作，app/platform-content.ts 储存初始课程和来源。app/api/records/route.ts 处理私人草稿。app/api/platform/route.ts 校验身份、角色、状态、输入与写入。db/schema.ts 和 drizzle/ 定义资料结构及迁移历史。

records 按账号隔离。platform_items 以 kind、owner、parent、status、payload 表示场次与申请、项目与证据、展品与授权、联系人与请求。platform_votes 固定一次参与者投票。浏览角色不授予运营或团队权限。写操作同源，读取绕开共享缓存，外链只接收 HTTPS。新增字段对旧记录可缺省；审核、票数和席位的业务约束在服务端执行。

## 协作与发布

从本库 main 建功能分支。PR 指出服务哪一行角色、用户在哪一页完成什么动作、涉及哪些数据、如何兼容既有记录。涉及报名、投票、公开范围或分账时先修改说明，再改实现。将真实资料、凭据、会员邮箱、微信档案和付款资料留在获准使用的系统内。

线上站点由 Cloudflare Workers Builds 从 `main` 构建（Worker `founder2k-app`，域名 founder2k.com、www.founder2k.com、app.founder2k.com）。构建目录是 `deploy`：解压 `founder2k-app-src.tgz`，`npm ci`、`npm run build`，再由 `scripts/cf-deploy-config.mjs` 写入部署配置（独立账号模式 `STANDALONE`、Turnstile 公开站点密钥 `TURNSTILE_SITE_KEY`、发信绑定 `EMAIL`、D1 绑定，构建变量里有 `INVITE_CODE` 时一并写入）；部署时先执行 D1 迁移，再发布。每次推送到 `main` 都会触发一次构建和发布。

只在 Cloudflare 里、不进本库的设置：`TURNSTILE_SECRET_KEY`（Worker 的 Secret，Turnstile 的私密密钥）、`INVITE_CODE`（构建变量和运行变量，过渡期使用）、`FACTORY_API_KEY`（模型密钥）、流水线限额 `FACTORY_DAILY_LIMIT`（每账号每天，默认 20）、`FACTORY_SITE_DAILY_LIMIT`（全站每天，默认 200）、`FACTORY_UNLIMITED`（不受限的邮箱，逗号分隔）。发信用 Cloudflare Email Service，发件域名 founder2k.com 已开通；免费套餐只能发到验证过的收件地址，给任意新用户发确认邮件需要 Workers Paid。

改源码时在本机解包，改动后运行 TypeScript 检查、构建和 `tests/` 里的回归，界面文字有改动时按 [tools/i18n](../tools/i18n/README.md) 补齐丹麦语和英语并跑三种语言的检查，再重新打包，经 PR 合并。合并后在 Cloudflare 的部署记录里确认构建成功，并打开线上页面核对。遇到失败先确认当前线上版本，不写入真实会员数据作测试。

站内账号：`STANDALONE=1` 时，`app/auth.ts` 只认站内签名的登录 cookie。不在独立模式时，只有本机开发或设置了 `TEST_IDENTITY_HEADERS=1` 的测试环境才接受测试身份请求头，其余情况一律当作未登录。

注册方式由 `app/account.ts` 的 `signupMode` 决定：设了 `INVITE_CODE` 时凭邀请码注册；没设时，Turnstile 私密密钥和发信都就绪就开放注册，否则注册关闭，已有账号照常登录。开放注册只收邮箱并做 Turnstile 校验，系统发一封 24 小时有效的确认邮件（`app/mail-text.ts` 写好了三种语言）；打开链接的页面 `/signin/verify` 上填称呼和密码，提交后账号才建成。库里只存链接口令的哈希；同一邮箱重新注册会换一条新链接，旧链接作废；每个邮箱每 15 分钟最多 5 封，每个网络地址最多 30 封。流水线每次生成前检查当天的账号用量和全站用量，计数记录归 system 所有，用户不能通过记录接口删掉。

验收覆盖桌面和 390 像素手机、键盘焦点、无场次、无搜索结果、重复申请、会员自报缺失、旧场次、旁听容量、团队内外可见性、审核拒绝和投票回避。已发布、已验证、计划三种状态分开记录。
