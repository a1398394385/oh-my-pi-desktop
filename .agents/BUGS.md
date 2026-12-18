# 已知 Bug 与历史教训

> **结构**:开局「问题总览」表(BUG-NNN 编号 / 标题 / 日期),下为逐条详情(现象/根因/修复/教训);新条目追加到详情末尾,编号顺延,并在总览表同步加一行。
> **分诊六分类**:记账前先对报告的问题分诊,分类落定才动手——①确认回归(曾经正常,新改动引入);②确认存量缺陷(一直如此,与本次改动无关);③已修复(主线当前代码已无此问题);④预期行为(按设计本该如此);⑤环境特定(特定环境才复现);⑥证据不足(无法复现/定位,记录已查项后挂起)。纪律:**先验证后实现,不许先实现再调查**。
> **超限说明**([documentation.md](../docs/documentation.md) §5 长度预算·追加型历史结构性超限):本文是累积追加型文档,删除已修复条目会丢失教训。单条 ≤ 60 行,总数随历史增长。
> **边界**:本仓库代码 bug 记这里;外部依赖(omp SDK / Tauri / macOS)行为与预期不符的坑记 [docs/PITFALLS.md](../docs/PITFALLS.md)。

## 问题总览

| 编号 | 标题 | 日期 |
|---|---|---|
| BUG-001 | 新工具标签展开卡显示 `{}` 与「(无输出)」——宿主转发层未同步扩展 | 2026-09-20 |
| BUG-002 | 思考展开框内嵌滚动两坑：竖线滚走 + 滚动链带动会话区 | 2026-09-20 |
| BUG-003 | 添加供应商卡片 hover 闪烁、点击无反应——渲染函数与 RPC 响应互调成无限重绘 | 2026-09-20 |
| BUG-004 | 保存 API key「没有反应」——core.js 调用未 import 的函数抛 ReferenceError | 2026-09-20 |
| BUG-005 | 新建会话发首条消息后闪回欢迎页——底座会话文件懒建与 UI"已落盘"假设竞态 | 2026-09-20 |
| BUG-006 | 点一条排队消息「立即发送」把整队消息都发了——底座注入边界 drain 整队 followUp | 2026-09-20 |
| BUG-007 | 长流式会话把应用卡死——esbuild 未设 NODE_ENV,React 开发版打进生产包 | 2026-09-22 |
| BUG-008 | Profile 菜单缺 default 选项——宿主冷启动 >15s,UI 连接失败后永不重试 | 2026-09-22 |
| BUG-010 | 「立即发送」点击瞬间即分割处理过程 + 放回队列后新过程裸奔不可收缩 | 2026-09-20 |
| BUG-011 | 前端一断开连接宿主进程即崩——ACP 提交误删 pty import 整行 | 2026-09-22 |
| BUG-012 | 代码块染色显示成另一个代码块的原文——染色缓存键只取首尾 100 字符 | 2026-09-22 |
| BUG-013 | 同一会话文件被两个 AgentSession 同时持有——load_session 不查会话池 | 2026-09-22 |
| BUG-014 | 折叠左侧边栏整界面白屏——Sidebar 的 useRef 落在折叠早退之后 | 2026-09-23 |
| BUG-015 | customTools 全部不可用——runner.initialize 传空 actions 让 ctx.model 抛 TypeError | 2026-09-23 |
| BUG-016 | /goal 模式运行中整窗口黑屏——读取行展开态早于内容到达，dc.text 炸渲染 | 2026-09-23 |
| BUG-017 | 快速上滚消息流跳动/闪烁——content-visibility 首轮 120px 估算纠偏落在视口 | 2026-09-23 |
| BUG-018 | 下拉列表键盘上下箭头切换选择时不自动滚动——仅改 index 未联动 scrollIntoView | 2026-09-26 |
| BUG-019 | 主对话区收纳父标签展开后子标签点击弹窗失效——patchGroupSub 找错对象且展开 WeakMap 引用丢失 | 2026-09-26 |
| BUG-020 | 点击几百行读取记录展开延迟 1-2S 无反馈——微任务执行高亮 tokenize 阻塞首帧绘制 | 2026-09-26 |
| BUG-021 | 终端复合标签内子命令未做超长截断——chg-body 未 stretch 且 chg-item flex-wrap 导致溢出 | 2026-09-26 |
| BUG-022 | 标签弹窗卡片滚到底带动外层消息流滚动——ldiff 漏 contain 且 WKWebView 边界 wheel 渗透 | 2026-09-26 |
| BUG-023 | 设置页面大量移植配置项下拉框点击无反应——层级遮挡、数字类型拦截与缺失枚举 | 2026-09-26 |
| BUG-024 | 会话永不自动起标题——SDK 宿主未调用底座标题生成入口 | 2026-09-26 |
| BUG-025 | 扩展页关掉来源后技能/MCP 页仍列出该来源资产——宿主自建目录扫描不查来源开关 | 2026-09-26 |
| BUG-026 | 整份 ui/style.css 中文注释双重编码乱码——UTF-8 字节被按中文 ANSI/CP936 解码后回写 | 2026-09-27 |
| BUG-027 | 读取「部分内容」时文件图标退化为通用图标——选择器后缀只剥了 `:N` 一种形态 | 2026-09-27 |
| BUG-028 | Windows 安装版每 10s 泄漏一个 ~250MB 宿主进程——编译产物不分发 SDK 的 `__omp_worker_*` 协议 | 2026-09-27 |
| BUG-029 | 会话列表把旧会话显示成「刚刚」——`modified` 取文件 mtime，被 `session_exit` 诊断帧刷新 | 2026-10-01 |
| BUG-030 | 大面积拖选把两侧空档整片填蓝——WebKit 选区填充膨胀只认裁剪边界 | 2026-10-01 |
| BUG-031 | 输入法选字回车直接发消息——WebKit 上 compositionend 先于 Enter keydown 到达，Lexical 核心 isComposing 守卫失效 | 2026-10-01 |
| BUG-032 | 输入框按一下 Esc 焦点外流、必须鼠标点回来——RichTextPlugin 在 EDITOR 优先级绑了 editor.blur() | 2026-10-01 |
| BUG-033 | 会话树页进入停在最顶端、且条目只能鼠标操作——落底判据挂在挂载上 + 无键盘导航 | 2026-10-01 |
| BUG-034 | 供应商报错（配额/鉴权）不进消息区——失败原因只存在于 assistant 的 `errorMessage` 字段，翻译层无此分支 | 2026-10-01 |
| BUG-035 | 统计行整轮不刷新、压缩后 token 倒退——口径取成「活动窗口筛选」且只在 turn 收尾推送 | 2026-10-01 |
| BUG-036 | 升级底座 18.5.0 后 host:build 加载期即炸——build-host.ts 深依赖 pi-natives 内部模块，上游导出改名 | 2026-10-03 |
| BUG-037 | Windows 上 check-style-tokens 误报 shadcn 基件 9 处违规——vendor 目录排除被反斜杠路径击穿 | 2026-10-03 |
| BUG-038 | Windows 终端默认起 PowerShell 5.1 不跟随用户 pwsh 7——默认 shell 硬编码 powershell.exe，无探测 | 2026-10-03 |
| BUG-039 | 项目打开后终端起始目录落在用户主目录——无活跃会话时空 cwd 回落宿主 process.cwd()（GUI 启动目录） | 2026-10-03 |
| BUG-040 | 发消息后「工作中 Ns」紧贴气泡被渐隐吞掉——贴底目标把 sticky 底部占位的 36px 算进内容 | 2026-10-03 |
| BUG-041 | Windows 安装版使用统计永远「同步失败」——桌面宿主分支未声明 worker host，stats 解析 worker 回退编译产物虚拟路径不可加载 | 2026-10-04 |
| BUG-044 | 桌面版 computer use 全不可用——薄入口在 worker 线程 runCli 返回后无条件 process.exit(0)，worker 刚 ready 就被秒杀 | 2026-10-05 |
| BUG-047 | 安装版批准计划后收尾崩——readSdkPrompt 用 import.meta.resolve 运行时读 SDK 包，standalone exe 无 node_modules 可解析 | 2026-10-06 |
| BUG-048 | 批准卡无模型滑条且批准后静默切 default 模型、输入框仍显示旧模型——requestApproval 帧手挑字段漏 slider 等 4 个 + applyRoleModel 后不推 session_model | 2026-10-06 |
| BUG-049 | SSH 测试报错既看不懂又复制不了——Windows OpenSSH 八进制转义外泄 + toast 承担了不可抄的诊断 | 2026-10-06 |
| BUG-050 | 缓存保活自移植起从未布防过——嵌入式宿主只调 initialize 不发 session_start，扩展 config 恒为空靶标默认值 | 2026-10-07 |
| BUG-051 | 重启后电脑控制整体失效——computer.display 存的是 Win32 显示器句柄，开机即换值，底座失配硬失败 | 2026-10-08 |
| BUG-054 | 子代理列表工具数被 IRC 唤醒 turn 清零——每个 wake run 新建 monitor 从 0 计数，宿主原样转发覆盖累计值 | 2026-10-08 |
| BUG-055 | 子代理流式行的模型徽标跑到行中间——`hub-model` 与 `hub-row-acts` 两个 auto 外边距平分剩余空间 | 2026-10-08 |
| BUG-056 | 终端字母间距被撑开近 1.5 倍——WKWebView canvas 量不到用户字体，xterm 单元格宽度多算 53% | 2026-10-08 |
| BUG-057 | 设置页 MCP/技能列表一直加载不出来——stdio 探测收尾 `await proc.exited` 无超时，忽略 SIGTERM 的 Python MCP 服务器永久挂住整帧 | 2026-10-10 |
| BUG-058 | steer 消费时仍排队的消息被「同时消费」且排到 steer 前面——dequeue hook 把两个队列全部文本都广播成消费帧 | 2026-10-10 |
| BUG-059 | 能力卡片不显示插件行与状态徽章——host 编译时 `--external` 排除 legacy 虚拟模块，legacy 插件扩展在编译产物里必加载失败 | 2026-10-10 |
| BUG-062 | 上下文圆环中心的 keepalive 探测计数切走再切回就消失——状态只存「最近一条帧」的单槽，被其他会话的推送覆盖后无补偿 | 2026-10-12 |
| BUG-065 | 升级底座 18.10.3 两处静默失败：bun patch 按行号错位打歪 node_modules、pi-natives 内嵌清单换 zstd 协议致编译产物启动即崩 | 2026-10-13 |
| BUG-069 | Cmd± 缩放后 fork/copy 按钮行与消息列错位——WebKit zoom 子树内 padding-calc 与 margin-auto 居中计算不一致 | 2026-10-13 |
| BUG-067 | ask 弹窗最后一题/单题鼠标点选项不提交——单选「自动翻页」只在非末页分支，末页无鼠标提交路径 | 2026-10-13 |
| BUG-068 | 升级底座 18.10.3 后发消息报 `maybeStartTitleGeneration is not a function`——底座移除该 API，改由会话 `autoTitle` 内部驱动 | 2026-10-13 |
| BUG-071 | Agent 输出尾段发的 steer/排队消息在输出结束后消失——A14 管线下沉丢失 streaming 分支的 prompt RPC + host-idle 竞态无 steer_consumed | 2026-10-15 |
| BUG-072 | 斜杠命令输出（如 /context）并进上一轮正文——命令卡无锚点用户条，被当作该轮 flow 节点追加 | 2026-10-16 |
| BUG-073 | 从 Agent 输出尾的 fork 分叉出的新会话不含该输出——entryId 回填两处错位，切片锚点落到轮内第一条 assistant | 2026-10-16 |
| BUG-074 | 多账号供应商（MiniMax 等 API-key 型）设置的账号优先级对真实请求完全无效——底座按 sessionId 哈希选起始账号，绕过存储顺序 | 2026-10-16 |
| BUG-075 | 安装版远程控制整页 404——Tauri bundle 只映射 host-dist，ui/dist 从未进包 | 2026-10-17 |
| BUG-076 | 远程端 key 失配后「连接中/已断开」无限横跳——握手 401 对 JS 只表现为 1006，落入自动重连梯子 | 2026-10-17 |
| BUG-077 | 设置页「复制访问链接」给出已作废的旧 key——remote_regenerate_key 不广播 settings 帧，remote.url 停留生成前快照 | 2026-10-17 |
| BUG-078 | 远程端 "remote read-only" 弹错三连（点会话/加载瞬间/侧栏展开）——UI 标准链路发写类 RPC（reload_settings/set_locale/set_ui_prefs/set_project_expanded）撞 denylist | 2026-10-17 |
| BUG-079 | 动效全局降级连环案：设置标题歧义致用户误关动效 + 0.01ms 时长覆写钉死 JS 定位浮层坐标 | 2026-10-17 |
| BUG-080 | 排队消息幽灵条目：host-idle 竞态直通消费后 QueueCard 永不清除，编辑报「暂存排队消息不存在: 0」（BUG-071 已知残留转正） | 2026-10-17 |
| BUG-081 | 升级底座 18.11.3：旧补丁 bun 自动适配错位打歪 virtual-module，`bun patch --commit` 中断重装又把错位状态固化成新补丁 | 2026-10-17 |
| BUG-082 | 安装版远程控制整站 404——`staticRoot()` 用 `/$bunfs` 字符串判编译态，Windows 编译版前缀是 `B:\~BUN\root`，判据失效后回落到虚拟路径 | 2026-10-18 |
| BUG-083 | 手机端项目卡片收起时间隙先被顶大再缩回——卡片底距与延迟卸载的会话面板在动画期间「双份换手」 | 2026-10-18 |
| BUG-084 | 状态栏「平均首字」在会话运行中消失——宽度裁剪把 TTFT 排在第一顺位，主栏一变窄即整项 display:none | 2026-10-18 |
| BUG-085 | Git 页中文文件名显示成八进制转义串且暂存必失败——`git status --short` 的 octal 引用形式原样进了 UI | 2026-10-18 |
| BUG-086 | 切本地含 `/` 的分支被静默切到另一个新分支且 exit 0——用短名里有没有 `/` 判本地/远程 | 2026-10-18 |
| BUG-087 | ACP 会话上下文明细卡「活动区」系统性低估 18~28%——运行时计数器从未绑定到已解析模型，长期用字节估算兜底 | 2026-10-19 |
| BUG-088 | 远程控制页「复制访问链接」点击无反应——clipboard.writeText 被拒后静默吞错 | 2026-10-19 |
| BUG-089 | context_status 的压缩清单被底座工具溢出裁剪 head/tail 挖空——ACP 自己的渲染预算从未生效 | 2026-10-19 |
| BUG-090 | 输入框子代理图标只换右栏正文、标签头不动——把常规 tab 当成 composer-only 状态页切换 | 2026-10-20 |
| BUG-091 | 右栏「在外部浏览器打开」对 `file://` 目标报 `Not allowed to open url` | 2026-10-20 |
| BUG-093 | 进入运行中的子代理 transcript 页立刻报「此会话正在被其他进程写入」——轮询把宿主自己对 child jsonl 的追加判成外部进程 | 2026-10-21 |
| BUG-094 | 侧栏「活跃任务」里的会话失去 eject 按钮却仍驻留——前端 LRU 逐出未释放 host 的 socket 挂载，空闲逐出永远跳过它 | 2026-10-21 |
| BUG-095 | 重连是「假重连」——视图冻住、停止无反应；新 socket 没有重放会话挂载，`uiSockets` 为空收不到任何帧 | 2026-10-21 |
| BUG-096 | 上下文明细卡片合计不足 100%——ACP 块令牌漏算图片与 thinking 签名，活跃区最多偏小 51% | 2026-10-21 |
| BUG-097 | 升级 18.12.5 冒烟暴露两处既有缺陷：归档驱逐用恒空的 `msg.sessionId`（池条目泄漏）、归档标志原样路径比较（realpath 拼写漏配） | 2026-10-21 |
| BUG-098 | 18.12.5 时序回归：idle prompt 的 queued 校准帧排在 MCP 挂载等待后（被 capabilities_mcp 插队）；reload 撞上 autoTitle 的 isStreaming 尾巴 | 2026-10-21 |
| BUG-099 | 模型设置页看不到已保存的自定义元数据——目录 id 与 models.yml 行 id 两套约定混用 | 2026-10-21 |
| BUG-100 | 远程/桌面双端不同步——「工作中 Ns」只从本端打开时刻算、对端自动标题不更新、状态帧（模型/推理/屏幕控制/设置/权限）只回请求方 | 2026-10-22 |
| BUG-102 | 重载会话后处理过程「折叠被切断」——journal 中途的 provider 失败条目提前关闭 run，其后同回合的过程行全部平铺 | 2026-10-22 |
| BUG-103 | 点「新建任务」右栏自动展开并冒出文件 tab——welcome 伪槽按会话规则继承了上一个会话的面板布局，还被 LRU 淘汰后反复重建 | 2026-10-22 |
| BUG-104 | 等后台命令期间发的消息在发送端页面上消失——bg job 让 agent_end isTerminal:false、UI streaming 长期滞留 true，host-idle 直通消费既无 steer_consumed 也无回声，气泡永不落地（BUG-080 气泡侧残留转正） | 2026-10-22 |
| BUG-105 | 流式期间发的斜杠命令（如 `/advisor on`）被本地消费后仍留在待发送队列——UI 无条件乐观入队，消费型命令不入底座队列也触发不了 onQueueChange，没有校准帧清行 | 2026-10-23 |
| BUG-106 | kimi provider 下 `/computer on` 开启的 computer use 点输入框图标关不掉——setComputerMode 的 kimi 关闭分支只卸载 kimi-cu，不清底座命令写的 computer.enabled overlay，帧亮态 overlay‖mounted 恒真 | 2026-10-23 |
| BUG-109 | 会话右键菜单开着时该会话流式状态翻转 → 整窗黑屏（React #310）——`streaming \|\| useAppStore(...)` 把 store hook 挂在 `\|\|` 右操作数上，hook 数随数据变 | 2026-10-26 |
| BUG-110 | 点停止后界面永远「工作中」——host 在底座 abort() 返回时就回执，请求卡死的 turn 永不发 turn_end，UI 的 streaming 只认 turn_end | 2026-10-27 |
| BUG-111 | 已结束的子 agent 点进去内容停在最后一轮中途——复用池条目直推冻结的 `entry.transcript`，不读磁盘新增 | 2026-10-27 |
| BUG-112 | 会话内定时任务不走普通用户消息——custom_message 历史回放漏接且无标准气泡 | 2026-10-27 |
| BUG-113 | 思考事件标签与其它标签错开——图标尺寸和 DOM 结构不统一 | 2026-10-27 |
| BUG-114 | 定时会话能执行但打开报「会话不存在」——自动任务创建分支漏注册内存池 | 2026-10-27 |
| BUG-115 | macOS 全屏后侧栏收起/展开按钮仍停在红绿灯右侧——顶部横向留白未随全屏切换 | 2026-10-27 |
| BUG-116 | 用户气泡左侧分支切换块错位——锚定包裹层且 fixed 纵坐标漏除 UI 缩放 | 2026-10-27 |
| BUG-117 | macOS 顶部右侧图标比左侧低——三组头部各自对齐且终端按钮额外下移 | 2026-10-27 |
| BUG-118 | 编译版 webview 保留浏览器行为——拖入图片整页导航成图片、右键出 Reload/检查 | 2026-10-27 |
| BUG-119 | ACP 把持久化图片引用按未知尺寸上限计价——8 张图虚增 96K，明细合计反超总量 | 2026-10-28 |
| BUG-120 | 后台任务期间发的消息气泡被折进折叠组永不显示——agent_end isTerminal:false 让 turnItemStart 滞留，host-idle 回声落地的气泡被下一次 sealRunItems 整段卷走（BUG-104 气泡侧残留） | 2026-10-30 |
| BUG-121 | 后台任务窗口内界面长期「工作中」——streaming 只认 turn_end，bg job 的 isTerminal:false 让该帧永不发出，BUG-110 只补了 abort 一条路径 | 2026-10-30 |
| BUG-122 | 子代理失败只显示 failed 没有原因——translateSubagentEvent 缺 message_end 分支（BUG-034 已知遗留转正） | 2026-10-30 |
| BUG-123 | 文件 tab 看不了图片——默认 320px 面板减去 260px 导航后正文只剩 39px，图片压成缩略图；刷新文件树后永久 Loading | 2026-10-30 |
| BUG-124 | 会话复制按钮只复制最后一段——一轮回复被拆成多个 assistant 条目，item.text 只是尾段 | 2026-10-30 |
| BUG-125 | 重开会话模型被静默换成默认模型——启动期目录缓存缺动态发现模型，hasUI=true 时底座不报错直接回落 | 2026-11-04 |
| BUG-126 | 新会话发消息后立刻 Esc，会话变成死的——abort 抢在 prompt RPC 的 await 之间，回执先到（UI 已收敛），prompt 才 dispatch，此后无 turn 事件、宿主 isStreaming 恒真、归档/逐出被拒 | 2026-11-04 |
| BUG-127 | 在 ACP 压缩前节点分叉，上下文不回压缩前——同文件 leaf 移动后 zone/compressed 沿用压缩时的状态，投影继续滤块渲染摘要；加载路径 rebuild 用全文件 entries 也会让弃用分支上的摘要复活 | 2026-11-09 |
| BUG-128 | 重开会话出现两条同样的提问——加载路径按全文件回放 journal，废弃分支整段重现，且弃用分支时长/plan 模式一并泄漏 | 2026-11-09 |
| BUG-129 | ACP 会话里的 subagent 完全没有自动压缩——`compaction.enabled` pin 经 settings 树读穿到子代理，而 ACP 面根本不进子会话 | 2026-11-09 |
| BUG-130 | 统计页 ACP「状态返回」列永远为空——`projectView` 每请求清空 `#lastStatusTokens`，而拉取与压缩天然跨请求 | 2026-11-09 |
| BUG-131 | ACP 压缩一轮之后 `context_status` 永远返回空清单——ACP 的 journal 取 `getEntries()`（全文件，含废弃兄弟分支），`annotateView` 的 64 条对齐窗口跨不过分支跳空，此后所有块退化成伪 id | 2026-11-09 |
| BUG-132 | 套娃子代理（孙代）在 Agent Hub 永不出现——宿主只订 root 的 `eventBus`，孙代帧发在 `subagentEventBus` 上；磁盘回放也只扫一层且把 parent 硬编码成 Main | 2026-11-10 |
| BUG-133 | 输入框、模型菜单、二级供应商菜单在滚动条出现时横向跳动——自定义 `::-webkit-scrollbar` 让滚动条占 9px 布局宽度 | 2026-11-10 |
| BUG-134 | 日期/时间格式不跟随界面语言——`Intl`/`toLocale*` 全仓未传 locale，另有一批硬编码英文 | 2026-11-11 |
| BUG-135 | 设置页窄窗口控件重叠/溢出——内容列 50vw 与 viewport 媒体查询两个坐标系打架 | 2026-11-11 |
| BUG-136 | 内置浏览器镜像页键盘只通一半——IME/组合键/kd 事件全丢，冒出的按键还串到全局快捷键 | 2026-11-11 |
| BUG-137 | 归档后台会话不回收右栏槽位，且欢迎槽被写脏（BUG-103 残留）——归档后再回欢迎页冒出旧标签 | 2026-11-11 |
| BUG-138 | 点中栏横线跳到用户消息只在弯住时「看似置顶」——目标按 sticky 位移后的 rect 测量，落点插进本轮回复中间 | 2026-11-11 |
| BUG-139 | 设置页下拉框随界面缩放纵向偏移——视觉像素直接写入布局坐标，缺少 zoom 换算 | 2026-11-11 |
| BUG-140 | 设置页 Portal 内容下拉仍播放浮层动画——`#settings` 后代选择器覆盖不到 `<body>` | 2026-11-11 |
| BUG-141 | 桌面代理设置对登录/换 token 无效,且删除系统级 `NO_PROXY` | 2026-11-11 |
| BUG-142 | 浏览器打不开时拿不到授权链接,`openExternal` 失败被吞 | 2026-11-11 |
| BUG-143 | 更新安装未清理宿主、重启不派发 `Exit`、错误归因错步骤 | 2026-11-11 |
| BUG-144 | 打包态缺 `NSMicrophoneUsageDescription`,麦克风静默被拒 | 2026-11-11 |
| BUG-145 | 花名册聚合与统计页按帧重算——memo/缓存用引用做键 | 2026-11-11 |
| BUG-146 | 子代理详情状态串行、截断无标记、点选遮挡、列宽与拖拽 | 2026-11-11 |
| BUG-147 | Schema 下拉随缩放偏移并变宽——Radix 固定偏移与 Portal 宽度双重缩放 | 2026-11-12 |
| BUG-148 | `/goal` 在预算耗尽后行为错乱——`budget-limited` 被当成「无目标」 | 2026-11-12 |
| BUG-149 | ACP 压缩拒绝码声明与实现漂移——发出的码不在声明 union 内 | 2026-11-12 |
| BUG-150 | 侧边聊天终态无区分——取消/中断的提问与「从未回答」同形 | 2026-11-12 |
| BUG-151 | 后台任务失败/取消被显示成「已完成」——四态塌成一个布尔 | 2026-11-12 |
| BUG-152 | 目标预算耗尽在 UI 上不可见——卡片只认 `enabled` | 2026-11-12 |
| BUG-153 | worktree 9 个错误码只有 4 个有文案——其余落进通用失败 | 2026-11-12 |
| BUG-154 | `host/` 不在任何 tsc 项目内——状态字面量漂移无人看守（已全量收口） | 2026-11-12 |
| BUG-155 | 通知授权状态用 if/else 链兜底——未知状态被伪装成「未询问」 | 2026-11-12 |
| BUG-156 | i18n 门禁对动态 key 视而不见——新增状态渲染原始 key | 2026-11-12 |
| BUG-157 | 子代理状态两套平行表——未知状态被谎报成「运行中」 | 2026-11-12 |
| BUG-158 | MCP 连接状态四套词表——「未知」在 UI 上显示成绿色「就绪」 | 2026-11-12 |
| BUG-159 | 自动化状态三套词表 + `lifecycle:"failed"` 死状态 | 2026-11-12 |
| BUG-160 | 冒烟脚本用裸字面量断言状态——拼错不报错且零覆盖 | 2026-11-12 |
| BUG-161 | 拖文件进中栏无反应——按 Tauri v2 载荷里不存在的 `type` 字段过滤 | 2026-11-13 |
| BUG-162 | 远程端收不到命令审批弹窗——审批帧在 `session_created` 之前重放被前端丢弃 | 2026-11-13 |
| BUG-163 | 远程终端无法粘贴——非安全上下文没有 clipboard API，`Ctrl+V` 却被无条件吞掉 | 2026-11-13 |
| BUG-164 | 远程端取消置顶无效且刷新弹回——`set_session_pinned` 在远程写 denylist 里，前端仍乐观更新 | 2026-11-13 |
| BUG-165 | @ 附加会话后气泡显示注入的 `<attached-session>` 原文与其中的 @ 提及卡片 | 2026-11-13 |
| BUG-166 | 缩放命令弹窗上栏越界且滚动少一行——旧矩形算行数、视觉像素算滚动 | 2026-11-14 |
| BUG-167 | 远程刷新后运行中的子代理全部消失——名册 seed 帧发在 `session_created` 之前被丢弃 | 2026-11-14 |
| BUG-168 | 每轮都被要求「强力压缩」——percent 档位线在无窗口时被当成 25/50/75 token，会话永久 L3 | 2026-11-14 |
| BUG-169 | skill 消息不是用户节点——skill 派发只写 custom_message，无 user 行/entryId，编辑置灰且重载后消失 | 2026-11-14 |
| BUG-170 | 远程端代码块复制按钮无效——streamdown 复制按钮在非安全上下文直接 return | 2026-11-14 |
| BUG-171 | ACP 底座接管遇 custom_message 静默让路——视图对齐漏掉真实 entryId | 2026-11-16 |
| BUG-172 | 已发送消息的附件痕迹不全——注释、会话引用、文本附件在气泡里没有 chip | 2026-11-16 |
| BUG-173 | ACP 接管仍落底座 soft 压缩——原始历史地板触发边界，让路原因无日志 | 2026-11-16 |
| BUG-175 | 重排后新消息插到暂存消息前面，且暂存消息永久滞留——回填只挂 terminal agent_end | 2026-11-17 |
| BUG-176 | run 变更卡片缺卡/挂到下一轮——变更追踪只在 terminal agent_end 结算，底座把 end 重标为非终态 | 2026-11-18 |
| BUG-177 | ACP 强制 strong 轮提示为 normal，且未明确承接旧压缩区 | 2026-11-18 |
| BUG-178 | ACP 总量与 provider 实报输入不符（比例估算），且待强力状态自行注入 | 2026-11-19 |
| BUG-179 | 单实例下仍报「此会话正在被其他进程写入」——`sessionBusy` 只在 `activeStartedAt` 非空时看 `isStreaming`，turn 间隙放行 evict 后孤儿写入被轮询判成外部进程 | 2026-11-21 |
| BUG-180 | Windows 路径大小写被当成两个会话——磁盘对账闪回 welcome，重进可能开出第二写入者 | 2026-11-21 |
| BUG-181 | 新建会话侧栏先显示「空会话」数秒——列表帧早于 prompt 落 host 且兜底行 `firstMessage` 恒空 | 2026-11-21 |
| BUG-183 | 消息页数学公式原样显示——`MdSurface` 未接数学渲染且官方插件语法不对齐 TUI | 2026-11-26 |
| BUG-184 | ACP 活跃区按夹紧前的视图给图片计价——底座发请求前只保留上限内的图片，112 张截图的会话活跃区虚高 147K（124.1%） | 2026-11-28 |
| BUG-185 | Windows 点变更卡片「打开」全机卡顿数秒——编辑器探测无条件 `spawnSync(where.exe)` 堵死宿主 + 文件页首屏同步渲染 1500 行 | 2026-12-18 |
---

## 详情

### BUG-001: 新工具标签展开卡显示 `{}` 与「(无输出)」——宿主转发层未同步扩展

**现象**:主对话区为新工具(web_search/ask/debug/github/lsp/记忆五件套)补齐标签行后,行本身渲染正常(图标+中文标签+摘要),但点击展开的内容卡里参数区只有 `{}`、结果区只有「(无输出)」。

**根因**:数据链路是「底座工具事件 → `host/translate.ts` 过滤/摘要 → WebSocket → 前端渲染」,前端渲染层加了新标签,宿主转发层没有同步扩展:
1. `toolArgsForUi()` 是按工具白名单过滤参数的——web_search 的 `query`、ask 的 `questions` 等不在名单,落入默认分支只保留 `path/files/content`,args 被丢光;
2. `summarizeResult()` 只给 bash/shell/eval/hub 提取 `output`、给 read/hub 提取 `details`,其余工具什么都不带。

前端渲染器对缺数据只能回退显示 `{}` /「(无输出)」,不是渲染 bug。

**修复**:`host/translate.ts` ——
1. `toolArgsForUi()` 为 12 个工具补白名单分支(字段与 UI 摘要一一对应),大参数经 `capValue()` 超 8KB 降级截断;
2. `summarizeResult()` 新增标签工具组分支,抽出 `resultText()`(unknown + 类型守卫)提取结果文本进 `output`,截断 20KB;
3. 历史回放路径(`entriesToTranscript`)走同一 `toolArgsForUi`,args 自动恢复;output 回放本就不存在(终端行历史同样无输出),未动。

**教训**:给前端加新工具标签是「跨进程契约变更」,必须三层一起查:前端渲染(ui/tool-labels.js)、宿主转发(host/translate.ts 的 `toolArgsForUi` + `summarizeResult`)、底座参数 schema。行能渲染 ≠ 有数据。已立 RULE-001。

### BUG-002: 思考展开框内嵌滚动两坑——左侧竖线滚走 + 滚动到边界带动外层会话区

**现象**:主对话区思考标签的展开框(`.think-body`),① 往下滚动时左侧区域划分竖线会消失;② 内容滚到最底端(或最顶端)后继续滚动,整个会话区域会被带着向下(向上)滚动。

**根因**:`.think-body` 自己就是滚动容器(`overflow-y: auto`),两个坑都是内嵌滚动容器的经典问题:
1. 竖线是它的 `::before` 绝对定位元素。绝对定位子元素属于滚动内容的一部分,会随内容一起上移,滚多了整条线移出视口;
2. 滚动链传递(scroll chaining):内嵌容器滚到边界后,剩余滚轮量/触控板惯性继续传给祖先 `#stream`,外层跟着滚(顶/底两个方向都一样)。

**修复**(ui/style.css + ui/tool-labels.js):
1. 结构拆分——滚动职责移到内层 `.think-scroll`(max-height/overflow/mask/滚动条/底部虚化全在 inner),竖线 `::before` 留在外层非滚动节点上,不再随内容移动;
2. `.think-scroll` 加 `overscroll-behavior: contain` 阻断滚动链;
3. 同轮排查补齐全部内嵌滚动容器(共 12 处):会话区 `.ed-brief`/`.cmd-card-cmd`/`.cmd-card-out`/`.approval-title`/`#todoList`,右栏 `.bgcmd-code`/`.bgcmd-out`,设置页 `.md-side`/`.md-main`/`.md-main pre`/`.sem-body.form`。

**教训**:加内嵌滚动容器时有两个必查项——装饰元素(线/角标/背景)不能放在滚动节点内(会随内容滚走);滚到边界后的手势会传给外层滚动区(除非 `overscroll-behavior: contain`)。顶层滚动区(`#stream`/`#rightBody`/`#setBody`/`#tasklist`)、fixed 浮层菜单、纯横向溢出容器不受此限。已立 RULE-002。

### BUG-003: 添加供应商卡片 hover 闪烁、点击无反应——渲染函数与 RPC 响应互调成无限重绘

**现象**:「＋ 添加供应商」视图中,鼠标悬停卡片高亮不断闪烁,点击卡片无反应(进不了详情页)。

**根因**:为修「登出后已配置徽标不收敛」,把 `send({type:"get_all_providers"})` 放进了 `renderAddProviderView()`;而 core.js 的 `all_providers` 响应处理器在 `S.mpAddView` 时也会调用 `renderAddProviderView()`。两者互调形成无限循环:渲染 → 发请求 → 响应到达 → 再渲染 → 再发请求…DOM 每轮重建,hover 状态丢失(闪烁),点击瞬间目标元素已被替换(onclick 随之丢失)。

**修复**:渲染函数回归纯渲染,请求只在三个视图入口发——① index.js 点「＋ 添加供应商」按钮;② providers.js 详情页「← 返回」按钮;③ core.js `provider_key_done`(保存 key 成功)。响应处理器保留「更新缓存 + 条件重渲染」,重渲染本身不再发请求,循环终止。

**教训**:给渲染函数加请求前,必须先查该消息 type 的响应处理器会不会调回本渲染函数——会则形成自激循环,请求必须上移到入口。症状识别:UI hover 闪烁 + 点击无反应 ≈ 无限重绘。已立 RULE-003。

### BUG-004: 保存 API key「没有反应」——core.js 调用未 import 的函数抛 ReferenceError

**现象**:供应商详情页粘贴 API key 点保存,界面长时间无反馈,过一会才弹「已保存」toast;左侧供应商列表也不刷新,需手动点击。

**根因**:core.js `models_catalog` 分支写着 `if (S.mpDetailProv) renderProviderDetail();`,但该函数既未 import 也无全局定义——v12 ESM 拆分迁移遗漏。`models_catalog` 推送到达时该行直接抛 ReferenceError,中断当条消息处理(左侧列表渲染全没跑);`provider_key_done` 是下一条独立消息,正常处理弹出 toast,造成「延迟才有反应」的错觉。

**修复**:`models_catalog` 处理改为统一走 `renderModelPage()`(内部按 mpAddView/mpDetailProv/mpRolesView 分发),消除跨文件直调。

**教训**:跨模块函数调用必须核对 import(本仓无 lint 链,无人代查);症状上「部分消息有反应、部分没反应」= 消息处理器中途抛错,优先怀疑 ReferenceError。

### BUG-005: 新建会话发首条消息后闪回欢迎页——底座会话文件懒建与 UI"已落盘"假设竞态

**现象**:新建会话发送"你好",主对话页闪现一下,随即弹回欢迎页;后续回复帧全部丢弃。

**根因**:两层叠加。①底座 `SessionManager` 完全懒建会话文件——`createAgentSession` 后、首条真实内容写入前,磁盘上没有 jsonl(`flush()` 也不建空文件,实测验证);②UI 在 `session_created` 处理尾部立即 `list_sessions` 重拉,`session_list` 里有"活跃会话不在列表→`openSessions.delete`+弹回欢迎页"的清理逻辑,而 `handleListSessions` 只扫磁盘(`SessionManager.listAll()`),刚建的会话必然缺席→误杀。历史上没炸是因为 UI 曾传 `thinking:"off"`,`setThinkingLevel` 的落盘副作用有时碰巧先建了文件(纯运气竞态)。

**修复**:host 侧 `handleListSessions` 把内存会话池(`sessions` Map)中磁盘上还没有的活跃会话兜底并入列表(stub:空 title/firstMessage、messageCount=0、modified=now),按 `entry.cwd` 归入项目。文件懒建语义不变,列表数据源变为"磁盘∪内存池"。

**教训**:跨进程数据契约要以实测为准——UI 注释写的"新会话已落盘"从未被底座保证过;凡是"扫磁盘→对账内存态"的校验,必须先问文件创建时机。诊断利器:脱离 Tauri 直连 host 的 ws 复现脚本(create_session→list_sessions 时序一跑即现)。

**衍生坑(冒烟固化时发现,已一并修复)**:①内存池兜底与 remove_project 语义冲突——已移除项目的活跃会话会把项目顶回列表,兜底循环须跳过 `removedProjects`;②冒烟/临时目录建会话再拉 list_sessions,历史扫描(mergeHistoryProjects)会把临时 cwd 永久写进 omp-desktop.json 的 allProjects——凡触发 list_sessions 的测试脚本必须备份还原该文件(先 kill host 再写回,防退出钩子回写)。

### BUG-006: 点一条排队消息「立即发送」把整队消息都发了——底座注入边界 drain 整队 followUp

**现象**:流式中排 3 条队,点第 1 条的「立即发送」,三条全部被发出,且拼进同一次模型回复(一次 turn_end 里同时含三条的答复)。

**根因**:底座 `runAgentLoop` 的注入边界(工具批次后 / yield 边界 / run 起始 steering poll)会把 steering + followUp 队列 drain 到排空才停——任何留在 followUp 队列的消息都会被当前 run 带走。host 的 `handleSendNow` 只把被点的那条转 steer,没保护剩余 followUp 消息:它们被同一 run 的 yield boundary 依次 dequeue,与被点消息拼进同一轮(`one-at-a-time` 只限制单次 dequeue 条数,不阻止边界处连续 dequeue)。自然排队路径(不点立即发送)同样整队被吃,只是各占一次模型调用;`send_now` 的 steer 注入又触发了 mid-batch/stop 边界的连续 drain,把整队拼进一次调用,表现最差。实测复现:read 工具结束到 bash 结束之间连续三帧 dequeue,turn_end 仅一次、回复 "AAA-DONE BBB-DONE CCC-DONE" 连写。

**修复**(host 层,不动底座):`PoolEntry` 增 `parkedFollowUp` 暂存区,维持不变式「底座 followUp 队列最多留 1 条用户消息(下一个待消费的)」——①流式 prompt 入队后(`handlePrompt` then)、`send_now`、`requeue` 后统一 `parkFollowUpTail()` 修剪,超出部分连同前导隐藏伴随(图片描述)进 parked;②`agent_end`(isTerminal)时从 parked 放回 1 条(`agent.followUp` 原结构回队,保图片)并 `agent.continue()` 触发消费(busy 竞态经 waitForIdle 补一次);③`send_now`/`drop_queued` 的 followUp 索引改按完整视图(底座队列+parked)定位;④`sendQueued` 快照与 turn_end 收尾竞态兜底的 `queuedTexts` diff 都并入 parked,防误判「被吞」而重发。排队消息自此逐轮 FIFO、每轮一条独立 turn。

**教训**:底座队列语义是"流水线"(run 内 drain 到排空),桌面 UI 的队列语义是"逐条可控"——host 层夹在中间必须显式翻译,不能假设「入队后什么时候被消费」与 UI 呈现一致。凡"点一条/删一条"的索引型 RPC,索引必须基于 UI 看到的完整视图,而不是底座物理队列。回归冒烟:`scripts/smoke-sendnow.ts` 三断言(点的那条独立成轮 / 逐帧单条注入 / 其余各占独立 turn)。

### BUG-010: 「立即发送」点击瞬间即分割处理过程 + 放回队列后新过程裸奔不可收缩（UI 层三缺陷，底座一层遗留）

**现象**:①点排队消息的「立即发送」，历史过程立刻被缩起分割，但当时 steer 消息尚未被消费；②随即点「放回队列」，消费后处理过程变两段：分割点前的历史正常缩起，之后新流入的过程原样展开且不进 loop 组（无收缩）；③被放回的消息偶尔从消息流消失。

**根因**(UI 三层叠加，实测帧序复现):①设计违背——`sendNowQueueMsg` 在点击瞬间 `sealRunItems` 预封存并重置 `turnItemStart`，而既定设计是「仅消费时才分割」(`steer_consumed` 处理器本就实现了完整的消费时尾段封存，点击预封存多余且有害)；②点击与放回之间流式推入的过程行落在封存点之前，requeue/drop 的校准逻辑只判 `turnItemStart > items.length` 越界、管不到「点后插入」，这些行永远进不了 loop 组；③`steer_consumed` 找不到气泡时建的兜底气泡只 new 对象从没插进 `s.items` → 消息消失。实测帧序关键事实:`steer_consumed` 先于 `turn_end` 到达。

**修复**(ui/core.js):①`sendNowQueueMsg` 删掉点击时封存/draft flush/turnItemStart 重置，只转队列+推气泡+发 RPC，分割完全交给 `steer_consumed`；②`requeueSteerMsg`/`dropQueueMsg` 删掉失效的越界校准(修复①后 turnItemStart 恒在本轮起点、气泡之前，天然安全)；③`steer_consumed` 重构为先摘气泡→flush draft→封存→气泡落底转正，兜底气泡真正入列，并加 `steerDone` 标记防 RPC 重复推送帧重复补画。回归:Bun+DOM stub 直接驱动真实 core.js 状态机四场景重放(用户路径/正常 steer 注入/重复消费帧/伪 item 放回)全绿。

**遗留假象的二次深挖与最终根因**(用户复测「仍截断+消费瞬间卡死」后定位):插桩证实底座从未卡死——run 内 turn B 秒级跑完；真正的元凶在 host 翻译层 `translateEvent`:它只把 `agent_start`/`agent_end` 映射为 UI 的 turn 边界，**run 内每个真实 `turn_start`/`turn_end` 全部吞掉**。排队消息消费的续轮发生在同一 run 内 → UI 完全看不见轮次边界 → steer_consumed 之后状态机等不到 turn_start(B)/turn_end(B)，working 行空转=「卡死」观感，气泡/封存全部错乱。底座 `#prepareQueuedUserMessages` 预处理实测 <1ms 完成，排除。

**最终修复**(对齐 ZCode 协议设计——turn 边界是服务端权威投影，turnHeader 行显式下发，「不得由 UI 重猜」):①translate.ts 转发真实 `turn_start`/`turn_end`(每模型轮各一帧，turn_end 带本轮 usage)，`agent_end` 映射的收尾帧标 `runEnd:true`(整 run 用量+entryId 回填载体)，移除 agent_start 的 turn_start 映射；②UI turn_end 处理按 runEnd 分级——轮内帧只封存过程，runEnd 帧才做 entryId 回填/列表刷新/系统通知；③`steer_consumed` 气泡查找穿透 loop 组(turn_end 可能先到、把气泡封进组里)，组内摘除后空组一并移除。回归:状态机三场景 9 断言全绿 + freeze 复现端到端 9s 完成(此前 200s 超时)+ queue-smoke/smoke-sendnow 通过(smoke-sendnow 按 runEnd 过滤收尾帧、注入轮以首次 steer_consumed 定位——send_now 会 abort 原轮，其空尾轮也完成于点击之后)。

**教训**:①「分割」这类时序语义只能有一个权威时机(消费时刻)，预览态(点击)做持久化结构变更必然在取消路径(requeue/drop)上漏；②事件语义以实测帧为准，不能按直觉推(steer_consumed 先于 turn_end、单 run 多轮是常态)；③协议层的「近似映射」(agent_start≈turn 开始)在复合场景(单 run 多轮)下必然失真——轮边界必须逐帧权威下发，这是 ZCode turnHeader 设计的由来。

### BUG-007: 长流式会话把应用卡死——esbuild 未设 NODE_ENV,React 开发版打进生产包

**现象**:会话跑一段时间后应用假死:点击无响应,仅会话列表 spinner 与滚动条仍可动(合成线程动画)。宿主进程与 WS 连接均正常(直连探测 RPC 秒回)。

**诊断**:`sample` 抓 WebContent 进程:JS 主线程 100% 卡在微任务内连环正则。Chromium 复现页注入 RegExp 计数心跳(经独立 WebSocket 上报,冻结后读最后一份):每 300ms `^(aria)-…`/`^on.` 正则执行 5.5 万次——是 react-dom 开发版的属性名校验(possibleStandardNames)。`ui:build`(esbuild)未 `--define:process.env.NODE_ENV=production`,bundle 2.1MB 含 `scheduler.development.js`;流式 delta 每 100ms 全树重渲染 × dev 版每属性设置都跑校验正则 → 主线程烧穿。

**修复**:①`package.json` ui:build 加 `--define:process.env.NODE_ENV='\"production\"'` + `--minify`(bundle 2.1MB→870KB,零 development);②顺带 `AssistantMsg` 加 `React.memo` + `useMemo([text])`(历史消息跳过 markdown 重解析,流式渲染的正确防御,单靠它挡不住 dev build);③子代理 text_delta 并入 100ms 合并渲染。

**教训**:React 应用进打包链,构建脚本必须显式钉死 NODE_ENV=production——esbuild 不像 CRA/Vite 自带。诊断手法:CSS 动画仍在转 ≠ JS 活着(合成线程);「注入计数器 + 旁路上报,冻结后读末份」可在不可调试环境里定位热点。**注意**:headless 浏览器复现环境的「标签页挂起」会假死(tab worker 被回收,渲染进程 CPU≈0%),勿当真——只信 `sample`/CPU 实证。

### BUG-008: Profile 菜单缺 default 选项——宿主冷启动 >15s,UI 连接失败后永不重试

**现象**:打包应用设置页 Profile 下拉只有当前一项(如 omp-desktop),看不到 default;重启应用时好时坏。宿主侧数据始终正常(直连 ready 帧 availableProfiles 三项齐全)。

**根因**:两级叠加。①宿主冷启动慢:applyProfile 里 `modelRegistry.refresh()` 走代理网络,READY 可晚于 15s;②`lib.rs ws_url` 只轮询 15s,超时即 Err;③前端 `connect()` 对 ws_url 失败/WS 断线**一次性放弃,永不重试** → `S.hostSettings` 为 null → GeneralPage 走 fallback `[activeProfile]` 渲染单选项。网络快时 15s 内就绪故「时好时坏」。

**修复**:①`lib.rs` ws_url 轮询 15s→60s;②store.js `connect()` ws_url 失败 3s 重试、onclose 3s 自动重连。

**教训**:**残缺的 fallback 是静默撒谎**——`profiles: [activeProfile]` 把「没数据」伪装成「只有这一个选项」,用户看到的是假清单。可选列表数据缺失时应显式禁用/提示,而不是拿当前值充数;任何「启动竞态窗口」类 bug 必须配重试闭环,一次性失败 = 把瞬态固化成永久错误。以后:凡 UI 有「等待宿主」依赖,connect 必须幂等可重入——此项为验收红线。

**BUG-007 补充(第二轮,同日晚)**:装 NODE_ENV 修复后用户复测仍卡死,且 spinner 也停转(WebContent 进程级饥饿)。再采样:递归 JIT 帧(React fiber 递归 render)+ 正则风暴 + GC allocateSlowCase。Chromium 从未真复现(V8 有回溯限制;headless 标签挂起是假冻结,渲染进程 CPU≈0 即可识别)——**该 bug 是 WKWebView/JSC 特有放大**。最终热点:`ui/icons.js icon()` 每次调用跑 `width="\d+" height="\d+"` 替换正则,每个 Icon 组件每帧都调——全树重渲染 × 数千组件 × 正则 + fiber 分配 GC 风暴。补修:icon 同名+同尺寸变体缓存(查表零正则);曾试给 ToolRow/ThinkingRow/UserMsg/ApprovalCard 加 React.memo,因组件内 13 处就地改 `item.expanded/cmdExpanded` 等交互态会吞掉展开交互,已回退——依赖「生产 React + icon 缓存 + AssistantMsg memo」三层。验收红线:UI 打包产物 grep 不得含 `development`(React 生产链);图标变体必须缓存。

### BUG-009: 工具循环被拆成每轮一行「已工作 x 秒」——封存时机绑在轮帧而非 run 帧

**现象**:多轮工具循环的回复实时展开成 N 行独立的 loop 组摘要(N=模型轮数),时长/usage 都是单轮口径;重开会话又合并回 1 行——同份数据两种呈现。

**根因**:BUG-007 修复(commit 464131d)让 host 逐帧转发真实 `turn_start`/`turn_end`(每个模型轮一对,排队消费可见性依赖它),但 UI 的 `sealRunItems()` 仍无条件挂在每个 `turn_end` 上——每轮各封一组;`turn_start` 每轮重置 `turnStartAt`/`turnItemStart`,时长从不是累计。重载路径 `entriesToTranscript` 一直按整 run 分组,故重开即"回弹"。

**修复**(ui-src/store.js):①`turn_start` 仅在 `turnItemStart == null`(run 首轮)初始化计时与起点;②轮内 `turn_end`(runEnd:false)只收尾草稿提前返回,不封存不停表;③封存移入 `runEnd` 帧分支,usage 用其整 run 累计、时长取 run 起始。steer 消费预封存路径不变(消费时刻仍即时封存)。验证:3 次工具调用的 run,实时 1 组(5s/22.8K),重载 `entriesToTranscript` 输出同构 1 组。

**教训**:协议语义从「run 级近似」改成「逐帧权威」时,所有依赖旧粒度的消费端(封存/计时/usage 口径)必须逐个对齐新粒度——半改(只加 runEnd 标记不挪封存点)等于没改。另:主页侧栏左下角 profile 名硬编码 omp-desktop 一并修复(绑定 `S.hostSettings.activeProfile`,与设置页同源)。

**BUG-007 补充(第三轮)**:prod React + icon 缓存后仍卡(时间变长=曲线被压低但斜率仍在)。sample 同签名(React 递归 + RegExpTestString 风暴),排除 LightweightDiff(有 useMemo,收起态不解析)与 thinking(纯文本)后锁定:**流式尾巴对不断增长的 draft 全文每 100ms 重跑 markdown 管线——每行 ~6 个 test + renderInline 的 exec,O(n²) 累积,回复越长每帧越贵**。修复:流式态改纯文本渲染(`.stream-plain`,pre-wrap),turn_end 定稿 push 为历史条目后才由 AssistantMsg 做一次 markdown 解析(memo 下仅此一次)。教训:**任何"对增长中的全文做全量变换"的流式渲染都是 O(n²)**——流式期间只许增量/纯文本,富文本变换留给定稿时刻;这是流式 UI 的硬性设计约束,违者必卡。

**BUG-007 补充(第四轮,2026-10-13)**:引擎换代后流式尾巴恢复 markdown 渲染。第三轮把流式尾巴降级为纯文本(`.stream-plain`)的根因是旧自研管线对增长全文每帧全量重解析(O(n²));现引擎 streamdown 按块 memo,追加 token 只重解析末尾不完整块,O(n²) 前提已不成立。`MessagePage.tsx` 流式尾巴改走 `AssistantMsg streaming`(MdSurface/streamdown 全管线,含 shiki 染色),`.stream-plain` CSS 已删。回归守门:`scripts/smoke-stream-md.ts`(21KB draft、生产 100ms 帧节奏断言流式中 markdown 结构存在/无 setState 循环告警/单帧开销有界)。已证实边界:渲染节奏 <16ms 时 shiki 高亮 effect 会触发 React 嵌套更新上限告警(happy-dom 下每 52 帧一次,生产 100ms 节奏不复现);超长回复(>100KB)在 WKWebView 的实机帧耗未测,若再现卡顿先把流式尾巴染色降级为候选方案。
### BUG-011: 前端一断开连接宿主进程即崩——ACP 提交误删 pty import 整行

**现象**:WebSocket 客户端断开后，宿主进程抛 `Uncaught Exception: ReferenceError: disposeTerminalsOf is not defined`（`host/host.ts` 的 `close` 处理器）并直接退出（exit=1）。用户侧表现为：刷新前端 / 关窗 / 网络抖动后整个会话池消失，重连拿到空池。启动与 `READY` 一切正常——只有断开路径触发，故常规冒烟看不见。

**根因**:`6fd7c72`（feat: ACP 压缩执行引擎）插入 `acp-state.ts` / `acp-context.ts` 两条 import 时，把相邻的 `import { createTerminal, disposeTerminalsOf, terminalFor } from "./pty.ts";` **整行替换**掉了（该行由 `35e3f00` 引入，main 上健在）。三个符号在 host.ts 内仍被引用（终端 RPC 三处 + close 一处），而本仓无 tsc/eslint 门禁，编译期无人代查 → 只在运行期暴露：终端 RPC 报错、`close` 处理器直接把进程带崩。

**修复**:恢复该 import 行（`host/host.ts` 导入区，紧随 acp 三条之后）。验证：隔离配置根启动宿主 → WS 连接 → `get_settings` → 主动断开 → 进程存活（exit=0）；修复前同流程稳定复现 exit=1。

**教训**:①编辑 import 区块时禁止整行替换相邻既有 import——新增一律插入；②删除/替换任何 import 名后必须 grep 该符号在本文件的使用点；③本仓无 lint 链，「启动即 READY」覆盖不到 close 路径，host 改动后必须单独跑一次「连接 → 断开」存活检查。已立 RULE-004。

**同源误删（已一并修复）**:同一提交还把 `createAgentSession({...})` 的 `sessionManager,` 传参吞掉（main 上有）。取证（隔离配置根，单元级对比）：**传参**时 `session.sessionFile === manager.getSessionFile()`（同源）；**不传**时 host 的 manager 指向 `…11b4-7284….jsonl`、SDK 实际写入 `…11b7-7462….jsonl`——两个不同文件，`entry.manager` 沦为孤儿。用户可见后果［推理，需真实对话历史才能端到端复现，隔离环境无凭证］：`rename_session` 写到孤儿文件；`compact_session`/`branch_session` 用 `entry.manager.getEntries()` 重建 transcript，孤儿 manager 读空 → 消息清空。已恢复该行，`scripts/smoke-features.ts` 全绿（含 rename 标题落盘生效、池外 rename、compact 结构合法）。

### BUG-012: 代码块染色显示成另一个代码块的原文——染色缓存键只取首尾 100 字符

**现象**:`ui-src/lib/highlighter.js` 的染色结果缓存以「主题 + 语言 + 长度 + 首尾各 100 字符」为键。中段不同、长度与首尾相同的两个代码块命中同一条目，而 `CodeTokens` 直接渲染 `token.content`——撞键位置显示的是**另一个代码块的原文**，不只是配色错。

**根因**:键刻意不含中段（沿用 ZCode 写法，注释称「避免整段 code 做键的内存翻倍」），两个前提都不成立：① 长度 + 首尾不足以标识内容；② 该写法没省下内存——缓存值本身存着全量 tokens（含逐 token 的 `content`），原文在内存里本就有一份完整副本。同一缓存还**无淘汰**，长会话里读过的每个文件/diff 永久留一份。

**修复**:键改为完整内容的双种子 FNV-1a 64 位哈希（单 32 位在数万个块下碰撞概率已到千分之几）；缓存改为按总字符数封顶（2M）的 LRU（Map 插入序，命中即 touch）。验证：构造长度/首尾相同、中段不同的两块，断言各自得到自己的内容（PASS）；塞入超上限内容后断言队首被淘汰、队尾仍在（PASS）。

**教训**:为省内存而弱化缓存键，必须先确认「缓存值是否已持有原文」——持有的话，弱化键只买到碰撞，没买到内存。

### BUG-013: 同一会话文件被两个 AgentSession 同时持有——load_session 不查会话池

**现象**:`handleLoadSession` 无条件 `SessionManager.open` + `createSessionCore`，不检查该 path 是否已在 `sessions` 池中。

**根因**:前端正常路径用 `openSessions.has(path)` 短路（已打开就直接激活、不发 `load_session`），掩盖了宿主侧缺失的幂等。前端一旦对**池内已有**的会话发 `load_session`（页面 reload 后点击、或前端会话 LRU 驱逐后切回），宿主即为同一文件新建第二个条目：旧条目连同它的 ws 订阅一起泄漏在池里，且两个 AgentSession 各自落盘同一文件（互相覆盖）。

**修复**:`handleLoadSession` 先扫池内同 path 条目，命中则复用——仅在 ws 变化时（前端 reload）`unsubscribe()` + `attachEntry` 重挂订阅（旧订阅发往已关闭的连接，事件会丢），随后重推 `session_created` / `messages` / context 快照。为此 `PoolEntry` 增 `attachedWs` 字段。验证：连发两次同一 path 的 `load_session`，断言 sessionId 不变、宿主日志出现「复用池内会话」且只新建一次、两次历史条数一致（均 PASS）。

**教训**:宿主会话池的键是 path，前端的「已打开」判断**不是**宿主的幂等保证——凡前端可触发的加载入口，宿主都要自己查重。

### BUG-014: 折叠左侧边栏整界面白屏——Sidebar 的 useRef 落在折叠早退之后

**现象**:折叠左侧边栏（顶栏按钮 / 原生菜单 toggle-sidebar / 新增的 ⌘B），整个界面白屏：React 抛 `#300 Rendered fewer hooks than expected`，根容器被卸载，`#root` 清空。

**根因**:`ui-src/components/Sidebar.jsx` 的 `const manageSnap = useRef(null)`（清理模式进入前的展开/条数快照）声明在 `if (collapsed) return <aside id="sidebar" className="collapsed">` **之后**——展开态渲染 9 个 hooks、折叠态 8 个，React 判定 hook 顺序被破坏并卸载整树。该早退分支此前没有任何入口（⌘B 只在设置页「键盘快捷键」登记过、从未绑定，原生菜单项也没人点过），所以问题一直静默存在。

**修复**:把 `manageSnap` 提到早退之前，与其他 ref 同处声明。验证：preview 页面（`?preview=1`）派发 `meta+b`，`#sidebar` 在 `collapsed` 与空 class 之间往返，`tab.errors()` 为空。

**教训**:组件里任何 `if (cond) return` 早退都必须位于**全部 hooks 之后**；折叠/空态早退是最容易埋 hook 顺序坑的位置，且只在状态第一次切换那一刻才炸。长期无入口的早退分支等于埋雷——新增快捷键/菜单项把它接上时才会引爆。已立 RULE-005。

### BUG-015: customTools 全部不可用——runner.initialize 传空 actions 让 ctx.model 抛 TypeError

**现象**:新增的内置工具 `read_session_context`（历史会话检索）在真实会话里调用必失败，模型转述工具错误 `getModel is not a function`（重试同样报错）；而直接调 `execute()` 的单元探针完全正常。历史日志里同一错误早已出现——`~/.omp/logs/omp.2026-09-20.95327.log` / `omp.2026-09-22.62934.log` 有 `Custom tool onSession error`（`tool: "tui"`）同样文本，当时未追。

**根因**:`host/host.ts` 的 `entry.session.extensionRunner?.initialize({}, {}, {}, uiCtx, "rpc")` 把第 1、2 参传成空对象。`ExtensionRunner.initialize` 对 contextActions 是**直接赋值**（runner.ts:695 `this.#getModel = contextActions.getModel`，没有 `??` 兜底），空对象 → `#getModel === undefined`；而 SDK 每次执行 customTool 都先经 `createCustomToolContext(ctx)`（sdk.ts:987）求值 `ctx.model` → `getModel()` → TypeError。后果：**整个 customTools 面在真实会话里不可用**（ACP 五件套同此，只是 `acp.enabled` 为 false 时未暴露），只有绕开 SDK 包装层直连 `execute()` 的探针看不出来。

**修复**:`initialize` 按官方契约补全 actions / contextActions（照 `modes/acp/acp-agent.ts:2563-2645` 映射到 `entry.session` 的既有 API：sendCustomMessage / appendCustomEntry / getEnabledToolNames / model / abort / getContextUsage …）；第 3 参从 `{}` 改为 `undefined`——空对象同样会把 `#waitForIdleFn` / `#newSessionHandler` 等赋成 undefined（runner.ts:704 是 `if (commandContextActions)` 守卫），只有 undefined 才保留 runner 的 no-op 默认。验证：真实宿主 + 真实模型（`scripts/probe-tool-ab.ts`）调用 `read_session_context` 返回 `# Session context matches`（修复前同一路径报 `getModel is not a function`）；`smoke-approval` / `smoke-features` / `smoke-newsession` 全绿（审批 gate 仍走 initialize 注入的 uiContext）。

**教训**:调用 SDK 这类「多参装配」入口（`initialize(actions, contextActions, commandContextActions, uiContext, mode)`）时禁止用空对象占位——SDK 内部多为直接赋值而非 `??` 兜底，空对象会把 handler 变成 undefined，把错误推迟到低频路径（工具调用 / 命令 / 生命周期事件）才炸。新增 customTool 必须走一次「真实模型调用」的端到端验证：`execute()` 单元探针覆盖不到 SDK 的包装层。

### BUG-016: /goal 模式运行中整窗口黑屏——读取行展开态早于内容到达，dc.text 炸渲染

**现象**:开启 /goal 模式跑一会（约在 goal 栏第一次刷新前后），整个应用窗口变黑，无报错、不可恢复，只能重启。

**根因**:`ui-src/components/chat/parts.jsx` 的 `ReadRow` 展开体无条件读内容：

```jsx
const open = item.readExpanded && !closing;          // 不看内容是否已到
const dc = item.details?.displayContent;             // 可能是 undefined
{open && <ReadBrief text={dc.text} … />}             // ← undefined is not an object (evaluating 'l.text')
```

`readExpanded` 有两条置位路径都先于内容：
1. 「工具运行中默认展开」(expandToolOutput) 在 `tool` 事件起始就置 true，而 `details` 要等 `tool_update` 帧才到——两帧之间只要发生一次渲染就炸；
2. 目录读取（`details.isDirectory`）永远没有 `displayContent`，展开态必炸。

React 无错误边界 → 渲染异常卸载根容器 → 深色主题下即「黑屏」（与 BUG-014 同症状类别）。与 goal 栏更新只是时间巧合（都在 turn 活动期）；是否命中取决于两帧之间有没有插入渲染，故 WKWebView 高负载流式下必现、Chromium 无头回放 300s 从未命中。

**修复**:
1. `parts.jsx ReadRow`——`open` 加 `&& !!dc` 守卫，`hasContent` 复用同一 `dc`。回归验证注入三种形状（目录+自动展开 / 文件+details 未达 / 正常可展开）：无错误页、目录行正常、正常展开不受影响。
   - 后续（2026-09-24）把「内容缺失」的两种语义显式化：`running`（tool 帧到 tool_update 之间）扩为**所有工具**置位，判定改为 `canOpen = !isDirectory && (!!dc || running)`，结果未到时展开体渲染转圈占位（`parts.jsx` 的 `Spin`），非 running 才回落「（无输出）」。工具行/编辑行/读取行/终端卡/内容卡/后台命令页/子代理工具行统一用该占位；轮收尾与宿主重启时由 `clearRunningTools` 复位 `running`，避免中断路径留下永久转圈。
2. 新增 `ui-src/components/ErrorBoundary.jsx`，`main.jsx` 以边界包裹 `<App/>`：渲染异常落地为可见错误页（错误信息 + 组件栈 + 「重新加载」），不再丢现场。本次根因正是靠错误页吐出的组件栈（`Ig`→`ReadRow`）在压缩产物里一步定位的。

**教训**:①「展开状态」与「展开体所需内容」是两件事，置位 expanded 的路径若早于内容到达，渲染判定必须把内容存在性一并纳入，否则是渲染时序炸弹；②「整窗口黑/白屏」在本栈 = React 根被卸载的确定性症状（BUG-014、BUG-016 两次），第一道防线永远是 ErrorBoundary——没有它，每次渲染崩溃都是一次不可诊断的现场丢失；③应用二进制嵌入 UI 资源（`frontendDist: ../ui`），前端改动必须重新 `tauri build` 才进得了已装应用，只 `bun run ui:build` 用户看不到。

### BUG-017: 快速上滚消息流跳动/闪烁——content-visibility 首轮 120px 估算纠偏落在视口

**现象**：长会话往上滚快了，消息流出现跳动和闪烁（无滚动输入的瞬间内容位移）；同一会话全部消息渲染过一次后再滚就正常。

**根因**：`ui/style.css` 曾给 `#stream > *` 加 `content-visibility: auto; contain-intrinsic-size: auto 120px`（5a1d447「渲染内存闸门」）。从未渲染的消息按 120px 估算占位，真实高度 38~5000px；快滚时一批刚进视口/邻近元素从估算态切到实测态，尺寸突变把视口内容整体推移——回路实测**无滚动输入帧锚点位移 81px**、scrollHeight 单帧纠偏 3.2 万 px。`auto` 只在渲染过一次后记住实测尺寸，故「全部加载完一次再滚就好了」；闪烁是同根的绘制侧表现（先空白后绘制）。

**回路**：`?preview=1` 注入 160 条高度差异消息 → 落底 → 5×(-1400px) wheel 风暴并发逐帧采样，判据「|ΔscrollTop|<0.5 且 |Δ锚点.top|>4px」。修复前稳定红（81px），修复后绿。

**修复**：删除该规则（原地留防回归注释）。A/B 实测规则无收益：cv=on 累计布局 26.7ms vs cv=off 10.3ms（反复 skipped↔relevant 切换反而多付布局账），DOM 节点数与 JS 堆无差（4865/4867、均 12.8MB）；656MB 闸门的实际功臣是同 commit 的染色缓存封顶与三处 LRU，均保留。更重的 shiki 会话未单独测［推理］。

**教训**：①不布局就不知道高度——「首轮跳过布局」与「滚动几何稳定」不可兼得，估算器只能减小误差不能消除，行高 38~5000px 列表的正解是虚拟化（docs/openbitfun-borrow-ui.md U4.3）；②性能闸门类改动必须带 A/B 基准入账，否则事后分不清哪颗药丸真正有效；③「无输入帧的锚点位移」是快滚跳帧的可靠判据，比肉眼录屏可断言。

### BUG-018: 下拉列表键盘上下箭头切换选择时不自动滚动——仅改 index 未联动 scrollIntoView

**现象**:侧栏会话搜索卡片（`SidebarSearch`）及各类带结果下拉列表，当条目数较多触发浮层纵向滚动（`max-height: 260px; overflow-y: auto;`）时，按键盘 `ArrowDown`/`ArrowUp` 键切换高亮项，光标高亮超出可视区域后浮层不跟随滚动，选中的项目被遮挡在可视区之外。

**根因**:组件在键盘事件响应中仅通过 `setSelectedIndex` 更新 React 内部选中索引（继而给 DOM 节点切换 `.on` 类名），没有联动容器滚动。浏览器原生的键盘焦点默认落在输入框（`<input>`）上，非聚焦的列表节点类名改变不会自动触发原生滚动视口调整。

**修复**:
1. 浮层滚动容器挂载 `listRef`；
2. 引入 `isKeyboardNavRef` 区分键盘切换与鼠标 hover；
3. `useEffect` 监听 `selectedIndex`，在键盘导航时获取激活项调用 `activeEl.scrollIntoView({ block: "nearest" })`；
4. 筛选列表重算时调用 `listRef.current?.scrollTo({ top: 0 })` 复位回顶端。

**教训**:凡支持键盘上下键切换高亮项的滚动交互容器，「修改选中索引」必须与「DOM 节点 `scrollIntoView({ block: "nearest" })`」成对实现，禁止只改索引丢掉视口对齐。已立 RULE-007。

### BUG-019: 主对话区收纳父标签展开后子标签点击弹窗失效——patchGroupSub 找错对象且展开 WeakMap 引用丢失

**现象**：主对话区域中由多个工具折叠合并的收纳父标签（如多文件查阅、多文件更改、多个终端命令等）展开后，内部各个子标签（如具体的单文件“查阅”行）点击展开/弹窗无响应。

**根因**：
1. `parts.tsx` 中的 `patchGroupSub` 原本假设底座 store 的 items 数组中存在带 `group` 字段的复合条目，通过 `it.role === "tool" && it.group.includes(sub)` 进行查找。但实际上查阅/更改/终端组仅是 `items.tsx` 在 `renderItems` 时动态组合的视图结构，底座 store 中的 `ChatItem` 都是平铺存储的，`it.group` 永远不存在，导致 `patchGroupSub` 找不到条目直接返回空对象，状态从未更新；
2. 组首条目不可变更新后引用变化导致 WeakMap 失效：子项展开状态存储在 WeakMap（`rdExpand` / `chgExpand` 等）中，当不可变更新产生新对象时，WeakMap 仍挂在旧对象上，导致后续重绘时展开状态丢失。

**修复**：
1. `groupExpand.ts`：将分散在 `EditRow.tsx`、`ToolRow.tsx` 等处的 `rdExpand`、`chgExpand`、`cmdExpand`、`devExpand` 统一收纳，并新增 `migrateGroupExpand(from, to)` 函数；
2. `parts.tsx`：重构 `patchGroupSub`，遍历 items 及 loop items 时直接比对 `it === sub`，在不可变拷贝替换条目时调用 `migrateGroupExpand(sub, next)` 同步迁移 WeakMap 状态；在 `patchActiveItem` 中同步挂接状态迁移。

**教训**：
1. UI 渲染期动态构造的虚拟组结构（Virtual/Derived Group）不能直接等同于 Store 持久化层的数据结构。在向下派发针对子项的更新器（Updater）时，必须明确更新的目标是在 Store 真实存在的条目引用还是 Derived 视图对象；
2. 基于 WeakMap 绑定对象引用记录组件展开状态时，任何不可变拷贝（`{ ...item }`）都会切断键值关联，必须配合引用迁移机制（Migration）或改用稳定的唯一 ID。

### BUG-020: 点击几百行读取记录展开延迟 1-2S 无反馈——微任务执行高亮 tokenize 阻塞首帧绘制

**现象**：点击包含数百行文本的阅读记录展开卡片时，界面卡顿 1-2 秒且没有任何视觉反馈（小箭头不转、弹窗不展开），随后突然弹出。

**根因**：
1. `highlighter.ts` 在 `getHighlighter().then(...)` 的 Promise 微任务（Microtask）中直接同步执行了 `h.codeToTokens(code)`。基于纯 JS 正则引擎处理 500+ 行代码耗时超过 1000ms；
2. 微任务队列在清空前，浏览器渲染管道无法执行 Layout 与 Paint。导致 React 虽然已提交首帧 DOM，但浏览器无法绘制展开入场动画和纯文本，界面被同步卡死 1-2 秒；
3. `ReadBrief` 之前缺乏行数上限截断保护，如果底座读取上千行文本，会无节制全部挂载 DOM 并送入高亮引擎。

**修复**：
1. `highlighter.ts`：将未命中缓存的 `codeToTokens` 调度至宏任务（`requestAnimationFrame` + `setTimeout`），确保首帧纯文本与展开动画优先渲染完成（0ms 响应），随后在后台异步计算语法上色；
2. `parts.tsx`：为 `ReadBrief` 添加 `MAX_READ_BRIEF_LINES = 500` 渲染保护，超出部分截断并提示点击文件名在右侧边栏查看完整文件。

**教训**：纯 CPU 密集计算（如分词/语法着色/正则引擎）绝不能在 Promise 微任务队列中同步运行，必须移至宏任务让出浏览器首帧渲染周期。

### BUG-021: 终端复合标签内子命令未做超长截断——chg-body 未 stretch 且 chg-item flex-wrap 导致溢出

**现象**：独立终端标签中的超长命令会在单行内截断并展示省略号，但在终端复合标签（连续终端命令合并组）内部，子命令超长时直接溢出撑爆容器，没有进行文本截断。

**根因**：
1. 父级 `.chg-body` 被设为 `align-items: flex-start`，子行宽度随内容伸缩（fit-content）；
2. 组内行 `.chg-item` 带有 `flex-wrap: wrap` 且缺少 `max-width: 100%` / `box-sizing: border-box`，导致其内部包含的长命令文本将行容器无限向右撑开，破坏了 flex item 的收缩与省略号截断机制。

**修复**：
1. `style.css`：将 `.chg-body` 修改为 `align-items: stretch; max-width: 100%; box-sizing: border-box;`；
2. `style.css`：将 `.chg-item` 修改为 `flex-wrap: nowrap; max-width: 100%; box-sizing: border-box; overflow: hidden; padding: 5px 15px 5px 0;`，并给内部图标与箭头置 `flex: none`；
3. `html[data-code-wrap="on"]` 补充支持 `.chg-item .c-tx` 换行。

**教训**：嵌套组内行的容器宽度必须受上层边界约束（`stretch` + `max-width: 100%`），文本超长截断必须依赖 `flex-wrap: nowrap` 与 `min-width: 0`。

### BUG-022: 标签弹窗卡片滚到底带动外层消息流滚动——ldiff 漏 contain 且 WKWebView 边界 wheel 渗透

**现象**：在主对话区各个标签弹窗（读取卡片、diff 卡片、终端卡片、思考卡片等）内部滚动时，当内容滚到最底端或最顶端后继续滚动，外层的会话消息页面（#stream）会被连带滚动。

**根因**：
1. `.ed-brief` 虽然声明了 `overscroll-behavior: contain`，但自身为 `overflow: hidden`，实际产生滚动的子容器 `.ldiff` / `.ed-brief > .ldiff` 未声明 `overscroll-behavior: contain`，导致滚动链向上传递；
2. macOS WebKit（Tauri WKWebView）内核对触控板动量惯性滚动与边界滚动存在特性：即使设置了 CSS contain，在元素已到顶/底或指针落在不可滚动间隙时，依然可能将 wheel 事件链式分发给祖先滚动容器。

**修复**：
1. `style.css`：在所有内嵌卡片及其实际滚动容器（`.ldiff`、`.ed-brief > .ldiff`、`.cmd-card`、`.think-body` 等）上全量补齐 `overscroll-behavior: contain;`；
2. `Chat.tsx`：在 `#stream` 消息流上挂载非 passive `wheel` 监听器，针对命中的标签弹窗（`.ed-brief`、`.cmd-card`、`.bash-out`、`.think-body`、`.chg-body`、`.approval-card`、`#todoList`）判定滚动边界：当内部不可滚、已到顶继续上滚或已到底继续下滚时，调用 `e.preventDefault()` 彻底截断向外层消息流的物理渗透。

**教训**：内嵌可滚动卡片不仅要在实际滚动子节点上设 `overscroll-behavior: contain`，还必须在祖先容器上配合 `wheel` 边界判定主动拦截，杜绝 WKWebView 触控板手势溢出。

### BUG-023: 设置页面大量移植配置项下拉框点击无反应——层级遮挡、数字类型拦截与缺失枚举

**现象**：设置中心中大量从 omp (oh-my-pi) 移植的设置项（如温度设置、压缩阈值、各类模式枚举等）下拉框点击没有任何反应，或者选择后无法生效。

**根因**：
1. **Portal 层级遮挡（无反应主因）**：Radix UI `SelectContent` 挂载在 `body` 根节点上，默认类名为 `z-[90]`，而 `#settings` 设置中心浮层为 `z-index: 115`，导致下拉弹框实际在设置窗口背后渲染，被完全遮挡；
2. **数字类型回写拦截**：`temperature`、`topP`、`tools.maxTimeout`、`compaction.thresholdPercent` 等在 omp 中为带预设选项的 number，前端 Select 选中的值默认为字符串，发送到 host 后被 `typeof value !== "number"` 拦截并报错；
3. **选项缺失与分派缺失**：原 `SchemaRows` 仅对 `type === "enum"` 派发下拉框，43 个带预选值的 number 设置项以及 `composer.shape` / `theme.dark` / `theme.light` 未走下拉选择，且 19 个枚举项在 `OPTS_ZH` 中完全缺失。

**修复**：
1. `ui-src/components/ui/select.tsx`：`SelectContent` 提升为 `z-[125]`（高于 `#settings` 的 115 与 `#toast` 的 120）；
2. `ui-src/components/settings/settings-zh.ts`：从 omp 底座提取并补齐 19 个枚举字典、8 个 composer 形态及 101 个主题列表；
3. `ui-src/components/settings/SchemaRows.tsx`：重构 `resolveSettingOptions` 与 `SchemaSel`，支持 number 及 runtime 选项下拉，回传自动转回 number，支持 `__empty__` 与 default 阈值映射；
4. `host/host.ts`：`set_setting` 针对 number 类型兼容数字字符串与 `"default"` 转换。

**教训**：全局 Portal 弹层的 z-index 必须与应用全局层叠上下文严格对齐；带选项的配置项需兼顾 UI 字符串交互与后端强类型契约。

### BUG-024: 会话永不自动起标题——SDK 宿主未调用底座标题生成入口

**现象**：desktop 里新建会话发完首条消息，标题始终是空的（侧栏/搜索兜底显示首条消息截断文本，重命名输入框为空）；CLI `omp` 同样操作会自动得到一个概括性标题。

**根因**：自动标题在底座里**不是自动行为**，而是由宿主显式调用 `AgentSession.maybeStartTitleGeneration(firstMessage)` 触发（CLI 侧调用点是 `modes/controllers/input-controller.ts` 与 `main.ts` 的 initial message 路径，均属宿主职责）。desktop 的 `host/host.ts` 走 SDK 宿主路径，全仓无一处调用该方法，底座内部的 gate 因此永不进入。链路其余环节本就齐备：`host.ts` 已订阅 `sessionManager.onSessionNameChanged` 并下发 `session_title_changed` 帧，前端 `store/ws.ts` 也已处理该帧——缺的只有唯一触发点。

**修复**：`host/host.ts` `handlePrompt()` 在 `session.prompt()` 之前补 `if (!steer) entry.session.maybeStartTitleGeneration(finalText);`。底座 gate 自身负责「已有标题 / 该会话已在生成中 / 本地扩展命令 / 低信号输入 / `PI_NO_TITLE`」跳过，标题落盘走 `setSessionName(title, "auto")`（用户已手动命名时自动标题被底座忽略）。流式注入（steer / 排队 followUp）不触发，与 CLI 只在 idle 提交时起标题一致。

**教训**：底座提供能力 ≠ 自动生效。以 SDK 内嵌方式复用 CLI 产品时，凡「CLI 宿主侧调用、底座只暴露入口」的职责（标题生成、进度提示、队列语义、UI 上下文注入）都要逐条对照 CLI 源码自查，否则表现为静默功能缺失——不报错、不崩溃，只是从来不发生。


### BUG-025: 扩展页关掉来源后技能/MCP 页仍列出该来源资产——宿主自建目录扫描不查来源开关

**现象**：在扩展中心把 Claude Code 来源关掉后，设置·技能页仍列出 `~/.claude/skills` 下的技能（`provider=claude`，界面显示 Claude 来源标签），MCP 页同样列出了已关来源的服务器；而 CLI/会话侧这些来源确实已不加载，页面与现实不一致。

**根因**：扩展页的「来源」开关写底座的 `disabledProviders`（`host/extensions.ts` `toggleExtensionProvider` → 底座 `capability/index.ts` `disableProvider`），底座 `filterProviders` 据此过滤 —— 这条链路对 `loadCapability` 是生效的。问题出在宿主自建扫描：`host/assets.ts` 的 `loadAllSkillsScoped()` 硬编码枚举外部目录（`~/.claude/skills`、`~/.codex/skills`、`~/.config/opencode/skills`、`~/.opencode/skills` 及项目级 `.claude/.codex/.opencode/.github/skills`），过滤条件只看项级的 `disabledExtensions` / `skills.ignoredSkills`，从不查来源状态；底座 `loadCapability` 在该函数里只作补充（`if (!profileItemsMap.has(name))`），命中的条目永远由硬编码扫描产出。此外这些补充调用传了 `includeDisabled: true`，等于 `ctx.includeOptOutUserSources`，把「外部工具 ~/ 配置」opt-in 一并绕过（实测关掉 claude 后仍能列出 `~/.claude/plugins` 的 20 条技能与 hindsight MCP）。

**修复**：`host/assets.ts` 新增来源判定 `isAssetSourceOn(provider, level)`，对齐底座 discovery 的加载条件（来源主开关 `isProviderEnabled` + 用户级 opt-in `isUserSourceEnabled` + claude/codex 技能级兼容开关 `skills.enableClaudeUser` / `enableCodexUser`；项目级只受主开关约束），技能 profile/project 两级目录扫描逐源过滤；技能与 MCP 的底座补充调用去掉 `includeDisabled: true`，与运行时加载行为一致。`host/bootstrap.ts` 补导出 `isProviderEnabled`。子智能体/钩子/记忆页只扫 omp 自有目录（`assetRoots`），本就没有外部来源，无需改动；扩展页仍由底座 `getAllProvidersInfo()` 驱动，关掉的来源行仍在（`enabled=false`），可随时点回。

**教训**：宿主一旦自建「枚举外部工具目录」的发现逻辑，就等于把底座 discovery 的来源/opt-in 判定复制了一份并悄悄丢掉；凡列出外部来源资产的页面，都应复用底座的来源判定（或直接吃 `loadCapability`），并且不要用 `includeDisabled` 让页面比运行时看到更多。回归防线：`scripts/probe-asset-sources.ts`（关来源/开来源/opt-in/单来源粒度四组断言，改前红、改后绿）。

**2026-11-16 结构性对齐（同一根因的剩余部分）**：上面的补丁只对齐了来源开关，页面仍在用自建目录枚举，与运行时有**三类**漂移：①上溯边界按文件系统走到 home 而非 git 根，worktree 内部布局时页面会读到主工作区的 `.omp/skills`（会话读不到）；②外部 provider（`.claude`/`.codex`/`.opencode`/`.github`）被逐层上溯，而底座只在 `cwd` 直属目录读；③越 repo 根继承父级 checkout 的资产（实测 `etower-web-new` 项目在页面显示 17 个来自 `workspace/.agents/skills` 的技能，会话里为 0）。

修复：三个页面改为直接吃底座加载器 —— 技能走运行时的 `extensibility/skills` `loadSkills`（含 `skills.customDirectories`/managed/命名空间去重，profile 与各项目分别调用后按 `source` 的 `provider:level` 分组），钩子走 `loadCapability("hooks")`，子代理走 `task/discovery` `discoverAgents`；排除列表（`disabledExtensions`/`ignoredSkills`/`includeSkills`）在调用时传空、由页面标 `enabled`，否则被禁用的行会从列表消失、开关无法再打开。MCP（`loadCapability("mcps")`）与插件页（`PluginManager`/`resolveActiveProjectRegistryPath`）此前已走底座，未改。

### BUG-026: 整份 ui/style.css 中文注释双重编码乱码——UTF-8 字节被按中文 ANSI/CP936 解码后回写

**现象**：agent / 编辑器 / grep 读 `ui/style.css` 时中文全部是乱码，如 `/* 鈹€鈹€ 涓诲璇濆尯鍩熸秷鎭竷灞€涓庢皵娉?鈹€鈹€ */`（真值 `/* ── 主对话区域消息布局与气泡 ── */`——反推容易看成「氛围」，说明启发式反解不可信）。文件本身是合法 UTF-8（`file` 报 UTF-8），所以「换编码打开」修不好；受影响行 504 行，横跨全文件。

**根因**：`9b077bd` 提交把整份文件（524 增 / 505 删）经过了一条**按 Windows 中文 ANSI（CP936）解释字节的文本通道**：UTF-8 字节被当作 GBK 解码后再以 UTF-8 写回（`─` E2 94 80 → `鈹` + `€`(U+20AC←单字节 0x80)；`：` EF BC 9A → `锛`…）。偏离位由 .NET/PowerShell 类通道的 `?` 兜底产生，且**消费 2 字节**，连 ASCII 一起吃掉（`由 JS` → `鐢?JS`、`寮);` → `寮?;`），个别槽位映射到 PUA（U+E1F1）与西里尔/全角（`т`、`３`）。同一次提交还夹带了真实代码改动（`grid-template-columns: var(--setnav-w, 180px)`），所以父提交不能整文件取用。

**修复**：以「引入该次改动的提交 diff」为真值：`git show -U0 9b077bd -- ui/style.css` 逐 hunk 把 `-`/`+` 行按序配对，得到 494 组「干净↔乱码」精确映射（行数不等的 hunk 仅 1 个，是纯新增的干净行）；对当前文件逐行替换命中项（501 行），提交映射未覆盖的 3 行（其后被再次编辑过）按反解 + 上下文单独修复。校验：乱码标记行归零；`/* */` 全量剔除后与修复前仅剩 3 行差异（2 处 `content: "鈼?"` → `● ` 的字面量还原，1 处被映射误还原的代码行改回 `--setnav-w`）；`bun run ui:typecheck` + `bun run ui:build` 通过，`?preview=1` 实机渲染正常。

**教训**：非 UTF-8 通道回写源码，坏的不只注释（字符串字面量、乃至被连带替换的代码行都会变），且**不可逆**（`?` 处的字节已丢失）。可靠抓手是那次改动的 diff 行对，不是启发式反解——`emu(父版本行) == 当前行` 这种反推在本例中会漏 2/3 的行（PUA/西里尔/全角槽位与原工具映射不完全一致）。预防与门禁见 RULE-009。回归防线：`scripts/check-encoding.mjs`（非法 UTF-8 + 乱码特征字符 + 双重编码指纹；阈值经 67455 行干净语料校准，0 误报、对本例坏版本召回 493/507 行），已接入 `bun run check` 与 `scripts/hooks/pre-commit`（经全局 `~/.git-hooks` 在 gitleaks 之后链式调用，故意回放坏文件时 `git commit` 被拦截、HEAD 不变；2026-10-21 移除了会屏蔽全局密钥扫描的 `.githooks` opt-in）。

### BUG-027: 读取「部分内容」时文件图标退化为通用图标——选择器后缀只剥了 `:N` 一种形态

**现象**：读取行显示 `读取 style.css:683:raw ui/`，左侧是通用文件图标（`ftFile`）而非 CSS 图标；点击该文件名请求右栏整文件时，`read_file` 带着 `:683:raw` 后缀（宿主必然 ENOENT）。

**根因**：`FileChip` / `splitPath` / `openReadFileInSidebar` 只剥离 `:\d+(?:-\d+)?$` 一种后缀（10163b3 的部分读取图标补丁），而底座 read 的选择器是**冒号分段、可多段串联**，每段为 `raw | conflicts | img | 行号段（可逗号多段）| -N`（底座 `Yni`/`Vni`/`p2t`）。`style.css:683:raw` 尾部是 `:raw`，正则不匹配 → 整段选择器留在路径里 → 扩展名被算成 `css:683:raw` → 落回 `ftFile`；右栏请求同样带着选择器。

**修复**：`ui-src/components/chat/util.ts` 新增 `stripReadSelector`（镜像底座语法 + URL scheme 保护，跳过 `https://` 的冒号）与 `readSelectorRange`（取选择器首个行范围供右栏行号高亮），`splitPath` 改走它；`FileChip`、`ReadRow`、`openReadFileInSidebar` 全部改用（后者顺带修好 `:N-K` 高亮与请求路径）。验证：一次性脚本断言 28 组选择器形态（`:683:raw`/`:2-4:raw`/`:5-16,960-973`/`:-60`/`:50+150`/`:50-`/`conflicts`/`:img`/URL/盘符路径）与 `style.css:683:raw → ftCss` 图标链路；`?preview=1` 注入四种选择器读取行，实机截图确认图标、文件名、目录三者均正确。

**教训**：前端展示层复刻底座路径语法时必须照抄底座正则——「只处理最常见的 `:N`」在 `:raw`/`:conflicts`/多段场景下静默退化为通用图标，不报错、不进组、只是图标错。本仓暂无 ui-src 单测基建，回归防线为一次性冒烟（无长期守卫）。

### BUG-028: Windows 安装版每 10s 泄漏一个 ~250MB 宿主进程——编译产物不分发 SDK 的 `__omp_worker_*` 协议

**现象**：Windows 安装版后台持续增长名为「Bun」的进程（任务管理器读的是 Bun 的版本资源，实为 omp-host.exe 副本）：主宿主每 10.0s 起一个 `omp-host.exe __omp_worker_daemon_broker`，每个 ~230-260MB、约 1.5s CPU 后永久闲置、从不退出，内存无限增长（实测 4 分钟 +20 个）；`__omp_worker_js_eval_process` 亦漏 2 个。dev 形态无此问题。

**根因**：SDK 在编译形态下把 worker 子进程 re-entry 到「当前可执行文件」——`subprocess/worker-client.ts` `resolveWorkerSpawnCmd()`：`if (isCompiledBinary()) return { cmd: [process.execPath, workerArg] }`。它假设该二进制像 omp CLI 一样在入口分发 `__omp_worker_*` 选择器（`cli.ts` `runWorkerEntrypoint()`），但桌面产物入口 `host/host.ts` 是完整桌面宿主：argv 被无视 → 每个 worker 被启动成一整个宿主（打印 READY、起 WS 服务、永不退出）→ daemon broker 命名管道永远不出现 → 客户端 `CONNECT_TIMEOUT_MS = 10s` 超时重试 → 每次重试再漏一个。dev 形态 `isCompiledBinary()` 为假，spawn 的是真 `cli.ts`，故无此问题。

**修复**：`host/host.ts` 改为薄入口（宿主主体原样移至 `host/main.ts`，git mv 保留历史）：argv 空 = 宿主（Tauri 壳 spawn 从不带参数），动态装载 `main.ts`；argv 非空 = 以 CLI 身份运行——`declareWorkerHostEntry()`（对齐 cli.ts 的 isProcessEntry 分支，使 worker 子进程可再 spawn worker 线程）后交 SDK `runCli(argv)` 分发（worker 选择器、`--smoke-test`、`--version` 等全部可用），`runCli` 返回即 `process.exit(0)`。分流必须在宿主静态图求值之前（ESM 静态 import 先于顶层代码），所以宿主主体动态装载、worker 路径只拉 CLI 轻入口（静态图不含 TUI 与 native addon）。`check-capabilities.mjs`/`check-host-boundaries.mjs` 扫描目标跟随改为 main.ts。验证：`scripts/smoke-worker-dispatch.ts`（编译产物三 broker：daemon 分发为真 broker + scope.json + 3s 空闲自退；blob/lsp socket 出现；均无宿主 READY 行）+ 编译产物 `--smoke-test` 的 sync/stats_activity worker 通过。

**教训**：以 `bun build --compile` 内嵌 SDK 的宿主二进制，就是 SDK 眼里的「CLI 编译产物」——SDK 的隐式协议（worker re-entry 到 `process.execPath`）必须由入口实现，否则每个子进程形态 worker（daemon/blob/lsp/js_eval/stats…）都漏成完整宿主。新增任何「宿主被 spawn 的形态」时，先对照 CLI 入口（cli.ts isProcessEntry 分支）核对协议责任。`--smoke-test` 与 `scripts/smoke-worker-dispatch.ts` 是此类回归的防线。

### BUG-029: 会话列表把旧会话显示成「刚刚」——`modified` 取文件 mtime，被 `session_exit` 诊断帧刷新

**现象**：default profile 的 `01a0e6d3…` 会话点进去看着「最后一次回复 9-28 16:04」，左栏列表却显示「1 分」。磁盘上该文件 mtime = 当前时刻，transcript 尾部是三条 `session_exit`（最近一条 10-01 13:15）。

**根因**：列表时间来自底座 `SessionInfo.modified`，`session-listing.ts` 直接取 `stat.mtimeMs`。而底座会话 teardown 会往 transcript 追加一条 `session_exit` 诊断帧（`session/exit-diagnostics.ts`；正常 dispose、SIGINT/SIGHUP 都写），**打开过一次旧会话，mtime 就被刷成打开时刻**；UI 又拿它排序，于是旧会话被顶到列表最前。实测 default profile 276 个会话文件里 235 个 mtime 晚于最后一条 message；另有 41 个无 message 的新会话必须继续用 mtime 兜底。

**修复**：新增 `host/session-activity.ts` —— 读文件尾部窗口（16 KB 起，4 倍扩到 512 KB 上限）从后往前取最后一条 `type === "message"` 帧的 timestamp 作活动时间，无 message／读不到时回退 mtime；按 (size, mtime) 做上限 4096 的缓存，`peekFileTail` 走 `@oh-my-pi/pi-utils`。`host/rpc/session.ts` 的 `handleListSessions` 与 `get_session_tree` 在 `SessionManager.listAll()` 后调用 `applyActivityTimes()` 原地改写 `modified`（排序与显示自动跟随）；`scripts/check-host-boundaries.mjs` 登记 `rpc/session.ts→session-activity.ts`。验证：test profile 复制该会话 → 列表行 `2026-09-28T08:04:18.275Z`（= 本地 16:04:18，与详情一致），`utimes` 刷新 mtime 后重算仍不变（缓存失效路径）；276 个真实会话文件与全量逐行扫描交叉比对 0 mismatch、10 ms；`scripts/smoke.ts` 真宿主跑通 list 链路（后续 prompt 因测试 profile 无模型中止，与本次改动无关）。回归探针：`.local/probe-session-activity.ts`（端到端行时间 + touch 后不变）、`.local/probe-activity-parity.ts`（276 文件与 oracle 全量比对）。

**教训**：文件 mtime 不是活动时间——任何诊断/元数据写入都会污染它（标题原地重写、退出帧同理）。凡列表时间、排序、GC 依赖 mtime，先问「这次写入代表用户活动吗」。残留（未改，语义不同）：`host/stats.ts` 热力图与 `host/session-context.ts` 的 days 过滤仍吃 `modified`。

### BUG-030: 大面积拖选把两侧空档整片填蓝——WebKit 选区填充膨胀只认裁剪边界

**现象**：消息区大面积拖选时，选中高亮不止染文字，而是把整片区域填蓝到满窗口宽——两侧空档、段落间隙全部涂实；只有用户气泡正常（只染文字本身）。拖动调整左右边栏宽度时异常蓝区消失（`body.resizing` 临时禁选），只剩文字上的正常高亮。分诊：②确认存量缺陷（引擎行为，一直如此）。

**根因**：WebKit 的选中高亮是引擎自绘的间隙填充：选区跨越块级边界时，每行填充矩形沿祖先链向上膨胀到更宽的绘制上下文（实测一直膨胀到视口宽），`::selection` 只能改颜色改不了形状。上一轮（2026-09-30）给气泡/折叠条加的 `user-select:none` 只排除了命中与文本入选，**不控制填充几何**——气泡看着正常其实是因为文本在内联 span 里按行盒逐行绘制。变体矩阵实证（Playwright WebKit 2248，与 WKWebView 同 WebCore）：`user-select:none` 隔离、`width:fit-content`、`inline-block`、自绘背景四路全败；只有**裁剪边界**（`overflow:hidden/clip`）与 flex item 自绘能拦住膨胀。Chromium 按 text box 逐行填充无此问题，故 ZCodium/Electron 天然正常。

**修复**：两层裁剪 + 一处全宽化。① `.msg.assistant.md-body` / `.msg.assistant.stream-plain` 加 `overflow: clip`（main-chat.css:225,232）——选区**边缘**的消息盒自绘填充被裁回盒内（短消息贴文字、长消息贴内容列）；② `.turn-flow` 加 `overflow: clip`（main-chat.css:145）——选区**完全覆盖**的块不自绘、由祖先代画（探针实证：跨轮拖选时中间消息的 clip 失效、两侧照蓝），flow 的 clip 把代画条带（折叠行两侧、气泡↔正文细条）裁到列宽；③ `.turn-acts` 退出共享列宽规则、改全宽盒 + `padding-left` 补偿列左缘（main-chat.css:960）——祖先在「被跨越子盒两侧」补画间隙，子盒铺满全宽则间隙归零，分叉/复制条两侧的满宽细条消失。选 `clip` 而非 `hidden`：clip 不建 BFC，`.md-p` 的 8px margin 穿透塌陷不变、布局零影响。失败路线：`user-select:none` 隔离上移（s10/f6 变体）与 acts 挪进 flow（f2 变体，莫名毒化 flow 的 clip）均被像素探针否掉。验证：双轮完整 DOM 复刻页 + 13 点像素探针（`/tmp/wk-seltest/probe.mjs`，f1&g4 变体全绿）；`check-architecture`（960/960）/ `check-encoding` / `check-style-tokens` / `vite build` 全绿；真机视觉确认留用户一次拖选。

**教训**：WebKit 渲染行为只能靠真引擎变体矩阵定案，盒模型直觉推断（none 边界拦截）会错；`overflow: clip` 是「只要裁剪不要 BFC」的标准答案；「选区完全覆盖的块由祖先代画」决定了 clip 必须套在**文本所在的最近列宽容器**上，只套叶子盒不够。残留（有意不修）：长消息内部短行尾仍填到内容列右缘（列内填充），逐行贴字需 md-body 改 flex 列+子项 fit-content（margin 不再塌陷、要审计全部 markdown 子元素宽度）或自绘高亮层（百行 JS 子系统），代价均不成比例。同类待观察点：`.turn-acts` 内展开卡片（终端输出/diff）拖选仍会膨胀到视口宽，有投诉再套同款 `overflow: clip`。

**追加（2026-10-01，loop 汇总行精修）**：跨选 `.act.loop` 时上下 margin 被填成列宽蓝条（与所有块间带同源，但该行被点名要求像气泡只染文字）。补遗机理：父级间隙填充**只跳过子盒（border-box），裸 margin 必填**；遮盖路线全败——`box-shadow`/背景在父级选区相位之前绘制盖不住填充，`position:relative`、flow 去 BFC/去 clip、flex/grid 包裹均被变体实测否掉。唯一可行：**间距内化**——`.act.loop` 改 `margin:0; padding:20px 0`，相邻块相向 margin 归零（`.turn-flow > *:has(+ .act.loop)` / `.act.loop + *`），首子 loop 吸收 flow 的 `padding-top`（35px 保持原气泡→loop 间距）；sealed 细分隔线改背景线（`linear-gradient(var(--line-soft)…) bottom 20px / 100% 1px`，线下 20px 留白留在盒内）。顺手删死代码 `.msg.user + .act.loop { margin-top:70px }`（气泡恒在 sticky wrap 内，永不相邻，且与新 margin:0 冲突）。验证：vite preview + Playwright WebKit 真实拖拽像素扫描——loop 盒内仅文字线染蓝、上下 padding 区全黑，残留仅下一条消息自身 8px 段距带（与消息间填充一致）；门禁 960/960 全绿。

### BUG-031: 输入法选字的回车直接发消息——WebKit 上 compositionend 先于 Enter keydown 到达，Lexical 核心 isComposing 守卫失效

**现象**：中文输入法（拼音/注音）打字，候选窗开着按回车选字，消息被立即发出（`prompt` 帧已发、输入框清空），选字后本要接着输入的半句直接进了对话。分诊：②确认存量缺陷（textarea 时代有 `e.nativeEvent.isComposing` 显式守卫，P7 迁 Lexical 时误以为「核心层已守」而丢）。

**根因**：两处叠加。(1) 平台事件顺序：WebKit（= Tauri macOS 的 WKWebView）确认候选时先派发 `compositionend`、再派发这次 Enter 的 `keydown`（WebKit bug 165004；Stum 2016 记录「Safari 会补发 which=229 的 keydown」同源），到达 keydown 处理器时事件上 `isComposing` 已是 false。(2) Lexical 核心的守卫只覆盖「组合进行中」：`onKeyDown` 里 `if (editor.isComposing()) return`（`LexicalEvents.ts:1611`），而 composition 收尾在 `$handleCompositionEnd` 里就把 `_compositionKey` 置空。插件层 `KEY_ENTER_COMMAND` 处理里只判 `ev === null`（那是组合文本以 `\n` 收尾的派发），对 `isComposing === false` 的确认回车没有任何拦截——于是 `sendPrompt()` 被调用。旧 textarea 实现的 `!e.nativeEvent.isComposing`（commit c970d17^）正是补这个缺口，迁移时按注释「isComposing 守卫在核心层」删掉了。

**修复（初版，已被下列 v2 取代）**：`ui-src/components/composer/lexical/ComposerPlugin.tsx` 记 `imeCommitAtRef`（最近一次 `compositionend` 的 `event.timeStamp`，0 = 无），经 `editor.registerRootListener` 在挂载后的 root 元素挂 `compositionstart`/`compositionend` 原生监听（root 元素由 ContentEditable 回调 `setRootElement` 挂载，晚于插件挂载，故只能走 root listener；不与 Lexical 自己的重入守卫冲突）。`KEY_ENTER_COMMAND` 处理里：回车落在 `IME_COMMIT_ENTER_WINDOW_MS` 窗口内 = IME 确认选字，吞掉不发送并清零（**只吞一次**）。验证：`vite dev` + `?preview=1` 真实 contentEditable 上按 WebKit 顺序注入事件，五项回归矩阵全绿。CDP 真实按键复核（`page.keyboard` 真键、非合成事件，插桩收 `prompt` 帧 + `window.onerror`）：纯回车发 / IME 确认回车不发且草稿保留 / ⇧↵ 不发且草稿留 / 窗口外 Ctrl+↵ steer 发，全程 0 错误。同一探针在 `git stash` 掉本改动后复现 `prompt:zhong wen` 发出（红→绿）。

**修复 v2（2026-11-03，真机数据否掉时间窗口）**：时间窗口被判据错误的直接证据来自用户日常 release 包的采样（`<agentDir>/ime-enter.log`，临时 `/debug-log` 路由，采样后已删）。19 条真机样本：**确认候选的 Enter 一律 `keyCode === 229`（3/3）**，且其 `timeStamp` 比 `compositionend` **早** 16–23ms（负 dt：keydown 实际先派发，`compositionend` 的 timeStamp 在后）；用户主动发送的 Enter 一律 `keyCode === 13`，其与最近一次 `compositionend` 的间隔是 204 / 216 / 225 / 325 / 380 / 539 / 619 / 767 / 768 / 2098 / 2530 / 5277ms 的连续分布——**没有任何时间阈值能把两者分开**：250ms 窗口吞掉了 204/216/225 那三次真实发送（用户必须按两次 = 「卡手」），500ms 更糟。故删除 `IME_COMMIT_ENTER_WINDOW_MS` / `imeCommitAtRef` / root 上的 composition 监听，`KEY_ENTER_COMMAND` 与 `UserMsg` 编辑框的判据改为 `ev.isComposing || ev.keyCode === 229`（`isComposing` 保留作非 WebKit 平台的组合中守卫）。验证：`ui:typecheck`、`host:build` 全绿；dev-browser 真实 contentEditable 实测——输入 `PROBE229` → `compositionend` + keyCode 229 Enter ×2 文本原样保留（连续两次都不发）→ keyCode 13 Enter 清空且消息出现在会话（`message visible: true`）。真机 Tauri 手测留用户确认。

**教训**：「库核心有守卫」不等于「你的场景被守住」——核心守卫的判据（组合进行中）与真实平台事件顺序（先 compositionend 后 keydown）之间的缝，只有实测事件流才暴露。IME 场景的可靠判据是**平台事件自身的标记**（WebKit 给确认候选的 keydown 打 `keyCode === 229`），既不是 `isComposing` 快照，也不是时间窗口；ProseMirror 0c54477 的「记 compositionEndedAt + 时间戳窗口」照抄到 WKWebView 会吞掉真实发送（v2 已证伪）。残留：WKWebView 上部分第三方输入法（如 Rime/搜狗的部分模式）干脆不派发 composition 事件，那时连 `compositionend` 都没有——但 229 判据不依赖 composition 事件，因此这类输入法同样被覆盖（xterm 的规避也正是自定义 key handler 拦 229）。

### BUG-032: 输入框按一下 Esc 焦点外流、必须鼠标点回来——RichTextPlugin 在 EDITOR 优先级绑了 editor.blur()

**现象**：输入框里正打字，按一次 Esc 焦点就没了（`activeElement` 变 body），想接着打字必须用鼠标点回输入框。分诊：②确认存量缺陷（textarea 时代 Esc 只走全局路由、焦点不动，P7 迁 Lexical 时引入）。

**根因**：`@lexical/rich-text` 的 `registerRichText` 在 `KEY_ESCAPE_COMMAND` 上绑了 `editor.blur()`（`src/index.ts:1843-1853`，`COMMAND_PRIORITY_EDITOR` = 0）。Lexical 的命令分派按优先级从高到低跑（`triggerCommandListeners` 的 `for (i = 4; i >= 0; i--)`），插件层此前没有任何 `KEY_ESCAPE_COMMAND` 注册，于是 Esc 一路落到 core 最低优先级 → `editor.blur()` → `rootElement.blur()` + `domSelection.removeAllRanges()`，焦点彻底外流。而本应用的 Esc 语义全在全局路由 `keys.ts` 的 `handleEsc`（双击清空 / 双击唤起树 / 中止生成），它挂在 `document` 上、不依赖输入框焦点，于是「焦点外流」纯属副作用、没有任何功能收益。textarea 时代没有 core 这层默认 blur，所以迁移后行为回退。

**修复**：`ui-src/components/composer/lexical/ComposerPlugin.tsx` 注册 `KEY_ESCAPE_COMMAND` 于 `COMMAND_PRIORITY_NORMAL`（2 > 0，抢在 core 的 blur 之前），处理体 `() => !typeaheadOpenRef.current`——面板（斜杠/@ 补全）开着时返回 false 让路给 `LexicalMenu` 的 Esc 处理器（它在 LOW 优先级关面板），其余时候返回 true 吞掉。**不调 `ev.preventDefault()`**：keydown 继续冒泡到 `document` 的全局路由，Esc 的清空/中止/唤树语义一行不改。验证：`vite dev` + `?preview=1`，CDP 真实按键，`window.onerror` 全程 0 错误——(1) 有草稿按一次 Esc：`activeElement` 仍为 `input`、草稿保留、发送钮转取消态（`escArmedUntil` 置位），紧接着继续打字成功落字；(2) `/help` 弹面板时按 Esc：面板收起、焦点仍在输入框；(3) tree 模式按一次 Esc 仍切回 chat；(4) 空闲时按一次 Esc 只武装 tree 不切模式；(5) 流式态按一次 Esc 仍发 `abort_session` 且焦点不外流。`bun run check`（含 tsc）、`bun run ui:build`、`bun run smoke:react` 全绿。真机手测留用户确认。

**教训**：库在最低优先级挂的命令（`COMMAND_PRIORITY_EDITOR`）不是「保底」而是「兜底行为」——编辑器默认会做些什么（blur / 插换行 / 应用格式），你的应用只要有一个语义与之冲突的全局键，就必须在更高优先级显式接管，否则迁移即回退。接管时优先「不 preventDefault、只让 keydown 继续冒泡」，全局语义一行不动，风险最低。附带发现（**未修，见下**）：本条与 BUG-031 同批排查时发现「有草稿双击 Esc 清空」在 `?preview=1` 下也不生效——`composerSetSignal` 被 Composer effect 消费（`setState({ composerSetSignal: null })`）、`lexRef.current.clear()` 不抛错，但 DOM 文本不变；同一 `clear()` 逻辑经页面内直接调 editor.update 可正常清空，存疑点在该 update 落在哪个 Lexical 实例/队列上，与本条 Esc 焦点无因果关系，且**改动前后同样复现**（`git stash` 对照确认存量）。

### BUG-033: 会话树页进入停在最顶端、且只能鼠标操作条目

**现象**：双击 Esc 进会话树页，滚动条永远在顶部（看到的是最老的条目而非最新历史）；条目没有任何键盘操作，想跳转必须先用鼠标点行左侧那个 hover 才显形的快捷跳转钮。分诊：②确认存量缺陷（树页自迁入中栏起就没有这两项）。本次按需求一并补齐落底 + ↑↓/↵ 键盘操作。

**修复**：三处。(1) `ui-src/components/chat/MainSessionTree.tsx` 加 `scrollRef` + `useLayoutEffect` 落底——判据是「树数据已到位且会话 id 变了」而非单纯的挂载，因为 `stale` 分支先渲染转圈占位、瀑布流要等 `entry_tree` 回包才挂上；用 layout effect 是为了在 paint 前落位，避免先渲染一帧顶部再跳底（与 `Chat.tsx` 消息流贴底同款做法）。(2) `ui-src/components/chat/SessionTreeStream.tsx` 加 `cursorId` 游标：游标只落在 `type: "node"` 项上（分叉药丸行跳过），`↑/↓` 按视觉顺序走一步、**到边界停住不回绕**（回绕会让一次误触直接跳到另一端），首次按键落在末项（与「进树看最新」同向）；游标移动后按需微调 `scrollTop` 把目标行带进视口，只动纵向、不用 `scrollIntoView`（它会连带滚动祖先容器、页面抖）。(3) `↵` = 打开既有跳转二次确认弹窗（`setConfirmNode`，与点行左侧快捷跳转钮同一条路），弹窗三个按钮 Jump / Jump & summarize / Cancel 原样复用。键盘监听挂 `window` 捕获阶段、**在 `confirmNode` 打开时整个 effect 直接不注册**，于是弹窗期间 ↑↓/↵ 全部让路、回车不会穿透二次触发跳转，Esc 仍由弹窗自己的捕获监听关闭。`keys.ts` 注册表补「会话树」组（↑↓ 移动游标 / ↵ 打开跳转确认）供设置页 `pg-keyboard` 展示，中英文案在 `ui-src/i18n/locales/ui/misc.{zh,en}.ts`。游标视觉：`ui/css/main-tree.css` 末尾加 `.is-cursor`（accent 描边 + 左侧 2px 竖条 + 导轨徽标描边），**刻意不给整行加 hover 高亮**——按全站约束，hover 高亮是「可点」的 affordance，键盘游标是定位态、两者语义不同。

**验证**：`vite dev` + `?preview=1`，注入 21~26 节点带分叉的条目树（`?preview=1` 下手动写 `rightState.entryTree`），CDP 真实按键 + 截图，全程 `window.onerror` 0 错误——(1) 双击 Esc 进树：`scrollTop` 落在底部（458 / 1300，`atBottom` 为真），再进一次仍落底；(2) `↑` 起游标落在末项 `fa1`（分叉分支起点），再 `↑` 到 `c24`，`↓` 回 `fa1`；(3) 连按 `↑` 30 次停在首项 `root`（`scrollTop` 自动从 776 收到 5）、再多按 5 次不回绕；(4) `↵` 弹窗内容为「第 1 条消息」、按钮为 Cancel / Jump / Jump & summarize，弹窗开着时 `↑` 与 `↵` 均无效果（游标不动、不叠第二层弹窗），`Esc` 关闭；(5) 点 Jump 发 `navigate_tree{entryId:"c1",summarize:false}`、点 Jump & summarize 发 `summarize:true`；(6) 树页单击 Esc 仍切回 chat、再双击回树仍落底；(7) 游标视觉截图确认 accent 描边行与「Current」叶徽标（蓝）可区分。`bun run check`（含 tsc）、`bun run ui:build`、`bun run smoke:react`、`OMP_PROFILE=omp-desktop-test bun scripts/smoke-i18n.ts` 全绿；设置页 `pg-keyboard` 确认新增「Session tree」组两条目渲染。真机手测留用户确认。

**教训**：滚动落底的判据不能挂在「组件挂载」上——有异步数据 + 中间占位分支时，挂载那一刻内容还不存在，`scrollTop = scrollHeight` 落在 0 上，看起来就是「落底没生效」。判据应是「目标内容已渲染且身份变了」。同理，键盘操作不能只在有焦点的元素上监听：树页没有天然焦点容器，挂 `window` 捕获阶段 + 弹窗期间整体不注册，比逐组件 `onKeyDown` 更短也更不易漏。架构棘轮（`check-architecture`）会拦 `main-tree.css` 超行，逼着新样式跟文件既有的单行压缩风格对齐——这正是该文件「先拆分再增长」的意图，不要靠调大上限绕过。

### BUG-034: 供应商报错（配额/鉴权）不进消息区——失败原因只存在于 assistant 的 `errorMessage` 字段，翻译层无此分支

**现象**：会话 `01a0f5f5` 里两次「继续」都撞上 minimax-code-cn 的配额上限，消息区**没有任何提示**——没有错误行、没有 toast，看起来就是「发出去了但没反应」。用户是在供应商侧发现限流后回头查的。落盘记录见会话 jsonl 第 1521/1523 行：`stopReason:"error"`、`content:[]`、`errorStatus:402`、`errorMessage:"402 当前已达到 Token Plan 用量上限…(type=insufficient_balance_error)"`（上报口径说 429，实际是 402）。

**分诊**：②确认存量缺陷——自窄事件层建立起就没有错误路径，与本次改动无关。

**根因**：底座的失败语义是「一条 assistant 消息」而不是「一个错误事件」（`packages/agent/src/agent.ts:1758-1858`）：请求失败时合成 `stopReason:"error"` 的 assistant 消息，**失败文本只写在 `errorMessage`/`errorStatus` 字段上，`content` 为空**，然后照常 emit `message_start`/`message_end`/`turn_end`/`agent_end`。而 `host/translate.ts` 的 `translateEvent` 只认 `turn_start`/`turn_end`/`message_update`/`tool_execution_*`/`agent_end` 等，**没有 `message_start`/`message_end` 分支、也从不读 `errorMessage`** → 错误在翻译层静默丢弃。`entriesToTranscript` 同样只遍历 `content` 块，`content: []` 生成零条目 → 刷新/重载会话也看不到。UI 侧 `role:"error"` 的唯一写入点是 `{type:"error"}` 帧（`ui-src/store/wsHandlers/stream.ts:298`），而该帧只在 `prompt()` reject 时发（`host/session-lifecycle.ts:325`、`host/rpc/prompt.ts:395/446`）——底座把错误消化在 agent 内部、run 正常 resolve，这条通道永不触发。

**修复**：四处。(1) `host/translate.ts` 新增 `errorTextOf`（只认 `stopReason==="error"` 的 assistant + 非空 `errorMessage`）与 `message_end` 分支：先 `flushAssistantDraft`（保住失败前已产出的文本），再 push `{role:"error"}` 进 transcript 并下发 `{kind:"error", text}`。(2) `entriesToTranscript` 用同一判据，`finalizeRun()` 后把错误行推到顶层——过程可折叠，失败原因不可折叠。(3) `backfillAssistantEntryIds` 的候选过滤掉纯错误条目：它在磁盘上存在、在 transcript 里没有对应 assistant 行，占回填槽会把上一轮的 assistant 绑到错误条目的 id。(4) 前端 `ui-src/store/session.ts` 的 `applyEvent` 加 `error` 分支；`sealRunItems` 把尾部连续的 error 行摘出组外再拼回（`s.items.push(...finalOut, ...errors)`）。`host/state.ts` 与 `ui-src/types/frames.ts` 的条目/事件联合同步加 `error`。

**验证**：`bun .local/probe/error-row-probe.ts`（一次性探针，真实会话 jsonl 红绿对比）——`entriesToTranscript` 修复前 0 条错误行 / 修复后 2 条，且 0 条落在 loop 组内；`translateEvent` 对失败 `message_end` 修复前 `null`、修复后 `{kind:"error",…}`，普通 `message_end` 仍为 `null`；backfill 错配夹具修复前绑 `e1`（错误条目）→ 修复后绑 `a1`。浏览器端到端（`vite dev` + `?preview=1`，经页面链的 `dispatchFrame` 注入 `turn_start → tool → text_delta → error → turn_end(runEnd)`）：items 为 `[loop(仅含 tool), assistant(partial), error]`，DOM `.act.err` 渲染 `✗ 402 当前已达到 Token Plan 用量上限 (type=insufficient_balance_error)`（`--err` 色），截图确认错误行在折叠组之外、页面上直接可见。`bun run ui:typecheck`、`bun run ui:build` 通过。

**教训**：错误不是「一条消息」，而是消息上的一个字段——任何「只翻译文本增量」的窄事件层都会把它静默吞掉，而且现象是「什么都没发生」，没有任何报错可追。判断链路是否完整的办法不是读代码，而是拿一次**真实失败**的落盘条目喂进翻译层看输出（0 条 → 2 条即红绿判据）。另外错误行必须与过程组平级：把失败原因收进可折叠的 loop 组，等于把「为什么停了」藏起来，与「没显示」等价。

**已知遗留（已于 2026-10-30 转正，见 BUG-122）**：子代理流（`translateSubagentEvent`）同样没有 `message_end` 分支，子代理内部的失败仍不会产生错误行（`task:subagent:lifecycle` 只给 failed 状态、不带原因）。

### BUG-035: 统计行整轮不刷新、压缩后 token 倒退——口径取成「活动窗口筛选」且只在 turn 收尾推送

**现象**：输入框下方那行「缓存利用率 / 输入 / 输出 / 缓存读 / 缓存写 / 时长」，会话进行中整行数字不动，只在 turn 收尾跳一次（长回答、无工具调用期间「时长」也静止）；另有一处更隐蔽：发生过上下文压缩的会话，这些数字会**倒退**（缓存读从 57.5M 掉回几 M 量级）。

**分诊**：②确认存量缺陷——`buildSessionStats` 自建立起就是「agent_end 单点推送 + `session.getSessionStats()`」，与本次改动无关。

**根因**：两处独立缺陷。(1) **时机**：`session_stats` 帧只在 terminal `agent_end` 与加载会话时下发，turn 进行中一帧不发；每次模型轮结束（`message_end`）、每次工具结束（`tool_execution_end`）这些真正推进计数器的中间态全部跳过。(2) **口径**：`session.getSessionStats()` 底层的 `activeModelUsageEntries`（`packages/coding-agent/src/session/session-stats.ts`）按**活动窗口**筛选 model_usage 条目——窗口起点取最新 compaction 的 `firstKeptEntryId`，压缩后只统计窗口内的条目，压缩前的累计被整段裁掉 → 数字倒退。该窗口口径是「当前上下文窗口」的正确语义，但状态行要的是**整会话累计**：TUI 状态行自己读的是 index 级累计计数器 `sessionManager.getUsageStatistics()`（`#index.usageSnapshot()`，每条 model_usage 在 `insert` 时累加，从不窗口化）。

**修复**：(1) `host/session-lifecycle.ts` 的 `buildSessionStats` 改读 `entry.manager.getUsageStatistics()`（累计、单调）。(2) 新增 `maybePushSessionStats`，挂在既有的 `message_end` / `tool_execution_end` 分支（与 `pushContext` 同源事件）上推 stats，`STATS_PUSH_MIN_INTERVAL_MS = 1500` 节流——工具密集的 turn 不刷屏，turn 首个事件立即推。(3) `PoolEntry.statsPushedAt` 记录上次推送时刻（`host/state.ts`）。(4) UI 侧补连续量：`SessionStatsBar` 在 `session.streaming` 期间每秒本地外推时长（帧只在模型轮/工具边界到达，纯生成期间没有新帧），基准是帧落地时刻 `receivedAt`（`ui-src/types/frames.ts` 新增可选字段，`ui-src/store/wsHandlers/stream.ts` 落地时打戳）。

**验证**：`scripts/probe-stats-cumulative.ts`（真实 SDK，构造含 compaction 的会话文件）——累计口径 input/output/cacheRead = 1200/2400/60000 全保留，旧窗口口径只剩 200/400/10000（`firstKeptEntryId` 失配时甚至归零，正是「倒退」的极端形态）；`scripts/probe-stats-live-push.ts`（stub 驱动真实 `attachEntry`）——agent_start 后 0 帧、首个 `message_end` 后 1 帧（立刻推）、20 次 `tool_execution_end` 突发仍 1 帧（节流生效）、冷却后 2 帧、terminal `agent_end` 后 3 帧；`scripts/smoke-react-shell.ts` 新增状态行断言（运行中秒数递增 / 收尾冻结在宿主上报值）——把本地 tick 关掉后该断言转红，红绿判据成立。

**教训**：「当前上下文窗口」与「整会话累计」是两个口径，压缩点会把选错的那个暴露出来（数字倒退而非清零）。此外，进行中的连续量（时长）不能指望事件帧覆盖：帧只在离散边界到达，段间插值属于渲染层的职责。定位这类问题最快的路径是拿真实会话文件喂进两边口径直接对比数值，而不是读调用链。

**已知遗留**：真实模型端到端（应用内肉眼确认整行随会话走动）需在有凭据的 profile 验收——测试 profile 无可用模型，自动化跑不了真实 turn（`scripts/smoke-newsession.ts` 在该 profile 下停在 `ready 帧 defaultModel=null`，与本修复无关）。


### BUG-036: 升级底座到 18.5.0 后 host:build 直接 SyntaxError——build-host.ts 深依赖 pi-natives 内部模块，上游导出改名

**现象**：`bun run host:build` 在脚本加载期即炸：`SyntaxError: Export named 'containsVersionSentinel' not found in module '.../pi-natives/native/version-sentinel.js'`，构建链（host:build → ui:build → tauri build）一步走不下去。

**分诊**：①确认回归——`@oh-my-pi/*` 从 18.4.x 升 18.5.0 后首次构建暴露，升版前 host:build 正常。

**根因**：`scripts/build-host.ts` 为校验 `.node` 与包版本一致，深路径 import `node_modules/@oh-my-pi/pi-natives/native/version-sentinel.js`——该文件随 npm 包发布但**不在 package `exports` 内**，属上游内部模块，其导出名上游不承诺稳定。18.5.0 上游把「按版本哨兵导出名」方案重构为「链接后版本戳」方案，`containsVersionSentinel`/`versionSentinelFor` 两个导出消失；Bun 在 ESM 链接期校验命名导出，直接抛 SyntaxError。而 tsconfig 只 include `ui-src`，`scripts/` 与 `host/` 对底座的取用零静态门禁（RULE-004 早已点破本仓无 import 门禁），升级依赖时无人发现。

**修复**：三层防线——
1. `scripts/build-host.ts`：删深 import，版本校验逻辑（stamp + legacy 哨兵）内联为 `addonBytesMatchVersion()`，头部注释标明镜像来源与失效时重新镜像的方法——此后上游改函数名不再影响本仓；
2. 新增 `scripts/check-omp-imports.mjs` 挂进 `bun run check`：对 `host/host.ts` 与 `scripts/build-host.ts` 两个入口 `bun build --target=bun` 干跑（打包不执行、链接期校验导出），把底座导出/子路径漂移从「构建/运行期」提前到「升级后跑 check 时」暴露；host 入口同时覆盖 `host/` 里全部子路径 exports 依赖（如 `@oh-my-pi/pi-tui/chat/transcript-entry`）。须带 `--external omp-legacy-pi-modules`（与 build-host 一致，pi-coding-agent 内部可选动态 import）；注意干跑的 tree-shake：无引用的 import 会被消除不报错，守卫只对「真实调用点」的漂移可靠；
3. `docs/PITFALLS.md` 补升级底座 SOP；立 RULE-010。

**验证**：守卫故障注入（把旧深 import + 真实调用形态临时写回 build-host.ts）→ `check-omp-imports` 精准报 `No matching export ... for import "containsVersionSentinel"` 退出码 1，还原后恢复通过；`bun run host:build` 实跑通过（内联校验在真实 baseline `.node` 上命中 stamp 分支，`PI_NATIVES_VERSION_STAMP:18.5.0`）。

**教训**：升级 `@oh-my-pi/*` 是跨包 API 契约变更，本仓对底座的取用有三类耦合面——公共入口、子路径 exports（`pi-tui/chat/...` 这类）、包内未导出文件的深路径（`pi-natives/native/...`）——后两类上游不承诺稳定。防线必须机器化（check 干跑 + RULE-010 升级 SOP），不靠记性。



### BUG-037: Windows 上样式门禁误报 shadcn 基件——vendor 目录排除被路径分隔符击穿

**现象**：Windows 机器 `bun run check` 第三步 `check-style-tokens` 红，报 `ui-src/components/ui/*.tsx`（dialog/dropdown-menu/input/select/textarea/scroll-area）共 9 处任意值 utility（`rounded-[6px]`/`rounded-[9px]`/`rounded-[inherit]`/`leading-[1.55]`）；macOS 上同一门禁绿。

**分诊**：⑤环境特定 + ②存量缺陷——脚本自引入起在 Windows 上排除逻辑就失效，与任何近期改动无关。

**根因**：`scripts/check-style-tokens.mjs` 用 `rel.startsWith("ui-src/components/ui/")` 排除 shadcn vendor 目录（设计意图见该脚本头注释：基件是上游移植，不受本仓样式治理），但 `path.relative()` 在 Windows 返回反斜杠路径（`ui-src\components\ui\...`），正斜杠前缀永不匹配 → Windows 上 vendor 排除失效，shadcn 自带的设计值被当本仓违规报出。

**修复**：L42 归一 `relative()` 结果的分隔符（`split(/[\\/]/).join("/")`）。vendor tsx 零改动——上游移植文件保持原样便于同步，正确治理是排除而非逐行豁免/改值。

**验证**：门禁单跑绿；故障注入（向非 vendor 的 `ui-src/App.tsx` 临时加 `rounded-[7px]`）仍被抓、exit 1，还原后恢复；`bun run check` 八步全绿（3.2s）。

**教训**：跨平台脚本里「字符串前缀匹配路径」必须先归一分隔符。Windows 上跑红的门禁先查脚本的平台假设再怀疑业务代码——本例险些按「存量欠账」误诊去改 9 处 vendor 文件（把基件改出本仓私有 diff，制造未来同步 shadcn 的冲突面）。

### BUG-038: Windows 终端默认起 PowerShell 5.1——默认 shell 硬编码，不探测 pwsh

**现象**：Windows 机器右栏终端打开就是 Windows PowerShell 5.1（`PSVersion 5.1.26100.x`），用户机器默认 shell 已设为 pwsh 7 也不跟随。

**分诊**：②确认存量缺陷——自终端功能引入即如此。

**根因**：`host/pty.ts` 的 `resolveDefaultShell()` Windows 兜底硬编码 `"powershell.exe"`（=5.1）。前端 `terminal_create` 只发 id/cwd/cols/rows 不传 shell；`SHELL` 环境变量在 Windows GUI 进程基本不存在；应用也没有终端 shell 设置项、不读系统/Windows Terminal 默认——三条路全断，永远落到硬编码值。而「用户默认 shell」在 Windows 没有可靠系统 API（Windows Terminal 的默认 profile 是其私有配置）。

**修复**：Windows 默认改为探测式 pwsh 优先——`spawnSync("pwsh.exe", ["-NoProfile","-NoLogo","-Command","exit 0"])` 起得来就用 pwsh 7，ENOENT/非零回落 `powershell.exe`，探测结果进程内缓存一次。与 pi-natives loader 自己的探测顺序（native/loader-state.js 先 `pwsh.exe` 后 `powershell.exe`）一致。`SHELL` env 显式覆盖保持最高优先（现行为不变）。

**验证**：throwaway 脚本真起 PTY（createTerminal→读 session.shell→dispose）——本机默认解析 `pwsh.exe`；设 `SHELL=C:\fake\overwrite.exe` 时传给 PTY 的即该值（以 CreateProcessW 报错形态证明覆盖优先级生效，探测未参与）；`bun run check` 八步全绿。

**教训**：跨平台默认 shell 不能硬编码 powershell.exe——Windows「用户默认 shell」没有系统 API，pwsh-first 探测是唯一可靠路径（底座 loader 同款顺序）；GUI 进程 env 里没有 SHELL 可读。

### BUG-039: 终端起始目录落用户主目录——空 cwd 回落宿主 process.cwd()

**现象**：打开 oh-my-pi-desktop 项目后开右栏终端，提示符落在 `C:\Users\<user>` 而非项目目录。

**分诊**：②确认存量缺陷——终端功能引入即如此。

**根因**：三层回落链全部没有项目语义：① 前端 `terminal_create` 仅在「有活跃会话」时传会话 cwd，否则发空串（`TerminalPage.tsx` 的 `cwd: s?.cwd ?? ""`）；② 宿主 `rpc/terminal.ts` 对空 cwd 回落宿主进程 `process.cwd()`；③ 宿主由 Tauri GUI spawn（`src-tauri/src/lib.rs` 的 `cmd.spawn()` 未设 current_dir），继承 GUI 起始目录——Windows 下从开始菜单/双击启动即用户主目录。「当前项目」信息只存在于会话层，无会话时没有任何带项目语义的兜底。

**修复**：`TerminalPage.tsx` 创建 PTY 的回落链改为 会话 cwd → `getAvailableProjects()[0]?.cwd`（主项目目录，与新建会话默认/欢迎屏同一惯例）→ 空串（宿主兜底不变）。

**验证**：`bun x tsc --noEmit` + 七道门禁全绿；用户 dev 实测确认（无会话开终端落主项目目录）。

**教训**：GUI 宿主的 `process.cwd()` 是任意的启动目录，任何「默认工作目录」语义都不能落到它上面；应用内已有主项目惯例（`getAvailableProjects()[0]`）就直接复用，不要发明第二套默认。
### BUG-040: 发消息后「工作中 Ns」贴着气泡被渐隐吞掉——贴底目标把 sticky 底部占位的 36px 算进内容

**现象**：发送消息后，新回合的气泡下方第一行流程内容（「工作中 Ns」+ 转圈）几乎贴在气泡下沿（实测仅 7px），且整行处于气泡底部 36px 渐隐蒙版里，看起来像被"自动淡出"；用户诉求是「发出后流程内容初始离气泡远一点」。

**分诊**：②确认存量缺陷——`#stream::after` 底部渐隐占位（508e3ba 引入）落地后即如此，与本次改动无关。

**根因**：三件既有设计叠加。(1) 发送时的贴底滚动目标是 `el.scrollTop = el.scrollHeight`（Chat.tsx）；(2) `.turn-section:last-of-type { min-height:100% }` 让新回合恰好占满一屏，回合自身没有可滚动余量；(3) `#stream::after` 是 36px 的 `position:sticky` 占位块（计入 scrollHeight 但无内容）。于是「贴底」相对真实内容多滚了 36px——把整回合顶上去 36px，sticky 用户气泡被钉在滚动口顶端时其流内位置上方 36px 与流程内容重叠，流程首行被拽进 `.sticky-user-wrap::after` 的 36px 渐隐带（sticky 贴顶尖与蒙版区同随滚动，内容正好卡在渐变最浓段）。验证：隐藏 `#stream::after` 后同一贴底目标的 clamp 值从 36 变 0，内容不再被顶起，证明 36px 偏移正是占位块贡献。

**修复**：`ui-src/components/Chat.tsx` 新增 `latestScrollTop(el)` 取代全部三处 `scrollTop = scrollHeight`（发送/切换/流式跟随 + 「回到底部」按钮点击；按钮可见性口径同步改为「视口位置低于最新内容位」）。目标 = 最新回合真实内容底端（`turn-section` 末子块 `turn-body`/`turn-acts` 的底边）+ 36px 渐隐余量 - 视口高，再 clamp 到 [该回合顶部, scrollHeight - clientHeight]：内容装得下时停在回合顶部（气泡贴顶、流程内容自然落在蒙版下方 43px 处），回合超过一屏时才跟到贴底（长回合跟随行为不变，末行仍停在底部渐隐带之上）。回合后的顶层 steer 气泡走「其自身底边 + 36px 余量」同款口径。

**验证**：`vite build` + 本地静态服务 + Chromium（`?preview=1`）逐态实测——(1) 首条消息发出：`scrollTop 0`，气泡底→首行间距 43px（修前 7px），首行/转圈均落在蒙版区外，回底钮按新口径正确隐藏；(2) 短回合结算（loop 折叠）/二次发送叠在短回合上：同前，间距 42.7~43px；(3) 长回合（40 段）：跟随时仍稳在最大滚动位（971/971），滚上去后按钮出现、点击回落 (971 → 971)、按钮转隐；(4) 长回合成长期（草稿 300→900→1600）：未超屏时停在回合顶（不顶气泡），超过一屏后无缝切回贴底跟随；(5) 结算后的长回合：静止位在 `acts 底边 = 视口高 - 36`（底部渐隐带正上方），与设计留白一致；(6) 流式中追加 steer 气泡（长流短流两态）：落点均在底部渐隐带之上；(7) `bun run check` 八步 + `smoke:react` 全绿。

**教训**：计算「滚到底」不能直接用 `scrollHeight`——任何参与布局的 sticky 渐隐占位/留白块都会被算成内容，让贴底目标系统性过冲，把「贴着滚动口顶端的吸附元素」与「紧随其后的内容」压到一起。目标应锚定「最新内容真实末边 + 预留渐隐高度」，并给「回合装得下」的常见情形回落到回合顶部，否则短回合永远停留在被顶起 36px 的状态。现象上「内容被淡出」容易被误判成蒙版本身的问题，实为滚动落点问题——蒙版没错，是内容站错了位置。

### BUG-041: Windows 安装版使用统计永远「同步失败」——桌面宿主分支未声明 worker host，stats 解析 worker 回退编译产物虚拟路径不可加载

**现象**：Windows 打包版设置页「使用统计」右上角实时徽标恒为「同步失败」，tooltip 是 `BuildMessage: ModuleNotFound resolving "B:\~BUN\root\sync-worker.ts" (entry point)`，每 10s 重试每 10s 失败，统计零导入；macOS 打包版正常。

**分诊**：②确认存量缺陷——自 stats 服务器并入桌面宿主（host/stats.ts）即如此，仅 Windows 打包形态可观测（用户 omp-desktop profile 当日日志 75+64 条 `Stats live sync failed` 实锤）。

**根因**：两层叠加。① `host/host.ts` 只在 argv 非空分支 `declareWorkerHostEntry()`，桌面宿主分支（argv=0，正是 stats 服务器所在进程）里 `workerHostEntry()` 恒为 null；omp-stats `createSyncWorker()` 于是回退 `new Worker(new URL("./sync-worker.ts", import.meta.url).href)`——编译产物里该 URL 解析为虚拟内嵌路径 `B:\~BUN\root\sync-worker.ts`，Windows Bun 无法作为 worker 入口加载 → ModuleNotFound。macOS 不可见是因为 omp-stats `defaultWorkerCount()` 对 darwin 固定 1（串行解析、从不 spawn worker）。② 补上 declare 后又揭出第二层：worker 线程重入 omp-host.exe → runCli 分发 `__omp_worker_stats_sync`，cli.ts 对这个零导出模块的动态 import 被 bun 单文件编译改写成惰性工厂调用 `(KVr(),{})`，模块体（`self.onmessage = ...`）永不求值，分发器留下的缓冲 onmessage 吞掉所有消息——不报错、永远 syncing。

**修复**：`host/host.ts` 两处。① declare 提到路由前、两分支共用（自分发入口协议：本入口能分发 worker 选择器就应注册为 worker host）。② `__omp_worker_stats_sync` 选择器不再借道 runCli，在入口直接 `await import("@oh-my-pi/omp-stats/sync-worker")`（从入口 import 的改写会正确求值模块体），并按 cli.ts 同款「先寄存再重放」处理早到消息，setInterval 挂住线程。防回归：`scripts/smoke-stats-sync-worker.ts`（起产物 → /api/events → 断言 idle 且 fixture 计入；未修复产物上实测 FAIL/error，修复产物 PASS）。

**教训**：库内嵌宿主把自己当「CLI 编译产物」时，SDK 的 worker 协议责任要在**宿主形态的每个分支**核对——declare 只写在 CLI 分支，意味着宿主进程内一切线程 worker（stats 解析、js_eval）全部走降级路径；平台差异（darwin 串行）会掩盖故障面。另外 bun 单文件编译对零导出模块的动态 import 改写存在不求值陷阱（详见 PITFALLS「Windows MSI 打包」节），新选择器在产物里必须实测消息往返，不能只看分发不报错。

### BUG-042: 切换 MiniMax 后上下文明细卡配额段等 ~1s——无会话 hover 走裸 provider 缓存键从未被预热，冷抓再叠加跨区域端点回退

**现象**：把输入区模型切到 MiniMax 供应商后 hover 上下文环，明细卡弹出的配额段要等接近 1 秒才出现；后台配额缓存明明每 5 分钟全量刷新。

**分诊**：②确认存量缺陷——多账号 `provider#credentialId` 缓存键体系落地后即如此，对「凭证存 authStorage 的 API-key 型供应商」（MiniMax 无 OAuth 流程，只能 API key 向导配置，必属此类）必现。

**根因**：两层叠加。① 缓存键错位：`host/rpc/limits.ts` 的 `get_limits` 只在**有会话**分支做 key 反查（getApiKey → credentials.list 反查 → `#id` cacheTag），与后台刷新（`refreshAllLimits` → `fetchProviderAccountsLimits`，只写 `provider#id` 行）共享缓存；输入区切完供应商还没开会话时走**无会话**分支，cacheTag 恒 undefined → 裸 `provider` 键——凭证存在时后台从不写裸键行 → 每次超过 TTL 的首次 hover 必冷抓。② 冷抓耗时被 MiniMax 拉满：`VENDOR_SPECS.minimax*` 不传 `minimaxApiHost`，vendor 端点序默认 `[EN tokenPlan, EN legacy, CN tokenPlan, CN legacy]`，CN key 打 EN 端点返回 200 + `base_resp.status_code 1004`（auth 形态）→ 逐端点回退，2~3 次 HTTPS 往返 ≈ 1s。

**修复**：三处。① `host/rpc/limits.ts`：无会话分支同样走 getApiKey + 反查（提取 `accountForResolvedKey` 共用），共享 `#id` 缓存行，顺带补上无会话路径的账号 label；② `host/limits/index.ts`：新增 `minimaxRegionForBaseUrl`（minimaxi.com→cn / minimax.io→en，仿 zaiRegionForBaseUrl），四个 minimax spec 传入 `minimaxApiHost` 锁区域，未知 host 保持双区域序；③ `host/rpc/login.ts`：`provider_set_key` 后 fire-and-forget 预热该供应商配额缓存，消掉刚配完 key 到下个 5 分钟 tick 之间的冷窗。

**验证**：`.local/verify-limits-cache.ts`（临时,已删）——真实 AuthStorage + 录制型 fake fetch：后台预热 1 次请求；旧无会话形态复现冷抓（extra=1）；新形态 `#id` 命中（extra=0）；CN baseUrl 全程不碰 EN 端点、区域内在 token_plan→legacy 回退后 ok；EN baseUrl 只碰 EN 端点。8/8 PASS。`bun run check` 六道门禁绿；`ui:typecheck` 报 `ComputerPage.tsx` `Section` 未定义——存量 WIP,与本次无关（本次未触 ui-src）。

**教训**：给「预热缓存 + 前台读缓存」设计缓存键时，要枚举**前台读取方的全部入口形态**（有会话/无会话/多账号 sticky/按 provider 直查），任何一种形态的键合成路径没有预热方对应写入，该形态就永远冷路径——TTL 越长，症状越像「缓存没生效」。跨区域供应商（MiniMax 双域名、zai 双站点）的限额查询必须从 baseUrl 锁区域，否则冷路径延迟会被端点回退序放大数倍。

### BUG-043: 缓存保活永远显示「已暂停」——靶标匹配拿设置页的拼合 catalog id 比注册表裸 model id，捕获永不成立

**现象**：实验功能页开了缓存保活、靶标模型已配置（deepseek/zhipu/minimax 均已选），但上下文明细卡保活段的「下次运行」恒为「已暂停」，探测计数永远为 0。

**分诊**：②确认存量缺陷——keepalive 桌面移植引入 selectable targets 时即如此，凡通过设置页配置靶标的用户必现（即全部用户：UI 是靶标的唯一写入方）。

**根因**：id 格式两侧错位。设置页靶标选择器的数据源是 composer 模型菜单 `modelNames`，其 key 是宿主 `models.ts` 拼合出的 **`provider/model` 复合 id**（`const id = \`${m.provider}/${m.id}\``，与 models 帧/UI 全站一致）；而 keepalive 扩展在 `before_provider_request` 里做捕获门禁的 `isTargetModel` 拿 **SDK 注册表 `ctx.model.id`（裸名，如 `glm-5.3`）** 去 `config.targets.includes(model.id)`——拼合串永远 ≠ 裸名，捕获永不成立 → `capture` 恒 null → `armed()` 恒 false → `agent_end` 的 `schedule()` 永远是空操作 → `nextProbeAt` 恒 null → 卡片恒「已暂停」。移植时的类型注释「catalog id ("provider/model")」是对 SDK 上下文的错误假设。smart 模式的 per-model TTL 存储（modelTtlMs 确认值 / model-ttl.json 爬升值）与 probe-log 的 model 字段同用裸 id，一并统一。

**修复**：`host/keepalive.ts` 新增 `catalogId(model) = \`${provider}/${id}\``，五处统一改用复合 id：`isTargetModel` 靶标匹配、smart 模式 `resolveModelTtlMs` 读取、`smartAdaptAfterHit`/`smartAdaptAfterMiss` 的 TTL 写入键、probe-log 的 model 字段。存储键无历史迁移负担（捕获从未成功过，旧键不存在）；修正 `KeepaliveModel.id` 的错误注释。

**验证**：`.local/verify-keepalive-targets.ts`（临时,已删）——真实 `createKeepaliveExtension` 走 session_start → before_provider_request → agent_end 事件链（temp omp-desktop.json 复刻设置页写入的复合靶标）：非靶标 provider 同名裸 id 不布防；复合靶标（裸 id + 正确 provider）布防且 `nextProbeAt ≈ now + intervalMs`（±5s）。3/3 PASS。`bun run check` 全绿（含 tsc）。

**教训**：在两个 id 体系（SDK 注册表裸名 vs 宿主/UI 拼合 catalog id）之间做任何**等值匹配**前，先核对两侧字段的实际取值格式——类型注释写的「catalog id」可能是移植时的假设而非事实。跨边界传递的 key（配置文件里人可见、UI 可回显的字段）应统一到 UI 侧格式；隔离实现里对 SDK 形状的每一处假设，都要用真实事件上下文验一次。

### BUG-044: 桌面版 computer use 全不可用——薄入口在 worker 线程 `runCli` 返回后无条件 `process.exit(0)`，worker 刚发出 ready 就被秒杀

**现象**：桌面版（Windows 打包/开发形态）computer 工具任何调用立即失败：`computer.capabilities()` 抛 `Error: Computer worker exited`，截图/AX/点击全不可用；同一 else 分支的线程 worker（浏览器镜像 tab、终端输出、eval）也在启动瞬间退出（探针实测四类在 0.4s 内 `close`，computer 还能看到 `{"type":"ready"}`）。native 后端本身完好——把那次退出挡住后 capabilities 返回 `backend: win32 / capture+input+ax: true / capturePermission..axPermission: granted / displayCount: 2`。

**分诊**：①本仓新引入——364a13d 薄入口改造把「argv 非空 = 以 CLI 身份运行，`runCli` 返回即 `process.exit(0)`」写成通则，ad8ef9a（BUG-041）只给 `__omp_worker_stats_sync` 补了托底；computer/tab/terminal-output/eval 四类线程 worker 走的正是没有托底的 else 分支。

**根因**：worker 线程的存活责任挂在 message port 上，不在宿主入口。cli.ts `runWorkerEntrypoint()` 对选择器分支只做「装 inbox → import worker 模块（computer 再 `startComputerWorker()`）→ return」——分发一返回，线程就只剩 parentPort 的 message 监听器撑着事件循环（子进程形态不同：`runIpcSubprocessWorker` 自己 await IPC 循环）。`host/host.ts` 的 else 分支在 `runCli(argv)` 返回后无条件 `process.exit(0)`，于是 `__omp_worker_computer` 线程在发出 `{"type":"ready"}` 后约 40ms 被自己的入口杀掉；宿主的 `ready` 与 `close` 事件几乎同时到达，`spawnComputerWorker()` 的 `wrapWorker` 把它翻译成 `Computer worker exited`。定位法：在 worker 线程里包一层、先 patch `process.exit` 打印调用栈再 import 宿主模块——单帧落在 host.ts 顶层的 `process.exit(0)`；patch 成空操作后线程存活并正常应答 ping/capabilities。

**修复**：`host/host.ts` else 分支改为「非主线程 + worker 选择器」时 `setInterval(() => {}, 2 ** 30)` 挂住线程（与 stats_sync 分支同一托底），其余形态仍 `process.exit(0)`。防回归：新增 `scripts/smoke-computer-worker.ts`——以 `new Worker(host/host.ts, { type: "module", argv: ["__omp_worker_computer"] })` 重入宿主入口，断言 ready → ping/pong → close/closed，握手前 close 直接判失败。

**验证**：修复前 dev 源起线程实测 `0.03s ready → 0.04s close`、无 pong（安装版编译产物同签名）；修复后 smoke 全绿（EXIT=0），capabilities 探针 `ok:true`（win32 / capture+input+ax granted / displayCount 2）。产物形态未能跑通 `--smoke-test`：它在测试 profile 上先死在无关的 stats dashboard `HTTP 500`（test profile 无 stats.db），未走到 computer 检查；故产物侧以「安装版复现签名 + 同源编译」佐证。

**教训**：宿主入口把 SDK 的 worker 协议转发给 `runCli` 时，**线程 worker 与子进程 worker 的退出责任不同**——子进程自己守着 IPC 循环、父进程断连后再退出是对的，线程全靠 port 监听器，入口「分发完就 exit」对后者等于秒杀。给这类隐式协议补分支要按**选择器全集**过一遍（这次只给 stats_sync 补了托底），而不是只验当前出问题的那个；`--smoke-test` 里每个 worker 家族各有一条 ping/pong 断言，是这类 bug 的天然防线。

### BUG-045: 外部写入误报警 + 重载后「进行中」消失——reload_session 把仍在跑的 AgentSession 抽稀成孤儿，轮询把自己的孤儿写入当成「别的进程」

**现象**：应用内与会话对话中途，突然提示「此会话正在被其他进程写入（如 CLI），视图可能不同步」；点重新加载后，会话不再显示进行中，但实际上那轮生成仍在继续（用户确认没有任何 CLI/别的写入方）。

**分诊**：①本仓新引入——外部写入轮询（`host/main.ts pollExternalWrites`，逐 2s 比对「文件新增行里不在 `entry.manager.getEntries()` 索引中的 id」）只在「同文件存在第二个写入者」时才会触发，而桌面自身就会制造这种写入者。

**根因**：`reload_session`（host/rpc/session.ts）对池内条目只做 unsubscribe + 出池，随后从磁盘重建。若那轮生成还在跑，旧 AgentSession 既不被 abort 也不被 dispose：它继续无头执行并落盘（事件发给已注销的订阅、UI 的 streaming 状态只由事件驱动，重建条目从磁盘起就是空闲态）——「重载后不显示进行中但确实还在跑」；同时孤儿的持续写入（含空闲后缓存保活持久化的 usage 行、退出时的 session_exit 行）的 id 不在重建管理器的内存索引里，轮询判为外部写入——「确确实实没有别的地方在写入」。磁盘证据（2026-10-05）：`01a10cb3` 带 `parentSession=01a10c91` 回链、宿主死亡瞬间诞生，是 SDK 所有权租约被占后 `moveOffSessionFile` 的产物——当晚确有第二个 omp 进程碰过该会话；且会话文件被转移后前端仍持有旧路径，按路径匹配的池扫描（load 复用/reload/mark_seen）会漏掉活条目、在死文件上再建一个会话，属同类「第二写入者」来源。

**修复**：`reload_session` 三处收口：①忙态拒绝——`activeStartedAt !== null`（回合进行中）、`queuedMessageCount > 0`、后台任务 running 任一成立即抛 `errors.session.reloadBusy`（前端 toast，实时视图继续流式，提示条保留）；②空闲重载改为 `session.dispose()` 全量收尾（停缓存保活/后台任务/残余写入者，SIGTERM 收尾同款路径）再出池重建；③重建改用条目**当前** `entry.path` 而非请求路径。配套：`PoolEntry.previousPaths` 记录持久化转移的旧位置（`onPersistenceNotice` 追加），`handleLoadSession` 复用扫描 / `reload_session` / `mark_seen` 三处按「当前或历史路径」匹配，杜绝在废弃文件上分叉第二活会话；`Chat.tsx` 提示条的重载按钮在 `s.streaming` 时禁用并带 `chat.reloadRunning` 提示（zh/en）。

**验证**：`scripts/tmp-verify-reload.ts`（临时，已删）真实宿主 + glm-5.3-flash 全链路：流式中途发 `reload_session` → 收到 reloadBusy 拒绝帧、该轮继续完整流式到 turn_end（含全部 30 行输出）→ 空闲后重载从磁盘重建（历史含完整回复）→ 重建会话再发一轮正常应答 → 全程 0 个 `session_external_write` 帧（含重载后跨多个轮询窗口）。`bun run check` 全绿（含 tsc、能力清单、边界、注释语言等 8 项）。

**教训**：「按路径换血重建」类 RPC 必须先过**存活检查**——视图刷新绝不能把 worker 抽稀成孤儿，否则孤儿自己就会变成「外部写入」的假信号源；轮询式外部检测的判定基准（内存索引）只对「单一管理器」成立，任何会制造第二管理器/第二会话的路径（reload、文件转移后的路径失配）都是它的误报入口。文件被 SDK 转移后，前端持有的旧路径仍是有效身份，池匹配必须认历史路径。

### BUG-046: 同一会话一夜间多出两份完整拷贝——宿主重叠窗口内，垂死宿主的退出补写把整份 journal fork 成新 ID 文件

**现象**：会话列表出现三份「AskUser 其他选项输入框过短」：原件 `01a10c91` + `01a10c97-eaf5`（56 条快照）+ `01a10cb3`（128 条快照），后两者是带 `parentSession` 回链的完整 journal 拷贝；同晚另两个并行会话（`01a10c7f`/`01a10c85`）也被各复制了一份（`eadd`/`eaec`）。

**分诊**：①非数据损坏，是 SDK（pi-coding-agent）的会话属主保护：同一会话文件「谁先写谁拥有」（Windows 命名互斥体，进程死内核自动释放），非属主进程一旦再写——哪怕只补一条 `session_exit` 诊断——就把整份 journal 搬到新 UUID 的兄弟文件（`#moveOffSessionFile("open-elsewhere")`），防止两进程写坏同一文件。②两次复制均有宿主日志实证：23:04:05 宿主 23376（父壳已死、stderr 管道已断）在 5 分钟一次的配额刷新回调里 `process.stderr.write` 撞 EPIPE（host/main.ts:193）→ unhandled rejection → 致命退栈给每个打开的会话补写退出记录，而当时 3 个标签会话的属主已在接班宿主 25680（23:01 起）手里 → 24ms 内 fork 出 3 个副本；23:34:07 宿主 9760 的父死自监视触发裸 `process.exit(0)` → SDK 进程退出钩子同样补写 → 又 fork 出第二份。③会话列表按磁盘 `.jsonl` 全量扫描、不按 `parentSession` 折叠，故三份同显。

**根因**：三缺陷叠加——(1) stderr 写无 EPIPE 保护，一条定时器里的日志就能把宿主炸进致命退栈；(2) 孤儿宿主的一切自退路径（父死自监视裸 exit、致命退栈）都会向「已易主」的会话 journal 补写记录，而补写=抢属主=fork；(3) 宿主重叠窗口客观存在（壳重启、双开实例、tauri dev 杀树残骸），属主必然先被接班宿主拿走。垂死进程的任何「顺手补写」在多进程共享存储下都是写冲突源。

**修复**：(1) 新增 `host/stderr.ts` 的 `safeStderr`（吞同步抛 + 模块顶层挂 error 空监听），host 下 54 处 `process.stderr.write`/`console.error` 全量替换；(2) `host/main.ts` 父死自监视由裸 `process.exit(0)` 改为 `process.kill(self, "SIGKILL")` 硬退出——SIGKILL 跳过全部 JS 退栈，零 journal 写入零 fork；journal appends 本就逐条同步落盘，仅损失本进程的 exit 诊断行，且该路径只在父壳已死时触发，与旧路径相比只减不增（旧的裸 exit 同样不做异步清理，唯一多做的是引发 fork 的补写）。边界表同步登记 16 条 `→stderr.ts` 依赖边。残余风险（未修）：RSS 看门狗 `process.exit(86)` 需保留退出码给壳重启逻辑，重叠窗口内仍可能 fork；UI 列表不折叠 fork（修复③④范畴）。

**验证**：safeStderr 契约 3/3（单串透传/多参拼接对齐 console.error/写失败吞掉）；SIGKILL 自杀跳过 exit 钩子（探针红绿：SIGKILL 无 flag、`exit(0)` 有 flag）；孤儿链路实跑：spawn 真宿主 → READY → 父进程退出 → ≤2.5s 内自灭、tasklist 无残留、宿主日志干净；`bun run host:build` 通过；真实宿主冒烟起机、WS 握手、会话列表、配额刷新日志（当年炸机的那一行）全走 safeStderr；八项门禁全绿（host/main.ts 278/280）。注：`scripts/smoke.ts` 的「应有历史 project」断言因测试 profile 历史被前次清理而空挂，与本次改动无关。

**教训**：进程级管道（stdout/stderr）在父壳死亡后就是地雷，守护进程的一切日志写入必须有 EPIPE 兜底——日志永远不许杀进程。垂死进程应当零写入退出：诊断、审计、埋点类「退出补写」在多进程共享存储下等于写冲突；Windows 上壳的 TerminateProcess 天然零退栈，而一切「自己 process.exit」的路径都会跑钩子，自毁手段必须与写入意图匹配。

### BUG-047: 安装版批准计划后收尾崩——readSdkPrompt 用 import.meta.resolve 运行时读 SDK 包，standalone exe 无 node_modules 可解析

**现象**：Windows 安装版批准计划（任一选项）后收尾失败，消息区报 `Cannot find package '@oh-my-pi/pi-coding-agent' imported from B:\~BUN\root\omp-host.exe`；计划模式本身、提案、审批卡均正常，死点固定在批准后的执行派发。

**分诊**：①确认存量缺陷。`readSdkPrompt` 自引入起就以 `import.meta.resolve("@oh-my-pi/pi-coding-agent/plan-mode/approved-plan")` 锚定包 src 根再读 `prompts/system/*.md`——dev 形态（bun 跑源码）两条解析都通，编译形态从未可用（与 BUG-041 同族：编译产物虚拟路径）。

**根因**：standalone exe 里「运行时读 node_modules」是死路：(1) 虚拟 FS（`B:\~BUN\root\`）里没有 node_modules，`import.meta.resolve` 运行时直接抛「Cannot find package」（Bun 1.4.2 最小复现 exe 实证，措辞 `Cannot find module ... from 'B:\~BUN\root\repro.exe'`）；(2) md 文件不在 import 依赖图内，`bun build --compile` 根本不会把它打进产物——即使 resolve 成功也无文件可读。SDK 的 exports 又不暴露 `prompts/` 子路径，包内直接 import 不可行。

**修复**：prompt 镜像入仓（`host/prompts/`，与 SDK 逐字节一致）+ 根 `bunfig.toml` 声明 `[loader] ".md" = "text"`（oh-my-pi 源码仓同款）+ `readSdkPrompt` 改静态 import 镜像文件查表（构建期内联字符串，dev/编译同一路径）；`scripts/build-host.ts` 每次构建校验镜像 == 已装 SDK，漂移即败并提示 `bun run host:sync-prompts`（对齐 BUG-036 的「镜像 + 失效提示」哲学）。

**验证**：probe 最小 exe 实测编译产物内 `.md` import 返回完整文本（type string / 922B / 内容正确）；故障注入三态（篡改镜像 → host:build 精准拦截报文件名 → sync 恢复 → 重建通过）；`bun run smoke:plan` 13 断言全绿；`bun run check` 全绿。

**教训**：standalone exe 中一切「运行时解析/读取 node_modules」的路径（import.meta.resolve、动态拼接 import、读包内非 import 文件）都是死路，包内文本资源必须构建期内联；dev 形态全通会系统性掩盖这类问题，凡新增触碰 SDK 资源的路径，最低验证要过一次 `host:build` 后的 exe 实测。

### BUG-048: 批准卡无模型滑条且批准后静默切 default 模型、输入框仍显示旧模型——requestApproval 帧手挑字段漏 slider 等 4 个 + applyRoleModel 后不推 session_model

**现象**：用户在 kimi 会话批准计划执行后报错收尾（BUG-047 叠加），打「继续」续跑：输入框右下角仍显示 kimi，上下文明细环额度卡显示 GLM 余额，实际请求也发给 GLM（journal 实证：`mode_change:none` 后 7ms `model_change:zhipu-coding-plan/glm-5.3 role=default`，其后 40 条消息全 glm），直到手动切回 kimi；且批准卡上从未出现执行模型滑条。

**分诊**：②两个叠加缺陷（同一批准链）：A. `host/state.ts` `requestApproval` 帧 spread 手挑字段，只透传了 `keepContextTokens`——`slider`/`disabledIndices`/`editable`/`editableIndex` 全部没上帧；UI 端组件/store/消费链齐全，纯发送端漏字段。B. `dispatchApprovedTurn` 的 `applyRoleModel` 与手动切换的 `set_model` RPC 推送契约不对称：后者推 `session_model` 帧刷新输入框显示，前者什么都不推。

**根因**：A 使 UI 永远收不到滑条 → 不渲染、不回传 `sliderIndex` → host 端 `pickedTier` 兜底为本地构造的 `slider.index`（default 档）→ 静默 `applyRoleModel`(default 角色 = GLM)，用户无从看见也无从选择（滑条 UI 与回传协议都在，唯独帧上没数据）；B 使切换发生后 UI 模型显示冻结在旧值。另 keep 行禁用（>95% 上下文）与 save-quit 路径编辑框标志同因失效。

**修复**：帧构造改 `...(presentation ?? {})` 整体透传（滑条、禁用行、编辑器标志一并恢复；字段名即帧字段名，整体透传杜绝再漏）；`dispatchApprovedTurn` 增加 `ws` 参数，`applyRoleModel` 成功后镜像 `set_model` 推送 `session_model`（sessionId 取 session 自身 id——execute 分支作用于新 fork 的会话）。

**验证**：帧构造 throwaway 探针 6/6（slider 五字段 + options 完整）；`bun run smoke:plan` 13 断言全绿；`bun run check` 全绿。限制：无模型 profile 下 `slider` 不下发、`roleIndex` 分支不可达，`session_model` 推送未获自动断言——帧形状与 `set_model` 既有通道逐字段一致，UI 处理器既有，首次真模型批准时人工复核一次即可。

**教训**：帧构造里「手挑字段 spread」是漏字段模板——payload 字段与帧字段同名时应整体透传，让类型系统当透传面的 SSOT；复用既有 RPC 的副作用（applyRoleModel）时必须核对其完整推送契约（谁推 `session_model`），任何新路径改 session 状态都要与 UI 同步成对出现。

### BUG-049: SSH 测试报错既看不懂又复制不了——Windows OpenSSH 八进制转义外泄 + toast 承担了不可抄的诊断

**现象**：欢迎页远程连接对话框点「测试」，弹出的失败文本形如 `\350\202\226\351\211\264\346\235\276@10.147.17.244: Permission denied (publickey,...)`；文本 2.2 秒自动消失，且无法选中复制。

**分诊**：三缺陷叠加——(1) **编码**：Windows OpenSSH 把诊断里的非 ASCII 字节逐个转义成字面 `\NNN`（mprintf 保持诊断 ASCII-safe），底座与桌面都不还原，用户看到的是八进制而非自己的中文用户名；Git 自带 ssh 同样如此，非本机 ssh.exe 版本问题。(2) **截断**：`ssh_test_host` 把 stderr `.slice(0, 300)`，Windows 私钥权限告警的 `@@@@` 横幅 + 前 5 行就吃掉 300 字符，真正的失败原因（`Load key ...: bad permissions`）被整段切掉。(3) **承载**：失败走 `toast(...)`，而 `#toast` 是 `white-space: nowrap` + 2.2s 自动隐藏 + 无 `user-select`，且 `z-index: 400` 低于 Radix 对话框遮罩的 1000——它在对话框打开时本就压在遮罩下，即使没超时也读不到。

**根因**：(1)(2) 在 `host/rpc/ssh.ts` 取原始 stderr 后直接当 UTF-8 用；(3) 把「需要用户读并粘贴的诊断」当成了瞬时通知——toast 的契约是「一句话、不需要留存」，与 ssh 错误的诉求正交。

**修复**：(1) 新增 `decodeSshOctalEscapes`，把**连续的**转义段还原成字节再按 UTF-8 解码（必须整段：一个汉字 = 3 个转义字节，逐个解码会让续字节单独校验失败；`\000` 这类口令提示填充字节丢弃）；非法 UTF-8 序列回退保留字面文本，不吐 U+FFFD。(2) 抽出 `formatSshError` 统一「解码 + CRLF 折叠 + 尾截断」，上限 3000（覆盖最长的 `@` 横幅 + 权限说明）；未截断原文经 `safeStderr` 落宿主日志（新增边界边 `rpc/ssh.ts→stderr.ts`）。(3) `RemoteDialog` 改内联 `.rd-result` 面板：`user-select: text`、最大高度 220px 内滚、带「复制详情」按钮逐字复制，成功/失败靠左边框 `--green`/`--err` 区分，不再用 toast。

**验证**：真实目标端到端（走宿主 WS RPC，不是模拟）——`ssh_test_host` 与 `add_remote_workspace` 两条失败路径的 `error` 字段均为可读中文用户名 + 完整 `Permission denied` 行，宿主日志另有未截断副本；`bun run smoke:ssh-result` 17/17（走真实 UI 路径：欢迎页 → 项目胶囊 → `#wbProjRemote` → 对话框 → 落失败帧 → 断言可选中/可复制/无 toast，成功态 data-ok=true）；`bun run check` 全绿；`bun run host:build` 通过。限制：冒烟用 happy-dom，`getComputedStyle` 可验证 `user-select` 计算值，但 WKWebView 上的真实拖选手感未人工复核。

**教训**：外部进程的 stderr 是**不可信字节流**，不是「拿来 trim 一下就能显示的字符串」——先按字节解码再做截断，截断要在解码之后（否则切一半的多字节序列会碎）；连续转义是「一个逻辑字符」的边界，不能逐 token 解码。承载面也要对：toast / snackbar / badge 装不下「需要留存、需要选中、需要粘贴」的诊断，这类内容该有自己的可复制容器——`user-select` 缺失和 z-index 低于父遮罩是两类独立缺陷，会各自让错误不可读。

### BUG-050: 缓存保活自移植起从未布防过——嵌入式宿主只调 initialize 不发 session_start，扩展 config 恒为空靶标默认值

**现象**：实验功能页开了缓存保活、靶标已配置，但上下文明细卡保活段「下次运行」恒为「已暂停」，探测计数恒 0，`~/.omp/cache-keepalive/probe-log.jsonl` 从未产生。turn 完整结束后、用户无任何操作时同样如此。

**分诊**：②确认存量缺陷——8110d48 移植当天起即坏，BUG-043（catalog id 错配）修的是真问题但被这个更上游的断链完全掩盖：`isTargetModel` 在 config 加载之前就死了，靶标格式对不对根本轮不到判。

**根因**：嵌入式 SDK 宿主必须自己派发 `session_start`——SDK 内只有模式层会发（TUI 的 extension-ui-controller/runtime-init.ts:212、ACP 的 acp-agent.ts:2644、print/rpc/task 模式的 initializeExtensions）。桌面宿主 session-lifecycle.ts:634 照抄了 ACP 的 `runner.initialize(...)`（注释自称 same as acp-agent.ts:2631）却漏抄了它紧随其后的 `await emit({ type: "session_start" })`。keepalive 扩展的 config 只在 session_start handler 里从 omp-desktop.json 加载；事件永不到达 → config 恒为 `DEFAULT_PROBE_CONFIG`（targets=[]）→ `isTargetModel` 恒 false → capture 永不建立 → `armed()` 恒 false → agent_end 从不布防 → nextProbeAt 恒 null。UI 的 enabled:true 来自 entry 的初始零值快照（注入开关开着就有），与扩展是否真的初始化无关，掩盖了断链。

**修复**：`host/session-lifecycle.ts` attachEntry 的 initialize 之后补 `emit({ type: "session_start" })`，用 `entry.extSessionStarted`（host/state.ts PoolEntry 新字段）守卫——attachEntry 在池复用/前端重连时会重跑，重复派发会重置扩展状态（keepalive 丢 capture 清 timer）。

**验证**：全隔离复现台（OMP_PROFILE=omp-desktop-test + models.yml 自定义 mock provider + 本地 https 自签 mock 服务，宿主带 NODE_TLS_REJECT_UNAUTHORIZED=0 以过探测的 https-only endpoint 守卫）——修复前：turn 完整跑完（mock 收到真实请求）而 active 恒 false、150s 零布防；修复后：capture 建立（active:true）→ agent_end 布防（nextProbeAt=+30s）→ onTick 到点 → 探测真实发出（mock 收到 probe 请求、probes 1→2、hits 1→2）→ 30s 循环持续重排。`bun run check` 全绿。

**教训**：照抄上游某个调用点的「仪式」时要抄完整条链——SDK 的 initialize 和 session_start emit 是配对的（三个模式层全都 emit），只抄一半就是静默半死状态；「开关开了 + UI 有渲染」不等于扩展初始化过（entry 初始快照就能撑起 enabled:true）。调试此案的关键手法：给宿主开 PI_KEEPALIVE_DEBUG、在 isTargetModel/before_provider_request 入口加一次性诊断行，一条 `[diag] target miss: targets=[...]` 直接把断链钉在 config 加载层。

### BUG-051: 重启后电脑控制整体失效——computer.display 存的是 Win32 显示器句柄，开机即换值，底座失配硬失败

**现象**：`/computer on` 后任何 `computer.*` 调用失败 `InvalidTarget: selected display '65649' is not active`（`computer.windows()` 即抛），设置页显示器下拉里那一项显示「未检测到」并置灰，用户重选后才恢复。同一台 G271U（`\\.\DISPLAY1`，`MONITOR\STD2701`）10-05 记录为 65649（`0x10071`）、10-08 为 65709（`0x100AD`）——中间只隔了重启。

**分诊**：⑤环境特定 + ②存量缺陷。句柄语义一直如此，只是要过一次重启才暴露；本仓把它持久化到 config.yml 后就成了必然故障。

**根因**：`pi-natives` 的 Windows 显示器 id 是裸 `HMONITOR`——`crates/pi-natives/src/desktop/win32/capture.rs` 取 `xcap::Monitor::id()`，xcap 0.9.6 的 Windows 实现是 `Ok(self.h_monitor.0 as u32)`，值来自 `EnumDisplayMonitors` 回调，内核每次开机重新分配（同一次开机内跨进程稳定，三个独立进程实测同值）。桌面端把这个值写进 config.yml 的 `computer.display` 长期持有；底座 `DisplaySelector::Id` 未命中时直接 `invalid_target`（capture.rs），既不回退也不提示，于是整条电脑控制链路（截图/输入/AX/窗口枚举）一起死掉。

**修复**：桌面端开机对账 `host/computer-display.ts`——把「用户选的是哪台物理显示器」按**开机稳定的身份**（EDID 友好名 + 分辨率 + 主屏标志，G271U/3840×2160/primary）记在 omp-desktop.json 的 `computerDisplay` 段；`applyProfile` 每次应用（含开机）枚举显示器，`computer.display` 已失效时按该身份重新指向当前 id（写回 config.yml + 刷新记忆），设置页选中后（`set_setting` 的 `computer.display` 分支）同样落一次记忆。**不做猜测**：无记忆或候选不唯一时保持原值 + stderr 提示用户重选，绝不静默换屏。`rpc/settings.ts` 的 `list_displays` 复用同一枚举（消除重复实现）。

**验证**：`bun run smoke:computer-display` 三阶段真宿主实跑全绿——A 失效 id + 有记忆 → `2000000000 → 65709`（G271U，无重启下真值）；B 有效 id + 无记忆 → 记忆落盘且值不动；C 失效 id + 无记忆 → 不写任何替代值。`bun run check` 全绿（含新增 5 条依赖边）。未覆盖：真重启后的取值（该轮用篡改 id 模拟，机制等价——句柄失配即与重启后同态）。

**教训**：跨层保存「别的层生成的标识符」前先问它会活多久——句柄、指针、自增 id 一律只活一个进程/一次开机，能跨重启的只有设备自身属性（EDID 名、序列号、几何）。派生的持久状态必须有一个**每次启动都跑的对账点**（`applyProfile` 这类位置是天然落点）：失效时要么按稳定身份重解析，要么显式报错，静默采用别的目标比直接失败更糟。

### BUG-054: 子代理列表工具数被 IRC 唤醒 turn 清零——每个 wake run 新建 monitor 从 0 计数，宿主原样转发覆盖累计值

**现象**：Agent Hub 列表里部分 subagent 行显示「1~2 次请求 · 0~2 次工具」，点开详情却是一整页工具行（几十条）；同时该行「启动」时间是最晚那条对等消息的时刻（如 12:22:39 而非 12:17:31）、耗时只有 2 秒、task 描述变成对等消息正文（「Thanks — opencode already has its catalog entry…」）。批量 spawn 时列表里多行还共用同一个名字。

**分诊**：②确认存量缺陷——底座 kept-alive + IRC 唤醒语义自移植起即如此，与本次改动无关；此前被子代理数量少、唤醒不密集掩盖。

**根因**：kept-alive 子代理被对等消息唤醒时，底座 `attachIrcWakeTurnMonitor`（`packages/coding-agent/src/task/executor.ts`）会**为同一 subagentId 新建一个 run monitor**（`createSubagentRunMonitor` → `toolCount/requests/tokens/cost/durationMs` 全部归零），随后发 `started` lifecycle 帧与该 turn 的 progress 帧。宿主 `host/session-lifecycle.ts` 的 `task:subagent:progress` 订阅把这些 per-run 原始值原样转发，前端 `subagent_progress` 又整体覆盖 `usage`——于是列表/详情头部的「N 次工具」被最后一次短唤醒 turn 覆盖；而 `subagent_event`（工具行）跨 run 累积，详情页 Recent activity 仍是几十行。同源的三处附带偏差：`subRegistered` 每次 `started` 重写 → 注册时间被刷新成最后一次唤醒；`progress.task` 被 IRC 消息正文覆盖 → 行描述变成对等消息；一次 task 调用批量 spawn N 个时 `subName()` 取 `names[0]` → 所有行显示第一个名字。

**证据**：会话 `01a1199d-…`（Port* 批次一次 task 调用 spawn 7 个后台子代理）——`PortDevin.jsonl` 的 `irc:incoming` 记录 12:22:39 正文与列表首行描述逐字相同，且等于详情页 `Registered 12:22:39`；该行 usage「1 req · 0 tools · 401 tok · 2秒」正是那次唤醒 turn，而它的 Output 指向 PortDevin.jsonl（run1 的 44 次工具）。

**修复**：`host/session-lifecycle.ts` attachEntry 内（不改底座）——①新增 `subRunTotals` + `archiveFinishedRun`：`started` 帧再次出现（= 新 run 边界）时把上一 run 的最后 progress 折进累计，progress 转发时把累计值加回 `requests/toolCount/cost/durationMs/tokens`（单 run 子代理路径零变化）；②`subRegistered` 只在首次 started 写入，`subFirstTask` 保留首个 assignment；③`subName(id, agent, index)` 按 run 的 `index` 取名字（lifecycle/progress payload 都带 index）。

**验证**：`.local/probe-subagent-wake.ts` 对照实验（Beta sleep 25s 后向 `agent://all` 广播，唤醒已 yield 的 Alpha）——修复前 Alpha 2 个 run、工具事件 3 而 progress.toolCount=1、task 被覆盖成「ping from Beta」；修复后 toolCount=4 == 工具事件 4、task 保留原 assignment、计数单调不回退。回归 `.local/probe-subagent-toolcount.ts`（7 个子代理、无 IRC）仍 9=9 全一致。`bun run check` 全绿。

**教训**：一个 subagentId 对应的是「多次 run」而非「一次 run」——kept-alive/唤醒机制下任何 per-run 的原始计数（toolCount/requests/cost/duration/registeredAt/task）都不能直接当聚合值转发；「同一 id 再次出现 `started`」就是 run 边界信号。残留未处理：底座 `processEvent` 的 `if (resolved) return` 使 run 结束瞬间的工具不计入 toolCount（偏差 ≤ 数个，属于底座行为）。

### BUG-055: 子代理流式行的模型徽标跑到行中间——`hub-model` 与 `hub-row-acts` 两个 auto 外边距平分剩余空间

**现象**：Agent Hub 中栏与右栏子代理列表里，subagent 正在流式（行尾出现停止/steer 两个按钮）时，模型名+思考级别徽标离开行右端、浮在名字与按钮之间的中部；非流式行（无按钮）位置正常。期望布局是徽标贴行最右、两个操作按钮紧邻徽标左侧（间距取行内统一 gap）。

**分诊**：②确认存量缺陷——18.5 子代理控制面加入 `.hub-row-acts` 起即如此，只在流式行暴露。

**根因**：`ui/css/shared/agent.css` 中 `.hub-model { margin-left: auto }`（让徽标贴行右端）与后加的 `.hub-row-acts { margin-left: auto }`（把按钮组推到行右端）并存，而 DOM 尾部顺序是 `[名字][徽标][按钮组]`。flex 容器的剩余空间由**多个 auto 外边距均分**，于是流式行变成 `[名字] ←½空隙→ [徽标] ←½空隙→ [按钮]`——徽标不是被压缩，是被"平分后留在中间"。

**修复**：把尾部顺序调成 `[名字][按钮组][徽标]`，并让 auto 外边距只落一处（徽标默认持有，出现按钮组时让给它）：

```css
.hub-model { margin-left: auto; flex: none; font-size: var(--ui-fs-sm); font-weight: 700; color: var(--dim); }
.hub-row-head:has(.hub-row-acts) .hub-model { margin-left: 0; }
```

配套把 `SubControls` 在 JSX 中移到 `hub-model` 之前（`AgentHubPage.tsx` HubRow 与 `SubagentPage.tsx` SubCard 各一处，DOM 顺序与视觉顺序一致，不用 `order` 改序）。非流式行行为与修复前完全一致（徽标仍贴行右端）；流式行变为 `[名字] …空隙… [按钮组][徽标]`，两者间距由 `.hub-row-head` 的 `gap: 6px` 保证。`.hub-row-head` 被中栏 Hub 行与右栏子代理卡片共用，一处修复覆盖两个面。

**验证**：`bun run ui:dev` + `?preview=1` 注入 streaming/completed 两种行，再把真实 DOM 克隆进 640px 固定宽容器（真实 `agent.css`）测几何——streaming 行 `[名字][按钮组 427–469][徽标 475–623]`：徽标右缘 623 = head 右缘（贴最右）、按钮组→徽标间距 6px（等于行内 gap）、`getComputedStyle(徽标).marginLeft` = `0px`（`:has()` 覆盖生效，auto 已让给按钮组）；completed 行徽标 475–623 仍贴右（`marginLeft: 372.3px` = auto 解析值）。截图目视确认两种行的排布。`bun run check` 全绿。

**教训**：同一 flex 行里"把 X 推到右端"的 auto 外边距只能有一个，且必须落在真正的最右元素上；往行尾追加元素时要同步移交 auto（并把 DOM 顺序排成期望的视觉顺序），否则旧规则继续吃剩余空间，表现为元素停在中间而非被压缩。


### BUG-056: 终端字母间距被撑开近 1.5 倍——WKWebView canvas 量不到用户字体，xterm 单元格宽度多算 53%

**现象**：右栏终端用 Fira Code（用户字体，装在 `~/Library/Fonts`）时，字母之间被撑开一大截——同一条 `omp-desktop [main] ⚡ abcdefg` 与 iTerm2 并排对比，字距约为其 1.5 倍；同时列数偏少（换行更早、一屏内容更少）。默认字体栈（`ui-monospace`/SF Mono/Menlo）看不出异常。

**分诊**：②确认存量缺陷——`@xterm/xterm ^6.0.0` 自 35e3f00（2026-09-21 终端 pane 落地）起即如此；v6 才引入 OffscreenCanvas 度量策略，与本次改动无关。

**根因**：xterm v6 的 CharSizeService 优先用 OffscreenCanvas 策略（`try { 画布策略 } catch { DOM 策略 }`），且该选择发生在 `open()` 内、**不是**构造函数里。WKWebView 的 canvas 2D（HTMLCanvas 与 OffscreenCanvas 同表现）**看不到用户目录安装的字体**：`ctx.font = '13px "Fira Code"'` 的 `measureText("W")` 返回默认 sans 的 12.27，而 Fira Code 真实 advance 是 8.0（DOM `offsetWidth/32` 度量在 WKWebView 与 Chromium 上都是 8.0；系统字体 Menlo/Monaco/monospace 在 canvas 上也正确）。于是 `dimensions.css.cell.width = 12.275`，DOM 渲染器再按自带算法 `letterSpacing = cell.width − WidthCache.get("W")` 给每个字形补 `12.275 − 8 = 4.275px` 字距——视觉留白 ×1.53、列数少 35%。字号 15px 同源：cellW 14.1625 vs 9.225。

**修复**：`ui-src/components/main/right/TerminalPage.tsx` 新增 `newTerminal(hostEl, fontSize, fontFamily)`，把 `new Terminal(options)` 与 `term.open(hostEl)` 一起放进「临时摘掉 `globalThis.OffscreenCanvas`、finally 复原」的窗口里，让 CharSizeService 落到它自己的 DOM 度量策略（DOM 能正确解析用户字体）。对系统字体栈零影响：两策略实测 cellW 8.03125 vs 8.036、cellH 均 16。

**验证**：取证工具 `.local/probe-wkwebview.swift`（`swiftc -O` 编译后 `probe-wkwebview <url> <js> [png]`：WKWebView 载页 + `evaluateJavaScript` + `takeSnapshot`）。①独立复现页（xterm 6.0 + 与生产同款 options，WKWebView 加载）：before cellW 12.275 / `.xterm-rows` letter-spacing `4.275px` / cellH 15，after cellW 8 / `normal` / cellH 16；同页对照变体证伪「构造函数期间摘掉就够」（cell 仍 12.275，必须在 `open()` 前后）。②真实 UI 取证（vite dev + `?preview=1` 载入真实 `TerminalPage`，`openRightTab('terminal')` 走真实入场路径，uiPrefs.terminalFont 设为 `"Fira Code"`）：before `rowsLetterSpacing: 4.275px`（首 span 4.272727px），after `normal`（首 span 无 letter-spacing）。③截图目视：控制组宽字距 vs 修复组紧排（后者与 iTerm2 一致）。④`bun run check`、`bun run ui:typecheck`、`bun run ui:build` 全绿；`scripts/smoke-terminal.ts`（PTY 侧链路，未被本次改动触及）仍全绿。

**教训**：xterm 的单元格宽度并不等于字体 advance——它来自「度量策略」，而字距是 DOM 渲染器由二者之差派生的补偿量，所以「字体选对了但排版发虚」的根因通常在度量层而不在 CSS。跨引擎的 canvas 度量不可假设一致（尤其用户安装字体在 WKWebView canvas 上是盲区，`document.fonts.load()`/`ready` 不救），本仓库是 WKWebView 单引擎但浏览器调试路径是 Chromium → **字体/度量类问题必须在 WKWebView 上验证**。追溯上游实现时不能只看「哪段代码做测量」，还要看「什么时候选定」——本 case 里构造函数里删 OffscreenCanvas 无效，只有覆盖到 `open()` 才行，验证脚本必须覆盖真实调用序列。


### BUG-057: 设置页 MCP/技能列表一直加载不出来——stdio 探测收尾 `await proc.exited` 无超时，忽略 SIGTERM 的 Python MCP 服务器永久挂住整帧

**现象**：`bun run dev` 启动后进设置页，MCP 与技能两页永远停在「加载中」，列表空；但这些服务器实际生效（会话里工具正常可用）。刷新按钮无效，`agent_assets` 帧始终不回来。

**根因**：`host/assets.ts` 的 `probeStdioMcp()` 在收尾处 `proc.kill()`（SIGTERM）后写了一句无上限的 `if (!timedOut) { await proc.exited; }`。Python 写的 MCP 服务器（实测 `mcp-atlassian`）在 `process.on("SIGTERM")` 上不响应，`exited` 永不 settle —— 该探测 promise 也就永不 resolve。`loadAllMcpScoped()` 把所有启用服务器的探测收进一个 `Promise.all`，一个挂住就整批不返回；`listAgentAssets()` 又是「先 await MCP 再返回」的结构，于是承载 skills + mcp + agents + hooks 的**整帧**一起卡死，前端两页同时空白。会话侧不受影响，因为挂载路径走 `loadAllMcpScoped({ probe: false })`，不探测——这正是「列表空但功能可用」这一矛盾表象的来源。

**修复**：把无上限的 `await proc.exited` 换成有界等待：SIGTERM 后最多等 500ms，仍在跑则 `kill(9)` 强杀，再最多等 500ms 收尾，超时也照常返回探测结果。

**验证**：①逐个探测定位（default profile 16 台）：修复前 `atlassian` 20s 未返回、其余 15 台 2s 内完成；修复后 `atlassian` 1757ms connected。②`loadAllMcpScoped({ probe: false })` 580ms / 带探测修复前 >180s 不返回 / 修复后 `listAgentAssets()` 4326ms 返回，skills 30 项、mcp 16 台、11 个项目段。③子进程行为取证：收到 init 应答后 SIGTERM → `exited` 挂起，同一进程 `kill(9)` 立即 exit 137；同组对照实验排除「活跃 reader 阻塞 exited」「stdin flush 阻塞」两种假设（均证伪）。④新增回归冒烟 `scripts/smoke-mcp-probe-timeout.ts`（`bun run smoke:mcp-probe`）：起一台 `process.on("SIGTERM", () => {})` 的假服务器并自记 pid，断言探测在预算内返回 `connected` 且进程已被回收；把修复回退后该冒烟红（`✗ 探测超过 9000ms 未返回`，并留下一个 PPID=1 的孤儿进程，正是本 bug 的次生损害），恢复后绿。⑤`bun run check` 全绿。

**教训**：`Promise.all` 里任何一环都可能永久挂住，上游 `Promise.race` 给的超时只覆盖「握手」不覆盖「收尾」——探活代码里凡是 `await <子进程>.exited` / `await <连接>.close()` 之类的**清理等待**，必须自带上限并有强杀兜底，不能假设被探目标会配合退场（SIGTERM 可被忽略、SIGKILL 才有效）。另外「A 页面空但 A 的功能正常」这种自相矛盾的现象，先怀疑**同一帧里的其他字段把整帧拖死**，而不是 A 自己的扫描逻辑：本例 skills 扫描只要 78ms，却被 MCP 连累。诊断手法是分段计时（`probe:false` 对照 + 逐个探测），能一轮把悬挂点缩到单个服务器。

### BUG-058: steer 消费时仍排队的消息被「同时消费」且排到 steer 前面——dequeue hook 把两个队列全部文本都广播成消费帧

**现象**：消息一处理中，发 steer 消息二、再发排队消息三。运行中的页面显示二/三被**同时**消费，且三排在二的前面；重载会话后顺序恢复正确（一 → 二 → 三，与磁盘持久化一致）。线上会话 `01a12101-eec7-7717-bc62-9f17ed51b112` 实测复现。

**分诊**：①确认回归——18.x 队列消费帧机制引入时即埋入。

**根因**：底座的 `addBeforeQueuedMessageDequeueHook(signal)` 签名**只给 AbortSignal、不给出队的是哪个队列**，且在 steer 出队、followUp 出队前各 fire 一次。`host/session-lifecycle.ts` 的回调每次 fire 都广播 `peekFollowUpQueue() + peekSteeringQueue()` 的**全部**文本。steer 二出队时 followUp 三还在队里，消费帧就把 [三, 二] 一起广播（followUp 在前）。前端 `applySteerConsumed` 对没有 pending 气泡的三**合成一个已消费气泡**并按帧内顺序追加——三立即显示为已消费且排在二前。消息真正落盘是二（回合中注入）→ 三（回合末注入），所以重载后正确。

**修复**：回调里只广播「将要出队的那个队列」的文本。底座恒为 steering 先出队（仅非空时）、followUp 后出队，所以 hook fire 时 peekSteeringQueue() 非空 = 本次出 steering，否则出 followUp。消费帧语义（帧注释 "messages **about to be injected**"）本就该精确等于将注入的消息。

**验证**：新增回归冒烟 `scripts/steer-queue-order-smoke.ts`（`bun run smoke:steer-queue-order`，已注册 package.json）：首轮 bash `sleep 15` 工具执行开始后发 queue + steer，断言首个 steer_consumed 恰为 [steer]、第二个恰为 [queue]。修复前实测首帧为 [queue, steer]（红灯精确复现线上现象），修复后两帧分离且顺序正确。原 `queue-smoke.ts` 的两处消费断言从 `includes` 收紧为精确匹配（边界消费路径行为不变，仍绿）。`bun run check` 全绿，无残留进程。

**教训**：①「预消费通知」帧的文本集合必须与「实际将注入的消息」严格相等——多广播一条就是把没消费的消息画成已消费；②底座 hook 不给上下文时，可用「底座固定调用顺序 + 队列非空状态」反推出队对象（steering 先、followUp 后）；③E2E 复现此类时序 bug 要消竞态：先发 queue 再发 steer，保证 hook fire 时两个队列都处于目标状态；④`send_now` 路径（handleSendNow 会把其余排队消息 park 出底座队列）天然遮蔽此 bug，回归场景必须走直发 steer + 直发 queue。

### BUG-059: 能力卡片不显示插件行与状态徽章——host 编译时 `--external` 排除 legacy 虚拟模块，legacy 插件扩展在编译产物里必加载失败

**现象**：用户启用了 ponytail 插件（插件页开关开、lock `enabled:true`），但能力卡片不显示插件行；设计里「插件向 TUI 注入的状态标识要挂卡片」也完全不出现（`ctx.ui.setStatus` 的徽章）。今天日志每个会话创建都报 `Failed to load/bind extension: Cannot find package 'omp-legacy-pi-modules' imported from /$bunfs/root/omp-host.exe`（ponytail 与 pi-kimi-keepalive 各若干条）。

**分诊**：②确认存量缺陷——`--external omp-legacy-pi-modules` 自 host:build 落地（19f0e95）就带着；10-09 起底座 legacy-pi 兼容层在编译二进制里走 `import("omp-legacy-pi-modules")`（`USE_BUNDLED_PI_MODULES = isCompiledBinary()` 恒真），该 import 从此必炸。

**根因**：三层叠加。①`scripts/build-host.ts` 用 CLI `--external omp-legacy-pi-modules` 绕过「源码树无该虚拟模块、bun build 静态分析炸构建」的问题——但编译产物运行时同样解析不到，`ensureBundledModuleLoadersLoaded()` reject，所有走 `loadLegacyPiModule` 的 legacy 插件扩展（ponytail、keepalive）加载失败，`extensionsResult.extensions` 没有它们 → 快照 `plugins` 空、无人调 `setStatus`。②上游正解是构建插件 `createLegacyPiVirtualModulePlugin()`（内存物化 1525 个懒加载 loader），但其 `collectBundledPiEntries` 的包根推导硬编码 monorepo 布局（`repoRoot/packages/<dir>`），在 desktop 的 node_modules 安装布局下 ENOENT。③host 的 `uiCtx` 缺 `ExtensionUIContext.theme` 必需成员（host 不进 tsc 没拦住），ponytail `syncStatus` 里 `if (!theme?.fg) return` 会静默跳过 setStatus——模块修好后徽章还是不会出现。

**修复**：①底座 `scripts/legacy-pi-virtual-module.ts`：`BundledPackage` 增加 `npmDir` 字段，包根解析先试 monorepo 路径、`package.json` 不存在时回退 `packageDir/../<npmDir>`（scope 兄弟包）；②desktop 侧以 `bun patch` 把同一修改打进已安装的 `@oh-my-pi/pi-coding-agent@18.8.6`（`patches/@oh-my-pi%2Fpi-coding-agent@18.8.6.patch` + `patchedDependencies`，升级底座时补丁冲突显式报错）；③`build-host.ts` 从 CLI spawnSync 改 `Bun.build`，挂 `createLegacyPiVirtualModulePlugin()`，删除 `--external`；④host `uiCtx` 增加 plain theme stub（`fg: (_color, text) => text`）——桌面卡片渲染纯文本，`theme.fg` 剥离样式正好；⑤前端 `CapsCard` 徽章匹配放宽：scoped 包名 `@dietrichgebert/ponytail` 与扩展自定的 key `ponytail` 用 `endsWith('/' + key)` 对上，徽章挂同一插件行而不是劈成 orphan 行。

**验证**：①探针 exe（与 host 同款插件编译）内 `import("omp-legacy-pi-modules")` 成功（1525 loader keys）且 `loadLegacyPiModule(ponytail index.js)` 加载成功、exports 齐全——即修复前报错的那条路径；②重新 `host:build` 成功；③`collectBundledPiEntries` 在 monorepo（1525 条）与 node_modules 布局（1525 条）双通过、底座 `tsc --noEmit` 通过；④preview 冒烟注入快照+`extension_status` 帧：`@dietrichgebert/ponytail` 行尾挂 `🐴 ponytail: ⚡ FULL` 徽章同行渲染（截图确认）；⑤`bun run check` 全绿（含 check-omp-imports 两入口与 i18n 门禁）。

**教训**：①编译产物里的动态 import 不存在「缺了再说」——`--external` 只该用于宿主运行环境真能解析的包，虚拟模块必须由构建插件物化；②底座构建辅助脚本写包路径时要同时支持 monorepo 与 npm 安装两种布局（`npmDir` 映射），否则下游编译宿主接不上；③host 端不进 tsc，实现底座接口（`ExtensionUIContext`）时缺必需成员只有运行时行为差异（ponytail `theme?.fg` 判空静默 return）——对扩展能力面要么补全要么读源码核对；④scoped 包的运行时 key（扩展自定）与包名可能不同层级，匹配逻辑要容忍 scope 尾段。

### BUG-060: 模型读的图片与消息里的图片链接都无法查看——read 行点击被 `displayContent.text` 门控挡死、markdown 链接 `target="_blank"` 在 Tauri WebView 无处理

**现象**：①消息流里模型读取图片文件的 read 行，点击文件名或整行毫无反应；②assistant 消息里的图片链接（markdown 链接或裸 URL）点击无反应；③`![图](/本地路径.png)` 渲染成破图。

**根因**：三处独立缺陷。①`parts.tsx` 的 `openReadFileInSidebar()` 第一行 `if (!d?.displayContent?.text) return;`——图片读取结果没有文本 `displayContent`（`host/translate.ts` 只在 `dc.text` 为字符串时才带 details），直接 return，`ReadRow` 的 `hasContent` 为 false 连名字点击都不挂；②`MdSurface.tsx` 的 `mdComponents.a` 渲染成 `target="_blank"` 的裸 `<a>`，Tauri WKWebView 对新窗口请求（`window.open`/target=_blank）默认静默忽略，点了几百次也不会开；③本地路径 `<img src="/path/x.png">` 在 `tauri://` origin 的 WebView 里加载不到文件系统，必然破图。

**修复**：①`IMAGE_EXTS` 白名单（镜像 `host/rpc/files.ts` 的 read_image 扩展表）从 `FilePage.tsx` 提到 `chat/util.ts` 共享；`FilePage` 导出 `openImageFileView(full)`（fileView image 分支 + `read_image` RPC）；`ReadRow` 对图片行放开 `hasContent`、整行点击改走右栏图片预览（不进文本展开体）；②`openReadFileInSidebar` 把 clean path 解析提前，图片扩展名走 `openImagePathPanel()`（图片预览 + 展开右栏收起过程卡），文本路径逻辑不变；③`mdComponents.a` 挂 onClick：`https?://` 链接 preventDefault 后经 opener 插件（`plugin:opener|open_url`）打开系统浏览器，非 http(s) 保持默认；④`mdComponents.img`：本地路径图片（非 http/data/blob 且扩展名命中白名单）渲染为可点 `FileChip` 走同一条右栏预览链路，其余照常内联渲染（加 `.md-img`：块级、max-width 100%、max-height 320px——WebView 无 CSP，远程图可直接加载）。

**验证**：happy-dom 冒烟 `.local/smoke-image-view.tsx`（mock WS 捕帧 + `__TAURI__` mock 记录 opener RPC）：链接单击发 `plugin:opener|open_url`、远程图渲染 `img.md-img`、本地图 chip 点击发 `read_image` 且 `fileView.image=true` 右栏展开、图片 read 行整行点击发 `read_image`、文本 read 行文件名仍发 `read_file`（回归）。`ui:typecheck`、`ui:build` 通过。

**教训**：①桌面 WebView（WKWebView）对 `target="_blank"` 的默认处理是「什么也不发生」，WebView 内所有链接类出口要么挂 opener onClick 要么注册 new-window 处理，裸 `<a>` 就是死链接；②「读取类工具行」的可点性不能绑在「结果有文本」上——二进制/图片结果没有 text 但同样是有效结果；③右栏 `read_image` 预览链路（RPC + `FvImage`）早已存在，缺的只是消息流侧入口，接上即可，不需要新 RPC。

### BUG-061: 桌面端 MCP 比底座 CLI 多出一批——host 私有 etower 兼容层直读 `config/mcp-servers.json`,绕过底座发现口径

**现象**:用户在 `~/etower/etower-agent` 跑 omp CLI,`/mcp` 只有 5 台(用户级 native 3 + 项目 `.mcp.json` 2);桌面端同目录会话却挂了 10 多台,MCP 设置页 etower 段也列出 `etower-log`/`etower-mysql`/`excel-reader` 等 CLI 从不注入的服务器。

**根因**:`host/assets.ts` 的 `loadAllMcpScoped()` 有一段底座没有的私有兼容层——逐项目直读 `<cwd>/config/mcp-servers.json` 并并入装配结果(etower-agent 的该文件有 9 台)。该函数是 MCP 设置页与会话挂载(`mcp-mount.ts` → `visibleMcpServers`)的共同数据源,于是显示与真实注入同时被污染;且这条直读不受底座任何 provider 开关(`disabledProviders`/用户级 opt-in)约束。排查中被两个假象带偏过:测试 profile 的陈旧 `config.yml`(`disabledProviders:[claude]`)让 codex/claude-plugins 条目假性泄漏;真实差异(昨晚 23:53 用户把 15 个外来 provider 全禁进 `~/.omp/agent/config.yml`)才是 CLI 只剩 5 台的原因——host 与底座本来就读同一份 profile 配置,并无分叉。

**修复**:删除 `loadAllMcpScoped` 的 etower 兼容直读段(唯一写入点,全仓无其他引用)。desktop 从此与底座 `loadCapability("mcps")` 单一口径:profile 配置开关 + 项目 `.mcp.json`/`.omp/mcp.json` + 来源主开关。

**验证**:真 host(OMP_PROFILE=omp-desktop-test)+ WS `list_agent_assets` 端到端冒烟 `.local/smoke-mcp-align.ts`(5 断言):etower 段恰为 `["etower-memory","jumpserver"]`、无 etower provider 条目、无任何外来 provider 泄漏;`host:build` 通过;`check-host-boundaries`/`check-architecture`/`check-encoding`/`check-comment-language` 绿(`bun run check` 仅剩工作区外的存量 CSS 裸色值失败,与本改动无关)。

**教训**:①desktop 给某仓库开的「兼容直读」私货是口径分叉的常驻源头——底座已有单一发现函数时,宿主层只做装配/展示,不再自己发明第二数据源;②会话挂载与设置页共用 `loadAllMcpScoped`,意味着「显示污染」必然同时是「注入污染」,反过来排查「多出来的 MCP」时优先审宿主侧装配而非底座;③跨 profile 对拍要把两份 `config.yml` 的 `disabledProviders`/`enabledProviders` 一起对齐,否则陈旧测试开关会造出假性回归。

### BUG-062: 上下文圆环中心的 keepalive 探测计数切走再切回就消失——状态只存「最近一条帧」的单槽，被其他会话的推送覆盖后无补偿

**现象**：keepalive 开着时，上下文圆环中心的探测计数（probes）在切到另一个会话再切回来后就空了，不会自己回来（下一次 turn 结束前一直空）。

**分诊**：②确认存量缺陷——计数上环起就如此，与本次改动无关。

**根因**：`ui-src/store/ui.ts` 的 `keepaliveStatus` 是单一全局槽（「最近一条 keepalive_status」）。该帧有两个来源：① `get_keepalive_status` RPC 应答（悬停卡片时按当前会话请求）；② 宿主每次 `reportState` 主动推送（`host/session-lifecycle.ts` 的 reportState → `keepaliveStatusPayload(entry.keepaliveSid, s)`）。推送不按「前端正在显示哪个会话」过滤——单条 WS 上所有挂机会话的探测都往同一个槽里写，于是切到会话 B 时 B 的帧覆盖掉 A 的快照。切回 A 又不会有补偿帧：`mark_seen` 已把 A 标为已读，`isWanted()` 转 false 后只走 farewell probe、不再重排（keepalive.md §3.3），加上渲染门槛是 `ka.sessionId === 当前会话 sessionId`，不匹配就整段隐藏 → 数字消失。同类表现：别的会话晚一条帧到达时，当前会话的数字也会当场消失，不必切会话。

**修复**：`keepaliveStatus` 由单槽改为按 pool session id 键控的 `Record<string, KeepaliveStatusFrame>`；帧处理（`store/wsHandlers/session.ts`）按键合并而非整槽覆盖；消费端（`Composer.tsx` 的 `CtxRing`、`chat/CtxCard.tsx`）读当前会话自己的键；卡片悬停丢弃瞬态时只删当前会话的键（其他会话快照保留）。宿主侧零改动。

**验证**：①happy-dom 冒烟 `scripts/smoke-ctx-keepalive.ts` 增补 6/7 段——另一会话的帧落地后当前会话快照不变、切到该会话显示它自己的快照、切回仍显示原会话快照、悬停丢弃只删当前会话键（把 handler 临时改回整槽覆盖，该段立即红，已验红后还原）；②真实浏览器冒烟 `.local/smoke-ring-probe-count.ts`（`ui:build` + headless Chrome + `?preview=1`）：圆环中心计数 12 → 7 → 12。`ui:typecheck`、`ui:build` 通过。顺带修掉该冒烟里过期的三格断言（KaSection 早已改成四格、命中/未中移到表头副标题，脚本未登记进 package.json 所以没人跑到）。

**教训**：①「宿主按会话推的状态」在单 WS 架构里默认会互相覆盖——前端必须按 sessionId 键控存储，不能假设「最近一条就是当前会话的」；②渲染侧的 `sessionId === 当前` 门槛只解决「不显示错的」，解决不了「对的被冲掉」——凡是有跨会话推送的状态都要键控；③已读会话的 farewell 语义（最后一跳后不再自排）意味着切回后没有补偿帧，被冲掉就是永久缺失，不能指望「下一帧会回来」。

### BUG-063: 运行中的子代理会话页不亮转圈与「工作中 X 分 X 秒」——点亮完全依赖 progress 帧，长工具期无帧；终态 progress 帧又会把已清掉的运行态点亮回来

**现象**：从 Agent Hub 进一个**正在运行**的子代理会话页，消息区左下角既无转圈（`ChatLoading`）也无「工作中 X 分 X 秒」（`WorkSec`），等多久都不出现；子代理跑完后再进则一切正常。2026-10-11 的 `syncSubViewStream` 修复（把父会话 subagent 状态镜像到子会话视图）当时只验证了 typecheck + build，未做真机冒烟，所以没暴露：用户点进去的时刻，子代理往往正卡在一次长工具调用里。

**根因**：两条独立缺陷，都在前端 store。

1. **点亮是「帧驱动」的**：子会话视图的 `streaming`/`turnStartAt` 只由 `streamHandlers` 的 `subagent_progress`（≤500ms 心跳）与 `subagent_lifecycle` 写入。底座的 progress 是**事件驱动**的——长工具执行期间没有任何事件，宿主就不发 progress，视图于是整段工具期都不亮。实测（真宿主 + 真 store，延迟到 sleep 中途再打开页面）：打开后 20s 内 0 个 progress 帧，`streaming=false` 一直保持。
2. **终态反向点亮**：宿主在终态 lifecycle 帧旁会**再重发一次最后一帧 progress**（`host/session-lifecycle.ts` 的 `subLastProgress` 回放），而 `subagent_progress` 的处理器把 `syncSubViewStream(..., true)` 写死成 `true`——lifecycle 刚清掉的运行态被这帧重新点亮（转圈永挂）。这一条是修第 1 条时才抓到的（新冒烟先红了「终态未清除」）。

**修复**（`ui-src/store/wsHandlers/`，宿主侧零改动）：

- `session.ts` 的 `session_created`：建立子会话条目时不再写死 `streaming: false / turnStartAt: null`，而是**由已知状态种子点亮**——遍历 `openSessions` 里各会话的 `subagents`，按 `sessionFile === msg.path` 且**非终态**（`completed/failed/aborted` 之外，lifecycle 记 `started`、progress 心跳会覆盖成 `running`，所以不能只认 `started`）的条目取 `registeredAt` 作为 `turnStartAt`。匹配走 transcript 路径而不是 `parentPath`（后者是宿主从磁盘推断的形式，不作为 store 键）。
- `stream.ts` 的 `syncSubViewStream`：`turnStartAt` 优先用 `registeredAt`（与种子口径一致，避免进入瞬间跳数字）。
- `stream.ts` 的 `subagent_progress`：心跳是否点亮改为按 `msg.status` 判定（终态不再点亮）。

**验证**：新增常驻冒烟 `scripts/smoke-subagent-subview.ts`（`bun run smoke:subagent-subview`，真宿主 + happy-dom 里的真 store 驱动，模型派子代理跑 `sleep 45`）：①在子代理处于 sleep 中途打开子会话页 → 3s 内 `streaming=true` 且 `turnStartAt` 已设（修复前必红，已实测红）；②终态 lifecycle 到达后 `streaming=false`（修复前也红）；③子代理**结束后**再打开 → 不误亮（探针实测 `streaming=false`）。`ui:typecheck`、`ui:build` 通过。

**教训**：①「运行中」这类状态不能用「最近收到的心跳帧」当唯一来源——长工具/静默期没有帧，状态必须能从**已有记录**（父会话的 subagent 表）推导，帧只作增量更新；②同一状态只要有第二条写入通道（终态回放 progress），它的判据就必须显式区分终态，否则「清除」会被「心跳」原样撤销；③修完「帧驱动」类缺陷要按**时间轴**设计验证——在事件密集期验证等于没验证（本次首版探针在子代理刚启动时就通过，延迟 10s 进入才复现）。

### BUG-064: 输入框下的会话成本不含 subagent 花费——底座的子代理成本只在「blocking spawn 的 task toolResult」上回灌，默认 async 派发从不产生它

**现象**：会话成本（`SessionStatsBar` 的 Cost 格）只反映主会话自己的模型调用，派出去的子代理花费完全不体现在这个数字里（Agent Hub 卡片各自显示的子代理 cost 之和与之无关）。

**根因**：三层各有断口，缺一不可。

1. 底座把子代理花费**只**从 `role === "toolResult" && toolName === "task"` 的 `details.usage` 累加进会话统计（`session-manager.ts` 的 `entryUsage()` → `addUsage()`，并单独记入 `subagentCost` 字段）。
2. 而该 `details.usage` 取自**同步半部分**（`task/index.ts` 的 `buildAsyncDetails` 里 `usage: syncUsage`）。底座默认走 async 派发（`task/index.ts` 的异步条件 = 异步开关 && asyncJobManager && 该 agent 未声明 `blocking: true`），async 子代理完成后的花费不会回填 → 实测 task toolResult 的 details 里**根本没有 usage**。
3. 宿主 `host/session-lifecycle.ts` 的 `buildSessionStats()` 只转发 `usage.cost`，`subagentCost` 不在 `session_stats` 帧里（前端 `types/frames.ts` 的 `SessionStatsFrame` 也无此字段）。

**实测（真宿主 + WS，2026-10-13）**：UI 值 `session_stats.cost = 0.001297`，与该父会话自身 assistant 成本 `0.0012965` 分毫不差；同批子代理 `SleeperFive` 自记 `0.002363`，未进任何父会话统计；`subagentCost = 0.000000`。

**处置**：不改底座/宿主口径（自造第二个数据源是既有教训），前端显式叠加并标注来源——`SessionStatsBar.tsx` 的成本格显示为 `$总成本 ($子代理成本)`，总量 = 宿主 cost + 当前会话非 advisor 子代理的 `usage.cost` 之和；无子代理花费时不显示括号。advisor 走 `advisorCost` 单列，不重复计入括号。

**去重（blocking agent 双计）**：blocking 子代理的花费已经由底座折进 `cost`（`subagentCost` 就是它的值），前端再叠加该子代理的 `usage.cost` 会双计。处理：宿主 `buildSessionStats()` 把 `subagentCost` 转发进 `session_stats` 帧（帧字段 `SessionStatsFrame.subagentCost`），成本格按

```
总成本 = cost + Σ子代理 − min(Σ子代理, subagentCost)      括号 = Σ子代理
```

`min()` 而不是直接相减：会话重载后子代理已不在 store（Σ=0）而宿主仍报 `subagentCost>0` 时，直接相减会把已经发生的花费从总量里扣掉，`min()` 让总量退回宿主口径。括号始终显示子代理的真实成本（blocking 时它与已经含在总量里的部分是同一笔，展示仍正确）。

**验证**：①浏览器（`?preview=1` 注入）三情形——async 子代理 `0.0456 + 0.0123 → $0.0579 ($0.0123)`；blocking 情形（`cost` 已含、`subagentCost=0.0123`）→ `$0.0456 ($0.0123)` 不双计；重载情形（store 无子代理、`subagentCost=0.0123`）→ `$0.0456` 不低扣。②真宿主 + WS：`load_session` 触发的 `session_stats` 帧携带 `subagentCost` 键（值 0），转发链路通。

**教训**：①「同一笔钱的两条记账路径」必须在同一层对齐——底座算了 `subagentCost` 但宿主没转发，前端就只能靠 live 数据自己叠；②读「默认路径」而不是「文档路径」：底座源码里 sync 分支的 usage 回灌写得完整漂亮，但默认 async 派发下这段代码永不执行，只看代码不看实测就会得出「成本包含子代理」的错误结论；③跨层口径差异要落到注释/账本里，否则下一个人会再花一轮重新测（本条就是被这么问出来的）。

### BUG-065: 升级底座 18.8.6→18.10.3 两处静默失败——bun patch 按行号错位打歪 node_modules、pi-natives 内嵌清单换 zstd 协议致编译产物启动即崩

**现象**：一次升级里先后踩到两处，且都不报「冲突」：
1. `bun install` 报安装成功，`bun run check` 前七步全绿，第七步 `check-omp-imports` 炸出指向 node_modules 底座源码的 `Unexpected ?`（sdk.ts:3793）、`Expected ";" but found ":"`（command-controller.ts:907）——像底座发布了坏代码。
2. 补丁修好后 `host:build` 成功，但 `omp-host.exe` 一启动即 `Failed to load pi_natives native addon for darwin-arm64`（rust 侧一串回退路径全部 miss）。

**分诊**：①确认回归——同一条流水线在 18.8.6 上全绿（check / host:build / exe 冒烟都过），本次仅换了版本与 patch。

**根因**：
1. **bun 应用 patch 按行号落地，不做上下文搜索**。我们把 18.8.6 版 patch 的 mnemopi hunk 手工改了上下文就当 18.10.3 版用；但底座文件在版本间整体位移（`sdk.ts` 的 `buildDeveloperInstructions` 调用点 3790→3820、`command-controller.ts` 875→945），旧行号处的行被逐字替换成补丁的新行——产出一份「能过一半解析、语义全歪」的文件（实测把 `if (hasSession) {` 换成了补丁行）。GNU `patch --dry-run` 全绿反而给了假保证：它按上下文搜索、自动偏移，与 bun 的落地语义不同。
2. **上游 18.10.0 改了内嵌 addon 清单协议**：18.8.6 是 `archive: { format: "tar.gz", filePath }` + 无 filePath 的 `files[]`（loader 自己解 tar），18.10.0 起改为每个 addon 一个 zstd 帧、`files[]` 带 `zstdPath` + `size`，loader 用 `Bun.zstdDecompressSync` 解帧并按 `size` 校验。`build-host.ts` 仍生成 tar.gz manifest → exe 里 `embeddedAddon.files[]` 没有 `zstdPath` → `fs.readFileSync(undefined)`：`path must be a string or a file descriptor`；随后所有磁盘回退路径（`~/.omp/natives/<ver>/`、`$bunfs/native/`…）也因从未解压而全部 miss。

**修复**：
1. **按新版原始文件重新生成 patch**：`curl registry.npmjs.org/@oh-my-pi/pi-coding-agent/-/pi-coding-agent-18.10.3.tgz` 解到临时树 → GNU `patch` 把意图改动打上去 → `diff -u` 生成 hunk（行号=18.10.3 真实行号）+ 重算 `index` blob → 同步 patch 文件名（`@18.10.3`）与 `package.json` 的 `patchedDependencies` key。`bun install` 后判据是 `diff -r 临时树 node_modules/@oh-my-pi/pi-coding-agent` 逐文件一致（本次 11 个 patch 文件全 OK）。
2. **`scripts/build-host.ts` 跟进 zstd 帧协议**：`embedNativeAddon` 改为 `Bun.zstdCompress(bytes, { level: 19 })` 写 `<file>.zst` + manifest 里 `zstdPath` 指向 `import ... with { type: "file" }`；`resetEmbeddedAddon` 连带删除 `.zst` 帧；头部注释注明镜像来源是上游 `packages/natives/scripts/embed-native.ts`。

**验证（全部实跑）**：①`bun run check` 十步全绿（含 `check-omp-imports` 两入口链接校验）；②`bun run ui:build` 通过；③故障注入反证——把 node_modules 里的 `legacy-pi-virtual-module.ts` 换回未打补丁版本，`host:build` 立刻复现 `ENOENT .../node_modules/packages/agent/package.json`，还原补丁后恢复；④编译产物 exe 启动到 `READY`，`~/.omp/natives/18.10.3/pi_natives.darwin-arm64.node`（98MB）由内嵌 zstd 帧解出；⑤legacy 虚拟模块探针 exe（同款构建插件）：`BUNDLED_PI_MODULE_LOADERS` 1553 条，`@oh-my-pi/pi-ai`（338 导出）与 `@oh-my-pi/pi-coding-agent`（731 导出）实际加载成功；⑥memory 作用域冒烟（补丁 #15375 的语义）：会话 cwd 与 `settings.getCwd()` 指向不同目录时，注入内容取自会话 cwd（负向对照 + 故障注入均按预期翻转）。

**教训**：①「patch 装上了」不等于「patch 打在正确的位置」——跨版本复用 bun patch 必须按新版文件重新生成，验证要落到「安装结果 == 期望内容」的逐文件比对，别信 dry-run 的绿色；②内嵌资源的清单是上游内部契约（不进 `exports`），升级后要用**产物实测**暴露（跑 exe 看解压目录重建），构建成功不等于运行时可用；③这两处都不以「补丁冲突」形式报错，是升级里最贵的静默失败面，已同步写入 `docs/PITFALLS.md` 升级 SOP。

### BUG-066: 加载超大历史会话时点别的会话没反应、等加载完一瞬间全切过去——冷载回放的每条 subagent 帧各触发一次全树重渲染

**现象**：点开一个跑过大量子代理的大会话（`01a130b4`，3MB jsonl + 13 个子代理子会话）时，主线程连续数秒不处理任何输入：期间点别的会话毫无反应，等大会话加载完，积压的几次点击才在一瞬间挨个切过去。

**分诊**：②确认存量缺陷（与本次改动无关）。先排除宿主：真宿主 + WS 实测，载这个会话的宿主侧只有 ~140ms，期间并发 `get_keepalive_status` 探针往返 0–10ms——事件循环没被堵；同一时刻浏览器端 `PerformanceObserver(longtask)` 记录到单个 **4.3–5.7s** 的长任务，冻结在前端。

**根因**：`handleLoadSession` 冷载（及前端重连后的池内复用）会 `replaySubagentHistory(..., includeTools=true)`，把每个历史子代理的整条工具流逐条推成 `subagent_event` 帧（该会话 3148 条）。前端的 `subagent_event` 处理走 `updateSession(..., false)`——每帧都浅拷一份 session + 换一次 `openSessions` Map 引用，订阅者全部重渲染；每条 WS 消息各自是一个任务，React 不跨任务合批，于是 3148 次全树重渲染挤在一段长任务里。会话树/侧栏只是订阅 `openSessions` 的引用，也被这 3148 次一起拖死——表现为「点哪儿都没反应」。

**修复**：`subagent_event` 的非 delta 分支改走 `applyDelta`（`text_delta` 已在用的机制）：原地改 `sub.tools`，每 100ms 窗口只做一次「浅拷 + 换引用」通知。终态逐字不变（同一个变更函数、同一个对象图），只是通知从每帧一次降到每窗口一次。

**验证**（真宿主 + 无头 Chromium，`omp-desktop-test` profile 的会话副本）：
- 修复前两次实测长任务 **5661ms / 4338ms**；修复后同一会话 **556ms**（余下的是 0.9MB `messages` 帧的正文渲染，非本次范围），3148 帧在 ~1.5s 内排空。
- 加载中连点三个别的会话：修复前点下去「没反应」，修复后每次点击都在下一帧生效。
- 终态逐子代理核对：13 个子代理的 `tools.length` 与 `subagent_progress.toolCount` 逐个相等（85/82/49/92/73/108/37/44/212/321/207/162/102），无残留 `running: true`。
- `bun run check` 十步全绿，`bun run ui:build` 通过。

**教训**：①「每帧一次 setState」在低频帧上是免费的，在冷载回放这种一次性几千帧的突发里就是一次几秒的主线程冻结——判据不是帧类型而是**帧数×订阅面**，突发路径必须走窗口合批；②复现这类卡顿要分清是宿主堵还是前端堵：宿主侧往返探针（廉价 RPC 的 RTT）+ 页面 `longtask` 两条数据一摆就能定位，本次若只看「宿主加载要读 20MB 文件」的直觉就会往错的方向优化。

### BUG-067: ask 弹窗最后一题（含只有一题）鼠标点选项不提交——单选「自动翻页」只写在非末页分支，末页只有键盘/提交钮这一条路

**现象**：ask 弹窗（`ApprovalCard` 的 questions 变体）只有一题时，鼠标点选项只切换选中态，不会提交；多题时前面几题点选项能自动翻页（正常），翻到最后一题点选项又变成只切换、不提交。

**分诊**：②确认存量缺陷（questions 变体自 18.5 引入起如此，非本次改动回归）——`askDialog` 对任何题数都走同一帧（`host/session-lifecycle.ts` 的 `questions` 字段），单题不是另一条渲染分支。

**根因**：`togglePick` 的单选分支只做了「非末页才翻页」：

```ts
if (!multi && qi < askQs.length - 1) goTo(qi + 1);
```

末页（单题时 `askQs.length === 1`，`qi` 恒为 0）落进假分支，只剩「选中」这一个效果——鼠标在末页唯一能提交的地方是页脚 `.approval-confirm`，而前面几页的翻页已经把手感养成「点选项=作答并前进」，末页突然断档。键盘路径不受影响（`Enter` → `advanceOrSubmit`，末页会 `submitAll`），所以只有鼠标操作暴露。

**修复**：单选分支改为复用键盘同一条路径 `advanceOrSubmit()`——非末页翻页、末页且全部作答则 `submitAll()`（`ui-src/components/chat/ApprovalCard.tsx` 的 `togglePick`）。多选行不受影响（仍需页脚提交钮），末页提交的前置门（`askQs.every(qDoneAt)`）与键盘一致。

**验证**（`OMP_PROFILE=omp-desktop-test bun scripts/smoke-ask-approval.ts`，happy-dom + 真实 store/组件/send 链路）：
- 先红后绿：新增单题场景（渲染单题条目 → 点第 2 行 `rowsOf()[1].click()`）在修复前断言 `exactly one approval_response` 失败，修复后通过，且提交体 `results[0].selectedOptions[0] === "B 环境"`。
- 原有 2 题流程全部保留通过：点第 1 页选项仍翻到第 2 页、数字键快选仍翻页、最后一页多选仍靠 `.approval-confirm` 提交且只发 1 条响应、冻结态与取消路径不变。
- `bun run check` 十步全绿、`bun run ui:build` 通过（i18n 提示文案同步改了两语言包）。

**教训**：①「点选项自动前进」和「点选项提交」是同一条交互意图的两段，分页组件把末页当特例写死 `qi < len - 1` 时，等于给末页单开了一条键盘专线；规则应该是「选中即作答 → 作答完就前进/收尾」，末页不是例外而是终点；②本次只有鼠标暴露，键盘/触屏/回车全正常——交互缺陷要在**同一动作的每条输入通道**上各验一遍，别用一条通道的通过推断整条链路。

### BUG-068: 升级底座 18.10.3 后发消息即报 `maybeStartTitleGeneration is not a function`——底座移除该 API，自动起标题改由会话 `autoTitle` 内部驱动

**现象**：升级 `@oh-my-pi/*` 到 18.10.3 后，前端发消息弹 `✗ TypeError: entry.session.maybeStartTitleGeneration is not a function`（`prompt` RPC 出错返回），消息发不出去。

**分诊**：①确认回归——同一条路径在 18.8.6 正常，本次仅升级底座与补丁（BUG-065 的后续）。触发点在宿主，不在前端。

**根因**：18.9 之前 AgentSession 暴露 `maybeStartTitleGeneration(text)`，宿主靠它自助起标题（BUG-024 的修法，见 `host/rpc/prompt.ts`）；18.10.x 把整条链路收进 AgentSession 内部——`#noteTitleInput` 挂在 `message_end`，`#maybeStartTitle` 在回复首个 text/toolcall 块时触发，只由会话 config 的 `autoTitle` 开关控制（`sdk.ts:4708` 透传 `options.autoTitle`，自带 `&& !isSubagentSession`）。旧方法在 18.10.3 全包（src+dist）已不存在，宿主那行位于 `entry.session.prompt(...)` **之前**，于是每次非 steer 发消息都死在这行；`if (!steer)` 让 steer 路径幸免，症状看起来像偶发。宿主还从未传过 `autoTitle`——删掉调用而不补旗标，会退回 BUG-024 的「永不自动起标题」。

**修复**：①`host/rpc/prompt.ts` 删掉 `entry.session.maybeStartTitleGeneration(finalText)` 调用，注释改为指向底座内部链路；②`host/session-lifecycle.ts` 的 `createAgentSession({...})` 传 `autoTitle: true`（桌面宿主是交互面，等同 CLI 的 `sessionOptions.autoTitle = isInteractive`）。

**验证（全部实跑）**：
- `OMP_PROFILE=omp-desktop-test bun scripts/smoke.ts`：真实模型跑通 list → create → prompt → reload 全链，回复与 usage 断言全过（修复前该冒烟会卡在 prompt 的 error 帧）。
- 临时探针（真宿主 + test profile，跑完已删）：新建会话发一条会话，收到 `session_title_changed` → `{"title":"💥 CRASH: 排查打包后启动崩溃"}`，证明删掉宿主调用后自动起标题仍工作，未退回 BUG-024。
- `bun run check` 十步全绿、`bun run ui:build` 通过。

**教训**：①**SDK 的「宿主自助入口」在下游被收回是升级常态**，删调用时不能只看调用点能不能编译——必须同时找出「这次删除会让哪个既有能力失效」，本次就是 `autoTitle` 这个替代开关（不补 = 静默退回 BUG-024，冒烟也不一定覆盖）；②`entry.session` 是 SDK 返回类型，方法被删**编译期能查出来，但 `host/` 不在任何 typecheck 门禁里**（tsconfig 只 include `ui-src`），`bun run check` 的 tree-shake 干跑也只查导出/子路径解析，查不出「实例方法消失」——升级后跑一条真实发消息冒烟是当前唯一防线，已把该缺口写进 `docs/PITFALLS.md` 的升级 SOP。

### BUG-069: Cmd± 缩放后 fork/copy 按钮行与消息列错位——WebKit zoom 子树内 padding-calc 与 margin-auto 居中计算不一致

**现象**：Cmd+=/Cmd− 缩放后，agent output 下方的 fork/copy/时间按钮行（`.turn-acts`）与上方正文列水平错位，方向随缩放翻转（放大偏右、缩小偏左），1.0x 对齐；上下文明细卡（CtxCard）始终正常。分诊：②确认存量缺陷（`.turn-acts` 从 BUG-030 起用全宽盒 + 镜像 padding 居中，zoom 支持加入后一直错位）。

**根因**：`.turn-acts` 用「镜像列帽」居中——行盒保持全宽（BUG-030 选区填充性质），`padding-left: max(0px, calc((100% - min(var(--col-max), 100vw - X))/2))` 把内容推到列左缘；而 `.turn-flow`/`.dock`/`.sticky-user-inner` 等走共享的 `max-width + margin: 0 auto`（center.css 选择器列表）。同一份 `--col-max`（756px 写在 documentElement）在 WebKit 的 zoom 子树内被按 zoom 折算（zoom 1.3 时视觉 581.54px），**padding-calc 路径与 margin-auto 路径的折算各走各的**：1.3x 时 padding 算出 120.5px（多 29.2px）、0.7x 时算出 44.5px（少 119.1px），列本身纹丝不动。按钮+时间渲染在 `main`（zoom 子树内），但整套 `max()/min()/calc()` 嵌套在 WebKit 下对跨 zoom 边界的自定义属性不生效——`--col-max` 被冻结在未缩放值（Chromium 全档位 d=0 无此问题）。用户截图附证：按钮/时间字号不随缩放，正文随缩放。

**修复**：统一居中机制——按钮+时间包进内层 `<div class="turn-acts-in">`，`.turn-acts-in` 并入 center.css 共享列帽选择器列表（与 `.turn-flow` 同一条 `max-width + margin: 0 auto` 规则），`.turn-acts` 保留全宽盒（BUG-030 性质不变）、flex 布局移到内层。messages.css 删除镜像 padding 规则。另加固：`ui-src/shell.ts` applyZoom 的 zoomTargets 缓存加 `isConnected` 检查（探针观测到 App 启动重挂载 2 次导致 zoom 写到游离节点，真实环境重启应用时同样命中）。

**验证**：Playwright WebKit（=WKWebView 同 WebCore）真 host + test profile 真实会话——修复前 1.3x 偏右 29.23px / 0.7x 偏左 119.08px 复现，修复后 1.0/1.3/0.7/2.0 四档 d(btn, flow)=0.0 且行盒保持全宽；Chromium 1.3/0.7 回归 0.0。`bun run ui:build`、`bun run check` 十步全绿。

**教训**：同一视口下的两种 CSS 居中（镜像 padding vs margin-auto）数学等价，但 zoom 子树内不等价——WebKit 对跨 zoom 边界的自定义属性 + `max()/min()` 嵌套 calc 不生效/不折算，两条路径各自为政。zoom 生效区域里的居中必须与列帽共享同一条规则（同一机制、同一选择器列表），不得私造镜像公式。排查路径提示：Chromium 全绿时换 WebKit 复现（`page.goto` 需 `wait_until="commit"`）；截图证据里的「字号不随缩放」直接指向「渲染在 zoom 子树边界外/属性冻结」。

### BUG-070: ACP L3 forced 兜底与 degrade 恢复链在生产装配中静默失效——assembly 工厂签名缺 `forceCompressTool`/`onDegrade`，调用方多传的两个参数被 JS 运行时丢弃

**现象**：SWE-bench 消融实验（外部会话，2026-10-14）在真实模型会话中发现 ACP 的 L3 forced 通道从未触发、host.log 也从未出现 `[ACP] degraded`。分诊：②确认存量缺陷（T7 落地即存在，`scripts/smoke-acp-forced.ts` 全绿——冒烟直接 `new AcpRuntimeState(deps)` 绕过了 assembly 工厂，恰好测不到装配缝）。

**根因**：`host/session-lifecycle.ts:326` 调 `createAcpRuntime({model, sink, getEntries, params, forceCompressTool, onDegrade})` 传 6 个字段，而 `host/acp-assembly.ts` 的工厂签名只声明 4 个字段、构造 `AcpRuntimeState` 时也只透传 4 个——`forceCompressTool`（L3 通牒后钉 tool_choice 的唯一通道）与 `onDegrade`（degrade 后恢复 base 压缩链的钩子）被 JS 运行时静默丢弃。宿主侧防线全空：`host/` 不在任何 tsconfig 里（excess property check 不存在），`bun build --external '*'` 也不查类型。

**修复**：`acp-assembly.ts` 工厂签名补齐 `forceCompressTool?: () => void` 与 `onDegrade?: (reason: string) => void` 并透传进 `AcpRuntimeDeps`（deps 接口本来就有这两字段，纯装配遗漏）。

**验证**：`bun build host/host.ts --external '*'` 通过；ACP 冒烟 10 件套（forced/pull/ephemeral/projection/tool/strong/recall/persist/tiermode/synth，`OMP_PROFILE=acp-probe`）全绿；外部实验侧端到端探针（真实 MiniMax 会话，l3=3K）确认 `context_status`/`compress_context` 可被模型调用、`[acp-report]` 正常落盘。

**教训**：①**装配工厂加参数时必须同步检查全部调用方的实参集合**——调用方先写（session-lifecycle）、工厂后拆文件时丢字段，两端各自看都「没问题」；②`host/` 不进 typecheck 意味着「签名不匹配」这类错误只有运行时行为差异能暴露——绕过工厂直构 deps 的冒烟测不到装配层，**冒烟的装配路径要尽量与生产同构**（走工厂，或对工厂加一个把关键字段透传给 deps 的直构断言）。

### BUG-071: Agent 输出尾段发的 steer 消息在输出结束后从 UI 消失——发送管线下沉（A14）丢失 streaming 分支的 prompt RPC，叠加 host-idle 竞态

**现象**：Agent 流式输出最后阶段 Ctrl+↵ 发一句话（steer），Agent 输出完成后这句话从 UI 消失。分诊：②确认存量缺陷（A14 commit 913337b 起所有 streaming 期间的 steer/排队发送都受影响，非环境相关）。

**根因**：两层。①**主因**：A14 把发送管线从 Composer.tsx 沉入 `ui-src/components/composer/send.ts` 时，重构前「if/else 之后无条件 `ws.send({type:"prompt",...})`」被误拆成只有非流式分支的 dispatchPrompt 发送——streaming 分支（steer + followUp 排队）只做本地乐观更新，RPC 从未发出。后果链：pending 气泡本地推入 → host 不知道 → run 结束 runEnd 帧 → `sealRunItems` 把 pending 气泡封进 collapsed loop 组 → steer_consumed 永不到来 → 气泡永久不可见；排队消息同样从未入 host 队列。②**次因（竞态）**：底座 `prompt()` 在 `!isStreaming` 时无条件忽略 `streamingBehavior` 直接开 turn（agent-session.ts ~7236 行），UI 的 s.streaming 滞后 host 一帧——steer 到达时 run 刚结束则退化为普通 prompt，无 steer_consumed，气泡同样被旧 runEnd 封组（冒烟 after 变体复现）。host/底座消费链路本身正常：流式中到达的 steer 经 yield 边界消费 → dequeue hook 发 steer_consumed（early/late 变体验证）。

**修复**：`send.ts` streaming 分支补回 prompt RPC（带 steer 标志，恢复重构前语义）；`store/session.ts` 新增 `promoteStrandedSteerBubbles` 并在 `applyEvent` turn_start 分支 `turnItemStart == null` 时先调用——穿透 loop 组把遗留 pending 气泡摘出转正（覆盖竞态退化路径；正常消费路径 steer_consumed 先到、无 pending 可救，不受影响）。附带：排队操作域拆到 `store/queue-actions.ts`（session.ts 行数门禁 784/800）。

**验证**：store 级帧重放测试 `scripts/steer-tail-smoke.ts` 之外的 `scripts/steer-tail-replay.test.ts` 3/3 绿（streaming 分支发 RPC、退化气泡被 turn_start 救回、正常路径无回归）；端到端冒烟 `scripts/steer-tail-smoke.ts` early/late/after 三变体全过（early/late 确认 host 消费链路，after 确认退化路径复现且由 UI 兜底覆盖）；`bun run check` 八步全绿；`bun run ui:build` 通过。

**教训**：①「无条件副作用」拆进 if/else 分支时必须逐分支核对发送面——本次 RPC 丢失没有任何报错，只有终端行为差异（消息静默消失）；②UI 的 streaming 标志是 host 状态的滞后视图，任何依赖它的发送路径都要在接收侧（帧处理）留兜底，而不是信任发送时的判断。**已知残留**：followUp 退化竞态（普通回车在 host-idle 一帧窗口到达时消息被模型处理但 UI 无气泡、QueueCard 可能残留幽灵条目）窗口极窄，未处理。

### BUG-072: 斜杠命令输出（如 /context）并进上一轮正文——命令卡无锚点用户条，被当作该轮 flow 节点追加

**现象**：Agent 输出一段话后执行 `/context`，命令输出卡（`CommandRow`）紧贴在 Agent 正文下方，且上一轮的 fork/copy 操作条（`.turn-acts`）被挤到命令卡下面——看起来像命令输出是那条回复的一部分，且回复的操作按钮离了自己的正文。分诊：②确认存量缺陷（`command_output` 帧落 `meta` 项起即如此）。

**根因**：`host` 对被本地消费的斜杠命令发 `command_result{consumed:true}`，前端随即撤回那条乐观用户气泡（`store/wsHandlers/stream.ts` 的 `command_result`）；而命令输出本身是另一条 `command_output` 帧落成的 `meta` 项。`renderItems`（`ui-src/components/chat/items.tsx`）按「遇到 `user` 项才开新 turn」分组——用户气泡被撤回后，命令项只能挂进**上一个** turn 的 `flowNodes`，而 `actsNode`（fork/copy）按轮渲染在 flow 之后，于是操作条被顶到命令卡下方。命令输出没有任何用户行可锚，天然不成一轮。

**修复**：`renderItems` 顶层循环遇 `role==="meta" && item.command` 时先收束当前 turn，再以 `userNode: null` 开一个只有 flow 的命令块；渲染处对 `userNode` 为 null 的块跳过 `.sticky-user-wrap` 空用户条。

**验证**：一次性 happy-dom 冒烟（`renderToStaticMarkup` 断言块数、命令卡归属、空用户条不渲染、连续两条命令各自成块）改动前红（3 块期望得 2）改动后绿；`bun run ui:typecheck`、`bun run ui:build`、`scripts/smoke-settings-wiring.tsx` 全过。`scripts/smoke-react-shell.ts` 有 2 项既有失败（归档视图渲染/归档行按钮），改动前后一致，与本条无关。

**教训**：①宿主撤回乐观气泡时，前端必须同时给「被撤回的那次交互的产物」（此处是命令输出帧）补一个归属锚点，否则它会退化成上一轮的续写；②`turn-section` 的分组键是用户项而非时间边界，任何「用户没留下可见气泡」的帧（命令输出、后台提示）都要显式开块，不能依赖默认续接。

**后续（2026-10-23）**：命令卡整体移到输入框回显（见 BUG-105 后的交互改动）——`CommandRow`、`MetaItem.command` 与该「开独立 turn」分组分支已删除，`command_output` 不再产生 `meta` 行；本条的两个教训仍适用于其它「无用户气泡的产物」（`command_phase` 行、后台任务提示）。

### BUG-073: 从 Agent 输出尾的 fork 分叉出的新会话不包含该输出——entryId 回填两处错位，切片锚点落到轮内第一条 assistant

**现象**：会话 01a13ff5 在 18:20 的 agent 输出（轮终稿）下点 fork，新会话 01a14444 的切片却止于 18:18:30 的轮内第一条 assistant（`194acba0`），18:18:30 之后的输出（含被 fork 的那条）全部丢失；且 194acba0 的两个 toolCall 结果在切片外，新会话尾巴被 repairInterruptedTail 补了一截合成 aborted 结果。分诊：②存量缺陷（backfill 按位对齐设计起即如此）。

**根因**：`host/translate.ts` 两个回填函数都靠「位置对齐」，两个假设同时破裂：①`backfillUserEntryIds` 按文本匹配 user 消息，但 `from` 游标每次调用重置、磁盘候选不含「上轮已消费」信息——两轮用户发了一模一样的「继续」，第二轮的 transcript 用户项又匹配回**第一条**磁盘 user，返回的 anchor 指向上一轮；②`backfillAssistantEntryIds` 把 transcript 的 assistant **文本段**与磁盘 assistant **条目**按位对齐，但一轮里 5 条磁盘 assistant 只有 2 条带 text 块（其余是 thinking/toolCall-only），加上 abort 残留的空 assistant 条目不在排除集（`isErrorOnlyMessage` 只认 `stopReason==="error"`），候选窗整体左移，最终 `last` 落在轮内第一条 assistant。UI 侧 `turn_end` 把这个错误 entryId 挂上轮终稿的 fork 钮，`branch_session` 按它切片 → 锚点错位。

**修复**：①user 回填的磁盘候选排除「id 已被 transcript 用户项占用」的条目（跨轮消费闭环，重复文本各归各位）；②assistant 候选按 transcript 产生规则构造——每个非 junk text 块一个槽位（跳过 error-only 与无 text 块条目），与 pending 文本段天然 1:1。`userEntryText` 顺手从 `any` 改为 unknown 收窄。

**验证**：新增 `scripts/backfill-entryids.test.ts` 3 用例（跨轮重复文本各归其位、thinking-only 磁盘条目不占槽、完整事故重放）——旧代码下 3/3 红、修复后 3/3 绿；`scripts/translate-diff.test.ts` 无回归；`bun run check` 全绿（含 tsc、注释语言、编码门禁）。

**教训**：①「按位置/文本事后对齐」的回填必须让候选集与目标集的产生规则严格同构，任何一侧多产出/少产出都会累计成位移；②重复文本（用户连发同一个词）是匹配式对齐的经典陷阱，跨轮调用必须携带「已消费」状态。

### BUG-074: 多账号供应商设置的账号优先级对真实请求完全无效——底座按 sessionId 哈希选起始账号，绕过凭据池存储顺序

**现象**：本地配了两个 MiniMax 账号，把无周限的那个在设置页排到「#1 · 生效中」，新建会话用 MiniMax 模型时上下文卡片显示的却是另一个账号。分诊：②存量缺陷（`provider_reorder_account` 上线起即如此）。

**根因**：底座 `@oh-my-pi/pi-ai` 的 `CredentialSelector.#getCredentialOrder`（`src/auth/select.ts:132`）在**有 sessionId 时**用 `Bun.hash.xxHash32(sessionId) % total` 作起始索引，只在**无 sessionId** 时才从 0 起（round-robin）。而本仓的 `host/account-order.ts` 正是靠「重排行 id = 用户优先级」表达的排序，聊天请求永远带 sessionId（`PoolEntry.providerSessionId` / `agent.sessionId`），于是设置的优先级对真实请求零作用，只影响 UI 列表顺序与 `credentials.get()`。存量冒烟 `scripts/smoke-provider-order.ts` 只断言了 `credentials.get(provider)`（无 sessionId 路径），因此这个洞一直没暴露。desktop 侧无可用 API 绕过：`authStorage.sessions.pin` 只接受 OAuth 账号（`affinity.pin` 对非 oauth 直接 false），而 MiniMax 这类只能配 API key 的供应商全是 `api_key` 型凭证。

**修复**：按 `docs/PITFALLS.md` 的升级 SOP 对 18.10.3 原始 tarball 重新生成 `patches/@oh-my-pi%2Fpi-ai@18.10.3.patch`——`#getCredentialOrder` 的 sessionId 分支改为从 0 起（池顺序即优先级顺序），删除随之失效的 `#getHashedIndex`；注册进 `package.json` 的 `patchedDependencies`。安装后判据为 `diff -r 原始包 src 树 node_modules/@oh-my-pi/pi-ai/src` 逐文件一致。

**验证**：一次性探针（真 `discoverAuthStorage` + 两个假 key，`.local/` 下、已删）——修复前 8 个 sessionId 中 6 命中 #1、2 命中 #2（纯哈希分布），修复后 8/8 命中 #1。`scripts/smoke-provider-order.ts` 补 4 个 sessionId 的带会话断言（该路径此前零覆盖），实跑通过；`bun run check` 十步全绿；`bun run host:build` 实跑通过（RULE-010）。

**教训**：①「存储顺序即优先级」这类契约必须覆盖**生产的解析入口**——`credentials.get()`（无 sessionId）与 `getApiKey(provider, sessionId)`（有 sessionId）是两条不同代码路径，只断言前者等于没测；②底座把 session 亲和实现成「哈希起点」而非「亲和记录优先」时，任何上层排序语义都会被静默旁路，改排序前先确认选择器起点从哪来。

**复发（2026-10-17）**：用户次日报优先级仍不生效。本仓补丁与 host 代码都已提交（6634f5f），但本机 `node_modules/@oh-my-pi/pi-ai/src/auth/select.ts` 仍是原始包内容——patch 落盘只在 `bun install` 重新装配时发生，提交 patch 文件 ≠ 生效，昨晚验证后未再重装（或后续某次依赖变动把未打补丁的包装了回来），dev 环境一路裸奔；用户日常跑的安装版更是修复前（0.1.0）构建。`bun install` 重装两包后补丁就位，`smoke:provider-order` 复跑通过。**事故链最后一环**：用户当天 15:52 重新打包（host-dist 15:52 / MSI 15:53）仍早于 16:03 的补丁装配，产物 exe 哈希与装配后重构建不一致——打包吃的是 node_modules 现状，`patches/` 目录里的文件对打包零作用。教训：**patchedDependencies 的唯一生效凭据是 node_modules 里的文件内容**——动过 patch 或依赖后，必须重跑 `bun install` 并抽查目标文件（`#getCredentialOrder` 是否还有 `#getHashedIndex`），打包/发布前同样先确认装配态；"脚本绿过一次"或"patch 在仓库里"都不等于"当前环境仍是绿的"。

### BUG-075: 安装版远程控制整页 404——Tauri bundle 只映射 host-dist，ui/dist 从未进包

**现象**：浏览器打开远程控制 URL（`http://<ip>:16800/?t=<key>`）整页返回 404「not found」。分诊：②确认存量缺陷（远程控制上线起，编译布局下静态服务从未工作过；dev 布局 `bun host/host.ts` 下 `import.meta.dir/..` 指向仓库 `ui/dist`，冒烟全绿，掩盖了问题）。

**根因**：`host/remote.ts` 的 `staticRoot()` 在编译布局（`import.meta.dir` 为 `/$bunfs`）下取 `dirname(process.execPath)/ui/dist`，即 `.app/Contents/Resources/ui/dist`；但 `tauri.macos.conf.json` / `tauri.windows.conf.json` 的 `bundle.resources` 只映射了 `"../host-dist": ""`，`ui/dist` 从未打包——前端窗口本身由 Tauri `frontendDist` 服务不受影响，唯独远程静态服务读不到文件，`serveStatic` 对每个路径 `existsSync` false 返回 404（`host/remote.ts:183` 唯一 404 来源）。

**修复**：两个平台 bundle 配置各加一行 `"../ui/dist": "ui/dist"`（map 形式显式 target，与 `host-dist` 的既有映射同模式；数组形式带 `..` 的源会被 Tauri 放进 `_up_/` 前缀目录，不能用于此布局）。`host/remote.ts` 无需改动。

**验证**：`bunx tauri build` 重打包后新 `.app` 的 `Contents/Resources/ui/dist/{index.html,assets/}` 就位；一次性探针（直接跑新 bundle 内 `omp-host.exe`，`OMP_PROFILE=omp-desktop-test`，经 WS `set_remote_config` 开远程到空闲端口）——`GET /`→200 index.html、`GET /assets/app.js`→200、`GET /nope.txt`→404，修复前同探针全 404。代价：`.app` 与 updater 产物增大约 21MB（ui/dist 体积）。

**教训**：①编译/打包布局差异（bunfs vs 源码目录）只被 dev 冒烟覆盖时，凡是「读仓库内文件」的运行时路径都要逐个问一遍「安装后这个文件在哪」；②`serveStatic` 的 404 是静态根配置错误的唯一可见症状，排查远程 404 先 `ls <exe 同级>/ui/dist`，不要先怀疑 token/路由。

### BUG-076: 远程端 key 失配后「连接中/已断开」无限横跳——握手 401 对 JS 只表现为 1006，落入自动重连梯子

**现象**：远程浏览器打开控制页后，连接状态每约 3 秒在「连接中…」与「已断开」之间横跳，永不停止。分诊：②确认存量缺陷（重连门控自设计起只认 4001/kicked；BUG-075 修复后页面能加载，此路径才首次被真实触发）。

**根因**：`host/remote.ts` 对无效 accessKey 的 `/ws` 升级请求返回 HTTP 401（非 101）。浏览器对「握手收到的 HTTP 状态码 ≠ 101」的 WebSocket 统一报 close code **1006**，真实状态码对 JS 不可见（`bun` 客户端才报 1002）。`ui-src/store/ws.ts` 的 onclose 只把 `4001/kickedByOther` 排除在自动重连外，1006 落进 `scheduleReconnect`（梯子 [100ms..3s] 封顶）→ key 失配这一**确定性失败**被当成瞬态故障无限重试。横跳节奏：每次连接被 401 秒断，「连接中」只闪现一瞬，其余时间停在「已断开」，3 秒后重来。

**修复**：onclose 中 `REMOTE && code===1006 && 该连接从未 open 过` 时，先 `fetch(origin, {cache:"no-store"})` 探测静态根——**host 存活 + 握手被拒 = key 已失效**：清掉 localStorage 里的死 key，让 ConnBanner 既有的 key 输入占位面接管（用户重新提交即恢复）；**fetch 不通 = 网络瞬断**：维持原重连梯子。曾成功 open 过的连接掉线（host 重启等）不进此分支，照常自动重连。

**验证**：真实浏览器（webbridge 驱动 Chrome）复现修复前后对比——修复前 13s 内 8 次状态切换（「连接中…」↔「已断开」）；修复后 key 被清、0 次横跳、停在「访问密钥」输入面；再以带正确 key 的 URL 访问，正常连接进入主界面。正确 key 的空闲稳定性另行实测：静默 15s 不断开（排除 Bun idleTimeout 假设）。

**教训**：①浏览器 WebSocket 握手失败（401/404/网络拒绝）在 JS 侧全是同一个 1006，「按 close code 分诊」必须配一条带外探测（fetch 同源探活）才能区分确定性拒绝与瞬态故障；②区分「从未连通」与「连通后掉线」需要在连接对象生命周期里带 `everOpened` 标记，只看 code 无法表达。

### BUG-077: 设置页「复制访问链接」给出已作废的旧 key——remote_regenerate_key 不广播 settings 帧，remote.url 停留生成前的快照

**现象**：从设置页复制带 token 的访问链接在浏览器打开：短暂「连接中」后 URL 跳回不带 token 的形式并显示「已断开」；再刷新提示「缺少访问密钥」。分诊：②确认存量缺陷（重新生成功能上线起即如此；BUG-076 的清 key 逻辑工作正常，清掉的是本来就已失效的 key）。

**根因**：`host/rpc/remote.ts` 的 `remote_regenerate_key` 只向发起方回 `remote_key` 帧（更新 `remoteConfig.key`），**不广播 settings 帧**。而设置页复制链接的数据源 `url` 是 host 在 settings 帧里预拼好的 `http://<ip>:<port>/?t=<key>`（`remotePayload()`），UI 侧随 `hostSettings.remote.url` 整包更新——没有新 settings 帧，url 就停留在**旧 key**。于是在同一设置页会话里「重新生成 → 复制访问链接」必然复制到已作废的链接：浏览器握手 401 → 1006 → 探活成功 → BUG-076 路径清 key →「缺少访问密钥」。

**修复**：`remote_regenerate_key` 成功后与 `set_remote_config` 同模式 `eachUiWs` 广播 `{type:"settings", settings: settingsFrame()}`，所有已连接 UI 的 `remote.url` 立即换新 key。

**验证**：真实浏览器（webbridge 驱动 Chrome）+ `OMP_PROFILE=omp-desktop-test` host——修复前：regen 后 UI 只收 `remote_key` 帧，浏览器打开旧 key 链接复现完整用户现象（URL 抹 token、localStorage key 被清、「输入访问密钥」面）；修复后：regen 即收 `remote_key`+`settings` 帧，新 key 链接正常连接进入主界面，在线连接 regen 后不断开（spec §3.2）。`scripts/probe-remote.ts` 全矩阵 43 项断言无回归。

**教训**：凡是「把密钥嵌入派生产物」的字段（此处 url 内嵌 `?t=<key>`），密钥轮换必须连同派生产物一起重推；只推新密钥本身，所有持有旧派生产物的 UI 都会继续分发死凭据，且分发面（复制按钮）看起来完全正常。

### BUG-078: 远程端 "remote read-only" 弹错三连——UI 标准链路发写类 RPC 撞 denylist（点会话 / 页面加载瞬间 / 侧栏展开）

**现象**：远程浏览器端三个日常操作各弹一次 "remote read-only" toast：①点开任意未加载会话；②页面加载出来的一瞬间；③侧栏项目展开（含启动时 preload_mcp 帧触发的自动展开）。会话本身能打开。分诊：②确认存量缺陷（denylist 全量圈定起即如此，远程端真实使用才暴露；首轮只修了①，用户复测②揭出全部）。

**根因**：同一类错位的三个实例——UI 把写类 RPC 当「标准伴随调用」无差别发送，而 denylist 按「改 profile 磁盘态」原则拦截：
1. `openSessionByPath`（session.ts）每次打开未加载会话固定发 `reload_settings`——实际无持久化副作用（底座 `reloadFromDisk()` 先 flush 再重读，幂等刷新），被误按 settings 域整域圈入。
2. `ws.ts` onopen 无条件发 `set_locale`（语言收敛）+ `applyUiConfig`（appearance.ts）的 4 个缓存→文件迁移回写点（`set_ui_prefs` ×3、`set_locale` ×1，settings 帧触发）——远程浏览器不该覆盖主机语言/偏好。
3. `preload_mcp` 帧处理（ui.ts）调 `expandProject` → `set_project_expanded` 持久化展开态到主机 omp-desktop.json；ProjGroup/ArchiveGroup 手动展开同发——远程端的展开偏好不该写主机文件。
error 帧无 sessionId → `stream.ts` error handler 兜底 `toast(msg.message)`，每次必弹可见 toast。

**修复**：①`reload_settings` 移出 denylist（62→61 项，settings 域 19→18），remote.ts 注释写明表外特例缘由，spec §3.5 表格/表外特例小节/§7 数字同步；②③UI 侧 5+3 处发送点全部包 `!REMOTE`（ws.ts onopen set_locale、appearance.ts 4 回写点、projects.ts expandProject、ProjGroup/ArchiveGroup toggle）——远程端本地状态照常应用（setState/applyTheme/changeLanguage 保留），只跳过向主机的持久化写。

**验证**：真实浏览器（webbridge 驱动 Chrome，CDP `Page.addScriptToEvaluateOnNewDocument` 注入 WS send hook 抓全量发送帧）+ `OMP_PROFILE=omp-desktop-test` host——修复前：加载期发送序列含 `set_project_expanded`（set_locale 路径首轮已修），加载 1.5s 内 toast 可见（5s 后自动消失，晚查会漏）；修复后（`ui:build` + ignoreCache reload）：加载期仅 `list_sessions`/`get_git_branches`/`preload_mcp` 全读类，点会话/展开项目无 toast、会话视图与输入区正常。`scripts/probe-remote.ts` 全矩阵 44 项断言通过。

**教训**：①denylist 按「域」整圈时，域内每个成员都要按「实际副作用」复核，不能靠 handler 所在文件归类；②denylist 上线前必须枚举 UI 的**全部无条件发送点**（onopen 链、帧处理链、启动迁移链）逐一对照，否则每个写点都是一个用户可见 toast；③toast 有生命周期——验证「弹/不弹」必须在出现窗口内断言（本例 1.5s 查可见、5s 后查不可见），晚查会得出假阴性；④远程静态资源带缓存，验证 UI 修复必须 `ui:build` 后 ignoreCache reload。

### BUG-079: 动效全局降级连环案：设置标题歧义致用户误关动效 + 0.01ms 时长覆写钉死 JS 定位浮层坐标

**现象**：移植 CDS 动效（Wave 1-2）后用户报告①Agent 过程转圈不动②侧栏列表 hover 无反馈③左右栏收起无动效④上下文明细卡出现在左上角；用户还一直以为「减弱动态效果=关闭」是关减弱（即开动效）。

**根因**：两个独立问题叠加。①设置行标题「减弱动态效果」+ 胶囊「开启/关闭」存在语义歧义——实现里 on/off 挂的是「动效」本身（off=全局降级），用户按标题自然读成「关闭=关减弱=动效开」，于是主动把动效关了；②全局降级用了社区常见的 `animation-duration: 0.01ms !important` 写法——`transition-property` 初始值为 `all`，placeMenu 写 fixed 浮层 left/top 时为每个变更属性 spawn CSSTransition，微时长 transition 在 Blink/WebKit 卡死 running，transition 级联层把属性钉在改动前的值（内联 !important 也压不过），ring-pop 被冻结在 (0,0)，ringpop 入场动画同样冻结在 from 帧（opacity 0）。

**修复**：①标题改「动效」（en: Motion），胶囊语义自明（93de3fc）；②降级改 `animation/transition: none !important`——不产生动画对象，压制语义等价，坐标钉死根除；spinner/呼吸点/骨架扫光经 `:not()` 清单豁免保持转动（cfbf540）；描述文案对齐新语义（db83d52）。

**验证**：预览页（prefers-reduced-motion 生效环境）实测——修复前卡片 rect (0,6) + 5 条 stuck CSSTransition(left/top 等) + 计算 left 0px 无视内联 500px；修复后卡片落点与理论坐标逐像素一致、活动动画数 0；spinner 探针 animation running。`bun run check` 全绿。诊断关键一步：`el.getAnimations()` 暴露 stuck running 的 CSSTransition。

**教训**：①三态动效设置（跟随系统/开/关）的标题必须锚定「动效」本身，不能用「减弱动态效果」这类以系统功能命名的标题——用户的关闭动作会按标题语义解读，与实现相反；②**禁用动效用 `animation/transition: none`，禁止 0.01ms 时长覆写**——非零时长会激活默认 `transition-property: all`，引擎卡死的 transition 会把 JS 运行时写入的几何属性钉死在旧值；凡 JS 每帧/每次写坐标的 fixed 浮层都中此招；③「内联样式写了但布局不认」的诡异坐标问题，先查 `getAnimations()` 有没有 stuck 的 transition/animation，再怀疑布局代码。

### BUG-080: 排队消息幽灵条目——host-idle 竞态直通消费后 QueueCard 永不清除，编辑报「暂存排队消息不存在: 0」（BUG-071 已知残留转正）

**现象**：Agent 工作中普通回车发一条消息，UI 显示在排队列表；Agent 回复已收到并处理完，该条目仍挂在 QueueCard；点编辑报 `✗ Error: 暂存排队消息不存在: 0`（线上会话 `01a1483c` 实测，2026-10-17 06:44 用户报告）。

**根因**：BUG-071 修复时明确记录的已知残留（followUp 退化竞态），本次被用户实际撞上后转正修复。时序：UI 的 `s.streaming` 仍为 true（滞后 host 一帧）时普通回车发送 → `send.ts` streaming 分支乐观 `s.queued.push(M)` + prompt RPC；host 收到时 run 已结束（idle），底座 `prompt()` 无条件忽略 `streamingBehavior` 直接开新 turn——消息被正常处理，但**从未入队**：没有 dequeue（无 `onQueueChange` 广播）、没有消费（无 `steer_consumed`），`prompt().then` 的校准帧要等整个 turn 结束才发。乐观条目在整轮期间无任何帧可清 = 幽灵。点编辑走 `drop_queued {queue:"followUp", index:0}`，host `handleDropQueued` 判定 index 落在完整视图的 parked 暂存半区（`index >= 底座队列 user 数`），`extractParkedAt(0)` 在空 parked 区抛 `parkedNotFound: 0`。

**修复**（host 两处，UI 不动）：①`rpc/prompt.ts` `handlePrompt` 在 idle host 上发非 steer prompt 时**立即**推一帧 `queued` 快照——退化场景帧为空，幽灵在轮输出第一帧之前就被清除；正常排队路径该帧只是 then 校准的无害副本。②`queue.ts` `handleDropQueued` 的 parked 半区分支改幂等：stale 索引在 parked 区找不到目标时静默跳过（UI 本地删除已生效），不再抛 `parkedNotFound`；`replaceQueue` 照常广播最新队列帧校准客户端。`handleSendNow` 的同型报错保留（点击立即发送扑空应给反馈）。

**验证**：新增 `scripts/queue-ghost-smoke.ts`（`bun run smoke:queue-ghost`，真实模型 deepseek-flash）4 步全绿：幽灵索引 drop 幂等无 error、idle prompt 后第一帧恰为空 queued 校准、直通轮 turn_start/turn_end 正常收尾。红绿对照：stash 修复后同一冒烟精确复现 `暂存排队消息不存在: 0` 红灯。回归 `smoke:queue` 9 步全绿（入队/drop/send_now/requeue/双消费路径/帧数无泛滥）、`smoke:steer-queue-order` 5 步全绿（BUG-058 消费顺序无回归）、`bun run check` 十步全绿。

**教训**：①BUG-071 教训②的 followUp 侧欠账——「UI 的 streaming 标志是 host 状态的滞后视图」对排队乐观条目同样成立，发送侧的乐观状态必须在**接收侧第一个权威帧**内可清除，而不是等轮结束校准；②校准帧的发送时机决定竞态窗口大小：挂在整轮完成的 promise then 上，窗口=整轮；挂在 handler 同步段，窗口=0；③索引式队列协议的「越界」在消费方视角可能是「已消费」的合法瞬时态，删除/编辑类操作对找不到目标应幂等成功（配合一帧校准），仅主动语义操作（send_now）才值得报错。

### BUG-081: 升级底座 18.11.3——旧补丁 bun 自动适配错位打歪 virtual-module，`bun patch --commit` 中断重装又把错位状态固化成「新补丁」（BUG-065 同模式复发+新变体）

**日期**：2026-10-17

**现象**：`@oh-my-pi/*` 18.10.3→18.11.3 后 `host:build` 即刻语法错误（`legacy-pi-virtual-module.ts:17 Unexpected :`）。18.11.3 的 `BundledPackage` 已加 `rootWildcard` 字段与 RootWildcard 文档注释块，旧补丁被 bun 的自动适配按行号插进注释中间，数组行替换错位成无 `rootWildcard` 的旧格式——与 BUG-065 的「能过一半解析、语义全歪」同款。

**新变体**：改走 `bun patch` 官方流程重打，但在干净副本上手工编辑后跑 `bun patch --commit`，第一次因 EACCES 中断——中断前它已把 node_modules 重装并应用了盘上的旧错位补丁；第二次 `--commit` 拿这个错位状态对 registry 原版做 diff，生成了**把错位内容固化为目标态**的 369 行「新补丁」（collectBundledPiEntries 段留悬空 `throw`），肉眼看似正常升级产物。

**根因**：`bun patch --commit` 的「重装→应用→diff」时序对中断不原子，且 diff 基线取 node_modules 现状而非「干净版+意图改动」；手工编辑与自动重装在同一目录上竞争，产物不可信。

**修法（BUG-065 流程的强化版）**：npm tarball 解出干净 18.11.3 到 `/tmp` 副本 → 在副本上用编辑工具落全部意图改动 → `diff -ruN` 生成原始 diff → awk 把头转成 `diff --git a/… b/…` 格式 → 写入 `patches/@18.11.3.patch` → `rm -rf node_modules/<pkg> && bun install` 重装应用 → grep 逐文件验证结构（interface 完整、无错位行）。

**验证（全部实跑）**：`host:build` 通过；编译产物 `host-dist/omp-host.exe` 以 `omp-desktop-test` profile 启动打印 `READY ws://127.0.0.1:<port>`（pi-natives zstd 内嵌解帧正常）；`bun run smoke` 与 `smoke:features` 全绿；`bun run ui:typecheck`、`bun run check` 十步全绿。

**教训**：①BUG-065 教训①升级版——不仅「bun 应用旧补丁按行号落地」不可信，`bun patch` 的编辑/提交流程本身也不可信，中断后会静默用错基线生成补丁；唯一可靠路径是在 tarball 干净副本上落改动、自产 diff；②升级底座后判据顺序：`grep 补丁符号` 结构验证 → `host:build` → **exe 启动 READY** → 冒烟，缺一不可（源码冒烟过≠编译产物能启动，BUG-065 教训③仍有效）；③补丁应用成功后先 `sed -n` 抽查结构错位（注释中间插行、悬空块），一眼可辨，胜过全绿假象。

**复发（2026-10-21，18.11.3→18.12.5）**：只改 `package.json` 版本键与补丁文件名、直接 `bun install`，bun 又把 pi-coding-agent 补丁的 `advisorCompactionEnabled` 块按邻近上下文错插到 `parentAgentId?: string;` 之后（丢了 `/**` 开头），`check-omp-imports` 报 `src/sdk.ts:853 Unexpected *`、`session-advisors.ts:2628 Expected ";"`。修法这次更省事且可复用：`npm pack <pkg>@<ver>` 解到 `/tmp` 得干净副本 → 旧补丁 `patch -p1 --dry-run` 先确认语义仍适用 → `git diff --no-index --src-prefix='' --dst-prefix='' a b`（两目录命名为 `a`/`b`，先删 patch 产生的 `.orig`）重新生成，行号/上下文与新版对齐 → `rm -rf node_modules/<pkg> && bun install` → `sed -n` 抽查。教训④：**版本键改了就一定重生成补丁**，补丁内容不变≠ hunk 上下文不变；上游在同一位置插入新字段就足以让 bun 的自动适配打歪。

### BUG-082: 安装版远程控制整站 404——`staticRoot()` 用 `/$bunfs` 字符串判编译态，Windows 编译版前缀是 `B:\~BUN\root`，判据失效后回落到虚拟路径

**日期**：2026-10-18

**现象**：安装版（`C:\Program Files\omp-desktop`）远程控制地址 `http://<LAN-IP>:16800/?t=<key>` 返回纯文本 `not found`（HTTP 404），任何路径（`/`、`/index.html`、`/assets/app.js`）全 404；exe 旁的 `ui/dist/index.html` 明明存在。WS 通道不受影响，所以表现为「连上但白屏 404」。

**根因**：`host/remote.ts` 的 `staticRoot()` 判据是 `import.meta.dir.startsWith("/$bunfs")`。实测（编译探针 exe 打印）Windows 编译版 `import.meta.dir = B:\~BUN\root`、`import.meta.url = file:///B:/%7EBUN/root/...` —— 判据为 false，于是走进 dev 分支 `join(import.meta.dir, "..", "ui", "dist")` = `B:\~BUN\ui\dist`（`existsSync=false`）→ 404。POSIX 侧同样脆弱：新版 Bun 的虚拟根拼写已从 `/$bunfs/root` 变成 `/$$bunfs/root`，字符串判据跨版本/跨平台不可靠，而 `ui/dist` 并未内嵌进 exe（`scripts/build-host.ts` 只嵌 native addon 与 prompt 镜像）。

**修复**：`staticRoot()` 改为存在性探测——先看 `dirname(process.execPath)/ui/dist`（bundle 布局，`tauri.windows|macos.conf.json` 把 `../ui/dist` 映射为 `ui/dist`），否则回落到 `import.meta.dir/../ui/dist`（dev 布局）。

**验证**：①编译探针（把 `host/remote.ts` 真代码编进小 exe，exe 旁放 `ui/dist`）打印 `bunfs_check=false`、`old_root=B:\~BUN\ui\dist exists=false`、`exec_side=…\ui\dist exists=true`，HTTP `GET /`、`/index.html`、`/assets/app.js` 修复前 404、修复后 200 且返回 index.html 正文；②`probe-remote.ts`（dev 布局）44 项断言全绿，含矩阵 5 静态服务（`GET /` 200、路径穿越 400/404、非 GET 405）无回归；③`bun run check` 十步全绿。

**教训**：①**判定「是不是编译产物」不能靠 `import.meta.dir`/`import.meta.url` 的字符串前缀**——该拼写 Bun 改过（`/$bunfs` → `/$$bunfs`）且 Windows 用 `B:\~BUN\root`；要从磁盘布局反推（探测候选路径存在性，或 `dirname(process.execPath)`）；②「dev 路径能跑通」的探针天然测不到编译布局——凡运行时按 `import.meta.dir` 分辨布局的代码路径，都必须在**真编译产物**上冒烟（本例 `probe-remote.ts` 只 spawn `bun host/host.ts`，所以整站 404 逃逸到用户手上）；③修完后用户手上已装版本仍是坏的，需重新构建安装包才生效。

### BUG-083: 手机端项目卡片收起时间隙先被顶大再缩回——卡片底距与延迟卸载的会话面板在动画期间「双份换手」

**日期**：2026-10-18

**现象**：窄屏（≤768px，手机 remote 卡片布局）点击项目卡片展开会话列表、再点一次收起，卡片与其下方卡片之间的间隙先被顶大，随后才缩回正常值；旧构建上表现为幽灵间隙出现后停留约 200ms 再突然消失。分诊：①确认回归（`d4687d2` 手机端卡片布局引入，桌面不受影响）。

**根因**：收起是一个 310ms 的 CSS 过渡 + 延迟卸载（`.proj-kids.closing` 的 `grid-template-rows: 0fr`），期间面板仍在 DOM，而卡片底距的归属在同一帧被换手两次：①`#tasklist .proj:not(.collapsed) { margin-bottom: 0 }` 在点击瞬间被 `.proj.collapsed { margin-bottom: 6px }` 接管，面板却还没收缩 → 间隙底数由 10.67px 变 16.67px（视觉 +4.8px），且 `.proj-kids` 的分割线边框同帧消失（-1.6px），合起来收起第一帧间隙 75.22→78.02px；②面板延迟卸载那一刻，面板提供的底距（grid 行的 padding 盒下限）与 `.proj` 的 6px 又换手 → 13.33px 平台段后突降到 8.53px。面板内 padding 未随 grid 行归零时（`0fr` 行以 padding 盒为下限 ~10px）残留更大：21.31px 平台段。

**修复**：`ui/css/main/remote.css` 两处：①`#tasklist .proj-kids > .proj-kids-in` 的 padding 加 `--dur-sheet` 过渡、`.proj-kids.closing > .proj-kids-in` 归零（面板自身收干净）；②新增 `#tasklist .proj:has(+ .proj-kids) { margin-bottom: 0 }`——只要面板仍挂在卡片下方（展开或收起动画中），底距一律归面板，卡片不再抢回自己的 6px，`:has` 特异性 (1,3,0) 稳压 `.collapsed` 的 (1,2,0)。

**验证**：真浏览器 + 真 host（`bun run dev:browser`，390×844，逐帧采样相邻卡片矩形）：①修复前曲线 `78.02 → … → 21.31（平台 ~200ms）→ 8.53 突降`；修复后 `73.22 → 单调 → 8.53`，全程无平台无跳变，卸载帧 8.53→8.53 零台阶；②展开方向 `8.53 → 75.22` 单调；③展开 150ms 后即刻收起的打断场景无过冲，收敛 8.53；④展开/收起终值与修复前一致（展开 75.22、收起 8.53），截图对比卡片圆角/分割线/间距无视觉回归；⑤`bun run check` 十步全绿。

**教训**：①**动画期间「间距归属」不能靠状态类换手**——元素已被推迟卸载（仍在 DOM）时，间距就必须继续由它提供；`margin-bottom` 由 `collapsed` 这类状态类切换、而不绑定元素是否真的在场，必然在换手的那一帧多出一份或漏掉一份（本例两处台阶同源）；②`grid-template-rows: 0fr` 压不掉子项的 padding（行高以 padding 盒为下限），要收干净必须让 padding 一起过渡；③这类「曲线台阶」只能靠逐帧采样矩形或录像取证，截图单帧看不到，真机验收前须先 `bun run ui:build`（remote 服务伺服 `ui/dist`，源码改动不构建等于没修）。

### BUG-084: 状态栏「平均首字」在会话运行中消失——宽度裁剪把 TTFT 排在第一顺位，主栏一变窄即整项 `display:none`

**日期**：2026-10-18

**现象**：输入框下方数据状态栏的「平均首字延迟」项在会话运行过程中消失（用户报告，会话 `01a14d64`）。分诊：③**未取到确证根因**——两条候选机制都被实测排除（见下），本次先把唯一的整项隐藏路径的代价降下来。

**排除项一（数据侧）**：`session_stats` 帧的 `avgTtft` 全程有值。宿主只有一个推送构造点（`host/session-snapshot.ts:buildSessionStats`，被 `pushSessionStats` / `maybePushSessionStats` 调用），平均值的输入 `manager.getEntries()` 是同步内存数组拷贝，中途不可能瞬时清空；UI 侧 `store/wsHandlers/stream.ts:session_stats` 原样透传，`SessionStatsBar` 之外无第二处写 `stats`。实跑取证（宿主 WS 只读观测自己正在跑的会话）：运行中数值持续刷新 `719ms → 817ms`，从未出现 `—`。

**排除项二（布局侧，当前窗口下不成立）**：`.stats-bar` 的容器查询 `@container (max-width: 850px) { .sb-opt-ttft { display:none } }` 是整项隐藏的唯一路径。真浏览器实测（Chromium + 构建产物，注入等宽内容的状态栏副本逐档采样）：窗口 1920→bar 960px（显示）、1280→874（显示）、1200→794（隐藏），即窗口 ≲1260px 时消失。用户的窗口状态（`%APPDATA%/com.xys.omp-desktop/.window-state.json`：1916×2072 最大化）算出的 bar 是 960px，本不该触发——所以要么当时实际布局更窄（右栏被拖宽 / 窗口非最大化），要么还存在第三条未知路径。

**修复**（`ui/css/main/composer.css`）：裁剪顺序按「单位像素的信息量」重排，TTFT 从第一顺位降到最后——`≤850px` 先砍缓存读写分列（两个最长数字）、`≤740px` 砍 cost、`≤605px` 砍 active time、TTFT 只在 `≤505px`（再窄已放不下什么）才隐藏。注释同步记录新阈值与「为什么 TTFT 最后走」。

**验证**：真浏览器逐档量测修复后的构建产物（13 档窗口宽度 1920→768）：1200px（bar 794）起 TTFT 保留、缓存分列先走；1100/1000（694/672）砍 cost；900/850（604/554）砍 duration；800（504）才砍 TTFT；每档 `scrollHeight == clientHeight`（行不折行），≥850px 全部保留；<769px 走窄屏两行布局，与修复前一致。`bun run ui:build`、`bun run check`（含 tsc）全绿。

**教训**：①**宽度裁剪的「丢弃顺序」是产品决策，不是排版细节**——把用户最可能 hover 看的延迟指标排在第一顺位，等于让「打开右栏/缩窗口」这种无关操作悄悄删掉它；丢弃顺序要按单位像素的信息量排，TTFT 只有 49px，是最便宜的牺牲品而不是最贵的；②容器查询的阈值必须用**真实构建产物在真浏览器逐档量**，不能靠原注释里的估算数字——本例估算与实测能对上，但只有实测能证明每档都不折行；③「数值变 `—`」和「整项 `display:none`」是两种完全不同的病，排查时先分清，否则会在数据侧白查很久（本例两条路径都查干净了才回到 CSS）。


### BUG-085: Git 页中文文件名显示成八进制转义串，且暂存/取消暂存必失败——`git status --short` 的 octal 引用形式原样进了 UI

**日期**：2026-10-18

**现象**：仓库里含中文名的文件（`中文文件名.txt`）在 Git Diff 页显示为 `"\344\270\255\346\226\207..."`，点暂存/取消暂存/丢弃全部失败。分诊：②**确认存量缺陷**（逆向对照 IntelliJ git4idea 时实测复现，与本次改动无关）。

**根因**（`host/rpc/files.ts:get_git_diff`）：用 `git status --short` 并按行解析。`--short` 面向人读，会对非 ASCII 路径做 C 风格引用 + 八进制转义并加引号；解析器再 `line.slice(3)` 剥掉状态列，剩下的就是带引号的转义串。随后 `git add -- "\344\270\255..."` 打到磁盘上根本不存在的路径，必然失败。与 RULE-009（编码红线）同源：这是 UI 把路径当成字节串而非文本来处理。

**修复**：改用 `git status --porcelain -z --no-renames`（即 git4idea `GitIndexStatusUtilKt` 的同一组参数）：`-z` 让记录以 NUL 分隔且路径原样输出，无引用无转义；`--no-renames` 保证一条记录一个路径（重命名退化为 D + A 两行），与逐行操作按钮的假设一致。记录长度不足 4 字符按格式错误直接报错，不静默错切——沿用 git4idea 把 `status.exception.message.line.is.too.short` 当硬错误而非兜底的处理。另在 `host/git.ts` 全局加 `-c core.quotepath=false`，作为仍未用 `-z` 的命令的兜底。

**验证**：`scripts/smoke-git-refs.ts` 第 1/2/3 条断言——状态清单原样返回 `中文文件名.txt`、`git_stage` 该路径 ok、磁盘核对 `git diff --cached --name-only` 确认确实进了 index。`scripts/smoke-git-files.ts` 同步更新（`code` 契约改为未裁剪的两列 porcelain XY）。

**教训**：①**任何机器可读输出都要问「这是给人读的还是给机器读的」**——`--short`/`--branch` 是人读形式，`--porcelain`/`--format` 才是机器形式，混用必然在非 ASCII 路径上翻车；②`-z`（NUL 分隔）比任何转义方案都可靠，它让「路径里可能有换行/引号/反斜杠」这个问题从根上消失；③中文字符串的测试夹具必须真的包含中文，写 `a.txt` 的冒烟永远测不出这一类缺陷。

### BUG-086: 切本地含 `/` 的分支被静默切到另一个新分支且 exit 0——用短名里有没有 `/` 判本地/远程

**日期**：2026-10-18

**现象**：本地分支 `feat/login-flow`（同样适用于 `feature/*`、`fix/*` 等几乎所有团队命名）在分支菜单里选中后，用户被放到了一个**新建的** `login-flow` 分支上，原分支没切过去，且不报任何错。分诊：②**确认存量缺陷**（逆向对照 git4idea 时实测复现）。

**根因**（`host/rpc/files.ts:switch_git_branch`）：`targetBranch.includes("/") ? ["checkout","--track",target] : ["checkout",target]`。`/` 在短名里出现，既可能是远程限定（`origin/main`），也完全可能是本地分支名的一部分。走 `--track` 时 git **不报错**：它会创建同名的新本地分支并让它追踪原分支，exit 0，前端于是显示「切换成功」。

**修复**：改用 git4idea `GitRepositoryReader` 的做法——一次 `git for-each-ref --format='%(refname)\t%(objectname)\t%(HEAD)…'` 拿到全部 ref，靠 **`refs/heads/` / `refs/remotes/` 前缀**判定本地还是远程（短名一律不可信），第三字段 `%(HEAD)` 顺带给出当前分支、无标记即 detached。远程 ref 走 DWIM：若去掉远程前缀后的本地分支已存在就直接切过去，不存在才 `checkout --track`。

**验证**：`scripts/smoke-git-refs.ts` 第 3/4 条断言——切 `feat/login-flow` 后 `current` 正确且 `git branch` 里**不存在**幽灵分支 `login-flow`；远程 `origin/feature-x` DWIM 生成本地 `feature-x`。

**教训**：①**不要用值的形状（有没有 `/`、大小写、前缀字符）去推断它的语义类别**——git 已经在 refname 里给了权威答案，去读它；②**「命令成功」不等于「做了你以为的事」**，`checkout --track` 在这里返回 0 却完全背离意图，这类静默分叉比报错危险得多；③判据应该放在最靠近事实的一层（宿主），而不是让每个 UI 调用点各自转述一遍。

### BUG-087: ACP 会话上下文明细卡「活动区」系统性低估 18~28%——运行时计数器从未绑定到已解析模型，长期用字节估算兜底

**日期**：2026-10-19

**现象**：ACP 会话（01a14d64，deepseek-flash）的上下文明细卡显示「压缩区 8.2K / 活动区 178.1K」，但对 journal 全量重放 + API usage 锚（285.2K）对账，真实活动区应为 ~216.8K——卡片低估 ~39K。更隐蔽的影响：档位判定、里程碑提示、保险线全部基于这个偏小的口径运行，**压缩触发系统性偏晚**（以为上下文比实际小 18~28%）。非 ACP 会话不受影响（其消息行是总量残差，天然自洽）。分诊：②**确认存量缺陷**（ACP 上线起即如此；此前两轮回放把残差误判为「投影内容差异」，实为纯计数器差异）。

**根因**（`host/session-lifecycle.ts:createSessionCore`）：`acpModel = initialModel ?? H.modelOverride`。`loadSession` 与分支 RPC 都传 `undefined`，而 `H.modelOverride` 仅在 `OMP_DESKTOP_MODEL` env 设置时存在——加载路径上 `createAcpRuntime` 拿到的是 `new Tokenizer(undefined)`，encoding=null，`countTokens` 永久退化为 byteEstimate（(bytes+3)/4），而不是会话模型自带的 deepseek-v3 原生 tokenizer。`rebindModel(model)`（acp-runtime.ts，换 tokenizer + 清 #tokenMemo/#zoneRenderTokens + 重算窗口线）早已存在，但只挂在 `model_changed` 事件上——**会话创建/加载路径从不触发该事件**，于是运行时终身停在兜底口径。spec §8 写的是「unknown encoding 兜底 byte 估算」，实现却把「未绑定模型」也掉进了同一个兜底。

**修复**：`createSessionCore` 在 `createAgentSession` 返回后、subscribe 之前补一次 `acpRuntime.rebindModel(session.model)`（`session.model` = agent.state.model，构造时已从 journal/默认值解析；若为 undefined 则与现状一致，无回归）。一行调用 + 不变量注释。

**验证**：①离线重放（真实 host 代码 + 真实 journal 01a14d64，`scripts/tmp-acp-replay2.ts`，用后已删）：null-encoding Σkept=178131 与运行态卡片 178122 吻合到 99.995%，native Σkept=216778——锁定差异全部来自计数器。②端到端探针（测试 profile + mock deepseek provider 显式 `tokenizer: deepseek-v3` + baseUrl 指向 127.0.0.1:9 即连即拒 + 真实 journal 副本）：load→prompt（connect 失败但 context 事件已触发投影）→ `get_context_detail` 读得 `zone=8176 active=216779`，与 native 重放差 1（探针那句 "hi" 的增量），距旧口径 38648。③11 个 smoke-acp-* 全过；`bun run check` 全绿。

**教训**：①**「有兜底」的组件必须断言兜底只在预期场景命中**——byteEstimate 是 spec 允许的降级，但没有任何遥测区分「模型真没有 tokenizer」与「绑定缝漏了」，静默兜底两年难发现；排查此类问题先问「计数器拿到的是什么」，再怀疑内容。②**事件驱动重绑定天然漏掉初始态**——`model_changed` 只在变更时发，创建/加载路径必须在装配处显式补齐初始绑定（同 BUG-070 的 assembly 工厂缝：smoke 直连 `new AcpRuntimeState` 绕过装配，装配缝永远测不到；这次的探针走了完整 createSessionCore 才照出）。③**计数器差异会随内容类型浮动**（byte/4 与 native 比值实测 0.6~1.6），逐块对比 manifest 与重放时「63/63 块全不一致」的表现极易误导成「内容被改写」——先看总量闭合，再看逐块。




### BUG-088: 远程控制页「复制访问链接」点击无反应——clipboard.writeText 被拒后静默吞错

**日期**：2026-10-19

**现象**：设置 → 远程控制 →「复制访问链接」点击后无 toast、无复制，用户感知按钮失灵。

**根因**：`RemotePage.copyLink` 直接 `navigator.clipboard.writeText(url).then(toast)`。WKWebView（以及 headless/非授权上下文）里 `navigator.clipboard` 对象存在但 `writeText` 在 webview 非聚焦或调用缺 user activation 时 reject（`NotAllowedError`）；`.then` 不执行且无 `.catch`，失败完全静默。项目里 `sidebar/util.ts#copyText` 早已为此实现了 execCommand textarea 双分支 fallback，该页未复用。

**修复**：`RemotePage` 改用 `copyText(url)`（writeText 失败自动回落 `document.execCommand("copy")`），成功路径 toast「访问链接已复制」不变。

**验证**：dev:browser 通道真实浏览器点击——修复前 writeText reject 且无 toast；修复后（同环境 writeText 仍被拒）execCommand 回落生效，toast 弹出「访问链接已复制」。`bun run check` 全绿。

**教训**：剪贴板写入必须带失败分支（reject 或 execCommand 回落），禁止裸 `.then` 吞错；新复制点一律复用 `copyText`，勿直接调 `navigator.clipboard`。

### BUG-089: context_status 的压缩清单被底座工具溢出裁剪head/tail 挖空——ACP 自己的渲染预算从未生效

**日期**：2026-10-19

**现象**：context_status 返回的 manifest 中间被替换成 `[…6.1KB elided…]`（管道输出形如 `Showing lines 1-82 and 131-228 of 228; 48 middle lines … elided`），bN 列表不连续，模型无法据完整清单选择 keep。

**根因**：`host/acp-status-tool.ts` 原以为大结果走 `enforceInlineByteCap`（T5 recall_block 先例），但该调用依赖 `execute` 的 `ctx.allocateOutputArtifact`，而 custom tool 的 context 从不携带它（该能力在 session 对象上，sdk 只把它注入内置工具）——分支永远不执行。于是结果全部落到 SDK 通用 `spillLargeResultToArtifact`：超过 `tools.artifactSpillThreshold` 即「head 20KB + tail 20KB + 中间挖空」，ACP 按 8000 token 预算生成的完整清单被破坏；且被裁掉的行仍在 `manifestIds` 里，模型看不见却会被 compress 折叠。

**修复**：裁剪权收归 ACP。`AcpRuntimeState.status(maxBytes)` 的预算来自 `tools.artifactSpillThreshold`，`#refreshRoundStatus` 在 token 预算之外再按整行字节预算收缩 `keptCount`（**不**做 head/tail），返回的 `manifestIds` 随可见行同步收缩；工具侧删除死的 `allocateOutputArtifact/enforceInlineByteCap` 分支，只在 session-lifecycle 注入阈值读取（新增登记边 `session-lifecycle.ts→settings-compat.ts`）。

**验证**：`scripts/smoke-acp-pull.ts` A 区新断言（返回 ≤ 预算、整行裁尾、exempt trailer、manifestIds 与可见行数对齐）；临时探针（227 块真实规模，用后已删）：全量 26797B/227 行，20KB→20414B/171 行，2KB→2015B/12 行，1KB→976B/3 行，均 fits 且 trailer 正确；`bun run check` 十项全绿。

**教训**：①**依赖未文档化参数的能力等于死代码**——`ctx.allocateOutputArtifact` 类型上是可选的，运行时从不出现；改工具前先在真实调用链上确认参数来源。②**结构化输出（清单/列表）禁止交给 head+tail 裁剪**：中间挖空保留首尾的通用策略对列表是语义破坏，有预算的输出应自己按行收缩并同步下游 id 集合。

### BUG-090: 输入框子代理图标只换右栏正文、标签头不动——把常规 tab 当成 composer-only 状态页切换

**日期**：2026-10-20

**现象**：会话有子代理或后台命令运行时，点输入框底栏的对应图标（`#bgSubagentBtn` / `#bgTaskBtn`）右栏展开，但顶部标签条没有对应标签、旧标签也不再高亮；用户感知「没打开 subagent tab」。

**根因**：`Composer.toggleBgTab` 对所有目标统一走 `expandRightPanel(null, { rightTab: tab })`——`name` 传 null 就不会调用 `openRightTab`，只改激活槽位、不注册标签。该路径本来是给 `bgcmd`（`COMPOSER_ONLY_TABS`，仅由图标进入的状态页）设计的，`subagent`（在 `TAB_META` 与添加菜单里可见的常规标签）被一并当成了状态页；且 `bgcmd` 自身也有同样症状（正文是「后台命令」页，标签头却没有它）。分诊：②确认存量缺陷，`toggleBgTab` 自 0.1.0 首次发布即如此，非本次改动引入。

**修复**：`toggleBgTab` 统一改为 `expandRightPanel(tab)`，两个目标都经 `openRightTab` 注册并激活标签（第二次点击仍收起）。`COMPOSER_ONLY_TABS` 收窄为「添加菜单/空态启动器不提供的入口」，注释明确它不再表示「不进标签列表」。另加数据面兜底：`restoreRightSlot` 从 localStorage 恢复槽时校验 `active ∈ tabs`，否则回落到列表末尾——修复前产生的半开槽（`active="subagent"/"bgcmd"` 但 tabs 里没有）重开会话时不再复现。

**审计**：右栏其余写 `rightTab` 的位置均已保证一致性——`openRightTab` / `openTabInSlot`（先插列表）、`openHub`（先注入 `hub`）、`TabButton`/`TabOverview` 开标签项（名字来自 `rightTabs`）、`reopenRightTab`、`AddTabMenu`（`openRightTab`/`openNewTermTab`）、`cycleTermTab` 与 `syncSharedRightTabs`（名字来自 `rightTabs` 且后者主动校正 active）、`closeRightTab`/非 git 清理/未知标签清理/`closeHub`（都有回退）、`expandRightPanel("browser")`。唯一缺口是槽恢复。

**验证**：临时 happy-dom 对照脚本（用后已删）——旧调用 `expandRightPanel(null,{rightTab:"subagent"})` 后 `rightTabs` 仍为 `["file"]`、标签头只有「文件」；新调用后 `rightTabs=["file","subagent"]`、标签头出现「子代理」。端到端点击脚本（渲染 `Composer`+`RightPanel`，会话同时挂 running bash 与 running 子代理后依次点击两个图标）通过：`bgTaskBtn` → `rightTabs=["file","bgcmd"]`、标签头「文件/后台命令」；`bgSubagentBtn` → `rightTabs=["file","bgcmd","subagent"]`；再次点击 `rightCollapsed` 变 true 且标签保留。槽恢复脚本（seed `active="bgcmd"` + `tabs=["file"]`）：恢复后 `rightTab="file"`；正常槽 `active="subagent"` 保持不变；空槽仍是 `null`。`bun run check` 全绿。已知既有失败（与本次无关，对照基线同样失败）：`scripts/smoke-composer-bars.ts`（bar 宽度表随合并后的模型/思考药丸漂移）与 `scripts/smoke-right-snapshots.ts`（`#rightBody` 结构已不存在）。

**教训**：`expandRightPanel` 的 `name` 参数语义是「注册进标签列表」，`rightTab` patch 语义是「只切激活槽位」——新增入口前先确认目标是否属于 `COMPOSER_ONLY_TABS`，否则会得到「正文换了、标签头没换」的半开状态；同时，`COMPOSER_ONLY_TABS` 只该表达「菜单不提供入口」，不能拿来决定「是否进标签列表」。`bgcmd` 与 `subagent` 都来自同一对计数器图标，行为必须一致——只修用户报的那一个会留下同形另一处。

### BUG-091: 右栏「在外部浏览器打开」对 `file://` 目标报 `Not allowed to open url`

**日期**：2026-10-20

**现象**：右栏浏览器页（`BrowserPage.tsx` / `AgentBrowserView.tsx` 的 `openExternal`）点「在外部浏览器打开」时，若当前标签 URL 是本地文件（如 `file:///…/docs/prototypes/advisor-notes.html?variant=B&blocker=1`），报「打开链接失败：Not allowed to open url file:///…」。

**根因**：`opener:allow-open-url` 只是命令开关，URL 白名单来自 `opener:allow-default-urls` 的 scope（`mailto:*` / `tel:*` / `http://*` / `https://*`，见 `tauri-plugin-opener-2.5.5/permissions/allow-default-urls.toml`）。`open_url` 先做 `Scope::is_url_allowed` 再调用系统 `open`，`file://` 不在任何 scope 条目里，于是返回 `Error::ForbiddenUrl`（`Not allowed to open url {url}`），UI 把该错误原样塞进 toast。`allow-open-url` 本身「无预配置 scope」，所以此前所有非 http(s) 协议都被静默拒绝。

**修复**：`src-tauri/capabilities/default.json` 把 `"opener:allow-open-url"` 改成带 scope 的对象形式 `{ "identifier": "opener:allow-open-url", "allow": [{ "url": "file://*" }] }`。scope 匹配走 `glob::Pattern::matches`（`require_literal_separator=false`），`*` 覆盖后续 `/`，带 query 的 file URL 同样命中；仍只放开 `file:` 一个 scheme，其余协议不变。

**验证**：`cargo check`（src-tauri）通过，`src-tauri/gen/schemas/capabilities.json` 与 `target/debug/build/omp-desktop-*/out/capabilities.json` 均含 `{"identifier":"opener:allow-open-url","allow":[{"url":"file://*"}]}`；`open "file:///…/advisor-notes.html?variant=B&blocker=1"` 实测成功（opener 就是转调系统 `open`）。未做 GUI 端到端点击（需重编译 Tauri 壳）。

**教训**：Tauri v2 里「permission 开启命令」与「scope 允许输入」是两件事，`opener:allow-open-url` 的文档措辞「without any pre-configured scope」会被读成「不限 URL」，实际是「命令可调但 scope 为空 = 除 default-urls 外一律拒绝」；新增可用协议必须显式加 scope 条目。

### BUG-092: 底栏终端关不掉，且开关是全局的——一个项目打开后切到别的项目也跟着弹出来

**日期**：2026-10-21

**现象**：①底栏只剩一个终端时，胶囊上没有关闭按钮（`tabs.ids.length > 1` 才渲染 ×），用户只能靠头部 ✕ 收面板，单个终端「无法关闭」；②在 A 项目打开底栏终端后切到 B 项目的会话，底栏仍然显示（且是 B 项目分组的空白新终端），用户要的是「项目共享」= 同项目内共享、跨项目互不影响。

**根因**：`bottomTerminalOpen` 是 `store/ui.ts` 里的一个全局布尔，与 `termGroupKey()`（`terminalShared` 开启时为 `p:<项目 cwd>`）无关联：标签条早已按项目分组，面板开关却是全局的，于是任何项目都能看到上一次开会话项目打开的面板；`closeBottomTermTab` 又硬性保留至少一个标签（`ids.length < 2` 直接 return），所以最后一个终端没有任何关闭入口。

**修复**：开关改为按分组记录 `bottomTermOpen: Record<string, boolean>`，`toggleBottomTerm(groupKey)` / `closeBottomTerm(groupKey)`（⌘J、头部 ✕、顶栏按钮、`visibleTermScope` 全部传当前 `termGroupKey()`），面板只在当前项目分组打开时渲染。胶囊 × 常显；关闭最后一个终端时清空该组标签并收起本组面板，下次打开由 `BottomTerminal` 的空组 `useEffect` 现场重建一个新终端（旧 PTY 经 disposer 回收，不复用 id）。

**验证**：`scripts/smoke-bottom-term.ts`（happy-dom + 真实 store）：A 项目开 → 切 B 分组开关为 false → 切回 A 仍 true；关闭唯一标签后 `ids=[]` 且本组开关 false；重建 id 不复用；两标签关闭活动标签回退到相邻；他组开关不受影响。真机（`dev:browser` + 真实 host，profile `omp-desktop-dev`）：默认项目打开底栏出现「终端 1」且胶囊带 ×；切到 oh-my-pi 项目会话底栏不出现、顶栏按钮 off；切回默认项目底栏恢复且仍是「终端 1」；点胶囊 × 面板关闭；再开为「终端 2」。`bun run check` 全绿。

**教训**：面板里的「分组」状态必须有对应的分组开关，否则分组只切内容不切可见性；同一次重命名（`bottomTerminalOpen` → 分组表）要连快捷键与 `visibleTermScope` 一起改，漏一处就会出现「键盘认为开着、界面没开」。

### BUG-093: 进入运行中的子代理 transcript 页立刻报「此会话正在被其他进程写入」——轮询把宿主自己对 child jsonl 的追加判成外部进程

**日期**：2026-10-21

**现象**：从 Agent Hub / 子代理列表打开一个**仍在运行**的子代理 transcript（`openSessionByPath(sub.sessionFile)` → `load_session` 读 child jsonl），主区顶部立即出现「此会话正在被其他进程写入（如 CLI），视图可能不同步」提示条；用户确认没有任何 CLI 或第二个进程。

**分诊**：②确认存量缺陷。子代理只读页与外部写入轮询（BUG-045 引入）一直在，二者条件同时成立即复现，与最近改动无关——静态（已完成）子代理文件入池实测 12/12 id 命中，不触发；只有文件在入池后继续增长才触发。

**根因**：`host/session-poll.ts` 的判据是「文件新增行的 id 不在 `entry.manager.getEntries()` 索引里 = 外部写入」，该判据只对**单管理器**成立。子代理 transcript 由父会话进程内的子代理运行时持续追加；用户打开该页时宿主另起 `SessionManager.open` 只读加载同一文件，之后子代理写入的每一行自然不在新管理器的索引里 → 被判成外部写入。BUG-045 的「任何会制造第二管理器/第二会话的路径都是误报入口」在这里被重新踩中，只是入口从 reload 换成了「打开运行中子代理页」。

**修复**：`pollExternalWrites` 跳过 `entry.isSubagent`（child jsonl 的写入方就是本宿主自己的 task 运行时，索引差异无法区分真假外部写入）。子代理条目不进会话列表，跳过也顺带省掉无意义的落盘列表刷新；主会话的检测路径不变。

**验证**：真实宿主探针（临时，已删）：把真实子 transcript 复制到临时 artifacts 目录（`<parent>.jsonl/` 旁存在父文件 → `isSubagent`）→ `load_session` → 6s 静止 0 帧；追加一行 → 修复前立刻 `session_external_write`，修复后 0 帧；同一探针对**主会话**文件追加仍触发，确认没有把检测整体关死。`scripts/smoke-subagent-subview.ts` 增加回归断言：打开运行中子会话后收到该子会话的 `session_external_write` 即失败。

**教训**：以「内存索引差集」判定写入归属，前提是「一个文件只有一个管理器」。凡新增「再开一个管理器读同一文件」的功能（子代理只读页、transcript 预览、日志尾随），都要先回答「这个文件的另一个写入者是谁、是不是我们自己」，并显式把它排除在外部写入检测之外。

### BUG-094: 侧栏「活跃任务」里的会话失去 eject 按钮却仍驻留——前端 LRU 逐出未释放 host 的 socket 挂载

**日期**：2026-10-21

**现象**：左侧栏「最近 → 活跃任务」区里的一条会话，鼠标悬停没有「移出内存池」按钮（按 `openSessions.has(path)` 显隐），但它依然列在活跃任务里；用户据此判断「已被自动逐出，却还在列表里」。打开超过 8 个会话后，活跃任务区只增不减。

**根因**：两套状态没有对齐。前端 `evictOpenSessions`（`OPEN_SESSIONS_MAX = 8`）只从前端槽表删掉会话并发 `mcp_detach`，host 的 `mcp_detach` handler 只释放 MCP 挂载，**没有把该 socket 从 `entry.uiSockets` 摘掉**；而 `sweepIdlePoolSessions` 的首条过滤是 `if (e.uiSockets.size > 0) continue`（仍被 UI 观看就跳过）。于是只要窗口开着，被 LRU 逐出的会话就永远留在内存池里，`pool_sessions` 快照也就一直把它推给侧栏。行上的 eject 按钮又只认前端槽，两边呈现的矛盾即是本 bug。

**修复**：把 socket 摘除逻辑抽成 `detachEntryUi`（`host/session-entry-core.ts`，与 ws close 共用同一序列：删 `uiSockets`、退该 socket 的子代理订阅、无人观看时 `unsubscribe()` 并重置空闲时钟），`mcp_detach` 在释放 MCP 后调用它；重新打开会话仍走 `load_session` 的 `frontendReloaded` 分支重新挂载。侧栏 eject 按钮改由池快照派生（新增 `poolPaths`，与 `busyPaths` 同一写入口），按钮可见性与「活跃任务」列表同源，不再出现「列表里有、按钮没有」。语义上活跃任务区仍显示 host 池真实内容，会话要等 30 分钟空闲逐出才离开列表。

**验证**：`scripts/session-attach-detach.test.ts`（多/最后一个观看者、重复 detach 幂等）；`scripts/smoke-session-detach.ts`（真实 host：建会话 → 池快照含它 → `mcp_detach` → 池仍持有 → `load_session` 复用同一会话 id 重连成功）；一次性 store 自检确认 `landPoolSessions` 同帧重算 `poolPaths`/`busyPaths`。`bun run check` 全绿（含新增的两条 host 依赖边登记）。

**教训**：「谁还在看这个会话」是池回收的唯一输入，前端放弃观看必须同步到 host，否则任何自动回收都失效；同一行的多个 UI 状态（列表归属、按钮可见性）必须来自同一个数据源，混用前端槽与池快照会直接制造「看起来自相矛盾」的界面。

### BUG-095: 重连后是「假重连」——视图冻住、停止按钮无反应

**日期**：2026-10-21

**现象**：桌面窗口被另一客户端顶替（kicked），点 `KickedScreen` 的「重新连接」后连接状态恢复，但已打开的会话不再更新（无流式、无工具行、无回合结束），点停止按钮也没有任何反馈，只有切换/重开会话才恢复。

**根因**：host 的会话事件按 `entry.uiSockets` 扇出，而 `close(ws)` 会 `detachEntryUi` 把旧 socket 从每个池条目摘掉（BUG-094 引入的同一序列）。重连建立的是**新 socket**，UI 侧的 `openSessions` 却原样保留，于是新 socket 没有订阅任何条目：所有事件（含 abort 之后的状态帧）都发不到它。首次加载之所以正常，是因为那时 `openSessions` 还是空的，每次打开会话都会走 `load_session` 重新挂载；`ready` 帧/自动重连路径只重发 `list_sessions`，从不重放会话挂载。

**修复**：`ws` slice 新增 `connEpoch`，每次 socket `open` 递增；`OpenSession` 记录挂载时的 `connEpoch`。`onopen` 对世代落后的当前会话主动 `load_session`，其余槽位由 `activateSession` 惰性重挂（host 复用分支会 `attachEntry` 并重放 transcript/子代理历史）。世代落在 `session_created` 建立槽位时写入，因此同一条连接内的正常激活不会多发一次请求。

**验证**：`scripts/smoke-remote-kick.ts` 增加回归断言（假 socket `open` 后必须为当前会话发 `load_session`；世代落后的槽位切换时必须重挂，当世代槽位切换不得重挂），同时把过期的「重新接管」按钮断言改为渲染真实接管面 `KickedScreen`。真实宿主探针（临时，已删）：A 建会话→B 顶替（A 收 kicked + close 4001）→新 socket `load_session` 复用同一 sessionId、重放 transcript、收到 live `session_stats`、RPC（`list_sessions`）正常；对照 socket 不重挂则 1.5s 内零会话帧。`bun run check` 全绿。

**教训**：`uiSockets` 是「事件投递地址」而不是会话状态，任何 socket 替换（reconnect / 手动 reclaim / host 重启后的重拨）都必须重放挂载，否则前端状态完整、通道却是断的——表现恰好是「看着正常、操作无响应」，比直接报错更难发现。

### BUG-096: 上下文明细卡片合计不足 100%——ACP 块令牌漏算了图片与 thinking 签名

**日期**：2026-10-21

**现象**：上下文卡片里「消息[活跃区]」的百分比明显小于基线的消息量：某会话打开时消息 259.1K，ACP 投影后活跃区只剩 240.0K，另有「压缩区 0」，两行之和回不到 `usedTokens`，所有行的百分比因此凑不满 100%。

**根因**：两套令牌口径。基线 `Tokenizer.countMessage` 对 `image` 块按像素尺寸计价（`imageTokens(base64ImageSize(data), detail)`），并把 assistant 的 `thinkingSignature` 计入 thinking 文本；而 ACP 的 `splitBlocks` 用 `flattenText` 只取 text/thinking，**图片和签名完全不计**。实测真实会话（`2026-10-21T08-55`）基线 515,989 vs ACP 250,619，差 265,370（51.4%），其中图片 264,000（toolResult 240,000 + user 24,000）、签名 1,374。受影响的不只是卡片：`activeTokens` 同时驱动 tier 判定、`over-target` 校验、`compressedTokens` 与 manifest 排序，图片会话的压缩触发因此系统性偏晚。

**修复**：`host/acp-projection.ts` 的 `splitBlocks` 新增 `countImage` 参数（`CountImage`，默认走 OpenRouter/OpenAI Responses 线规则作纯函数兜底），`splitContent` 对 `image` 块逐张计价并并入该块 tokens；assistant 的 `thinkingSignature` 累加进 `#t` 块（signature-only 块也会建条目，intent 仍取文本）。`host/acp-runtime.ts` 的 `AcpRuntimeDeps` 增加可选 `countImage`，`host/acp-assembly.ts` 绑定到会话 Tokenizer 的 `imageTokens`，与基线同源同模型规则；`host/acp-refs.ts` 的纯编号遍历传零计价，避免为了给块编号去解码图片。

**验证**：真实 journal 三例基线 vs ACP 差值从 51.4% 降到 ≤0.02%（-46 ~ -70 tokens，分块边界的余量）；`scripts/acp-projection-pairing.test.ts` 新增三条（user/toolResult 图片计价、thinking 签名随块、signature-only 块），把修复回退后三条全部失败；`bun run check` 全绿，`smoke-acp-projection`、`smoke-acp-tool`、`smoke-acp-pull` 通过。

**教训**：任何「按块重算上下文大小」的实现都必须对齐全量计数器计入的每一种内容类型；漏掉的类型不会报错，只会让所有派生判断（tier、预算、排序、卡片百分比）安静地偏小。

### BUG-097: 升级底座 18.12.5 冒烟时暴露两个 host 既有缺陷——归档驱逐用了恒空的 `msg.sessionId`，归档标志按原样路径比较

**日期**：2026-10-21

**现象**：`smoke:features` 的归档链路两处红灯：①归档池内会话后 `pool_sessions` 仍持有该会话（AgentSession + MCP 挂载常驻）；②macOS 上归档后的列表行 `archived` 显示 false。冒烟同步暴露脚本自身过时：rename/archive 仍发旧 `sessionId`（2309d8b 已改 path 寻址），且单帧 `waitType("session_list")` 会抢到上一次 RPC 的慢扫描刷新帧（6 连跑 3 败）。

**根因**：①`archive_session` 的驱逐调用 `evictPoolEntry(msg.sessionId, entry)`——该 RPC 改 path 寻址后 `msg.sessionId` 恒 undefined，`sessions.delete(undefined)` 删不掉任何键；此前能过是因为旧冒烟的归档请求本身打不到 handler（缺 path 直接 error），从未走到驱逐。②列表行的 `archived` 用 `archivedSessions.includes(s.path)` 原样字符串比较，而磁盘行走的是 base 的 realpath（macOS `/var` → `/private/var`），拼写不同即漏配。

**修复**：①驱逐改为按 path 匹配出的池键（`[...sessions.entries()].find(sessionEntryMatchesPath)`），不再读请求体里的 id 字段；②`buildSessionListPayload` 用归一化集合（复用 `norm()` 缓存）比较归档记录。

**验证**：`smoke:features` 6 连跑 6 绿（42 断言/次）；`bun run check` 十项全绿、`host:build` 通过、编译产物启动 READY。红绿对照：回退驱逐修复后「归档后 pool_sessions 不再持有该会话」稳定失败。

**教训**：①RPC 改寻址字段时，同 handler 内所有读旧字段的行都是隐患——`delete/evict` 类操作失败不报错，只会泄漏；②一切按路径对齐磁盘行的比较必须与分组用同一归一化函数，否则 symlink/大小写拼写差异表现为「功能时好时坏」；③冒烟里「等待类型 X」在 RPC 会自发推送同类型刷新帧的协议上必须取静默期最后一帧，否则断言的是旧快照。

### BUG-098: 18.12.5 真模型冒烟暴露两处时序回归——idle prompt 的 queued 校准帧被 MCP 状态帧插队，reload 撞上 autoTitle 的 isStreaming 尾巴

**日期**：2026-10-21

**现象**：换有效模型（minimax-code-cn/MiniMax-M3.1-Flash）跑真模型冒烟：①`queue-ghost-smoke` 稳定失败「prompt 后第一帧应为 queued 校准帧，实际 capabilities_mcp」（3/3）；②`smoke.ts` 间歇失败「收到 error: 会话尚未空闲（仍在生成）」（3 中 2 败）。

**根因**：①BUG-080 的 queued 校准帧在 `handlePrompt` 里排在「首轮 MCP 挂载等待」（`await Promise.race([entry.mcpMountInFlight, sleep(5000)])`）之后；18.12.5 的挂载时序让连接状态监听器在等待期间发出 `capabilities_mcp`，插在校准帧之前——幽灵行因此活过一帧 UI 已渲染的内容。②`smoke.ts` 的 `session_created` 分支无守卫，而 `reload_session` 重建池条目后会再广播一次 `session_created`：冒烟把重建帧当新会话、对同一会话再发一次 prompt → 新 turn 开始 → 下一次 reload 被 busy 门正确拒绝 → （重试后）又重建、又 prompt——乒乓直到重试耗尽或 120s 总闸。18.12.x 把自动起标题搬进 AgentSession 让 isStreaming 在终态 turn_end 后多挂一拍，是这链条能被踩中的时序前提。

**修复**：①`host/rpc/prompt.ts` 把「非 steer 且非流式 → 先发 queued 快照」挪到挂载等待之前（快照内容与等待无关，纯粹是帧序要求）；②`scripts/smoke.ts` 的 `session_created` 分支加首建守卫（`state.sessionId` 非空即跳过），另对 reload 的「尚未空闲」错误做有界重试（≤10 次 ×400ms），其余 error 仍立即失败。

**验证**：`queue-ghost-smoke` 3 连跑 3 绿（修复前 3 连败）；`smoke.ts` 守卫修复前 2/2 败（稳定复现「会话尚未空闲」乒乓），修复后 3 连跑 3 绿；`smoke:queue` 16 断言、`smoke:branch`、`smoke-approval`、`smoke-subagent(-reopen)`、`smoke-automations`、`smoke-plan-approve` 全绿；`bun run check` 全绿。

**教训**：①「必须在第 X 帧之前」的协议帧不能排在任何 `await` 之后——await 期间任何监听器都可能插队；②对「会再广播的帧类型」（如 reload 重建后的 session_created）必须有幂等守卫，否则测试自身变成负载发生器——每次乒乓都真开一个模型 turn，还叠加内存与 120s 超时假象；③冒烟把 A 事件当 B 状态充分条件（turn_end 即空闲）时，升级改变时序后先怀疑这个映射，别急着改产品代码。

### BUG-099: 模型设置页看不到已保存的自定义元数据——目录 id 与 models.yml 行 id 两套约定混用

**日期**：2026-10-21

**现象**：配置层 provider（models.yml 声明，如 `bulita`/`shiyi`/`local-proxy`）在模型设置页展开模型行的元数据编辑器后，「自定义元数据」开关是关的、输入框全空、模型行也没有「自定义元数据」标签——但 models.yml 里该模型的 `contextWindow`/`cost`/`thinking` 明明存在且底座 registry 已按其生效。若真去点保存，还会把 yml 行 id 写成 `provider/model`。

**根因**：同一份持久化数据存在两套 id 约定，且在读、写两条链路上交叉使用。模型目录（host `modelCatalog()`）的 id 是 `provider/model`；models.yml 行 id 是裸 id。host 的 `provider_model_meta` 快照按裸 id 键入（`rows[row.id]`），UI 却用目录 id 查表（`meta.rows[m.id]`）→ 永远 miss，saved 恒为 null，开关因此恒关。写路径同样用目录 id 当行 id（`buildRow(m.id)`），保存后 yml 里会长出一行 id 带前缀的错行。附带两处：①`provider_model_saved` 回显只带 name/contextWindow/maxTokens/cost 四个字段，bare 判定也只看这四个 → 只改 reasoning/thinking 的行会被当成「裸行」，已保存的能力字段下次打开编辑器又退回「继承」；②host `save_provider_model` 整行替换 yml 行，编辑器不暴露的手写键（`compat`/`tokenizer`）被一并删除。

**修复**：①`ui-src/components/settings/pages/ModelPage.tsx` 用裸 id 查快照并把裸 id 传给 `ModelMetaEditor`（保存负载随之用裸 id）；②`ui-src/store/wsHandlers/settings.ts` 把保存回显归一化成与 `provider_model_meta` 同形的 8 字段快照，bare 判定随之覆盖全部字段；③`host/rpc/provider-wizard.ts` 的 `save_provider_model` 改为字段级合并——`MODEL_META_KEYS` 白名单内的键按编辑器语义覆盖或删除（裸行=全继承），白名单外的手写键（compat/tokenizer 等）保留；④`host/wire/frames-models.ts` 补齐 `ProviderModelSavedFrame.model` 类型（此前窄类型把能力字段挡在类型外）。

**验证**：新增 `scripts/smoke-model-meta-editor.tsx`（UI：标签/开关/预填/保存 id/保存回显）与 `scripts/smoke-provider-model-save.ts`（host：手工 compat/tokenizer 不丢、裸行清元数据），红绿对照：分别回退 UI 查表键与 host 合并逻辑后两条冒烟分别稳定失败；`bun run check` 十项全绿；`smoke:provider-order-ui` 通过。

**教训**：①同一份持久化数据的键必须在读、写两条链路上同形——一边用 `provider/model`、另一边用裸 id 时，「查不到」和「写坏」会同时发生，且只读不写时完全静默；②只暴露部分字段的编辑器不能整行替换持久化行——未暴露的键（compat/tokenizer）会被静默删除；③回显快照的字段集必须与读取快照一致，否则「保存成功」之后下一次打开又变回继承态。


### BUG-100: 双端（桌面 / 远程）不同步——「工作中 Ns」只从本端打开时刻起算、对端自动标题不刷新、状态帧只回请求方

**日期**：2026-10-22

**现象**：桌面端开始的会话，桌面显示「工作中 64 分 48 秒」，远程打开会话后从「工作中 0 秒」重新起算；反向（远程开始、桌面点进去）同样。另外，一端跑完自动生成标题后，另一端侧栏行一直保留旧标题（需重启或重新拉列表才更新）。同类（审计中一并确认）：③一端改模型/推理档位，另一端输入框徽章仍是旧值；④一端翻屏幕控制开关（含 `/computer`），另一端图标不亮；⑤桌面改任一项设置，远程的行为开关（`remote.mobileStatsBar`、`uiConfig` 的 locale/主题/动效、`tui.*`）停在连接那一刻；⑥改权限模式，另一端药丸不刷新。

**根因**：两条链路都缺「宿主权威」这一环。①`turnStartAt` 是纯前端状态：本端发送时 `startLocalRun` 写 `Date.now()`，对端只能在收到 `turn_start` 时补写，而中途打开进行中的会话（长时间工具调用期间没有任何帧）既没有 `turn_start` 也没有时间种子——`session_created` 的 `busy` 只够点亮转圈。宿主其实一直持有运行窗口起点 `PoolEntry.activeStartedAt`（agent_start 打开、终态 agent_end 关闭），却没随帧下发。②自动标题在回合结束后异步生成（18.12.x 跑在 AgentSession 内），而 `session_title_changed` 只走 `entryBus`（该会话已 attach 的 socket）：对端在 `session_finished` 时刷过一次列表，标题此刻还没生成，之后又没有任何推送，于是永久落后。③~⑥是同一个形态的复发：`session_model`/`session_thinking`/`cycle_model`（`host/rpc/models.ts`）、`computer_mode`（`host/computer-mode.ts` 的所有调用点）、`settings`（`host/rpc/settings.ts` 的 24 处写入回执）全部 `ws.send(...)` 只回请求方——而远程的 `set_model`/`set_thinking`/`set_computer_mode`/`set_plan_mode` 并不在 `REMOTE_WRITE_DENYLIST` 里，所以「一端改、另一端不变」双向可达；设置写被 denylist 挡住，于是方向固定为桌面→远程，远程那份 `hostSettings` 从连接到断开都不再更新（它连设置入口都没有，只能被动等）。`plan_mode` 用 `entryBus`、`remote_regenerate_key` 用 `eachUiWs` —— 说明这是漏改而非设计。

**修复**：①`host/wire/frames-session.ts` 的 `SessionCreatedFrame` 新增 `busySince`，`buildSessionCreatedFrame` 用 `entry.activeStartedAt` 填值（仅 `isStreaming` 时）；UI 的 `session_created` 分支把 `turnStartAt` 种子改为 `live?.registeredAt ?? msg.busySince ?? null`（automation 槽位同源）。②`session_title_changed` 增加 `path` 字段（磁盘行 id 与池 UUID 永不相等，未 attach 的通道只能按路径对齐行），宿主改走 `eachUiWs` 广播到全部连接；UI 的 `session_title_changed` 用 `msg.path ?? pathOfSessionId(...)` 匹配磁盘行。③`host/state.ts` 新增 `sendSessionState(ws, entry, data)`（请求方 + 其余 attached socket，去重——`cycle_model` 的失败回执会 toast，重发即双 toast），`session_model`/`session_thinking`/`cycle_model`、`prompt.ts` 的 slash `notifyConfigChanged`、`pushComputerMode` 共 6 处改用它；④设置落盘统一走 `host/frames.ts` 的 `pushSettings()`（`eachUiWs` 广播，`get_settings` 仍是只回问者，`set_desktop_env` 的 `restartHint` 只回本地端），`host/rpc/remote.ts` 两处手写广播一并收敛；`approval_mode` 同样广播。

**验证**：临时探针（真宿主 + 本机/远程双通道，模型 `local-proxy/tiny`，prompt 触发 `sleep 12`）——远程在运行中 `load_session` 拿到的 `busy=true`、`busySince` 与发送时刻同窗且早于载入时刻 3.5s；另一端从未 attach 的新会话被改名后收到带 `path` 的 `session_title_changed`；另一次探针逐条确认 `set_model`/`set_thinking`/`set_computer_mode`/`set_approval_mode`/`set_branch_titles` 在另一端落地，且 settings 广播无回环放大（本机窗口内 1 帧）。常驻回归：`scripts/smoke-dual-channel.ts` 新增两条（`session_thinking` 与 `reload_settings` 后的 `settings` 到达远端），红绿对照——把 `sendSessionState`/`pushSettings` 分别退回 `ws.send` 后，对应断言各稳定失败一次，恢复后 13 断言全绿。`bun run check` 十项全绿、`bun run ui:typecheck`、`bun run host:build` 通过。

**教训**：①凡「相对时间」展示，起点必须由状态的所有者（宿主）随快照下发，不能由客户端在它能看见的第一帧上就地取 `Date.now()`——客户端看见的第一帧与真实起点无关，且长时间静默的进行中会话根本不会给这一帧；②事件型推送（标题、状态）默认只能覆盖「已订阅者」，而侧栏列表是**未订阅**通道唯一的信息面——这类帧要么广播，要么带上能在列表里定位行的键；③新写 RPC 时先问一句「这帧另一端渲染吗」：只要答案是是，`ws.send` 就是错的（本类已在 model/thinking/computer/settings/approval 五处复发）；④已把判据机器化：`scripts/frame-fanout.json` 登记 11 个共享帧，`scripts/check-frame-fanout.mjs`（进 `bun run check`）禁止其裸 `ws.send`，并对未进双通道冒烟的帧打告警——写这个门禁时它立刻又抓出一处同类漏网（`plan-approve.ts` 的 `dispatchApprovedTurn` 用单 socket 推 `session_model`，计划批准后另一端徽章不变），规则落为 RULE-013/014。

### BUG-101: 分支标题模式下底座自动命名不落 journal——切分支后该分支标题丢失、被兄弟分支标题顶替

**日期**：2026-10-22

**现象**：`sessionTitles.branchTitles` 开启时，会话首条自动标题（底座在首条 user message 后异步生成）只存在于 header：会话文件里只有 `title_change`，没有对应的 `branchTitle` 条目。此后一旦导航到另一分支再切回，`readBranchTitle` 读到 null，mirror 逻辑不动 header，于是该分支显示的是兄弟分支的标题，直到下一次刷新把它覆盖。

**根因**：`branchTitle` 条目只在桌面自己的三条写入路径产生（每回合刷新、`rename_session`、automation 槽位）。底座 `AgentSession.#startAutoTitle` 直接调 `SessionManager.setSessionName(title, "auto")`，plan 审批标题、BTW 标题同样直写 header——这些都不经过桌面，journal 里没有任何记录。而 `session-titles.ts` 顶部已声明「journal 是显示的 SSOT」，缺口即在此。

**修复**：①`host/session-titles.ts` 新增 `syncBranchTitle(manager)`：`branchTitles` 开启时，若当前分支最后一条 `branchTitle` 的 title 与 header 标题不同，就按 `manager.titleSource` 补记一条（`user`→user，其余→auto）；②`host/session-entry-core.ts` 的 `onSessionNameChanged` 监听里调用它（标题每次变化都会被监听捕获，包含底座、扩展、其他通道的写入），随后重置 `pollKnownSize` 让轮询重扫自己的写；③`host/rpc/session.ts` 的池内重命名删掉重复的 `appendBranchTitle`（监听已补记；未打开的会话文件没有监听，该分支保留显式写入）。

判据里最关键的一条：**title 相同即跳过**，不看 source。桌面刷新是「先 journal auto、再把 header 标 user」的一对写，若按 source 判重就会把刷新标题升级成「用户手写」，`hasOwnUserTitle` 从此冻结所有后续刷新。

**验证**：`scripts/session-titles.test.ts` 新增 4 条（开关关闭不写、底座 auto 标题补记为 auto、底座改名补记为 user、已 journal 的刷新对不被升级），逐条回退判据即失败；一次性脚本用真实 `SessionManager` 复现缺口（header-only）→ 补记落盘 → 二次调用不重复 → 刷新对仍为 auto → 用户改名落 user，跑完删除；`bun run check` 十项全绿（会话生命周期域 2194/2200）。

**教训**：①「某个字段是 SSOT」这类声明必须在**所有**写入该字段的入口兑现——底座直接写 header 的路径（自动标题、/rename、plan 审批）不经过桌面，就得在变更监听这一个汇流点补齐，而不是逐个调用点补；②身份字段（这里指 `source`）同时承担「真实作者」与「解锁标记」两种语义时，判重必须只依赖业务值，否则自己的配对写会被自己误判成用户意图。

### BUG-102: 重载会话后处理过程「折叠被切断」——journal 中途的 provider 失败条目提前关闭 run，其后同回合的过程行全部平铺

**日期**：2026-10-22

**现象**：一个会话在宿主内存池里跑完时，回合的处理过程（思考 / 工具行）正常折成一个可展开的 process 组；把这个会话移出内存池再重新载入后，同一回合在失败点之后的过程行全部散在顶层，折叠组只覆盖失败之前的部分——用户描述为「折叠被切断」。

**根因**：`host/translate-history.ts` 的磁盘重放把 provider 失败条目（`stopReason: "error"` 的 assistant）当成回合边界：`finalizeRun()` 关闭当前 run 并把错误行推到顶层，`run` 变 `null`，于是该回合**后续**的 assistant / toolResult 行走 `sink = out` 平铺。真实会话（`01a15f14`）里那条 socket 失败条目之后，同一回合还有 1184 条过程行，全部如此。运行时不会出现这种切分：`ui-src/store/run-seal.ts` 只在回合结束时统一收尾，过程始终是一个组。

**修复**：①错误条目不再关闭 run——`run` 存在时按普通行塞进 `run.items`（无 turn 开头时仍推顶层），随组折叠，和 tool 事件一样；②两条路径的「回合向外结果」扫描改为跳过 `advisor` 与 `error` 行，尾部失败时最终回答仍露出组外（不被错误行挡住）；③`ui-src/store/run-seal.ts` 同步去掉尾部 error 剥离，运行时与重载一致。**语义变更（用户决策）**：原实现「失败原因必须顶层可见」被推翻——错误是回合内的一个事件，不折进组会让重载后的历史在每条错误处断层，也让统计/回答后面堆一串错误行。

**验证**：新增 `scripts/translate-history-run-error.test.ts`（中途失败 → 1 个组、组内 `thinking/error/thinking`；尾部失败 → 组内 `thinking/error` 且最终回答露在组外；无 turn 开头的错误仍是顶层行），3 条全绿；回退判据（失败时 `finalizeRun()`）即第一条用例失败。真实 journal 冒烟：`entriesToTranscript` 后顶层 thinking/tool/error = 0、loop 组 2 个（40 / 1234 项，第二组内含 481 thinking + 748 tool + 1 error）；相邻 `translate-history-branch-title` / `advisor-row` / `translate-diff` / `agent-process-style` / `backfill-entryids` 全绿，`bun run ui:typecheck` 与注释语言 / 编码 / 架构门禁通过。

**教训**：同一份 journal 的两条渲染路径（实时 `run-seal.ts` 与重载 `translate-history.ts`）必须对同一序列产出同样的分组；只要一条把「异常条目」当边界、另一条当普通行，"运行正常、重载断开"这类只在重载后出现的差异就会反复出现。异常事件在分组语义上是普通事件（折进组），只在「找出回合向外结果」时被跳过。

### BUG-103: 点「新建任务」右栏自动展开并冒出文件 tab——welcome 伪槽按会话规则继承了上一个会话的面板布局，还被 LRU 淘汰后反复重建

**日期**：2026-10-22

**现象**：在右栏开着文件页（或其他标签）的会话里点「新建任务」（或 ⌘N），欢迎页右栏自动展开并出现一个文件标签，正文是空的文件页。即便用户早已把右栏收起，之后每次新建任务仍会展开；重启也不一定消失。

**根因**：`ui-src/store/right.ts` 的 `restoreRightSlot(null)` 在 welcome 伪槽不存在时，套用了会话的继承规则——`tabs = st.rightTabs`、`collapsed = st.rightCollapsed`，把上一个会话的面板布局整套复制进 welcome 槽，并写进 localStorage。会话之间继承布局是刻意设计（切换/新建会话的视觉连续性），但欢迎页没有任何会话可承接，复制过去的文件标签只会渲染一个没有文件数据的空页。无槽场景并非只在首启出现：`RIGHT_SLOT_MAX = 32` 的 LRU 会把最旧的 welcome 行淘汰（实测连续 `activateSession` 34 次后该行即消失），于是「首次创建」分支在运行中反复触发，每一次都把当时会话的布局污染进 welcome 槽并存盘，此后「展开 + 文件标签」被永久记住。启动路径 `main.tsx` 虽然强制 `rightCollapsed: true`，但标签列表照样按持久化行恢复。

**修复**：①`restoreRightSlot` 的创建分支按 key 分流：welcome 槽落干净态（无 tab / 无 active / 无 recentClosed / `collapsed: true`），会话槽继承逻辑一字未改；②welcome 行不进 localStorage——`loadRightSlots` 跳过、`persistRightSlots` 过滤，历史污染行因此自动失效（不需要单独迁移）。启动时本就会强制收起面板，运行期内的欢迎页面板记忆仍照旧通过内存槽保存与恢复。

**验证**：新增 `scripts/right-welcome-slot.test.ts` 三条（legacy 污染行被忽略、会话槽继承契约不变、welcome 槽不落盘），3 通过；把 `right.ts` 回退到 HEAD 后 2 条失败。真实 Chromium 加载构建产物（`?preview=1`）复现并确认修复：用 `activateSession` 把槽表顶过 LRU 上限挤出 welcome 行，令投影处于 `rightTabs=['file'] / rightCollapsed=false`，再触发新建任务——修复前 `rightCollapsed=false`、`rightTabs=['file']` 且页面渲染出 Files 标签，修复后 `rightCollapsed=true`、`rightTabs=[]`、无标签；会话→会话仍继承 `['file']`（契约未变）。

**教训**：①「伪会话槽」（欢迎页 / 新任务页）不能套用会话槽的继承规则——布局连续性是**会话与会话之间**的契约，没有会话的一页不应该承接别人的会话级内容；②分流的判据要落在被继承字段的**语义**上（会话级 vs 页面级），而不是靠「先把详情字段清空、标签留着」这种半继承；③LRU 淘汰会让「首次创建」分支在运行期反复触发，凡是「首次创建时从当前状态派生」的逻辑都必须对**每一次**触发都成立，不能假设整个进程只跑一次。

### BUG-104: 等后台命令期间发的消息在发送端页面上消失——bg job 让 UI streaming 长期滞留 true，host-idle 直通消费既无 steer_consumed 也无回声（BUG-080 气泡侧残留转正）

**日期**：2026-10-22

**现象**：会话 `01a162f4` 里 agent 把长跑测试命令后台化为 bg job 后，用户近一小时后普通回车发「测试跑了多少了」——agent 收到并正常回复（JSONL 345 行起），但发送端页面上这条消息从未出现，队列卡片里也没有。

**根因**：BUG-080 的同根因另一半。底座对「async delivery 将恢复会话」的 run 发 `agent_end isTerminal:false`（bg job 即 `awaitingAsyncWork`），host `translate.ts` 对它返回 null——**turn_end(runEnd) 永不发出**，UI `s.streaming` 在整个后台命令运行期滞留 true；而 SDK `isStreaming` 在事件到达订阅前已同步落为 false（`state.ts` 注释）。用户此时普通回车：UI `send.ts` streaming 分支只 `s.queued.push`（**无气泡**），host `handlePrompt` 判 idle——BUG-080 修复推空 queued 快照（清掉队列行，气泡的唯一在屏表示也没了），底座 `prompt()` 直通开新 turn：不入队、无 dequeue、**无 `steer_consumed`**；`user_message` 回声又排除发送者（当时注释「its frontend has no dedup」）。气泡在发送端 UI 永无落地路径。BUG-080 当年只修了幽灵队列行；bg job 把原一帧宽的 race 窗口拉长到小时级，必现。

**修复**（host 一处 + UI 一处）：①`rpc/prompt.ts` `handlePrompt` 把 idle 直通判定记为 `degenerateIdle`，`user_message` 回声在该场景下**也发给发送者**；②`store/session.ts` `applyEvent` 的 `user_message` 分支加去重——末尾同文本无 `entryId` 的 user 行就是发送者的乐观气泡，命中即跳过，正常路径（`dispatchPrompt` 已画气泡）不会双泡。跨通道回声原行为不变。

**验证**：`scripts/steer-tail-replay.test.ts` 新增两条：退化场景（queued 分支无气泡 → echo 落地恰好一个）与正常路径（乐观气泡 + 冗余 echo 不双泡）；移除去重后第二条转红。单文件 5 测试全绿，`session-attach-detach` 同跑无回归；`ui:typecheck`、`host:build`、`check` 可跑项全绿（架构域预算超限为工作区既有改动，与本条无关）。

**教训**：①「UI 的 streaming 是 host 的滞后视图」（BUG-080 教训①）不只影响队列行——**一切以 streaming 为发送分支依据的乐观状态**（气泡、队列行）都需要在接收侧第一个权威帧里有落地或回撤路径；②`isTerminal:false` 把「一帧窗口」拉成「整个后台任务运行期」：凡是把底座事件映射成 UI 状态机的翻译层，事件**缺席**（返回 null）本身就是状态，滞留位要有人负责清；③回声排除发送者的前提是「发送者一定画过自己的气泡」——发送分支一多（steer/queued/direct），这个前提就成了跨端契约，靠 dedup 比靠排除更稳。

### BUG-105: 流式期间发的斜杠命令被本地消费后仍留在待发送队列——UI 乐观入队，消费型命令没有校准帧可清

**日期**：2026-10-23

**现象**：会话正在跑（截图里「工作中 4 分 08 秒」）时发 `/advisor on`：命令当场被底座消费，消息流里出现「/advisor on → Advisor enabled.」命令卡，但输入框上方的待发送队列（QueueCard）里还挂着同一条 `/advisor on`，带排序/编辑/删除按钮，一直不消失，直到本轮结束才被 turn_end 的校准帧带走。

**根因**：三处契约错位叠加。①`ui-src/components/composer/send.ts` 的 streaming 分支对**所有**输入无条件乐观入队（`s.queued.push`）——它在本地分不出「会被 host 消费的命令」和「会真的排队的 prompt」；②`host/rpc/prompt.ts` `dispatchSlashInput` 消费掉命令后 `handlePrompt` 直接 return，既不入底座队列、也不调 `sendQueued`，而实时 `queued` 帧唯一的来源是底座 `onQueueChange`（`host/queue.ts`），消费型命令根本触发不了它；③`command_result(consumed)` 只回撤了用户气泡（`ui-src/store/wsHandlers/stream.ts`），`s.queued`/`s.steering` 一行没碰。于是队列行在整轮运行期内没有任何清除路径。idle 时发同一条命令不会复现——`degenerateIdle` 分支本来就会推一次空校准帧（BUG-080）。

**修复**：`handlePrompt` 的 `dispatched === null`（命令被本地消费）分支补一次 `sendQueued(entryBus(entry), sessionId, entry)`，用双端权威队列视图覆盖客户端的乐观行；与 idle 直通分支同一套校准手段，两类消费路径（builtin / removed / `/goal` / `/computer` 关闭态…）一次覆盖。

**验证**：新增 `scripts/slash-queue-smoke.ts`（`bun run smoke:slash-queue`，需 `OMP_DESKTOP_MODEL=<可用模型>`）。首轮让模型跑 `sleep 25` 撑住流式窗口，等队列基线行稳定（1.2s 静默，避开 prompt handler 自己的入队后校准帧）后发 `/advisor on`，断言随后必到一帧 `queued` 且 `followUp` 恰为基线行、`steering` 为空；另有两条守卫：命令文本永不进队列视图、turn_end 若先于校准帧到达即判红。无修复时该冒烟在 turn_end 处红（校准帧整轮没来），恢复修复后 2 步全绿；`bun run host:build` 通过。`deepseek/deepseek-flash` 的 key 已失效，本轮用 `shiyi/deepseek-v4.1-flash` 跑。

**教训**：乐观状态必须配一条与之对称的「权威回撤」帧路径——`send.ts` 的入队分支和 host 的队列帧之间只靠 `onQueueChange` 连接，凡是绕过底座队列的输入路径（本地消费命令、idle 直通、扩展消费）都得自己补校准帧。冒烟要证明的是「流式窗口内」的行为：会话 idle 时的命令会被退化分支免费校准，因此必须有「turn_end 先于断言即失败」的守卫，否则测试会在修复缺失时假绿。

### BUG-106: kimi provider 下 `/computer on` 开的 computer use 点图标关不掉——按钮只卸 kimi-cu，不清底座 overlay

**现象**：设置页 computer provider 为 kimi 时，用 `/computer on`（底座斜杠命令）开启 computer use 后，点击输入框左下角的屏幕图标无反应，computer use 关不掉。default provider 下同链路正常。

**根因**：图标 RPC `set_computer_mode` 在 `host/computer-mode.ts` 按 provider 分支：kimi 分支的关闭只 `unmountServerForSession`（kimi-cu 挂载），而底座 `/computer on` 在**任何 provider 下**都写 per-session `computer.enabled` runtime overlay（激活 eval prelude）——这套状态 kimi 分支完全不碰。`pushComputerMode` 的亮态是 `overlay || mounted` 的 OR 组合，overlay 恒真 → 帧恒亮、prelude 恒 armed，点击等于没点。default 分支的关闭写同一 overlay 所以没事；用户 dev profile（omp-desktop-dev）恰好是 kimi，才表现为「点了没反应」。

**修复**（两步，最终形态为「命令接管」）：①`host/computer-mode.ts` `setComputerMode` 的关闭路径从 provider 分支提出，统一为无条件全关——`unmountServerForSession`（未挂载时安全 no-op）+ `writeValue(gate, false, "override")`，再推帧；亮态 OR 提为 `computerModeActive()` 单点。②`rpc/prompt.ts` `dispatchSlashInput` 把 `/computer` 整条命令拦截接管，重定向到 `setComputerMode`（与图标同一条路径）：on/off/toggle 按当前 provider 生效（kimi=挂/卸 kimi-cu，default=eval prelude overlay），status 输出亮态+供应商，底座自己的 handler（永远写 overlay）不再触达——两套状态从根源合一。原「gate 关则命令 inert」的 2.6 拦截并入：default-on 仍受 master gate 管（setComputerMode 内校验），kimi-on 与图标一致不受 gate 管。

**验证**：新增 `scripts/smoke-computer-toggle.ts`（真实宿主 + WS 全链）。default 轮：`/computer on` 帧亮 → 图标 RPC off 帧灭（`false,true` + 收尾 false）；kimi 轮：`/computer on` 后断言 **capabilities_mcp 实际挂载 kimi-cu connected**，图标 off 后断言卸载（kimi-cu 不再 connected）+ 帧灭。接管前 kimi 轮 `/computer on` 只写 overlay 不挂 kimi-cu（断言红），接管后全绿。`scripts/smoke-computer-provider.ts`（kimi 挂载/卸载/隔离链）全绿。

**教训**：一个按钮驱动两套状态机制（settings overlay / MCP 挂载）而显示态是 OR 组合时，「关」必须覆盖**全部**亮态来源——任何分支只关自己那一半，OR 就恒真。底座命令（`/computer`）不感知宿主的 provider 概念，永远写它那一套；宿主侧按钮分支必须假设「对方那套也可能被开过」。比逐分支兜底更根本的解法：让两个入口（命令、图标）都走宿主同一条 `setComputerMode`，底座 handler 不再触达——入口合一后两套状态不可能再分叉。

### BUG-107: agent 结论被 seal 折叠埋进 loop group——run 内 stop 终答只有最后一条可见

**现象**：agent 输出完整结论后又继续跑几轮（advisor 介入、async-result 唤醒、steer 应答等），run 结束时 UI 只显示最后一条 output。session 01a168ac 首轮：262 行 2964 字的完整报告被折叠，只剩 270 行 1048 字的勘误可见。本地 974 个 session 扫出 139 处同类（async-result 57、user/developer 注入 60、launch-completion 7、advisor 1）。

**根因**：两条 seal 路径（live `ui-src/store/run-seal.ts`、reload `host/translate-history.ts` finalizeRun）同一条规则——只把 run 末尾（跳过 advisor/error 行）的 assistant 文本提出为对外结论，其余全部折进 collapsed loop group。但 `stopReason=stop` 只结束 turn 不结束 run：run 内注入消息会再开新 turn，每个 stop 终答都是一次交付，旧规则把它们全埋了。结构性判据一直存在：stop 消息 = 该 turn 的终答（模型认为说完了）；toolUse 消息的 text = 过程叙述（如「扫完 CSS，现在实测渲染」）。

**修复**：`turnFinal` 标记 + 提出。①wire：TranscriptItem 加 `turnFinal?`，turn_end 帧加 `final?`（host/translate.ts 从 `ev.message.stopReason` 取）。②live：host `message_end` 对 stop 消息立即 flush draft 并打标（顺带修复 pooled transcript 里 advisor 行排到被评文本之前的顺序 bug）；UI `turn_end(runEnd:false)` 结算 draft 时按 `msg.final` 打标。③reload：translate-history 从 jsonl 的 `msg.stopReason` 打标。④两条 seal 改为单趟有序提出：所有 `turnFinal` assistant + 末尾 assistant（回退，覆盖 error/aborted 截断尾与无标记历史）。旧会话免迁移（stopReason 一直在盘上）。

**验证**：新增 `scripts/turn-final-lift.test.ts` 5 例（bug 形态复现 / 经典单轮不回归 / error 尾 / live seal 有序提出 / 无标记回退）全绿；真实 session 01a168ac jsonl 过 entriesToTranscript 冒烟：报告与勘误均顶层可见、turnFinal=true，159 项过程（含 advisor、叙述）仍折叠。translate.ts live 冒烟：stop 消息 flush 带标、turn_end 帧 final=true / toolUse false。

**教训**：「结论」的位置不能用位置学（末尾）猜，要用协议信号（stopReason）。turn 与 run 是两层生命周期：turn 边界 = 交付边界，run 边界 = 会话轮次；折叠策略必须对齐交付边界而非会话轮次。已知残余：DeepSeek DSML nudge、paused-turn 强制续跑等「模型说完了但 harness 强行续」的 stop 文本也会被提出（罕见，内容上通常也是有效输出）。

**补充（占优规则，session 01a1aaef 报障）**：stop 判据存在一类残余——模型把完整结论写在 toolUse 消息里（写完 1388 字根因报告，同一条消息里又追加自查 toolCall，之后只有 95 字确认尾巴），协议上无 turn 边界信号。本地量化（974 session）：stop 前最后一条 toolUse 文本「≥400 字且长于所有已提出文本」的 21 处中 20 处为 600+ 字真结论（抽查 5/5 是表格化报告/根因分析）；叙述 98% <300 字，≥400 字的 16 处叙述后面都跟着更长的正式报告（被占优条件拒绝）。修复：两条 seal 各加一步——kept 中最后一条未提出 assistant 若 ≥400 字且严格长于所有已提出文本长度，一并按流序提出。实测误提 0 处、修复 20/21。测试扩至 8 例。

### BUG-108: 会话滚动位置记忆被切换瞬间的自动滚动覆盖——回到会话先落在错误位置，之后不再回到底部

**现象**：在会话 A 滚动到底部 → 切到会话 B → 切回 A，先看到 A 的另一处位置再跳到「最新」；再次切走切回，就停在那处错误位置，不再回到底部。

**根因**：`onScroll` 把**所有**非程序化滚动事件都当成用户手势：既写 `savedScrollPos`，又给 follow latch 打时间戳。但切换后的头一两帧里 `#stream` 还在 settle（图片/高亮尺寸、每会话 dock/composer 挂载），浏览器会自行调整 `scrollTop` 并派发滚动事件——实测真机会话切换后 `scrollHeight` 从 22369 落到 22308、`scrollTop` 从 21702 被移到 21641（prog=false）。于是①会话位置被记成一个瞬时值（偏离底部超过 40px 后，下次恢复就按「中途位置」原样还原且永不重新贴底）；②follow latch 被误武装，切回后本应做的「贴到最新」被跳过。恢复目标还是基于 settle 前的高度算出来的，所以贴底总会差一截。

**修复**（`ui-src/components/main/chat/MessagePage.tsx`）：切换恢复时记下 `switching = {at, toLatest, sh}` 窗口（`SWITCH_SETTLE_MS` = 1s）；窗口内的滚动事件不算手势——不写位置、不武装 latch，若目标是「最新内容」且高度已变则按 settle 后的高度重新贴底（`latestScrollTop` 重算）。窗口由真实输入结束：document capture 的 `wheel`/`touchstart`/`pointerdown`/`keydown` 清空 `switching`，因此切换后立刻发生的滚动手势不会被吞掉。

**验证**：真机通道（`scripts/dev-browser.ts` + 真实会话，`#stream` 帧采样）：切回底部的会话连续 3 轮稳定落在 settle 后的最新位置（21641/21674），中途位置（12037）连续 3 轮原样还原；切换后无 B 的位置残留帧。预览通道（`?preview=1` + `__dbg.activateSession`）：贴底/中途位置各 3 轮稳定；流式追加 12 次保持贴底（6752/6785）；流式中滚轮上滑不被拉回；切换 settle 窗口内的滚轮上滑同样不被拉回。

**教训**：浏览器在布局 settle 时自己会改 `scrollTop` 并派发滚动事件——「有滚动事件」≠「用户滚动」。手势判定必须给出时间窗口（本例：切换恢复后到真实输入为止），否则自动调整会被当成用户意图写进持久状态，且顺手武装本用于保护手势的 latch，形成「记错位置 + 不再回底」的双重症状。

### BUG-109: 会话右键菜单开着时该会话流式状态翻转 → 整窗黑屏（React #310）——store hook 挂在 `||` 右操作数上

**现象**：会话行右键菜单打开期间该会话流式状态发生变化（turn 开始/结束），整窗口黑屏，控制台 `Minified React error #310`，栈顶渲染方为侧栏 `aside` 内的菜单组件。

**根因**（`ui-src/components/main/sidebar/SessCtxMenu.tsx`）：`const running = streaming || useAppStore((st) => st.busyPaths.has(entry.path))` 把第二次 store 订阅写在 `||` 右操作数——`streaming` 为真时该 hook 不执行，为假时才执行。菜单的 `streaming` 选择器订阅着 `openSessions`，翻转必然重渲染，hook 数从 N 变 N+1（或反之），React 抛 #310 并卸载整棵树（无 error boundary）。

**修复**：两个订阅都无条件调用，合并放到下一行：`const poolBusy = useAppStore(...)` / `const running = streaming || poolBusy`。同文件其余选择器是一行一个 store hook，语义不变。

**验证**：happy-dom + 源码直渲（临时脚本，已删）——挂载 `SessCtxMenu` 后把 `openSessions` 的 `streaming` 依次 true→false→true：改前行抛 `Rendered more hooks than during the previous render.`，改后无错误、菜单按钮正常渲染。`bun run ui:typecheck` 通过；`bun run ui:build` 通过；`bun run smoke:react` 19 项断言失败与改前逐一相同（存量，与本次无关）。

**教训**：`a || useHook(...)` / `a ? useHook() : x` 这类「短路里的 hook」是 #310 的经典入口，而 ESLint 的 rules-of-hooks 能拦——本项目 UI 无 lint 兜底时，只能靠扫描保护：凡是 store 选择器，一行一个，永远不进条件式。附带收获：黑屏栈里的组件名是压缩后的短名，靠 `aside` 这一层定位到侧栏子树比猜组件名可靠。

### BUG-110: 点「停止」后界面永远停在「工作中 N 分」——abort 回执被当成 turn 结束，卡死的 turn 永不发 turn_end

**现象**：一个会话的 turn 跑起来后点停止，弹出「已停止」toast，但对话区仍显示「工作中 47 分 45 秒 / 正在处理…」，左侧会话行持续转圈，停止按钮灰掉后再点没反应。切走再切回可以再点一次停止，仍只弹 toast、状态不变；关掉 tab 重开也一样。

**根因**（`host/rpc/session.ts` abort_session + `ui-src/store/wsHandlers/session.ts`）：host 在 `await entry.session.abort()` 返回的瞬间就回 `session_aborted{ok:true}`，而底座 `abort()` 返回只代表「取消等待」，不代表这一轮结束——turn 卡在一个不返回的 provider 请求上时，底座永远不会发出 agent_end，host 也就不会发 `turn_end(runEnd)`。而 UI 侧 `session_aborted` 的处理只有一句 toast，`streaming`/`workingText`/工具行 running/`pendingApprovals` 一个都不碰；这些状态唯一的权威清理点是 `turn_end` 分支（`ui-src/store/session.ts`）。于是 `streaming` 永久为 true：工作行一直计时、Composer 的 `stopPending` 因 `canAbort` 不翻转而永远不重置（`disabled={stopping && stopPending}`）、侧栏 `running = streaming || poolBusy` 一直转。宿主侧日志证据：`keepalive probe failed … HTTP 400` 之后 host 再无任何 turn 结束记录。

**修复**：`ui-src/store/session.ts` 新增 `settleAbortedRunLater(sessionId)`——收到 abort 回执后等 2s，若期间没有 `turn_end` 把 `streaming` 收掉，则自行收敛：draft 落成 assistant 行（不丢已产文字）、`streaming=false`、`workingText=null`、清 `pendingApprovals`、`clearRunningTools`。`session_aborted` 处理器调用它。刻意不动 `turnItemStart`（迟到的 `turn_end` 仍能正常 seal 整轮），也刻意不清 `busyPaths`（它来自宿主 `session.isStreaming`，是「这一轮其实还没结束」的诚实信号）。

**验证**：`scripts/abort-settle.test.ts`（3 例：无 turn_end 时收敛、turn_end 先到时不重复落行、会话已关闭时静默）全过；`bun run check` 全绿；`bun run ui:build` 通过；真机 `dev:browser` + 浏览器注入「丢弃 turn_end 帧」复现原 bug 形态——点停止后 1s 按钮 `disabled`、工作行仍在（原 bug），3.5s 时按钮恢复可用、工作行消失、transcript 正常收尾；不注入的对照组正常路径无回归。产物已同步到打包 app 的 `Resources/ui/dist`（备份 `dist.bak-20261027`）。

**教训**：任何「宿主回执」都不等于「状态机到达终态」——回执只证明请求被受理。去掉一个终态帧（这里是 `turn_end`）后，所有只认该帧的 UI 状态都变成泄漏位，且漏在「按钮自己锁死」这种无法自我恢复的地方。给终态帧加兜底时要选不可逆性最小的落点：能保留的（draft、turnItemStart）一律保留，让迟到的真帧继续按原路径工作。

### BUG-111: 已结束的子 agent 点进去内容停在最后一轮中途——复用池条目直推冻结的 `entry.transcript`，不读磁盘新增

**现象**：同一次并行派发的两个子 agent，一个已提交、一个失败。点进失败那个能看到主 agent 的 IRC 打断消息和子 agent 的最终报告；点进已完成那个只看到初始任务卡 + 一行「已工作 41 分 40 秒，总消耗 input 256.8K, output 262.5K, cache read 5.9M」，下面什么都没有，像被 RUN 打断。磁盘会话文件里 IRC 条目与 13,714 字符的最终报告都在，`entriesToTranscript` 对完整 entries 也能正常产出 4 个 item。

**根因**（`host/session-lifecycle.ts` 的 `handleLoadSession` 复用分支 + `host/session-entry-core.ts:83-89`）：池条目的 `entry.transcript` 只在有 UI socket 订阅时随事件增长，`detachEntryUi` 在最后一个 socket 离开时 `entry.unsubscribe()`；而子 agent 的会话文件同时被底座自己的 subagent 会话 append。于是「用户切走 → transcript 冻结 → 底座继续写盘 → 用户切回」时，复用分支直接 `pushSessionSnapshot(mode:"reuse")` 推送这份冻结快照，不读磁盘。冻结时刻 = 该子 agent 最后一次进入 transcript 的事件（07:38:23.750Z），截断到该时刻跑翻译器得到 loop 2500s / input 256,791 / output 262,479 / cacheRead 5,859,194，与界面数字逐位吻合。失败的另一个首次打开时池里没有它的条目，走 `rebuild` 分支全量读盘，所以完整。池条目要 30 分钟 idle 才被驱逐（`host/rpc/session.ts:295`）。

**修复**：`host/subagent-view.ts` 新增 `resyncSubagentTranscript(entry)`，复用分支在推送前调用——`isSubagent && !session.isStreaming` 时用 `SessionManager.open(path).getEntries()` 重读磁盘，尾部 entry id 与内存索引不一致就重建 `entry.transcript` 与 `entry.activeMs`，然后 `close()`。只对子会话生效：主会话的外部写入已有 `session_external_write` 提示条与手动 reload 路径，不为它加每次切换的文件读取。新依赖边已在 `scripts/check-host-boundaries.mjs` 登记并附理由。

**验证**：`scripts/subagent-resync.test.ts`（3 例：尾部前移时重读并拿到 IRC + 最终报告、尾部一致时不动、streaming 时不重读）全过；用真实冻结快照（该会话前 206 条）跑 `resyncSubagentTranscript`，输出 `user,loop,user,assistant`、IRC 存在、末条为审阅结论、`activeMs` 从 0 变为 2,698,220；`bun run check` 全绿（域预算 2187/2200）。

**教训**：长驻池条目的内存派生状态（transcript）是「最后一次有人在看」的快照，不是事实。凡是文件还有别的写者（底座的子会话、CLI），重新打开时必须与磁盘对齐，否则丢的不是某一条消息，而是「谁在什么时候改的」这条因果链——这里丢掉的恰好是主 agent 的中断指令和子 agent 的回答，让人误判成执行失败。

### BUG-112: 会话内定时任务不走普通用户消息——custom_message 历史回放漏接且无标准气泡

**现象**：绑定当前会话的定时任务能触发模型回答，但定时提示词没有普通用户气泡；重载会话后该提示词也不在历史中。

**根因**：`host/automations/scheduler.ts` 的会话投递使用 `promptCustomMessage(automation-delivery)`，底座将其持久化为顶层 `custom_message`，而不是普通 `message(role=user)`。实时翻译和历史翻译各自补了一套 custom 特判，但历史入口先过滤 `type !== "message"`，导致真正的磁盘记录被跳过；这套投递从入口就偏离了普通 prompt 契约。

**修复**：会话投递改为 `entry.session.prompt(a.prompt, { streamingBehavior: "followUp" })`，与普通输入一样写入用户消息并启动或排队一轮 agent run；宿主同步写入 `entry.transcript` 并广播带 automation 标记的 `user_message`。删除 custom delivery helper、类型常量及实时/历史翻译特判。

**验证**：`scripts/smoke-automations.ts` 新增真实 `runAutomationNow()` 入口回归，改前 6 失败 / 143 通过，改后 149 全通过；`bun run check` 与 `bun run host:build` 通过。真实宿主 + 模型冒烟完成初始 run 和定时 run，收到实时用户气泡，JSONL 中定时提示词为普通 `role=user`，`automation-delivery` custom 记录为 0。

**教训**：需求是“像普通用户消息一样触发一轮”时，必须复用普通 `prompt()` 入口，不能用 custom message 再在多个投影层模拟用户消息；入口语义不同，实时、持久化和历史回放迟早会分叉。

### BUG-113: 思考事件标签与其它标签错开——图标尺寸和 DOM 结构不统一

**现象**：消息流中的「思考」标签与读取、写入等事件标签没有严格左对齐，图标大小也不一致。

**根因**：`ThinkingRow` 使用 13px 图标并额外包一层 `.th-ic`，其它事件行直接使用 15px `Icon`。共享 `.act` 的 6px 间距因此从不同宽度的图标单元后开始排文字；真实浏览器实测思考文字 `x=459`、读取文字 `x=461`。

**修复**：思考行改为与其它事件相同的直接 `Icon` 子节点和 15px 尺寸，保留 `th-ic` 颜色类。

**验证**：真实 `dev:browser` 会话中，修复后思考/读取行图标均为 `x=440、15px`，文字均为 `x=461`；`smoke-think-follow.tsx`、`bun run ui:typecheck`、`bun run ui:build` 通过。

**教训**：同类事件行应复用相同的图标单元尺寸和直接子节点结构；仅对齐外层行容器不足以保证标签文字对齐。

### BUG-114: 定时会话能执行但打开报「会话不存在」——自动任务创建分支漏注册内存池

**现象**：定时任务触发后会话稍后出现在侧栏，磁盘已有独立会话 ID，但点击打开时正文插入 `Session not found: <运行时 ID>`。任务本身已经执行，不是调度失败或磁盘会话丢失。

**根因**：`spawnSession` 的自动任务分支为广播去重只调用 `attachEntryUi`，遗漏 `attachEntryCore`；而 `sessions.set(sessionId, entry)` 位于核心订阅末尾，因此 UI 已收到 `session_created`，池里却没有对应条目，后续 `get_entry_tree` 等 RPC 全部按运行时 ID 查池失败。磁盘会话 ID 与池 ID 不同是既有设计，不是错误来源。

**修复**：自动任务分支先调用 `attachEntryCore(sessionId, entry, eventBus)`，再给真实 UI socket 调用 `attachEntryUi`；保留广播 adapter 不入 UI 订阅集合的去重约束。新增 `scripts/smoke-automation-pool.ts`，通过真实 host 创建并立即运行任务，再对自动会话调用 `get_entry_tree`。

**验证**：定向回归改前稳定得到 `Session not found`、改后返回 `entry_tree`；`scripts/smoke-automations.ts` 149 项断言通过。真实 `dev:browser` 创建下一分钟触发的任务，调度器自动创建会话后点击可正常打开，无错误正文；测试任务与会话已清理。

**教训**：把一次会话订阅拆成 core 与 UI 两层后，每条创建路径都必须先完成 core 注册；只验证任务执行或 `session_created` 推送，覆盖不到「界面已知、内存池未知」的半初始化状态。

### BUG-115: macOS 全屏后侧栏收起/展开按钮仍停在红绿灯右侧——顶部横向留白未随全屏切换

**现象**：macOS 原生全屏后窗口红绿灯消失，但侧栏收起/展开按钮仍保留普通窗口的 94px 左侧偏移，没有贴到左边。

**根因**：`ui/css/global/tokens.css` 将 macOS 的 `--top-toggle-left` 固定为 94px，用于避开普通窗口红绿灯；前端没有同步原生全屏状态，因此全屏后仍沿用这段留白。

**修复**：`ui-src/main.tsx` 在 macOS 上通过 `getCurrentWindow().isFullscreen()` 初始化并用 `onResized` 同步 `html[data-fullscreen]`；全屏选择器将 `--top-toggle-left` 改为 14px，普通窗口保持 94px。同步补齐 `TauriWindow` 类型和浏览器窗口桩。

**验证**：真实 host 浏览器中，普通展开为 left=94/top=14，全屏展开与收起均为 left=14/top=14，退出全屏恢复 94px；收起状态聊天头 paddingLeft=40px。`bun run ui:typecheck`、`bun run ui:build`、`bun run check` 全绿。独立原生 Tauri 全屏配置启动成功，窗口边界实测为 2400×1350；系统未授予辅助控制与屏幕录制权限，未做原生切换和截图验证。

**教训**：为系统窗口控件预留的布局偏移必须跟随窗口模式，而不是按平台写死；全屏与最大化不是同一状态。

### BUG-116: 用户气泡左侧分支切换块错位——锚定包裹层且 fixed 纵坐标漏除 UI 缩放

**现象**：用户消息左侧的分支切换块没有与气泡垂直居中；界面缩放后偏移进一步放大。

**根因**：`BranchSwitcher` 用 `.bsw` 包裹层的矩形定位，而不是真实 `.user-bubble`；同时 fixed portal 的 `left` 已按 `effZoom()` 换算，`top` 却直接使用视口坐标，非 100% 缩放时两套坐标系混用。

**修复**：初版先改为读取真实气泡矩形并统一缩放坐标；随后按确认的布局方案删除 fixed portal，改为文档流内联分支行。用户消息的气泡外右下操作行依次放分支、编辑、复制，行高 20px、距气泡 4px，悬停或键盘聚焦显示；助手消息复用同一分支控件。粘性容器的实色背景止于原气泡下边界，主羽化从该边界完整覆盖 36px；编辑态也保留 20px 空操作行，避免容器缩短后固定羽化偏移截进气泡。操作行明确置于其上，背景直接分层绘制中间实色、左侧 12px 与下侧 8px 羽化及左下角过渡，图标本身保持不透明。

**验证**：真实 `dev:browser` 页面挂载生产组件：操作顺序、20px 行高、4px 间距及悬停/聚焦显隐正确；主羽化相对气泡下边界偏移小于 0.001px、高度 36px，滚动时图标透明度为 1；局部背景包含四层直接绘制区域且不再使用 mask，隔离主羽化后可见操作区遮挡及边缘过渡；编辑态空操作行高 20px，主羽化起点与气泡下边界均为 104.812px，截图无黑色截断；390px 视口无横向溢出，旧 portal 不再存在。`bun run check`、`bun run ui:build` 通过，impeccable detector 无问题。未跑自然分支的后端导航链路。

**教训**：portal 使用视口矩形定位时，锚点与所有坐标必须统一缩放换算。父容器的实色背景会遮住其内部渐变，羽化起点在容器内部时必须同步裁短实色背景；操作控件与羽化同区时必须明确层叠，局部背景与图标分别处理。

### BUG-117: macOS 顶部右侧图标比左侧低——三组头部各自对齐且终端按钮额外下移

**现象**：macOS 顶部左侧侧栏开关与右侧终端、右栏开关及右栏头部图标不在同一水平线上，右侧图标明显偏低。

**根因**：左侧开关固定为 `top:14px`，中心线为 27px；43px 主顶栏和 48px 右栏头部分别按自身高度居中，终端按钮还保留下移 2.5px 的旧补偿，右栏收起按钮也固定得更低。三组规则没有共享中心线。

**修复**：仅在 macOS 下将主顶栏图标上移 2px、右栏头部图标上移 4.5px；右栏收起按钮统一为 `top:14px`，终端按钮移除旧下移补偿并同步上移。头部高度和布局不变。

**验证**：真实 `dev:browser` 中，右栏展开与收起两种状态下，左侧、终端、右栏开关及右栏头部全部图标的 `centerY` 均为 27px；截图已目视。`bun run ui:build`、`bun run check` 通过，impeccable detector 无问题。

**教训**：跨容器的同一排窗口控制图标应按共享视口中心线验收，分别在各自身高的容器里居中会产生系统性错位。

### BUG-118: 编译版 webview 保留浏览器行为——拖入图片整页导航成图片、右键出 Reload/检查

**现象**：打包后的应用里，把图片/文件拖到窗口任意位置（输入框以外），整个窗口变成一个图片查看页，只能靠右键菜单的 Back 回去；同一菜单还带 Reload 与「检查元素」。

**根因**：`tauri.conf.json` 的 `dragDropEnabled: false` 是 Windows 上用 HTML5 拖放的必需品（wry 接管拖放会吞掉页面的 dragover/drop），代价是 WebKit/WebView2 恢复原生 drag-drop 处理——落点不在 Composer 内就没有任何 JS 取消默认行为，浏览器按「导航到该 file URL」处理。右键同理：WKWebView 的默认上下文菜单由 WebKit 自己生成，页面没阻止 contextmenu 就会弹出。release 二进制本身没有 devtools（`strings` 里 `setInspectable:` / `developerExtrasEnabled` 命中数为 0），所以不可能是 Tauri 侧开了检查器，能关掉这两个入口的只剩页面层。

**修复**：`ui-src/shell.ts` 的 `initShell` 注册三个全局守卫：`dragover`/`drop` 在 `dataTransfer.types` 含 `Files` 时 `preventDefault()`（Composer 内部的处理器先跑并已自行取消，不受影响）；`contextmenu` 在目标不在 `input, textarea, [contenteditable]` 内时 `preventDefault()`，文本框保留原生编辑菜单（粘贴/复制）。

**验证**：`bun run ui:build` 后在 happy-dom 里加载 `ui/dist/assets/app.js` 派发事件，`contextmenu(body)` / `dragover(Files)` / `drop(Files)` 三处 `defaultPrevented=true`，`contextmenu(textarea)` 为 `false`；`bun run check` 全绿。真实 WKWebView 的拖放落点与原生菜单需重新打包后手测。

**追加验证（2026-10-30，真实 WebKit）**：`scripts/smoke-webview-defaults.ts`（`bun run smoke:webview-defaults`）用 `Bun.serve` 伺服 `ui/dist` 并以 `?preview=1` 加载，再用 Playwright 的 **webkit** 引擎派发真实事件，7 项断言全绿：dragover(Files) / drop(Files) / contextmenu(body) 被取消；contextmenu(textarea) / contextmenu(contenteditable) 保留原生；dragover(text/plain) 不取消（页内拖放仍可用）；运行引擎自检为 WebKit。红绿判据：临时删掉 `shell.ts` 的 dragover/drop 守卫并重新 `ui:build`，`dragover(Files)` 与 `drop(Files)` 两项转红，恢复后全绿——说明冒烟确实落在守卫代码上而非空跑。仍缺的一层：wry 外壳是否把拖放交给 webview（`dragDropEnabled: false` 的实际效果）以及系统原生菜单只能打包后手测，冒烟只证明页面层守卫在真实 WebKit 引擎下生效。

**教训**：`dragDropEnabled: false` 不是「关掉拖放」，而是「把拖放还给 webview」——关掉它必须同时接管页面侧的默认导航；release 构建里 devtools 编译掉了也不等于右键没有入口，WebKit 的默认菜单来自系统层。

### BUG-119: ACP 把持久化图片引用按未知尺寸上限计价——8 张图虚增 96K，明细合计反超总量

**日期**：2026-10-28

**现象**：会话 `01a17de4-4702-71a5-9192-56ff97bd3a67` 的上下文卡片总量为 75.2K，但非消息区、压缩区与活跃区明细合计约 141.9K，仅活跃区就显示 119.7K（159.2%）。

**根因**：底座持久化图片时把字节外置为 `blob:sha256:` 引用；`createAcpRuntime` 的 `countImage` 却直接把该引用交给 `base64ImageSize`。引用无法解析出像素尺寸，ACP 因而对每张图都按未知尺寸上限计 12K。该会话对应区间 8 张图共虚计 96K；总量仍以 provider usage 为锚点，明细中的 ACP 双区则是本地重估，两套数字因此被显著拉开。

**修复**：`host/acp-assembly.ts` 通过底座 `BlobStore` + `resolveImageDataSync` 还原图片字节后再读取尺寸，并按图片引用缓存尺寸，避免每轮投影重复读盘。缺失或不可解析图片仍沿用底座未知尺寸估价，不伪造尺寸。

**验证**：`scripts/acp-projection-pairing.test.ts` 新增真实 `createAcpRuntime` + 真实 blob 引用回归：1×1 PNG 在修复前计 12000、修复后计 2，与 `Tokenizer.imageTokens({width:1,height:1})` 一致；同文件 7 项测试全绿。原会话 8 个真实图片引用复验从合计 96000 降为 4265，逐张结果与真实尺寸计数一致；`bun run host:build`、`bun run check` 全绿。

**教训**：持久层引用进入任何本地计数/渲染路径前，都必须先走底座解析入口；引用字符串能穿过类型系统，不代表它能替代原始字节。上下文卡混用 provider 锚定总量与本地估算分区时，分区估价异常会直接表现为百分比和合计失真。

### BUG-120: 后台任务期间发的消息气泡被折进折叠组永不显示——turnItemStart 滞留让下一次 seal 整段卷走气泡（BUG-104 气泡侧残留）

**日期**：2026-10-30

**现象**：会话 `01a18749-8de0-720b-93f7-c287f51b2655` 里 agent 派了后台 subagent，模型输出已经说完（15:25:13）而页面一直显示「工作中」；15:28:10 用户普通回车发「1: B; 2. 接受; 3. 没看懂」，agent 正常接住并回答（JSONL 有 `user` 条目与两条 assistant 答复），但发送端页面里这条用户气泡始终不出现——它本该出现的位置只剩一条细横线（被折叠的过程组），逐出内存池重新进入后气泡可见。

**根因**：BUG-104 的同根因第二半，滞留位从 `streaming` 扩到了折叠起点。①底座对「async delivery 将恢复会话」的 run 发 `agent_end isTerminal:false`，`host/translate.ts` 对它返回 null，`turn_end(runEnd)` 永不发出 → UI 的 `s.streaming` **和 `s.turnItemStart` 在整个后台任务期双双滞留**（只有 runEnd 清 `streaming`、置 `turnItemStart = null`）；②普通回车走 `composer/send.ts` 的 streaming 分支，只 `s.queued.push`（**无气泡**），host 侧此时已 idle → `degenerateIdle` 回声把气泡落到 `items` 末尾（BUG-080/104 的修复按预期生效）；③但 `startLocalRun` 只 push，不理会仍然指向上一段 run 起点的 `turnItemStart`，于是 15:28:55 那次 `turn_end(runEnd)` 的 `sealRunItems` 从那个滞留点整段 `splice`，把刚落地的气泡连同遗留过程一起塞进 `collapsed: true` 的 loop 组；`turnFinal` 提升只提出 assistant 文本，气泡留在组内 → 屏幕上只剩组长那条细横线。

**修复**（`ui-src/store/session.ts` `startLocalRun`）：落气泡前若 `turnItemStart != null`，先 `sealRunItems(s, null)` 把未闭合的遗留段封掉，push 之后再把新 run 起点设到气泡之后（`s.items.length`）。正常路径（上一轮已收到 runEnd，`turnItemStart == null`）完全不变；顺手让定时任务/自动化 `user_message` 回声的落点与 reload 路径一致（`translate-history` 遇到真实用户条目也是先 `finalizeRun`）。

**验证**：`scripts/steer-tail-replay.test.ts` 新增用例「queued bubble that lands mid-stale-run survives the next runEnd seal」，按真实帧序（排队 → 回声 → turn_start → delta → turn_end runEnd）复现，修复前红（气泡不在顶层、在 loop 组内），修复后单文件 6 项全绿；同域 store 测试 `abort-settle` / `midrun-attach-fold` / `run-seal-error` / `turn-final-lift` / `notify-error-tail` / `advisor-row` 逐个单 fork 全绿；`bun run ui:typecheck`、`bun run host:build`、`bun run check` 全绿（会话生命周期域 2191/2200）。未跑真机 Tauri 冒烟（需等一次真实 bg job 后台化的长跑窗口），本条的帧序视图由 store 级用例覆盖。

**教训**：①`streaming` 滞留 ⟺ `turnItemStart` 滞留——两者都只由 `turn_end(runEnd)` 成对清理，任何「UI 的 streaming 卡住」的缺陷都会连带把折叠起点也钉死，所以修 streaming 的滞留位时必须同时问「还有哪些跨 run 的游标是同一个事件清的」；②凡是「向 `items` 末尾追加新一段内容」的入口（用户气泡、自动化回声、消费落地），在 push 之前都要处理未闭合的 run 段，否则下一次 seal 会把新内容当旧过程折进去；问题的表象是「内容被折叠」，本质是「折叠范围用了最后一次已知的 turn_start 而不是已交付边界」。

### BUG-121: 后台任务窗口内界面长期「工作中」——streaming 只认 turn_end，bg job 的 isTerminal:false 让该帧永不发出，BUG-110 只补了 abort 一条路径

**日期**：2026-10-30

**现象**：会话 `01a18749-8de0-720b-93f7-c287f51b2655` 里模型输出早已说完（15:25:13 落盘），页面却一直显示「工作中」并在计时，直到 3 分钟后用户发消息才打破（右侧 agent roster 显示后台 subagent 仍在跑）。同一会话的 BUG-120 就是这个滞留窗口里踩出来的。

**根因**：`turn_end(runEnd)` 是 UI `s.streaming` 唯一的权威清理点（`ui-src/store/session.ts` turn_end 分支）。底座对「async delivery 将恢复会话」的 run 发 `agent_end isTerminal:false`，`host/translate.ts` 对该帧返回 null → 清理帧永不发出。BUG-110 修的是「点停止后卡死」，它给 `abort_session` 回执加了 2s 兜底（`settleAbortedRunLater`），**只覆盖 abort 一条路径**；bg job 窗口既没有回执也没有终态帧，于是 spinner、停止按钮、侧栏转圈、`SessionStatsBar` 本地外推计时全部按 streaming=true 走。BUG-104/120 教训里写的「一切以 streaming 为分支依据的乐观状态都要有落地/回撤路径」当时只处理了发送分支与折叠起点，滞留位本身没人负责。

**修复**（`ui-src/store/session.ts`）：把「收尾视图」抽成 `settleRunView`（draft 落成 assistant 行、清 workingText/pendingApprovals、停 running 工具行、保留 `turnItemStart` 让迟到 turn_end 仍能正常 seal），与 abort 兜底共用；新增 host 权威收敛——`landPoolSessions`（`pool_sessions` 帧落地）发现某槽 `streaming=true` 而宿主明确报 `busy=false` 时，排一个 1.5s 定时器（`IDLE_SETTLE_GRACE_MS`），到期时若该 path 仍不在 `busyPaths` 才收敛。滞回两层：①`applyEvent` 任何一帧都会 `cancelIdleSettle`（真在跑的会话持续有帧，静默者才会被收敛）；②到期再读一次 `busyPaths`，async delivery 恢复（busy=true 快照）会直接取消收敛。`busy` 取自宿主 `entry.session.isStreaming`（`handleRunLifecycleEvent` 在 agent_end 时重算并推送），是「没有活着的 agent 循环」的诚实信号，与 UI 的滞后视图不同源。

**验证**：新增 `scripts/pool-idle-settle.test.ts`（假定时器 4 例：滞留槽被收敛且 draft 不丢、live 帧取消收敛、busy 恢复不收敛、本来就 idle 的槽不产生幽灵行）。红绿判据：把 `landPoolSessions` 里的 `scheduleIdleSettle` 调用临时短路，第 1 例转红（streaming 仍 true），恢复后 4/4 绿。同域 store 测试（steer-tail-replay / subagent-error-row / abort-settle / midrun-attach-fold / run-seal-error / turn-final-lift / notify-error-tail / advisor-row / task-spawn-details / command-flash / right-welcome-slot / agent-process-style）逐个单 fork 全绿；`ui:typecheck`、`host:build`、`bun run check` 全绿。未跑真机 Tauri 冒烟（需一次真实 bg job 后台化的长跑窗口）。

**教训**：给终态帧补兜底时，兜底必须挂在**每个能让该帧缺席的原因**上，而不是挂在那次事故的入口（BUG-110 = abort 回执，本次 = bg job 无终态帧，将来还可能是丢帧/断线）。更稳的判据选择顺序：宿主已有的权威状态（`pool_sessions.busy`）> 请求回执 + 定时器 > 客户端猜。用权威状态时必须同时设计「它迟到/误报」的防护（本例：滞回 1.5s + 活跃帧取消 + 到期复读），否则会把真流式的 spinner 误清。

### BUG-122: 子代理失败只显示 failed 没有原因——`translateSubagentEvent` 缺 message_end 分支（BUG-034 已知遗留转正）

**日期**：2026-10-30

**现象**：Agent Hub / 右侧子代理详情里，失败的子代理只有 `✗ failed` 状态与耗时用量，看不到为什么失败；子代理自己的 transcript 文件里明明有 `stopReason:"error"` + `errorMessage`。冷加载（从磁盘回放）同样只有 failed，没有原因。

**根因**：BUG-034 把主聊天链路补齐后，自己把「子代理流同样没有 `message_end` 分支」记成已知遗留、未处理。`host/translate.ts` 的 `translateSubagentEvent` 只映射 `agent_start / message_update / tool_execution_start / tool_execution_end / agent_end`——失败消息的唯一载荷是 assistant 消息上的 `errorMessage` 字段，窄事件层把它整条丢掉；前端 `subagent_event` 也没有 error 通道，`SubagentState` 更没有承载失败原因的字段。回放侧（`aggregateSubagentHistory`）虽然已经能从 `stopReason === "error"` 推出 `status: failed`，却没有把 `errorMessage` 带出来。

**修复**：①`host/translate.ts` 子代理翻译补 `message_end` 分支，`errorTextOf(ev.message)` 命中才产 `{ kind: "error", text }`（无载荷不编造空行）；②`host/subagent-view.ts` 把 `readSubagentResult` 改成 `readSubagentOutcome`（一次读盘同时拿到最终报告与失败原因，共用 16K 截断），live lifecycle 帧带 `error`；`aggregateSubagentHistory` 同步收集最后一个 assistant 消息的 `errorMessage`，冷加载回放的 lifecycle 帧也带 `error`；③wire `SubagentLifecycleFrame` 加 `error?`，前端 `SubagentState` 加 `error?`（wake 重跑同一 id 时清空，与 `result` 同规则）；`subagent_event` 落地 `kind === "error"` → `sub.error`；④`HubDetail` 在 Result 下方新增「失败原因」区块，复用聊天区既有错误行样式 `.act err`（`✗ …`），文案 key `right.hubError`（zh/en 成对）。

**验证**：新增 `scripts/subagent-error-row.test.ts` 4 例：translate 的失败消息产 error 行 / 健康与无载荷消息不产行；真实临时 child jsonl（`parentSession` 回链 + mtime 回拨越过 live 窗口）过 `replaySubagentHistory`，断言 lifecycle 帧 `status=failed` 且 `error="rate limited (429)"`、`result` 未定义；frameHandlers 驱动的 store 落地（error 帧写入、终态 lifecycle 覆盖、started 重跑清空）。红绿判据：把回放帧的 `error: agg.error` 改为 `undefined` → 第 3 例转红；把前端 error 落地两行删掉 → 第 4 例转红；恢复后 4/4 绿。`ui:typecheck`、`host:build`、`bun run check` 全绿。

**教训**：「已知遗留」如果不带一条**会红的用例**，它在缺陷账本里就只是一句话——BUG-034 的遗留活了 20 天才被问到。另一个通用点：失败原因这类「只在某个字段里」的载荷，主链路与旁路（子代理、回放、冷加载）必须共用同一个提取函数（本例 `errorTextOf` / `readSubagentOutcome`），否则每加一条旁路就漏一次。

### BUG-123: 文件 tab 看不了图片——正文被导航挤到 39px，刷新后永久 Loading

**日期**：2026-10-30

**现象**：右侧栏停在默认宽度时，文件 tab 点开一张 PNG 只显示 39×39 的缩略图，用户读作「文件 tab 看不了图片」；同宽度下文本文件也只剩行号和半行代码。另外点「刷新文件树」后列表永远停在 `Loading…`。

**根因**：①`.fp-nav` 的宽度是写死的像素（拖拽值默认 260，面板默认 `--right-w: 320`），且 inner `minWidth: 160` 兜底，`.fp-main` 是 `flex: 1 1 0%`，于是正文被压到 39px；图片 `max-w-full` 的相对宽随父容器塌缩，看起来就是「图片很小/打不开」。②`refreshTree` 只清 `fileTreeDirs` / `fileTreePending`，不重新挂载树层；`FileTreeLevel` 的 effect 依赖只有 `dirPath`，缓存清了却不再发 `list_dir`，于是每层都卡在 loading。

**修复**：①图片视图不再渲染导航，预览铺满面板；标题栏的导航按钮在图片视图改为「临时展开」（peek），选下一个文件后自动复位，不写持久化的收起偏好。②`.fp-nav` 加 `max-width: 55%`，窄面板下导航不再压死正文（同时删掉与拖拽 clamp 重复的 inline `minWidth`）。③`FileTreeLevel` 的 effect 依赖加上 `entries`，缓存被清后自动重发。

**验证**：`dev:browser` + 真实 host + 无头 Chromium 实测：默认 320px 面板点 PNG → 导航收起、图片 304px 宽；点「展开文件导航」再点 SVG → 303.97px（原图 800），导航自动收起；刷新文件树 → 3 项立即重载；640px 面板下导航 260 / 正文 359。`bun run check` 全绿。未测真机 Tauri webview（同一套 DOM/CSS，风险低）。

**教训**：像素宽度 + `flex: 1 1 0%` 的组合会在窄容器里把内容压成「存在但不可用」，而图片的 `max-width: 100%` 会把这种塌缩放大成「功能坏了」的观感——布局类缺陷要先量实际矩形再定性。清缓存类刷新必须与「读取方会在什么条件下重发」成对设计，否则缓存清空等于把该子树钉死。

### BUG-124: 会话复制按钮只复制最后一段回复

**日期**：2026-10-30

**现象**：一轮里既有正文又有工具调用、最后还有一句收尾时，点助手气泡的复制按钮只得到收尾那句，前面的正文全部丢失。

**根因**：一轮回复会落成多个 assistant 条目（文本段、工具调用段、收尾段），渲染时合并为一个块；`TurnActs` 的复制用的是 `item.text`，而它只承载尾段。

**修复**：`items.tsx` 新增 `turnReplyText`，从落点往回收集所有 assistant 条目（跳过 junk 占位，steer 气泡不打断本轮），以空行连接后传给 `TurnActs` 复制；两处渲染点（常规尾部与 automation 尾部）都改用它。

**验证**：`ui:typecheck`、`bun run check` 全绿；复制路径为纯文本拼接，未单独写测试（无分支逻辑，输入取自既有 items 数组）。

**教训**：「渲染合并」与「数据分裂」并存时，任何取 `item.text` 的读者都要先问一句这是不是整轮文本——复制、导出、引用这类功能最容易踩，因为它们在视觉上看不出差别。

### BUG-125: 重开会话模型被静默换成默认模型

**日期**：2026-11-04

**现象**：会话 `01a1a005` 首条 `model_change` 是 `kimi-code/k3.1-pro`，重启桌面后打开它却以 `opencode-go/deepseek-v4.1-flash`（配置默认模型）运行，界面上看不出任何提示。

**根因**：启动 / 切 profile 时 `ModelRegistry` 只同步加载磁盘缓存（`models.db`），在线目录发现走 `refreshInBackground()`（实测约 4~5 秒）。`kimi-code/k3.1-pro` 是目录动态发现的模型，缓存行是旧版客户端写的（不含它），于是这个窗口内 `resolveSessionModelSelector()` 解析失败。底座对 discovery-backed provider 有重试（`refreshDiscoverableProviders`），但 `kimi-code` 不是 discovery provider；同时宿主为了审批门禁传了 `hasUI: true`，触发底座 `allowSessionModelFallback` 默认放行——恢复失败不报错，直接落到 settings 默认模型。已有会话不会补写 `model_change`，所以每次重启后重开都重复一次，且用户只能从输入框模型名发现。

**修复**：`host/models.ts` 新增 `awaitPersistedModelRefresh()`：用底座同一套候选（`getRestorableSessionModels` + `getLastModelChangeRole`）判断持久化模型是否可解析，不可解析时 `refreshInBackground()`（已在跑则幂等）并等待其落地，上限 15 秒。`createSessionCore` 在建会话前调用一次（新建会话直接返回，可解析的会话零等待）。`host/bootstrap.ts` 转出两个底座辅助函数。

**验证**：临时探针（复制该会话到 /tmp，空缓存 DB 模拟启动窗口，`hasUI:true` 与宿主一致）——不等待时 `createAgentSession` 得到 `opencode-go/deepseek-v4.1-flash`（复现），走 `awaitPersistedModelRefresh` 后得到 `kimi-code/k3.1-pro`（约 4 秒）。`bun run check` 全绿。

**教训**：`hasUI: true` 在底座是双关的——宿主为审批门禁打开它，代价是「会话模型恢复失败静默回落」也一并打开。凡是宿主为了某个 UI 能力打开底座开关，都要顺带查它还有哪些副作用分支；「静默回落 + 不写回 journal」这类组合会长期潜伏，因为界面上只有一个模型名不对。

**残留（2026-11-11 已补）**：上面修的是「启动窗口内目录未落地」，模型**确实下线/凭据失效**时仍走 `allowSessionModelFallback` 且界面零提示。现由 `awaitPersistedModelRefresh` 返回「刷新后仍不可解析的持久化模型」，`createSessionCore` 与 `session.model` 比对后经 `session_model` 帧的可选 `fallbackFrom`/`fallbackTo` 下发，`ModelFallbackNotice` 在消息区顶部显示可关闭警示条（同组合只提示一次，关闭后切走切回不再出现）；显式选模（branch/fork/btw/`OMP_DESKTOP_MODEL`）永不误报。

### BUG-126: 新会话发消息后立刻 Esc，会话变成死的（转圈、不可归档/逐出）

**日期**：2026-11-04

**现象**：新会话里发一条消息后马上按 Esc：主消息页停下（无输出、无「工作中」计时），左侧该会话行一直转圈，会话 tree 里没有这条 user message，右键归档与逐出都被 `running` 挡掉。之后再也无法取消——Esc 只对 `streaming` 的槽发 abort。

**根因**：`handlePrompt` 在 `await Promise.race([entry.mcpMountInFlight, Bun.sleep(5000)])`（首轮最久等 5s）与 `await dispatchSlashInput(...)` 之后，无条件调用 `entry.session.prompt()`。用户 Esc 时 `abort_session` 只作用于「此刻已存在于底座的那一轮」：abort 立刻返回并回执，UI 按 BUG-110 的 2s 兜底把 streaming 收敛为 false；随后这条 prompt 才 dispatch，开启一轮 UI 看不见的 turn。那一轮若卡在 setup/首个请求上，宿主的 `session.isStreaming`（`agent.isStreaming || #promptInFlightCount > 0`）恒真 → `pool_sessions.busy` 恒真 → 侧栏永转、`sessionBusy()` 让 archive/unload 全被拒；没有 `turn_start`，所以 UI 也不会重新点亮 streaming，用户没有可点的停止。

同一条链还有第二个缺口：底座在 turn setup 阶段被 abort 抢掉时会走 `setPromptDropped` 钩子（消息从未进入 agent 或会话文件），桌面宿主此前从未安装它，于是宿主 transcript 与 UI 气泡留下一条磁盘上不存在的消息——tree/fork 看到的会话与消息页不一致。

**修复**：①`PoolEntry.abortEpoch` 由 `abort_session` 同步自增，`handlePrompt` 在入口快照、在 dispatch 前比对，变了就丢弃这条 prompt（不 push transcript、不发 agent），改发 `prompt_dropped` 帧；②`session-entry-core.ts` 安装底座的 `setPromptDropped`，同样走 `pushPromptDropped`（`host/state.ts`：回撤尾部同文本且无 entryId 的 user 条目 + 广播帧）；③UI `prompt_dropped` 处理器撤回乐观气泡、收敛本地 streaming（`turnItemStart` 非空时不动）、把文本放回输入框并 toast。

**验证**：宿主探针（`smokeEnv()` 起真宿主，`create_session` → `prompt` → 立刻 `abort_session`）——修复前帧序为 `session_aborted` 之后仍出现 `turn_start`（与线上死会话同形），修复后为 `prompt_dropped`、无 `turn_start`、`pool_sessions.busy` 全程 0；abort 延迟 6s（turn 已开跑）路径不变，仍正常 `turn_end` 收尾、busy 归 0。UI 侧用真实 dev 宿主 + 注入 `prompt_dropped` 帧验证：气泡撤回、输入框回填「已取消，消息已放回输入框」、`streaming` 收敛。`scripts/prompt-dropped.test.ts`（3 例，短路处理器时第 1 例转红）；`bun run check` 全绿。

**教训**：`abort_session` 的语义是「停掉现有的一轮」，不是「作废用户刚发出的意图」——所有跨 await 的 RPC 都该问一句：await 期间用户可能改变主意，恢复执行时谁来判断这份意图还成立？并且当底座的丢弃钩子存在（`setPromptDropped`）时，宿主不接就等于把「用户取消」翻译成「消息静默消失」。

### BUG-127: 在 ACP 压缩前的节点分叉，上下文不回压缩前（摘要与滤块沿用压缩时状态）

**日期**：2026-11-09

**现象**：会话 01a1b24c 发生一次 ACP 压缩后，从树视图把分支点选回压缩之前的节点（navigate_tree / edit_resend 同文件移动 leaf）：模型上下文没有恢复成「压缩前的完整历史」，而是继续呈现压缩摘要 + 滤掉已压缩块，等于分叉会话凭空丢失一大段原文。

**根因**：ACP 双区状态（`zone` 摘要列表 + `compressed` 块集）只在会话创建时从 journal 重建一次，且两个来源都感知不了分支：①运行时 `navigateTree` 只移动底座 leaf，宿主的 `AcpRuntimeState` 原样保留，投影扩展继续把 `compressed` 里的块滤掉并在顶部渲染摘要——即使底座 view 已是 root→新leaf 的完整消息；②加载路径 `rebuildAcpState(getEntries())` 扫的是全文件（弃用分支的条目仍在），挂在被弃分支上的 acpSummary 会复活进 zone。正确语义：压缩锚点是否在**当前 root→leaf 路径**上。

**修复**：①`AcpRuntimeState.resyncToBranch(branch)`（acp-runtime.ts）：用活动分支重算 zone/compressed（目标分支含 base compaction entry 则按 §5.3 degrade）；`navigate_tree` 与 `edit_resend` 成功移动 leaf 后调用（rpc/session.ts，类型导入登记依赖边 `rpc/session.ts→acp-runtime.ts`）；②加载重建改 `rebuildAcpState(sessionManager.getBranch())`（session-lifecycle.ts，净零行改动——域预算顶格 2200）。

**验证**：`scripts/acp-branch-resync.test.ts`（2 例：全量 rebuild 含摘要在路径上时成立 / 回退路径 rebuild 丢弃摘要；投影级 m1 原文恢复、旧摘要消失——修复前第一断言转红复现）；`smoke-acp-persist.ts`、`smoke-acp-tool.ts` 全过（rebuild parity 含真实 SessionManager）；`bun run check` 全绿；宿主 `host:build` 通过。

**回补（2026-11-09，编辑重发报错 `acpRuntime?.resyncToBranch is not a function`）**：上述修复的调用点（`rpc/session.ts` 两处，`as AcpRuntimeState` 的类型断言）落了，但 `AcpRuntimeState.resyncToBranch` 的方法体没落——`?.` 只挡 null 不挡缺失方法，运行时直接 TypeError；单测当时只手工重演 zone/compressed 赋值、没调方法，所以没抓到。回补：方法真正实现在 `host/acp-runtime.ts`（`rebuildAcpState(entries)` → 覆盖 zone / 清空并重填 compressed / 含 base compaction 则 degrade）；`session-lifecycle.ts` 与 `smoke-acp-forced.ts` 的两份内联重建改为调用该方法（单一实现）；单测第二例改为 `state.resyncToBranch([m1, m2])`，API 缺失即转红。

**教训**：journal 是树不是列表——任何「扫描 journal 推导会话状态」的代码都要先问 active leaf 在哪（`getEntries()` 跨分支，`getBranch()` 才是 LLM 上下文的真实来源）；leaf 会移动的会话里，会话级缓存状态必须在每次 leaf 移动点重算，否则旧分支的状态会泄漏到新分支。另一条：调用方靠 `as` 断言点方法时，方法体缺失编译不报错，测试必须调到那个方法本身，否则「修复已验证」是假的。

### BUG-128: 重开会话出现两条同样的提问——加载路径按全文件回放 journal，废弃分支整段重现

**日期**：2026-11-09

**现象**：会话 01a1b24c 重新打开后，聊天里出现两条文本完全相同的用户消息：第一条后面是可展开的「已工作 27 分 11 秒」折叠过程，第二条后面是「62 分 41 秒」。两条其实是同一次编辑重发前后的两个分支。

**根因**：journal 是树。03:46:51 的编辑重发把新 user 消息挂在 03:01:32 的 `session_exit` 上（底座把 leaf 移回该消息父节点），03:19:10 那条 user 及其 27 分钟过程成为弃用兄弟分支，306 个条目仍留在同一文件里。`handleLoadSession` / `ensureSessionLoaded` 用 `entriesToTranscript(manager.getEntries())` 全量回放 → 两条分支并排渲染；而 `navigate_tree` / `edit_resend` 用 `getBranch()` 只渲染 root→leaf，两条路径语义不一致。同一缺陷的另外三处：`compact_session` 的重建、后台命令（compact/handoff）完成后的重建、fork/branch_session 新会话的初始 transcript；`sumRunDurationMs(entries)` 把弃用分支时长并进「已工作」，`reconcilePlanMode` 也会读到弃用分支的 `mode_change`。

**修复**：所有「渲染 / 计时 / 会话状态」入口统一改用 `manager.getBranch()`——`session-lifecycle.ts`（handleLoadSession 与 ensureSessionLoaded 的 transcript、activeMs、plan 帧 entries）、`rpc/session.ts`（compact_session、branch_session、新窗口 fork）、`rpc/prompt.ts`（后台命令完成后的重建）。`mentionScanIndex` 仍取 `getEntries().length`：回读游标必须覆盖全文件，否则弃用分支上的历史 mention 会被重发。

**验证**：真实会话文件（1192 行，leaf `b6a08f9d`）经 `SessionManager.open`（/tmp 副本）实测——`getEntries()` 1191 条 / `getBranch()` 885 条，`entriesToTranscript` 输出里该提问出现次数 2 → 1。`scripts/acp-branch-resync.test.ts`、`scripts/translate-history-branch-title.test.ts`、`scripts/translate-history-attachments.test.ts` 全过；`bun run check` 全绿。

**教训**：BUG-127 已写「journal 是树不是列表」，本条是同一教训在渲染层的一半——不只压缩状态，任何从 journal 派生的 UI 数据（transcript、活跃时长、plan 模式、标题）都要先问 active leaf 在哪。判据：`getEntries()` 只该用于「必须覆盖全文件」的游标类用途（mentionScanIndex、外部写入检测）；一旦它喂给「展示给用户」或「推导当前状态」的代码，就是嫌疑。

### BUG-129: ACP 会话里的 subagent 完全没有自动压缩（pin 经 settings 树读穿）

**日期**：2026-11-09

**现象**：ACP 开启的会话里派一个长跑 `task` 子代理，子代理撑到 provider 报上下文溢出才停——它既没有 ACP 的 `compress_context`，底座压缩也一次都没跑过（`/compact` 之外没有任何自动边界）。

**根因**：三层都不进子会话，外加一层**误伤**。①ACP 装配只在 `host/session-lifecycle.ts` 的 `createSessionCore` 里，`task` 子代理由底座 `task/executor.ts` 另建 `AgentSession`；②`compress_context` / `context_status` 走父会话 `customTools`，子会话的 `customTools` 只来自 spawn 时的 `tools` 参数（`task/index.ts:1937` → `createEvalCustomTools`），无继承点；③`ACP_CONTEXT_BUDGET_PROMPT` 只挂在 owner 的 `appendSystemPrompt`；投影扩展虽被 `bindExtension` 重绑进子会话，但 owner 判定使其原样放行。④真正的操作是 pin：`sessionSettings` 上写 `"compaction.enabled": false`，而子代理 settings 是父 settings 的派生 overlay（`task/executor.ts` `createSubagentSettings`），读值是读穿父级的——pin 顺延到每个子代理，同时关掉 base 自动压缩与溢出恢复压缩（`session-maintenance.ts` 两处都先判 `enabled`）。

**修复**：取消 settings pin，把互斥下沉到**会话级事件**。`createAcpProjectionExtension` 增加 `auto_compaction_start` / `auto_compaction_end` / `session_before_compact` 三个 handler：owner 会话的 `threshold` / `idle` 自动压缩返回 `{ cancel: true }`；`overflow` / `incomplete` 是底座最后手段，先 `state.degrade()` 再放行，让折叠落在已退出的会话上；手动 `/compact` 不拦（操作者显式要求走底座）。`session_before_compact` 不带 reason，所以用 `auto_compaction_start` 置一次性 flag、`auto_compaction_end` 与 hook 消费处清零，避免 flag 泄到手动压缩。`onDegrade` 失去写回职责，改为纯观测钩子。

**后续取代（2026-11-10，ADR-0009 v3.6）**：上述 cancel/degrade 守卫已取消。owner 的 `session_before_compact` 改为由 ACP 投影生成并返回 `compaction`；threshold/idle/overflow/incomplete/手动压缩都先尝试接管，失败才让路底座。base compaction 重建为可吞并的 `[acp-base]` 基线，原生边界按分支时代降级且可恢复。子代理仍由 owner 判定排除，settings pin 不恢复。

**验证（下列为取代前历史记录）**：`scripts/acp-compaction-guard.test.ts`（7 例：threshold/idle 取消、overflow/incomplete 先降级后放行、子会话不干预、flag 不泄漏、end 清理）；临时 e2e 脚本（真 `AgentSession` + mock 模型，阈值调极小）——自动压缩后 journal 无 `compaction` entry 且未降级，随后 `session.compact()` 照常落一条 `compaction` entry；继承关系实测（`Settings.isolated(true)` → owner overlay 无 pin → `createSubagentSettings` 得 `compaction.enabled = true`）；`smoke-acp-tool.ts` 全过；`bun run check` 全绿、`host:build` 通过。

**教训**：settings 是树不是单例——「按会话临时改一个全局开关」在派生 overlay 的子代理上就是全局副作用；互斥类需求优先落在会话级事件（`session_before_compact` + 一次性 flag），别去改配置值。另一条：ACP 这类只装配在宿主入口的特性，覆盖范围必须显式回答「子代理算不算」；不回答就等于默认「子代理什么保障都没有」。

### BUG-130: 统计页 ACP「状态返回」列永远为空——`projectView` 每请求清空状态计数，而拉取与压缩天然跨请求

**日期**：2026-11-09

**现象**：设置 → 统计 → ACP 页，「状态返回」整列全是 `–`（未知），跨会话、跨模型无一例外；相邻的「摘要」「提醒次数」列有值。真实 journal 佐证：`~/.omp/agent/sessions` 下所有含 `acpSummary` 的会话均无 `meta.statusTokens`，而同批 `meta.summaryTokens` / `meta.hints` 齐全。

**根因**：`AcpRuntimeState.status()` 把返回文本的 token 数记到 `#lastStatusTokens`，本意是让喂给本次压缩的那次拉取计入遥测；但 `projectView()` 在**每个请求开头**都把它清成 `null`。而 `context_status` 与 `compress_context` 必然分属两个请求——模型必须先拿到工具结果（`projectView` 已跑过一轮）才能在下一次请求里发压缩调用。于是写入压缩 meta 时该值恒为 `null`，`acp-stats.ts` 的 `telemetry()` 转成 `null`，UI 落到 `unknown()` 显示 `–`。`hints` 没被这么清，所以只有这一列空。单测/冒烟没抓到：它们在同一段里 `projectView → status → compress`，压根没跨请求。

**修复**：删掉 `projectView` 里的 `#lastStatusTokens = null`（`host/acp-runtime.ts`），保留成功压缩后归零的那一处；在 `status()` 赋值点补一行注释说明为何不能按请求清（拉取与它喂的压缩必跨请求）。

**验证**：`scripts/acp-stats.test.ts` 新增「runtime telemetry recording」一例，串成 `projectView → status() → projectView → compress()`；修复前 `meta.statusTokens` 为 `undefined`（红），修复后等于拉取文本长度（绿）。`acp-drift` / `acp-compaction-guard` / `acp-projection-pairing` / `acp-branch-resync` 各例全过。

**教训**：注释写下的因果要先自证——原注释「每次请求都会重算 manifest，所以上一轮的计数不再描述这次压缩」听起来成立，却与「模型必须看见工具结果才能压缩」这一硬时序矛盾，等于把该字段清成了常量 `null`；凡是「每请求重置的瞬时量 + 跨请求消费」，先问一句消费点还能不能看到它。另一条：遥测/统计字段的测试必须复刻真实请求边界（一次 `projectView` = 一个请求），否则测的是不存在的调用序列。

**遗留**：已落盘的历史 journal 没有该字段，那一列对旧行仍显示 `–`；只有本次修复后（需重启宿主）产生的压缩才有值。

### BUG-131: ACP 压缩过一轮后 `context_status` 永远返回空清单（journal 喂了全文件，视图对齐被分支跳空打瞎）

**日期**：2026-11-09

**现象**：会话 `01a1b24c` 在 2026-11-09 晚间的长跑里，`context_status` 连续四次返回「dashboard 无任何 bN 行」：`tier=L1 active=216K~241K activeBlocks=460~498`，但清单列表为空。模型据此判断「没有可压缩块」，用户三次要求「先压缩」都压不动。同一次会话早些时候（同一进程内）清单是正常的 314 行，还成功压过 303 块、212 块。

**根因**：`host/session-lifecycle.ts` 给 ACP 注入的 journal 是 `sessionManager.getEntries()`（**全文件**，含废弃兄弟分支），而请求视图 `view` 是当前 root→leaf。`host/acp-refs.ts` 的 `annotateView` 用「顺序贪婪指纹匹配 + 前向 `ACP_ALIGN_WINDOW = 64` 条窗口」把 view 消息映射回 entry id；一旦当前分支的下一条消息在 journal 里距游标超过 64 条（编辑重发/分叉留下的废弃段），匹配失败、游标不前进，**其后每条 view 消息都退化成 `view:<n>` 伪 id**。伪 id 永远不是压缩候选（`#refreshRoundStatus` 显式排除），于是 active zone 全原地不动、manifest 恒空。压缩本身无关，只是压缩掉的真块恰好都在跳空点之前。

**修复**：`host/session-lifecycle.ts` 的 ACP 注入改为 `sessionManager.getBranch()`（与 `resyncToBranch(sessionManager.getBranch())` 同源）。一行 + 一行注释。

**验证**：用真实会话文件（2340 条 entry / 当前分支 795 条 message）重放 `AcpRuntimeState`——journal 取全文件时 `activeBlocks=507` 且 **pseudo=507（100%）**、manifest 0 行、`tier=L1 active≈226K`，与线上四次空清单的仪表盘数值一致（221K/460 块）；journal 取分支时 `pseudo=0`、manifest 378 行。回归测试 `scripts/acp-branch-resync.test.ts` 新增「a full-journal feed blinds view alignment and empties the manifest (BUG-131)」：分支 journal → 清单 8 行；全文件 journal（中间夹 80 条废弃条目）→ 只剩共享前缀 2 行。`scripts/acp-*.test.ts` 与 `bun run check` 全绿。

**教训**：BUG-127/128 的判据「`getEntries()` 只该用于必须覆盖全文件的游标类用途」这次漏在 ACP 注入点——它既不展示也不计时，看着像内部推断，实际是「推导当前状态」。另一条更强的：**任何带「前向窗口」的启发式对齐都必须在数据源作用域上自洽**；journal 与 view 的作用域不一致时，失败是静默的（伪 id 是合法值），只在长途分叉后才暴露，而且表现为「工具正常但清单为空」这种最像正常结果的形态。

**遗留**：已落盘的历史会话在重启宿主后即恢复（journal 每次从 branch 重建）；本次修复需重启宿主生效。

### BUG-132: 套娃子代理（孙代）在 Agent Hub 里永不出现——宿主只订 root 的 `eventBus`，孙代帧发在 `subagentEventBus` 上

**日期**：2026-11-10

**现象**：会话 `01a1c30e` 的 Agent Hub 只列出 1 个子代理 `AcpV35FullReview`，可它自己又派了 4 个孙代（`BaseHookAudit` / `HostReadAudit` / `HostWriteAudit` / `StateModelAudit`），运行中与重开都看不到。产物磁盘上 4 个孙代 transcript 都在，`parentSession` 都指向 `AcpV35FullReview.jsonl`。

**根因**：`host/subagent-view.ts` 的 `createSubagentView` 订阅的是 `result.eventBus`，注释还写着「整棵 spawn 树共享 root 的 eventBus」——这条假设在底座里已经不成立。`task/executor.ts` 构建子会话 spec 时只传 `subagentEventBus: options.subagentEventBus`，**不传 `eventBus`**，所以每个子会话的 `eventBus` 是新建的独立 bus；孙代的 lifecycle/progress/event 帧由 `emitSubagentFrame(childEventBus, root.subagentEventBus, …)` 发出，只落在 root 的 **subagentEventBus** 上。宿主订 root eventBus → depth-1 帧收得到（root 自己的 task 工具还在用 eventBus），depth-2 全丢。第二条：磁盘回放 `replaySubagentHistory` 只 `readdirSync` 一层，孙代文件在 `<session>/<parent>/<parent>.<child>.jsonl` 子目录里被 `endsWith(".jsonl")` 过滤掉；即使扫到，`parent` 也被硬编码成 `"Main"`，挂不到父行下。

**修复**：`createSubagentView` 改用 `entry.sessionResult.subagentEventBus ?? eventBus`（与同文件 `entry.subagentRegistry` 一致），并订正顶部注释为「共享 root 的 subagentEventBus」；`replaySubagentHistory` 改为递归扫描产物目录，目录名即父代理显示名（roster 树模式按名字匹配，parent id 不落盘），每层仍用 `aggregateSubagentHistory(file, <父 transcript 路径>)` 校验 `parentSession` 回链，`hist-` id 取相对根路径。

**验证**：一次性探针用真模型跑套娃（root 派 `OuterProbe`，`OuterProbe` 再派 `InnerProbe`）：修复前只收到 `OuterProbe` 的 lifecycle，`InnerProbe` 静默丢失；修复后 16 秒内收到 `id=OuterProbe.InnerProbe name=InnerProbe parent=OuterProbe`。历史回放对真实会话 `01a1c30e` 跑出 4 条孙代（`parent=AcpV35FullReview`）。新增 `scripts/subagent-nested.test.ts`（4 例：孙代帧走 subagent bus、无 subagent bus 时回退 root bus、嵌套回放挂父、跨树同名文件被回链校验拒绝）；`scripts/subagent-roster-seed.test.ts` 的 fake entry 补 `sessionResult`；`bun run check` 全绿。

**教训**：底座把「会话事件」和「可观测事件」拆成两条 bus 后，注释里的「整棵树共用一个 bus」就不能再靠印象沿用——**订阅点必须和 registry 订阅同一个 bus**，而两者分处不同文件时最容易漂移。另一条：产物目录的层级结构就是父子关系的唯一持久化证据，回放逻辑不能假设扁平。

### BUG-133: 输入框 / 模型菜单 / 二级供应商菜单在滚动条出现时横向跳动——自定义 `::-webkit-scrollbar` 让滚动条占 9px 布局宽度

**日期**：2026-11-10

**现象**：输入框内容变长开始滚动、模型菜单（`#modelMenu`）或二级供应商菜单（`.menu.flyout`）第一次出现滚动条时，三者内容整体横向挪一下；二级菜单还会因为宽度变化换边。

**根因**：`ui/css/global/scrollbars.css` 自定义了 `*::-webkit-scrollbar { width: 9px }`，WebKit 一旦自定义滚动条就不再走 overlay 模式，滚动条改为**占布局宽度**。这三个容器原本都是 `overflow-y: auto` 且没有预留槽位，滚动条出现的那一帧内容宽度减少 9px（缩放 1.25 下为 11.25 物理像素），文字换行点、行内徽章、`max-content` 的 flyout 宽度随之变化。

**修复**：`#input.inp-ce`（`ui/css/main/composer.css`）、`.menu.model` 与 `.menu.flyout`（`ui/css/shared/model-picker.css`）加 `scrollbar-gutter: stable`，与 `.aued` / `.al-page` 同一先例，未要求时也预留槽位。

**验证**：真机 dev 实例（WKWebView，dpr 1.25）Web Inspector 实测：探针 div 溢出前后 `clientWidth` 差 9（`classicBarCost=9`，证明滚动条占位）；`#input` 强制 `maxHeight:40px` 溢出后 `scrollbar-gutter:auto` 时 `clientWidth=681`、`stable` 时恒为 `690`（修复前正是 690→681 的跳动）。`CSS.supports('scrollbar-gutter','stable')` 为 true，`ui/dist` 构建产物含 5 处该声明。

**教训**：全站统一自定义滚动条等于全站改用经典滚动条——任何 `overflow: auto` 且宽度会被内容改变影响的可滚容器，都必须自己预留 gutter；`scrollbar-gutter` 只对经典滚动条生效，所以这条在 overlay 环境测不出来，只能在真机 / WebView2 上复现。

### BUG-134: 日期/时间格式不跟随界面语言——`Intl`/`toLocale*` 全仓未传 locale，另有一批硬编码英文

**日期**：2026-11-11

**现象**：「系统中文 + 界面 English」（或系统语言是日/德/法、界面回落 en）时，同一屏里能出现两种语言的日期：英文页面里的图表轴是「11月9日」，或中文页面里是「Nov 9」。远程端最典型——界面语言来自宿主 `ui.locale`，而 `Intl` 默认 locale 是手机自己的系统 locale，必然两轴不一致。

**根因**：界面语言只经 i18next 传递（`ui-src/store/shapes.ts:61` 的 `uiPrefs.lang` → `ui-src/i18n/index.ts:detectLang`），全仓没有任何一处把界面语言喂给 `Intl`：`pickLang`（`GeneralPage.tsx:417-428`）只调 `setState` + `i18next.changeLanguage`。两条独立轴因此可以任意错位。第二根因是 `@oh-my-pi/pi-utils/dates` 的 `format`/`formatRelativeTime` 手写英文（`MONTHS`/`distanceWords`），无 locale 参数，统计页「about 1 hour ago」「Nov 9」恒英文——即使把 A 类全修也在。

**未修（仅定位）**。A 类调用点：`BtwPage.tsx:303`、`lib/automations.ts:103`、`stats/routes/CostsRoute.tsx:62-69`、`GainRoute.tsx:32`、`ProvidersWindowUtilization.tsx:48-54`、`TracesRoute.tsx:87`、`traces/SpanDrawer.tsx:118`、`timeline-draw.tsx:355,366`、`shared/agent/subShared.ts:29`。B 类：`stats/data/formatters.ts:73-79`、`stats/data/range.ts:40-48`（`TimeChart` 轴）。

**修复锚点**：新增 `ui-src/lib/locale.ts` 的 `appLocale()`（读 `uiPrefs.lang`）并逐点传入；4 处模块级 `Intl` 常量（`CostsRoute`/`GainRoute`/`ProvidersWindowUtilization`/`subShared`）必须改成按语言惰性创建——`<App key={lang}>` 只重挂载组件、不重跑模块顶层，否则切语言后仍停在启动 locale（表面修好、实则半修）。B 类换实现：按仓内约定新增 i18n key（仿 `sidebar.agoMin`），不要换成 `Intl.RelativeTimeFormat`（需确认 Tauri 最低 macOS 版本）。

**待决**：`stats/data/formatters.ts:5` 的 `NUMBER_LOCALE="en-US"`（`formatInteger/formatCompact/formatCost`）是纯数字非语言混排，且与 `store/utils.ts:fmtTokens` 耦合；要不要跟产品对齐「中文用万/亿」需单独决策，本轮不动。

**验证**：未实机验证；判定来自代码（全仓无 `Intl` locale 覆写）。真机复验：系统中文 + 界面切 English → 看自动化页与成本页图表轴是否出现中文月份；远程端用非 zh/en 系统 locale 的手机连同一宿主。

**教训**：「界面语言」和「区域格式」是两个独立轴，i18n 库只管前者；任何 `Intl`/`toLocale*` 不显式传 locale 的地方，都等于把渲染结果交给运行时默认值。

### BUG-135: 设置页窄窗口控件重叠/溢出——内容列 50vw 与 viewport 媒体查询两个坐标系打架

**日期**：2026-11-11

**现象**：桌面窗口拖到 700–900px（`tauri.conf.json:19` 最小宽 700）时，设置页「模型 → 模型管理」右栏被压成几十像素、角色模型胶囊溢出压到左侧供应商列；子代理页两列破出卡片并出现横向滚动条；MCP/技能页工具条的 240px 搜索框与作用域胶囊挤出右边界；切页时内容整体横跳 9px。

**根因**：`#settings` 是 `grid: var(--setnav-w, 180px) 1fr`（`ui/css/settings/common.css:89-91`），内容列 `~/.set-page` 由 `max-width: min(50vw, …)`（`common.css:332-334`）封顶，**宽度随 viewport 走**；而设置域所有媒体查询也以 viewport 为键（`common.css:458` 1000px、`stats.css:257` 900px、`stats-pages.css:48` 1100px），断点比容器实际需要的晚约一倍（700px 窗口时内容列只有 350px）。设置页又完全不消费 store 的 `narrow`（`ui-src/store/layout.ts:42-51`，只有 App/Composer/MainHeader/RightPanel/Sidebar/SessionStatsBar/ProjGroup 消费），700–768px 这一档 `narrow=true` 但设置页仍按双栏渲染。修 BUG-133 时只覆盖了 composer 与模型菜单，设置页的长列表容器（`#setBody`、`.set-nav-scroll`、`.md-side`、`.md-main`）都没有 `scrollbar-gutter: stable`，同因复发。

**未修（仅定位）**。具体破点：`settings/models.css:3` `.mp { grid-template-columns: 315px 1fr }`（700px 时右栏 ≈35px）、`settings/agents.css:5` `.agents-wrap { minmax(280px,1fr) 1.4fr }`、`settings/mcp.css:23-25`/`skills.css:31-33`/`extensions.css:39` 的 240px 搜索框、`settings/memory.css:23` 的 230px 侧栏、`global/controls.css:317-319` `.sel { flex: none }`（胶囊不收缩不截断）。

**修复锚点**：`.mp` 首列改容器查询驱动的可折叠列、`.mp-role-sel` 加 `min-width:0` + ellipsis；`agents.css` 的 `minmax(280px,1fr)` → `minmax(0,1fr)`；给 `#setBody`/`.set-page` 加 `container-type: inline-size` 并把宽度断点改成 `@container`（主界面 composer 已是这个做法，`ui/css/main/composer.css:198-213`）；`Settings` 消费 `narrow` 在 700–768px 走单列；四个可滚容器补 `scrollbar-gutter: stable`。

**验证**：未实机走查。复验步骤与量化断言：700/800/900px 三档打开上述三页，断言 `#setBody.scrollWidth > #setBody.clientWidth` 为假、`.set-page` 实际宽 ≈ min(50vw, …)、切换长短页时 `.set-page` 左边界不位移。

**教训**：当容器宽度由 `vw` 决定而断点也用 `vw` 时，两者是同一个数，但容器还额外扛着导航列宽度——断点必须按**容器**而不是 viewport 写（`@container`），否则永远晚触发。

### BUG-136: 内置浏览器镜像页键盘只通一半——IME/组合键/kd 事件全丢，冒出的按键还串到全局快捷键

**日期**：2026-11-11

**现象**：Agent 实时镜像页（右栏「Agent 浏览器」）里打字：只点画面不点输入框时完全没反应；点到页面输入框后字母能进，但页面 JS 的 keydown 监听不触发；中文输入法打的拼音被逐个当正文插入、组合结果丢失；⌘V/⌘A 无效；空格不能翻页；按 Esc/Shift+Tab 会去操作桌面端（切树页/切思考档/中止会话）。手动模式（真 `<iframe>`）键盘是原生透传，不受影响，只是地址栏回车后焦点仍留在输入框。

**根因**：镜像画面是 `<img>`（`AgentBrowserView.tsx:325-331`），键盘只能走 CDP 合成：`onKeyDown`（`:228-245`）→ `browser_input` → `host/browser-mirror.ts:228-243`。四处断点：① 只看 `e.key.length === 1` 就当正文 `Input.insertText`——页面只收到 `input` 事件，收不到 keydown/keypress，且页面无聚焦可编辑元素时 `insertText` 直接丢弃；② `if (e.ctrlKey || e.metaKey || e.altKey) return;`（`:229`）整段丢弃组合键；③ 构造 `dispatchKeyEvent` 不带 `modifiers`（Alt=1/Ctrl=2/Meta=4/Shift=8），也未区分 `rawKeyDown`，`SPECIAL_KEYS` 只有 13 键（`:156-171`）；④ 无 `compositionstart/end`（全目录零命中），镜像容器只是 `<div tabIndex={0}>`，没有承接组合的隐藏 input；⑤ 按键事件冒泡到 document，`ui-src/keys.ts:672` 的全局路由不查 `defaultPrevented`。

**未修（仅定位）**。`scripts/smoke-browser-mirror.ts` 真 Chromium 端到端只断言鼠标点击（`:126-160`），键盘链路无任何回归防线。

**修复锚点**：`AgentBrowserView.tsx` 的 `onKeyDown` 加组合事件承接、组合中吞键、`stopPropagation()`、空格走 `op:"key"`；`host/browser-mirror.ts` 的 `dispatchInput` key 分支补 `modifiers` 与 `rawKeyDown` 并扩 `SPECIAL_KEYS`；`host/rpc/browser.ts` 的 `browser_input` 载荷加 `modifiers`（`host/wire/requests.ts` 同步）；`smoke-browser-mirror.ts` 增一条「往页面 input 里合成按键后断言 `input.value` 变化」。

**验证**：未实机验证（WKWebView 下 IME 事件形态未打点）。复验步骤：让 Agent 打开带搜索框的站点 → 右栏镜像页分别测「不点输入框直接打字」「点输入框后打字」「中文输入法」「⌘V」「Esc」。

**教训**：镜像页是「图片 + 合成事件」，它的键盘行为与真实浏览器的差距必须由端到端断言兜住；只测鼠标等于没测输入。

### BUG-137: 归档后台会话不回收右栏槽位，且欢迎槽被写脏（BUG-103 残留）

**日期**：2026-11-11

**现象**：① 归档一个「后台已打开但非当前」的会话后，它的右栏槽位（标签布局、终端 PTY）不回收，之后点回该会话旧标签原样复活；② 在欢迎页先开过一个右栏标签（如 BTW）→ 点侧栏任一会话 → 归档/删除它 → 回到欢迎页时右栏又冒出那个 BTW 标签（BUG-103 同症状，内存态，重启即消）。

**根因**：① `session_unloaded` 的当前会话分支会 `disposeRightSlot(path)`（`ui-src/store/wsHandlers/session.ts:145`），**非当前分支只删 `openSessions` 条目**（`:152-158`）；删除路径（`Sidebar.tsx:215`）两边都回收，归档路径不对称。② `activateSession` 里 `saveRightSlot(prev)`（`ui-src/store/session.ts:221`）在 `prev === null`（从欢迎页激活会话）时把当前实时投影写进 welcome 槽（`right.ts:221-222` 的 `key = path ?? WELCOME_SLOT`）；之后 `showWelcomeScreen()` → `restoreRightSlot(null)` 就恢复出那个标签。BUG-103 当时只修了 `restoreRightSlot(null)` 的创建分支与 welcome 行不落盘。③ 删除级联：`delete_session` 连父会话的 artifacts 目录一起删（含子 transcript），但子会话的池条目与 UI 槽位因路径不匹配而幸存 → 子代理页面继续开着、对着已删除的 transcript。归档同理不驱逐子代理池条目。

**修复**：
1. `ui-src/store/wsHandlers/session.ts` —— `session_unloaded` 的 `disposeRightSlot(path)` 上移到两个分支之前（仍在 `openSessions.has(path)` 守卫之后），后台已打开会话的槽位随归档/删除一起回收；LRU 逐出（`openSessions` 无此条目、只留槽位）继续保留面板记忆，守卫就是这条分界。
2. `ui-src/store/right.ts` —— `saveRightSlot(null)` 直接返回，welcome 槽只由 `restoreRightSlot(null)` 的干净创建分支产生；`inherit = key !== WELCOME_SLOT` 的会话继承契约未动（会话首开仍继承当前布局，只是不再有「会话激活时把实时投影写进欢迎槽」这条路）。
3. `host/rpc/session.ts` + `host/state.ts` —— 新增纯匹配 `subagentEntriesUnder(sessionPath)`（按 `<会话文件去掉 .jsonl>/` 前缀匹配 `isSubagent` 池条目，孙代一并命中）与 `evictSubagentEntries()`（释放 MCP → 退订 → 出池 → `broadcastSessionUnloaded` 其 path → dispose，全部 try/catch，失败不中断父会话收尾）。`delete_session` 在删 artifacts 目录前调用，`archive_session` 在 `on` 时调用（`entry?.path ?? p`；文件保留，只驱逐 + 广播）。
4. `scripts/smoke-right-snapshots.ts` 步骤 5 的断言按新契约改写：`saveRightSlot(null)` 不再入槽，欢迎页恢复即干净面板。

**验证**：`OMP_PROFILE=omp-desktop-test bun test scripts/pool-subagent-eviction.test.ts --pool=forks --poolOptions.forks.singleFork` → 3 pass（孙代命中、`parent` vs `parents` 前缀不误伤、非 `.jsonl` 地址零命中）；`scripts/session-unload-slot.test.ts` → 1 pass（已打开的后台会话被 `session_unloaded` 回收槽位；只留槽位的 LRU 会话不被回收）；`scripts/right-welcome-slot.test.ts` → 3 pass。未实机验证（含 `smoke-right-snapshots.ts`、`smoke-features.ts` 的归档/删除断言与真机三条复现路径）；`archive_session`/`delete_session` 都在远程 denylist 内，远程端不可达。

**教训**：同一语义（会话消失）有「归档 / 删除 / LRU 逐出」三条路径，各自的槽位清理规则必须显式对齐——LRU 逐出**故意**保留槽位（恢复面板记忆），归档与删除则必须回收，三者不能靠默认值对齐。

### BUG-138: 横线点击跳转落点插进本轮回复中间（sticky 位移被当成布局位置）

**日期**：2026-11-11

**现象**：中栏左侧用户消息横线，点第 N 条后不落到该消息（和它回复的开头），而是停在本轮内部：用户气泡被 `sticky` 夹住推到视口上方之外，本轮回复的开头反而跑到气泡上面，得往上滚才看得到。会话越长越明显。

**根因**：`ui-src/components/chat/MsgRail.tsx` 的跳转目标 `topDoc` 用 `anchor.closest('.sticky-user-wrap')` 的 `getBoundingClientRect()` 换算（两处：重建写回与 sig 未变时的刷新分支）。`.sticky-user-wrap` 是 `position: sticky; top: 0`，被钉住或被本轮 `.turn-body` 包含块挤出时，rect 是**位移后**的视觉位置而非布局位置；换算出的 `topDoc` 因此比真实 turn 起点大一个位移量（实测偏差 122px），落点即插进本轮中间。

**修复**：两处测量改取 `anchor.closest('.turn-section') ?? anchor` —— turn-section 不是 sticky，且用户气泡是其第一子节点、天然位置即 turn 起点（`items.tsx` 里 `.turn-body` 首子为 `.sticky-user-wrap`）。`pinEl`（粘性包裹层）仍保留给 `paintRailPins` 的钉住态高亮，语义不变。

**验证**：`bun run check` 全绿（含 ui:typecheck）；`bun run dev:browser`（`OMP_PROFILE=omp-desktop-test`）+ Chromium 真机：把会话滚到底后点第 1 条横线，`scrollTop` 0、气泡 rect 顶 0px、回复起点 148px（修复前该 tick 的 topDoc 为 369 而 turn 起点是 0）；第 3 条落点 1396 = 该 turn 起点、气泡 0px，截图确认气泡与回复开头同时在视口内。

**教训**：任何用 `getBoundingClientRect()` 换算滚动目标的代码，都不能拿 `position: sticky` 的元素当布局锚点——被钉住或被包含块挤出时 rect 已经偏移；要测非粘性祖先（或 offset 链）。`offsetTop` 同样不可靠（Chromium 下也含 sticky 位移）。

### BUG-139: 设置页下拉框随界面缩放纵向偏移——视觉像素直接写入布局坐标

**日期**：2026-11-11

**现象**：设置页 `.sel` 下拉框在界面缩放大于 100% 时选中行偏上，小于 100% 时偏下，偏差随缩放幅度和选中项位置增大；100% 时对齐正常。

**根因**：`anchorMenuToSelection()` 用 `getBoundingClientRect()` 量出选中行到菜单顶部的视觉像素距离，却直接写入 `#settings` 缩放子树内的 `menu.style.top`（布局像素），写入后又被 zoom 乘一次；顶部边界修正 `over` 也犯了同样的单位混用。

**修复**：`ui-src/components/settings/common.tsx` 中选中行偏移和 `#setBody` 顶部边界修正都除以 `effZoom()` 后再写入 `style.top`；`Sel` 与 `ScopeSel` 共用此实现，无需分别修改。

**验证**：真实 `dev:browser` 宿主与 Chromium 设置页实测终端字号下拉：修复前 80% 偏下 21.48px、150% 偏上 100.25px；修复后 60%/80%/100%/150%/200% 的选中行与触发器纵向误差为 0–0.016px。另将 Profile 下拉触发器滚到 `#setBody` 顶部验证边界分支，80%/100%/150% 下菜单顶与边界误差为 -0.016–0px，首行均保持可见。`bun run ui:typecheck && bun run ui:build` 通过。

**教训**：在 CSS zoom 子树内混用 rect 与内联坐标时，必须明确视觉像素和布局像素的换算方向；边界修正使用第二组 rect 也不能漏掉同一换算。

### BUG-140: 设置页 Portal 内容下拉仍播放浮层动画——`#settings` 后代选择器覆盖不到 `<body>`

**日期**：2026-11-11

**现象**：同属设置页内容型下拉，「终端字号」直接原地展开，「按仓库合并工作区」却执行 180ms 淡入与 6px 位移；Agent 与角色表单的模型级联菜单也保留浮层动画和阴影。

**根因**：Radix `SelectContent` 与模型级联菜单都 Portal 到 `<body>`，不再是 `#settings` 后代，因此 `#settings [data-slot="select-content"]` 的 `animation: none` 实际选不中 Radix 菜单；模型级联菜单也没有把内容型语义传到 Portal 节点。

**修复**：`ui/css/settings/common.css` 将 Radix 打开态覆盖改为不依赖 `#settings` 祖先的属性选择器，并新增 `.menu.open.sel-value-portal` 共享覆盖。Agent 与角色表单两个显示当前模型的调用点通过既有 `selClassName` / `menuClassName` 标记内容语义；新增模型、加入循环等动作菜单不标记，保留原浮层动效。

**验证**：真实 `dev:browser`（`OMP_PROFILE=omp-desktop-dev-2`）与 Chromium 实测终端字号、按仓库合并工作区、Agent 模型菜单，三者均为 `animation-name: none`、`animation-duration: 0s`、`box-shadow: none`、`transform: none`；前两者选中行与触发器纵向误差分别为 0px 与 0.088px，三张稳定截图已目视确认。`bun run ui:build && bun run check` 全绿。

**教训**：Portal 节点的样式契约必须随节点自身携带（属性或语义类），不能依赖渲染前的 DOM 祖先；新增 Portal 下拉时，检查计算样式比只检查源文件中的覆盖规则更可靠。

### BUG-141: 桌面代理设置对登录/换 token 完全无效，且顺手删掉用户系统级 `NO_PROXY`

**日期**：2026-11-11

**现象**：设置页填了 HTTP 代理，模型流式请求走代理，但登录（浏览器授权后换 token）、凭据刷新、额度探针全部直连；国内网络下表现为「登录页能打开、回到应用一直失败」。同时清空「不走代理」栏后，宿主进程里原本存在的 `NO_PROXY` 被删除，本机与内网地址也被送往代理。

**根因**：① 桌面只写 `HTTP_PROXY/HTTPS_PROXY`，而宿主用到的裸 `fetch`（`@oh-my-pi/pi-ai` 的 OAuth/额度/发现路径）只认 `PI_PROXY`；SDK 的 `installGlobalProxyFetch()` 仅在它自己的 CLI 入口调用，桌面宿主走 `host/host.ts`，全仓无调用点，两个变量之间没有任何桥接。② `applyDesktopEnv()` 的 else 分支无条件 `delete process.env.NO_PROXY/no_proxy`。

**修复**：`host/profile.ts` 写 `HTTP_PROXY` 时同步写 `PI_PROXY`（空值一起清）；新增 `host/proxy-fetch.ts`（`syncProxyFetch()`，从平台原生 fetch 重新安装包装，可反复调用）；`applyProfile` 与 `set_desktop_env` 在写环境后调用它；SDK 绑定经 `host/bootstrap.ts` 动态导入（`setProfile` 必须先跑）。`NO_PROXY` 改为「有值才写，不删」。

**验证**：临时探针（`OMP_PROFILE=omp-desktop-test`，bun 直接导入 `host/proxy-fetch.ts`）：未设 `PI_PROXY` 时 fetch 引用不变；设为 `http://127.0.0.1:1` 后引用改变且 `fetch("https://example.com")` 返回 `ECONNREFUSED`（证明确实走了代理）；清空后引用恢复为原生 fetch。`bun run check` 全绿。

**教训**：两套代理变量并存时，必须有一条「谁写谁读」的显式桥接，并同步更新 `scripts/check-host-boundaries.mjs` 的依赖边；`process.env` 的删除分支只对自己写入的键可用，读来的系统配置不能顺手清。

### BUG-142: 浏览器打不开时用户拿不到授权链接，`openExternal` 失败被完全吞掉

**日期**：2026-11-11

**现象**：登录横幅始终写着「已在浏览器中打开」，可浏览器没起来（或授权站点被网络拦截）时没有任何兜底：既没有可复制的 URL，也没有任何错误线索，只能干等 SDK 的 5 分钟超时。

**根因**：① 宿主把授权 URL 放进了 `login_progress` 帧（`url` 字段），但 `ui-src/store/wsHandlers/settings.ts` 只取 `message`，`url` 直接丢弃，store 没有对应字段，横幅组件也无处渲染。② `host/open-external.ts` 的 `catch {}` 是空的，`Bun.spawn` 失败既不反馈也不留痕。

**修复**：store 增 `loginUrl`（发起登录与 `login_done` 时清空，`onProgress` 帧不带 url 时保留上一次）；`LoginBanner` 在有链接时渲染「复制授权链接」按钮（复用 `copyText`，点击后 800ms 内显示「已复制」，按钮 `title` 带全文）；`openExternal` 的 catch 用 `safeStderr` 记一行。

**验证**：`bun run ui:build` 后用 Chromium 打开 `?preview=1` 产物、经 `window.__dbg.useAppStore` 注入 `loginBanner/loginUrl`：横幅 296.6×41（x=491.7,y=741），按钮 74×23，文案为 `Copy link`/`Cancel login`；点击后 `navigator.clipboard.readText()` 返回完整授权 URL 且按钮变为 `Copied`；把 `loginUrl` 置空后只剩「取消登录」。截图已目视确认。

**教训**：宿主已经在帧里给出的信息，前端丢弃等于没实现；「已代为打开浏览器」这类对外部环境的假设必须留一条人工兜底路径。

### BUG-143: 更新安装碰运气——宿主没被清理、重启不走 Exit、错误归因到错的步骤

**日期**：2026-11-11

**现象**：更新后偶尔需要重启整机才能完成安装；有时提示「检查更新失败」但用户点的是「下载并安装」；失败 toast 里全是 Rust 原始英文串。

**根因**：① 宿主子进程只在 `RunEvent::Exit` 里被杀（`src-tauri/src/lib.rs`），而 Windows 安装器要替换的资源目录里正躺着运行中的 `omp-host.exe`；插件在 Windows 上 `std::process::exit(0)`，`Exit` 根本不派发。② `update_relaunch` 用 `app.restart()`：主线程分支直接 re-exec，不派发 `RunEvent::Exit`，`child.kill()` 不执行（只剩宿主自己的 2s ppid 看门狗兜底）。③ `update_install` 内部的二次 `check()` 复用了 `update-check-failed` 前缀；前端把整串英文塞进 toast。

**修复**：`update.rs` 新增 `kill_host()`（取走 `ChildCell` 并 kill）；Windows 在下载完成回调里（安装前一刻）调用，`update_relaunch` 改为先 `kill_host` 再 `app.request_restart()`（保证 `Exit` 派发）；安装阶段的二次 check 改用 `update-install-failed` 前缀；`GeneralPage` 的 `updateErrorText()` 按错误码选择「检查失败/安装失败」文案，只把 code 之后的 detail 作为诊断串。

**验证**：`cargo check` 通过（`src-tauri`）；`bun run check` 全绿。错误码映射未做端到端实跑（需一个会失败的更新端点），仅静态审查。

**教训**：更新这类跨进程替换，清理顺序必须是显式的，不能依赖事件回调的时序；平台差异（Windows 安装器独占文件、插件自行退出）要写在修法里而不是注释里。

### BUG-144: 打包态麦克风被系统直接拒绝——`Info.plist` 缺用途说明

**日期**：2026-11-11

**现象**：打包版长按发送键听写，麦克风永远失败；唯一反馈是一条 2.2 秒的 toast，无授权引导，也没有跳转系统设置的入口。

**根因**：`src-tauri/Info.plist` 只有 `NSScreenCaptureUsageDescription`，缺 `NSMicrophoneUsageDescription`。macOS 对缺键的应用直接拒绝麦克风，连授权弹窗都不给（与屏幕录制同一类问题）。听写采集走底座原生 `AudioCapture`，宿主进程没有任何权限 UI。

**修复**：`Info.plist` 补 `NSMicrophoneUsageDescription` 及中文说明（仅在长按说话时录音、不保存音频）。

**验证**：`info.plist` 键已加；打包态实际授权流程未在本轮验证（需签名打包 + 真机首次授权），且 TCC 归属进程究竟是 Tauri 外壳还是宿主子进程尚未确认——若归属宿主，键需要落到宿主侧。

**教训**：任何走系统权限的采集能力，先查 `Info.plist` 键与失败可见性；缺键的失败形态是「静默拒绝」，没有明确报错可循。

### BUG-145: 子代理头部聚合与统计页在流式期间按帧重算——memo/缓存都用引用做键

**日期**：2026-11-11

**现象**：① Agent Hub 花名册顶部的用量总计与状态计数随任意会话写入（~10Hz 的 delta 帧）重算重绘，与子代理是否变化无关；② 统计页（overview/trace/gain/acp）在 live 版本每次 bump 时重新请求并整页重渲染，即使载荷一模一样。

**根因**：① `subRoster.tsx` 的 `RosterHead` 两个 `useMemo` 依赖整个 `s`（`OpenSession` 对象），而 `updateSession` 每次写入都换新引用；同文件 `useRosterRows` 早已给出正确范式（用量签名字符串）。② `stats/data/query.ts` 用 `data === shownBefore` 判断「内容未变」，但 `api.ts` 每次 `res.json()` 都是新对象，短路永不成立；同时 `lastFetchAt` 在 in-flight 去重判断之前就刷新，被去重挡下的调用也会推迟下一次 live 刷新。

**修复**：花名册改为 `usageSig`（id/streaming/status/成本/时长/请求/工具/token）驱动两个 memo；统计页把「内容未变」改为 `JSON.stringify` 比较，`lastFetchAt` 移到真正发起请求之后。

**验证**：`bun run check`（含 `ui:typecheck`）全绿。未做 10Hz 流式下的帧计时实测（需真实长会话 + 性能面板），属静态推理范围内的等价改写。

**教训**：任何以 React 对象引用为 memo 依赖的地方，先确认该对象是否被不可变更新整体替换；把 `Date.now()` 写入节流时间戳的位置必须放在「确实发出了请求」之后，否则去重路径会污染节流。

### BUG-146: 子代理详情/花名册的展示细节——状态串行、截断无标记、点选卡片遮挡、列宽与拖拽

**日期**：2026-11-11

**现象**：① 从一个子代理切到另一个，详情的「预览/源码」开关沿用上一个子代理的选择；② 任务文本被 300/80 字符硬切却无省略号，看不到被截；③ 子代理 id 被 ellipsis 截断后无法读到全文；④ 右栏详情打开时页面被两个独立 1s 定时器各重绘一次；⑤ 镜像视图点选网页元素时，DevTools 高亮卡直接画在页面里，挡住要点的内容；⑥ 中栏最窄只能拖到 480px；⑦ 全局搜索面板条目可拖出原生文本幽灵。

**根因**：① `HubDetail` 两处调用点都没带 `key`，切换子代理时 React 按位置复用实例，内部 `useState` 保留；② `slice()` 后未加 `…` 也无 `title`（宿主侧结果截断是带 `\n…` 的，两处口径不一致）；③ `.hub-detail-id` 有 ellipsis 但无 `title`；④ `SubagentPage` 的 `useRosterTick(s)` 与详情自身的 `useTick` 同时生效；⑤ `host/browser-mirror.ts` 的 `Overlay.highlightNode` 开了 `showInfo/showStyles`；⑥ `ui-src/shell.ts` 的 `Math.max(480, …)`；⑦ `.palette-item` 未设 `user-select: none`（全局 dragover 守卫只拦 `Files`）。

**修复**：两处 `<HubDetail key={subagentId}>`；两处截断补 `…` 与 `title`；`.hub-detail-id` 补 `title`；详情打开时不跑花名册 tick；高亮只保留外框（信息早已随 `browser_pick` 回传 UI）；列宽下限降为 360（composer 的 260px 仍是地板）；`.palette-item` 加 `user-select: none`。

**验证**：`bun run check`、`bun run ui:build` 全绿；横幅类 UI 已在 Chromium 预览态实测（见 BUG-142）。子代理详情切换、点选遮挡与列宽拖拽未做真机目视验证（需真实子代理会话与镜像页）。

**教训**：可复用的详情组件在「同一位置渲染不同实体」时必须由调用方传 `key`；对用户可见的截断一律带省略号与 `title`，两条路径的口径要统一。

### BUG-147: Schema 下拉随缩放偏移并变宽——Radix 固定偏移与 Portal 宽度双重缩放

**日期**：2026-11-12

**现象**：「按仓库合并工作区」与「终端字号」只统一了动效，没有统一几何。前者在 60%/80%/150%/200% 下选中行分别偏 -27.828/-13.313/+34.219/+70.203px；150%/200% 下菜单宽度分别为触发器的 1.5/2 倍，后者始终对齐。

**根因**：`SchemaSel` 独立使用 Radix Portal，`sideOffset=-(38+idx*32)` 把布局常量当视觉像素，未乘界面缩放；同时菜单的 `min-w-(--radix-select-trigger-width)` 已取得缩放后的触发器宽度，Portal content 又应用一次 `zoom`，大缩放下宽度被重复放大。共享 `Sel` 的 `anchorMenuToSelection` 已有正确换算，两条实现并存才是回归来源。

**修复**：`SchemaRows.tsx` 的 `SchemaSel` 改用共享 `Sel` 与 `SelOption`，保留 number/boolean/default 阈值转换，按当前值生成选中勾；删除 Radix 固定偏移、隐藏宽度网格及空值 sentinel。`docs/systems/ui-conventions.md` 明确 Schema 选项下拉不得另造定位骨架。

**验证**：`bun run ui:typecheck`、`bun run ui:build`、`bun run check` 全绿。真实 `ui/dist` + host + Chromium 在 60%/80%/100%/150%/200% 下实测两个下拉：选中行误差 0–0.015625px，菜单与打开态触发器宽度差不超过 0.453125px，均无动画、无阴影、无 Portal，150% 展开截图已目视确认；实际切换 `session.worktreeScope` 并恢复为 `repo`，宿主回发标签正确。

**教训**：统一交互必须复用同一个测量与定位实现，不能只复制 CSS 动效；涉及 Portal/zoom 时禁止用固定像素常量推测选中行位置。


### BUG-148: `/goal` 在预算耗尽后行为错乱——`budget-limited` 被当成「无目标」

**日期**：2026-11-12

**现象**：goal 达到 token 预算后，底座把状态翻成 `budget-limited`（`enabled` 仍为 true，只停自动续跑）。桌面端只认 `active`，于是：① `/goal set <新目标>` 走进「无活动目标」分支，底座 `createGoal` 抛内部错误「cannot create a new goal because this session already has a goal」，而不是按 TUI 语义替换；② `/goal pause` 报「无进行中目标」，实际可以暂停；③ `/goal budget <N>` 报「无活动目标」——唯一能把 goal 救回 `active` 的通道被堵死；④ 裸 `/goal` 打出用法帮助，不报当前仍有一个活着但预算耗尽的目标。

**根因**：`host/goal.ts` 的四处判据都写成 `status === "active"`，而底座 `isAccountingStatus`（`pi-coding-agent/src/goals/runtime.ts`）把 `active` 与 `budget-limited` 并列，两者都是活目标。

**修复**：新增 `isLiveGoal(state)`＝`enabled && (status === "active" || status === "budget-limited")`，替换 `/goal` 裸命令、`#handleSet`、`#pause`、`#budget` 四处判据。`schedule()`/`#fireContinuation` 不动——底座语义就是 `budget-limited` 停止自动续跑。`host/mode-state.ts`、`host/mode-control.ts` 实测无需改：两者都从 `enabled` 推导，budget-limited 的 `enabled` 恒为 true，投影本就正确。

**验证**：新增 `scripts/goal-budget-limited.test.ts`（用真实底座 `GoalRuntime` 造出 budget-limited 态再驱动桌面 `GoalController`），修复前 `2 pass / 4 fail`，修复后 `6 pass / 0 fail`。`bun run check`、`bun run ui:build` 全绿。未做真机 `/goal` 端到端（需真实模型触发预算耗尽）。

**教训**：外部状态机的「活跃」判据要跟底座的 accounting 口径对齐，不能按字面取单一值；审计给出的推测结论（本例中的 `mode-state.ts` 误报）必须先复现再改。

### BUG-149: ACP 压缩拒绝码声明与实现漂移——发出的码不在声明 union 内

**日期**：2026-11-12

**现象**：`host/acp-compress.ts` 的 `CompressRejection.code` union 声明 `"below-min-compress"`，代码实际发出的却是 `"below-l1"`（活跃区未过 L1 阈值的拒绝）。声明里的 `"below-min-compress"` 零发出方、零消费方；实际发出的 `"below-l1"` 不在 union 内，任何按声明 union 做穷举的消费方永远匹配不到该拒绝。

**根因**：拒绝码只有类型声明、没有运行期真源，字面量拼错不会在编译期暴露；而 `host/` 不在任何 tsc 项目内（根 `tsconfig.json` 只 include `ui-src`），`bun run check` 的 `ui:typecheck` 覆盖不到 host，这类漂移可以长期存活。

**修复**：新增 `export const COMPRESS_REJECTION_CODES`（`as const` 运行时数组），`CompressRejection["code"]` 改为 `(typeof COMPRESS_REJECTION_CODES)[number]`，删死成员 `"below-min-compress"`、补真实存在的 `"below-l1"`。其余 8 个码逐一核对发出点（`degraded` 129、`no-manifest` 148、`manifest-consumed` 154、`hallucinated-keep` 183、`over-target` 198、`empty-summary` 207、`summary-over-budget` 244、`nothing-to-compress` 262），一一对应无遗漏。

**验证**：新增 `scripts/acp-compress-rejection.test.ts`（9 个用例双向比对「发出集合 == 声明集合」并断言 L1 边界行为），修复前因缺 `COMPRESS_REJECTION_CODES` 报 export 错误、补齐后 11 pass / 0 fail。修复前用独立 tsconfig 对 `host/acp-compress.ts` 做真实类型检查得 `TS2322: Type '"below-l1"' is not assignable`，修复后 exit 0。`scripts/smoke-acp-tool.ts`、`smoke-acp-strong.ts`、`smoke-acp-pull.ts` 三个既有冒烟全绿（它们本来就断言 `below-l1`，说明对外契约一直是它）。

**教训**：字符串枚举光有 type 不够——要有运行期真源数组并让 type 从它推导，否则「声明」与「发出」可以无限漂移；host 无类型门禁时，这类断言比对测试是唯一兜底。

### BUG-150: 侧边聊天终态无区分——取消/中断的提问与「从未回答」同形

**日期**：2026-11-12

**现象**：侧边聊天（/btw）里被用户取消的回答、因应用退出而中断的回答，在 UI 上都显示成「（无回答）」，与一个从未得到回答的提问完全同形，用户无法分辨是哪种情况。

**根因**：`ui-src/components/main/right/BtwPage.tsx` 的空答占位只区分 `running`（显示「正在回答…」）与 `error`（单独一行错误文本），其余状态（`cancelled` / `interrupted` / `complete` 但空答）全部落进同一个 `right.btwEmptyAnswer`。

**修复**：新增并导出纯函数 `turnStatusKey(turn)`：`running→right.btwWaiting`、`cancelled→right.btwCancelled`、`interrupted→right.btwInterrupted`、其余→`right.btwEmptyAnswer`；`Turn` 的占位改用 `t(turnStatusKey(turn))`。i18n 新增 `btwCancelled` / `btwInterrupted` 两个 key（zh/en 成对）。

**验证**：新增 `scripts/btw-terminal-state.test.ts`，3 pass / 0 fail（磁盘 `running` 记录经桌面读路径变成 `interrupted`、三种终态原样往返、5 个状态各自映射到不同文案 key）。`bun run ui:typecheck`、`bun scripts/check-i18n-keys.ts`、`bun run check` 全绿。

**审计修正**：本次调查曾推断「宿主崩溃后磁盘残留 `running` 会让 `btw_promote` 永久阻塞」。**该结论不成立**——底座 `BtwHistoryStore.open()` 的恢复视图会把磁盘上的 `running` 投影成 `interrupted`（`pi-coding-agent/src/session/btw-history.ts` 的 `snapshotRecord(..., true)`），而桌面每次 `collectBtwHistory` 都重新 `openStore`，故 promote 门禁不会被残留状态卡住。host 侧零改动，回归测试已钉住该行为。

**教训**：审计从「某处没处理状态」推出「用户被永久阻塞」时，必须先确认上游是否已经做了状态归一（恢复视图/兜底分支）；真正的缺陷往往在下游的呈现层，而不是上游的判定层。

### BUG-151: 后台任务失败/取消被显示成「已完成」——四态塌成一个布尔

**日期**：2026-11-12

**现象**：右栏「后台命令」里失败、取消、正常完成的任务全显示「已完成」。底座异步任务有四态（`running | completed | failed | cancelled`），桌面端 `host/async-jobs.ts` 的 `bgJobsPayload()` 只输出 `running: job.status === "running"` 一个布尔，帧契约里也只有这个布尔。`HubDetailPage` 靠 `exitCode` 区分，但 eval / task 类任务没有 exitCode，失败彻底不可见。

**根因**：底座状态在 host 侧被降维成布尔，帧契约继承了这个降维，UI 拿不到真值。

**修复**：帧的 `BgJobsFrame.jobs[]` 增加 `status` 字段（底座四态 union，非 `string`），`host/async-jobs.ts` 与 `ui-src/store/session.ts` 同步；UI 按状态选文案（失败→新增 `right.bgFailed`，取消→复用 `right.bgStopped`，其余→`right.bgDone`），有 exitCode 的行仍以退出码为准。

**验证**：新增 `scripts/bg-jobs-status.test.ts`（假 session 构造四态快照），修复前 1 fail，修复后 2 pass。`bun run check` 全绿。

**教训**：布尔投影不是状态压缩——它把「失败」和「取消」和「完成」压成同一个不可逆的假值；凡是多态要穿过帧契约，帧里必须带状态本身。

### BUG-152: 目标预算耗尽在 UI 上不可见——卡片只认 `enabled`

**日期**：2026-11-12

**现象**：`/goal` 的目标达到 token 预算后，底座把状态翻成 `budget-limited`（`enabled` 仍为 true，只停自动续跑）。桌面 UI 的目标卡 `ui-src/components/composer/GoalCard.tsx` 只用 `paused = !g.enabled` 区分「暂停」与「进行中」，于是预算耗尽、实际已停摆的目标与正常目标长得一模一样，用户不知道要 `/goal budget <N>` 解卡。

**根因**：UI 用「是否 enabled」这一个布尔近似 goal 的五态生命周期。

**修复**：卡片读 `g.status === "budget-limited"` 渲染独立的「预算耗尽」标记与 tooltip（含解卡指引），不复用「暂停」语义；新增 `composer.goalBudgetStalled` / `composer.goalBudgetHint` 一对 zh/en key。

**验证**：新增 `scripts/goal-card-budget.test.ts`（happy-dom 真实挂载读渲染文本），修复前 1 fail，修复后 3 pass。`bun scripts/check-i18n-keys.ts` 通过。

**教训**：布尔近似状态必然漏掉「仍然活着但已失去资源」这一类——它是「enabled」与「active」之间的真实中间态。

### BUG-153: worktree 9 个错误码只有 4 个有文案——其余落进通用失败

**日期**：2026-11-12

**现象**：创建 worktree 失败时，用户拿到的是无信息量的「创建失败」。真正的原因（「不是 git 仓库」「缺少基础目录」「路径不存在」）拿不到。

**根因**：`host/rpc/worktree.ts` 发出 9 个错误码，每个都是裸字面量、无 union 约束；UI 侧 `WorktreeCreateDialog.tsx` 的 `CODE_KEY` 只映射 4 个，其余走 fallback 文案。

**修复**：host 侧导出 `WORKTREE_ERROR_CODES` 与 `WorktreeErrorCode` union，12 处失败帧统一经 `failFrame()` 发出；UI 的 `CODE_KEY` 补到 9 条全集，缺的五条文案在 `worktree.{en,zh}.ts` 成对新增（写「发生了什么」，不复述码名）。

**验证**：新增 `scripts/worktree-error-copy.test.ts`（真实 handler + 临时 git 仓库驱动 8 条可达分支，9 码 × zh/en 文案覆盖），修复前 1 fail，修复后 2 pass / 56 断言。

**教训**：错误码是契约：发出端不声明 union、消费端不覆盖全集，两边都无从发现缺口。

### BUG-154: `host/` 不在任何 tsc 项目内——状态字面量漂移无人看守

**日期**：2026-11-12

**现象**：`host/acp-compress.ts` 里 `code: "below-l1"` 不在自己声明的 `CompressRejection.code` union 内，这种错误在主干上长期存活。根 `tsconfig.json` 的 `include` 只有 `ui-src`，`bun run check` 的 `ui:typecheck` 覆盖不到 host。

**根因**：类型检查只覆盖了 UI 一侧；host 里所有状态 union 与字面量比较都没有编译期约束。

**修复**：新增 `tsconfig.host.json`（开 `allowImportingTsExtensions`，`types: []`），纳入「状态词汇核心」——`host/wire/**`、`host/acp-compress.ts` 及若干零错误的 ACP / 自动化 / 会话模式状态文件；`package.json` 新增 `host:typecheck` 并接入 `check` 链。扩档判据（该文件及其整个导入闭包在本项目下零错误、不得压制错误硬塞）写进配置注释。

**验证**：`bunx tsc -p tsconfig.host.json` exit 0；负向对照（给 union 赋 `"bogus-code"`）报 TS2322。`bun run check` 全绿。

**收口（2026-11-13）**：tier-1 子集扩到 `host/**/*.ts` 全量，75 个错误清零，`tsconfig.host.json` 的 `include` 不再需要逐档列举。

- 前置三项，缺一都解不掉：① 装 `@types/bun` 1.4.4（`bun-types` 是纯类型包，`types: []` 时代被有意关掉）；② `lib` 升 `ES2024`（`Promise.withResolvers` / `findLast` / `findLastIndex` 报 TS2550）；③ `host/env.d.ts` 声明 `*.md` 为 text 模块（`bunfig` 的 `[loader] ".md" = "text"`，`host/bootstrap.ts` 静态导入三个 prompt 镜像）。
- **排查陷阱**：本机 `node_modules/bun-types` 曾残缺——只有 `docs/`、没有任何 `.d.ts`，于是装了 `@types/bun` 也照样报 29 个「Cannot find name 'Bun'」。`rm -rf node_modules/bun-types && bun install` 后正常；遇到「装了类型包还说找不到 Bun」先查这一点，别去改代码。
- 剩余 75 个全是实现与类型漂移，无一处需要 `@ts-ignore`：本地 interface 漏字段（`RemoteConfig.devices`、`PluginAssetItem.realPath`）、SDK 导出搬家（`@oh-my-pi/pi-agent-core` → `pi-ai` 的消息类型、`mcp/types` 的 `MCPServerConnection`）、判别联合未收窄（`SessionEntry.message`、`AgentMessage.content`）、`handleVoiceEvent` 手写窄形状（`voice.ts` 仍是手写形状，调用点用 `type !== "notice"` 判别挡住，属遗留）。
- 顺带修掉的真缺陷：`host/entry-tree.ts` 顶部重复导入同一组符号（TS2300 六连）；`host/run-changes.ts` 的 `revertRunFile` 声明返回 `RunChangeFile[]` 实际返回带内部 `idx` 的 `RecordedChangeFile[]`（调用点原靠 `as` 掩盖）。

**验证**：`bun run host:typecheck` 0 错误；`bun run check` 全绿（620 条声明边、架构门禁、i18n 等不变）；`bun run host:build` 通过；`bun run smoke` 端到端通过（建会话 → prompt → 落盘 → 恢复历史）。

**教训**：类型门禁的覆盖面决定了漂移能不能被发现；只覆盖一半的仓库等于把另一半放在没有守门人的走廊里。「按判据逐档收紧」的替代方案是先量清错误构成——一半是环境假象（类型包残缺 / lib 版本），处理完环境后剩余量级才反映真实欠债。

### BUG-155: 通知授权状态用 if/else 链兜底——未知状态被伪装成「未询问」

**日期**：2026-11-12

**现象**：macOS 的通知授权状态有 5 个值，桌面端只认 3 个，其余落到 else 兜底 —— 报成 `"notDetermined"`，UI 于是引导用户「去系统设置重新授权一个其实已授权的应用」。同一个 `send()` 只放行 `Authorized`/`Provisional`，被漏掉的状态会直接报「通知已关闭」。

**根因**：`src-tauri/src/notify.rs` 的 `status_name()` 是 if/else 链，不是穷尽 match；`src-tauri/src/**/*.rs` 全目录零 `enum`，所有状态都是 `String` 字面量。

**修复**：新增 `NotificationPermission` enum，`from_status()` 用 match 穷尽 5 个 `UNAuthorizationStatus` 关联常量、`_ => Unknown` 兜底（未来新值 fail-closed，绝不伪装成 notDetermined）；`as_str()` 穷尽映射，`allows_delivery()` 与映射同源；`send()` 改用该 enum 判定。

**验证**：`cargo test --lib` 11 passed（含新增的 5 值 + 未知值映射测试，显式断言未知值不等于 `"notDetermined"`）；`cargo check` 通过。

**教训**：else 兜底是状态机的静默失真器——它让「未知」变成一个具体且错误的已知值，用户与维护者都看不出差异。

### BUG-156: i18n 门禁对动态 key 视而不见——新增状态渲染原始 key

**日期**：2026-11-12

**现象**：仓库有 33 处用模板字符串拼出的 i18n key，门禁脚本自己写着「dynamic keys are skipped」，全部跳过检查。新增一个状态值 → 拼出的 key 不存在 → UI 显示原始 key 字符串（如 `settingsPage.automations.status_xxx`），而门禁全绿；`as any` 还顺手关掉了 tsc 的报错。

**根因**：门禁只覆盖能静态解析的 key，动态 key 既无类型检查也无存在性检查。

**修复**：`scripts/check-i18n-keys.ts` 增加第三类检查——运行时拼 key（模板字面量 + 字符串拼接）必须显式登记到 `scripts/i18n-dynamic-keys.json`（含文件、前缀、为何无法静态化），未登记即失败；登记项与实际调用不匹配也失败；行号漂移只告警。提供 `--update` 重建基线，与 `comment-language` / `settings-copy` 的惯例一致。现存 27 处已登记。

**验证**：临时插入未登记的动态 key → 门禁报「未登记的动态 key: 文件:行(前缀)」并 exit 1；撤销后通过（2789 调用点 / 2680 key 两包一致，27 处登记全命中）。

**教训**：门禁跳过的那一类不是不存在的问题，只是暂时没人看；把它变成「必须显式登记并说明理由」，就等于给每一处开了许可证。

### BUG-157: 子代理状态两套平行表——未知状态被谎报成「运行中」

**日期**：2026-11-12

**现象**：底座给子代理新增一个状态（例如 `paused`），UI 会把它显示成「运行中」并永远转圈；排序还掉到最后。

**根因**：`ui-src/components/shared/agent/subShared.ts` 同时维护 `STATUS_ORDER`（排序）与 `ST_GROUP`（展示分组）两张硬编码字面量表，消费点各自兜底 `?? "running"` / `?? 9`。两表可各自漂移，底座真实存在的 `pending` 甚至掉到 order 9。

**修复**：合并为单一真源 `ST_ROWS: Record<SubStatus, {order, group}>`（`Record` 字面量即穷举门禁：union 加成员而无行则编译失败）；新增 `stInfo()` 查表，未知值落 `ST_UNKNOWN`（order 4 + 独立 `unknown` 分组），不再谎报 running；`stKeyOf()` / `stLabel()` 把「未知如何展示」收敛到一处。消费点改为读表。

**验证**：新增 `scripts/subagent-status-table.test.ts`（状态→分组、状态→排序权重、实际行序、streaming 覆盖），修复前 1 pass / 5 fail，修复后 6 pass / 21 断言。`bun run ui:typecheck` 通过。

**教训**：兜底值会替系统撒谎——`?? "running"` 不是防御，是把未知伪装成最常见的状态；诚实的兜底要有一张自己的分组和排序位。

### BUG-158: MCP 连接状态四套词表——「未知」在 UI 上显示成绿色「就绪」

**日期**：2026-11-12

**现象**：MCP 服务器「启用但未探测」时（状态 `unknown`），设置页的状态点是**绿色**「就绪」——与真正连上的服务器同色。同一概念在仓库里还有另外三套词表（挂载三态 / 探测二态 / 帧层 `ok|error`），消费方按任一套假设都会错位；MCP sharing mode 的三个字面量被重复声明 8 处。

**根因**：`dotState()` 对未知状态落进最后的兜底分支并返回绿色 `cls: "ok"`；四套词表各自声明，谁也不知道别的存在。

**修复**：在 `host/wire/payloads.ts` 建立唯一权威 `McpServerStatus`（六态，逐态注释语义）与三个 `Extract` 子集（mount / health / asset），host 各模块与 wire 全部改为引用它；删除 `host/mcp-assets.ts` 里探测后不可达的 `else { s.status = "connected" }`（把「未探测」冒充「已连接」的来源）；`McpSharingMode` 由 `host/mcp-pool.ts` 独家定义，消费方（`state.ts` / `profile.ts` / `mcp-assets.ts`）删掉重复字面量；UI 的 `dotState()` 对未知/未探测返回 `bg-dim` + 新文案 `settingsPage.mcp.dotUnknown`（原 `dotReady` 已无引用，替换掉）。

**验证**：新增 `scripts/mcp-status-vocab.test.ts`（未知态不再是 `ok` 点、四态映射正确、帧原值落进 store），修复前 3 pass / 1 fail，修复后 4 pass；类型层面用临时 probe 验证 store 的 `mcpTestResults.status` 不再宽化成 `string`（修复前 TS2322，修复后 exit 0）。`scripts/check-host-boundaries.mjs` 需登记 7 条类型专用边（620 条边全部成立）。

**教训**：一概念的 N 套词表必然错位；权威集合要放在跨端共享的契约层（`host/wire/`），而不是任一实现模块里。

### BUG-159: 自动化状态三套词表 + `lifecycle:"failed"` 死状态

**日期**：2026-11-12

**现象**：自动化卡片与编辑器芯片对同一自动化给出可能不同的状态（两处各抄一份推导逻辑，且空白 `lastError` 在列表页判 active、在编辑页判 failed）。`AutomationLifecycle` 声明了 `"failed"`，但**全仓没有任何一处赋值**，UI 那个分支永远不成立。

**根因**：UI 自造第三套 `StatusKind`（含宿主不存在的 `paused`）并把推导逻辑抄了两遍；宿主 `settleRun` 的状态参数是手写的内联 union 子集而非引用；`lifecycle:"failed"` 是一个从未被赋予的死状态。

**修复**：B6 选 (b)——删除 `AutomationLifecycle` 的 `"failed"`（失败语义完整落在 `AutomationRun.status` + `lastError` 上；让它可达需要新造「不可自愈失败」判据，会与「失败不改 lifecycle、下个 slot 重试」的既有契约冲突）；`settleRun` 状态参数改为 `Exclude<AutomationRunStatus, "running" | "skipped">`，`delivery.ts` 用带类型的常量比较；UI 新增唯一投影 `automationStatusKind()` 放在 `ui-src/lib/automations.ts`，两处共用；运行态文案改 `RUN_STATUS_LABEL_KEY` 穷举表（复用既有 4 个 key），新增 run status 变成编译错误而非原始 key。

**验证**：新增 `scripts/automations-status.test.ts`（共享投影 + 每个 run status 的文案 key 解析），修复前 10 fail（函数不存在），修复后 10 pass / 14 断言。`bun run ui:typecheck` 与 `bunx tsc -p tsconfig.host.json` 通过。

**教训**：声明了一个从不赋值的状态，比不声明更糟——它让 UI 写出一条永不成立的分支，看起来像是有处理。

### BUG-160: 冒烟脚本用裸字面量断言状态——拼错不报错且零覆盖

**日期**：2026-11-12

**现象**：冒烟与测试脚本用 `x.state === "active"` 这类裸字面量断言状态，与宿主真实 union 没有类型连接：宿主改个名字，脚本编译期不报错、运行期静默失配。更糟的是若干状态**零覆盖**——扩展的 `"shadowed"`、子代理的 `"aborted"` 没有任何断言，等于没测。

**根因**：脚本层与宿主层各写各的字面量，没有 import 关系。

**修复**：脚本改为 `import type` 宿主（/底座）的真实 union，用 `satisfies` / 显式类型把断言绑到 union（拼错即编译错误），并补齐零覆盖分支（扩展三态不变量：active 无 reason、disabled 必有 reason、shadowed 必带 `shadowedBy`；子代理 aborted 的不种子与回放断言）；`smoke-subagent.ts` 补终态守卫（此前 failed/aborted 会打印「通过」）。

**验证**：临时把状态字面量改成 `"shadowd"` / `"abortd"` / `"runing"`，tsc 分别报 TS2561 / TS2551 / TS1360；恢复后 `probe-extensions.ts` 实跑输出「状态分布: { active: 94, disabled: 9, shadowed: 34 }」并断言三态不变量成立。四个测试文件 4+5+5+17 = 31 断言全绿。

**教训**：测试里的字面量也是漂移源——把它绑到生产 union 上，一次改名就能让所有相关测试同时变红。

### BUG-161: 拖文件进中栏无反应——按 Tauri v2 载荷里不存在的 `type` 字段过滤

**日期**：2026-11-13

**现象**：把文件从访达拖到中栏，既没有投放高亮也没有附件胶囊，界面毫无反应（浏览器通道正常）。

**根因**：`ui-src/main.tsx` 的 `tauri://drag-drop` 监听按 `payload?.type !== "drop"` 早退，而 Tauri v2 的 `DragDropPayload` 只有 `paths` + `position`（`tauri-2.12.5` `src/manager/window.rs:167`）；`type` 恒为 `undefined`，判据恒真，事件被全部丢弃。同一事件名只承载 drop（enter/over/leave 各有独立事件名），本就不需要类型判别——这是照 v1 回收事件写的残留。

**修复**：删掉 `type` 判断，只校验 `payload.paths` 是数组，删后注释点明载荷无判别字段；同时把灰色毛玻璃覆盖层接到原生事件——`HTML5 dragenter/drop` 在 Tauri 下永不触发，改由 `tauri://drag-enter/over` 置位、`drag-leave/drop` 复位 `dropActive`；`__TAURI__.event.listen` 的返回类型从 `unknown` 收窄为 `() => void` 以支持取消订阅。

**验证**：cargo 源码确认载荷字段与四个事件名（`DragDropEvent::Drop` → `tauri://drag-drop`），且 JS `listen` 默认 target 为 `Any`、经 `match_any_or_filter` 匹配 `emit_to_webview`；`bun run ui:typecheck` + `bun run ui:build` + `bun run check` 通过，构建产物中已无该判断；浏览器通道注入 `DataTransfer` 的 `dragenter` 后 `.dz-overlay` 出现（毛玻璃 `blur(12px) saturate(1.2)`、「松开以添加到当前会话」），`drop` 后覆盖层消失且附件名出现在 composer。真机拖拽未自动化：跨屏拖拽无法用 kimi_cu 单应用坐标系模拟。

**教训**：判据里的字段名必须能在原生载荷 struct 里找到；跨大版本抄事件处理时，先读一次 struct 定义比读示例代码便宜。投放语义（事件流）与交互反馈（覆盖层）必须同源——只接一条通道，另一条就静默失效。

### BUG-162: 远程端收不到命令审批弹窗——审批帧在 `session_created` 之前重放被前端丢弃

**日期**：2026-11-13

**现象**：桌面端一轮对话里弹出 bash 命令审批卡片，停在原地约 30 分钟（会话文件里 `tool_execution_start` 与 `toolResult` 的时间戳差 30m17s，工具实际只跑 121ms），期间远程控制端（Windows Edge，设备记录 `lastAt` 比审批弹出晚 42s）看不到卡片，也无法作答。

**根因**：审批请求的"晚到者重放"挂在 `attachEntryUi`（`host/session-entry-core.ts`）里，而 `handleLoadSession` 的顺序是 `attachEntry` → `session_created` → 快照。前端两条约束叠加：①`updateSession` 按 `sessionId` 找 `openSessions` 槽，槽还不存在就静默丢帧；②`session_created` 处理器用 `pendingApprovals: []` 重建槽，会把早到的卡片清掉。于是重放帧落在一个"还看不见、且马上会被重置"的位置——远程加入会话时卡片彻底消失。同一顺序缺陷也吞掉前端重载后仍在等待的审批卡片。

**修复**：重放从 `attachEntryUi` 摘出，改为 `host/state.ts` 的 `replayPendingApprovals(ws, sessionId)`，由 `pushSessionSnapshot` 末尾调用（两个 load 分支共用，必在 `session_created` 与 `messages` 快照之后）；`attachEntryUi` 只负责加入扇出集合与子代理名册。前端 `approval_request` 顺带按 `requestId` 去重，防止两次 `load_session` 在飞行中重放成两张卡（第二张会答一个已结算的 requestId）。

**验证**：临时端到端探针（真宿主 + 本机/远程双通道 + `local-proxy/deepseek-flash` 触发 bash 工具）：本机审批弹出后远程才 `load_session`——修复后远程收到重放卡片且帧序 `session_created`(idx 8) 早于 `approval_request`(idx 17)，远程作答后本机卡片收起、工具执行完成；把 `replayPendingApprovals` 调用注掉复跑同一探针，失败在"远程审批卡片重放"超时（红绿对照）。常驻回归：`scripts/approval-fanout.test.ts` 新增"晚到者只能通过 load 路径重放拿到卡片"用例；`scripts/smoke-dual-channel-store.ts` 新增顺序契约 4 断言（无槽时丢帧、`session_created` 清空、快照后落卡、同 requestId 不叠卡）。`bun run check` 全绿。

**教训**：per-socket 重放帧的落点必须晚于所有"重建该 socket 视图状态"的帧（`session_created` 是 wholesale 重建），否则是发出去等于没发；"attach"只代表订阅，不代表前端已经有这个会话的渲染槽。

### BUG-163: 远程终端无法粘贴——非安全上下文没有 clipboard API，`Ctrl+V` 却被无条件吞掉

**日期**：2026-11-13

**现象**：远程控制端（浏览器访问 `http://<LAN-IP>:16800`）打开终端后，`Ctrl+V` 毫无反应，只能手打内容；桌面端正常。

**根因**：`TerminalPage` 的 `attachCustomKeyEventHandler` 对 `mod + V` 无条件 `preventDefault()` 再走 `navigator.clipboard.readText()`。`navigator.clipboard` 只在安全上下文（https / localhost / `tauri://`）存在；远程是纯 http 的局域网地址，`navigator.clipboard` 为 `undefined`，`?.readText()` 直接短路成空操作。而 `preventDefault()` 同时杀掉了浏览器随后本应派发的原生 `paste` 事件——xterm 6 自己在 textarea 与 element 上监听 `paste` 并从 `clipboardData` 取文本（`@xterm/xterm/src/browser/CoreBrowserTerminal.ts:342-344`），这条唯一的可用通道也被切断，于是"按键被吞、内容没有"。

**修复**：仅在 `navigator.clipboard?.readText` 存在（安全上下文）时才拦截并手动 `term.paste`；否则 `return true` 让按键走浏览器默认行为，由 xterm 的 `paste` 监听接管。桌面路径的语义不变（仍是 readText，避免批次双写）。

**验证**：真宿主（`omp-desktop-test`）+ 真 Chromium 打开 `http://192.168.20.18:16899/?t=…`（`isSecureContext=false`、`navigator.clipboard === undefined`），底部终端内派发 `KeyboardEvent('keydown', {key:'v', ctrlKey:true, cancelable:true})`：修复前 `defaultPrevented === true`（红），修复后 `false`（绿）；随后派发带 `clipboardData` 的 `paste` 事件，终端收到字节并执行 `echo GREEN_456`，屏幕输出 `GREEN_456`。`bun run check` 全绿。

**教训**：任何"我先 preventDefault 再自己实现"的按键路径，都要先判能力是否存在——安全上下文是浏览器的硬边界，http 局域网客户端拿不到剪贴板 API，此时必须把默认行为还给浏览器。xterm 自带 `paste` 处理，宿主不应再拦。

**已知边缘**：终端刚创建、shell 尚未发送 `\x1b[?2004h` 的极短窗口内粘贴，bracketed paste 序列会以字面 `^[[200~` 出现在输入行（xterm 端与 shell 端的模式开启存在竞态，与本次修复无关）。

### BUG-164: 远程端取消置顶无效且刷新后弹回——`set_session_pinned` 在远程写 denylist 里，前端仍做乐观更新

**日期**：2026-11-13

**现象**：远程控制端取消某会话置顶，界面立刻收起（看起来成功），但桌面端仍是置顶；刷新远程页面后该会话又变回置顶。

**根因**：`set_session_pinned` 属 `REMOTE_WRITE_DENYLIST`（2026-10-16 按域全量圈定，`host/remote.ts`），远程连接一调用就被 `dispatchRpc` 回 `{type:"error",message:"remote read-only"}`，host 的 `omp-desktop.json` 从未改动，因此桌面端（另一个通道）也收不到任何列表推送。前端 `SessionRow.tsx` / `SessCtxMenu.tsx` 都是"先发 RPC 再乐观改本地 `pinnedSessions`"，而 `session_list` 处理器每次都 `new Set(msg.pinnedSessions)` 全量覆盖——下一条列表帧或刷新即把 host 旧值写回，形成"点了、闪一下、弹回去"。

**修复**：认定置顶是远程端唯一需要的会话写（只改侧栏置顶段，不碰会话文件、不销毁状态），从 denylist 移除并在 `host/remote.ts` 注释与 [remote-control-spec.md](../docs/architecture/remote-control-spec.md) §3.5 记为放行项（会话域 10 → 9）。host 侧无需改逻辑：`set_session_pinned` 本来就 `saveDesktopProjects()` + `refreshAllSessionLists(ws)`，后者向两端推送同一 payload。

**验证**：`scripts/probe-remote.ts` 新增矩阵 3b（真宿主 + 本机/远程双通道）：远程 `set_session_pinned{on}` 的 `session_list` 回帧含该 path、本机通道收到含该 path 的推送；反向 unpin 同样双端生效——四项断言全过。`bun scripts/smoke-projects.ts`（桌面临顶持久化）全过；`host:typecheck`、capabilities / 注释语言 / 编码门禁全绿。

**教训**："denylist 拒绝 + 前端乐观更新"是一类静默失败的组合：host 拒绝的写操作，UI 必须先决定是隐藏控件还是本地生效，否则用户看到的是假成功。远程只读边界下每个会话写都要问一次"手机端真的需要吗"，需要就走规格放行，不需要就隐藏。

**已知边缘**（同类未处理）：远程右键菜单里 `rename` / `archive` 同样被 denylist 拒绝且前端也是乐观更新（`session_renamed` 回 `ok:false` 时无提示、归档只靠列表帧回弹），本次未改动，按同样口径另立任务决定隐藏还是放行。

### BUG-165: @ 附加会话后气泡显示注入的 `<attached-session>` 原文与其中的 @ 提及卡片

**日期**：2026-11-13

**分诊**：②确认存量缺陷（会话引用通道落地起即如此，与近期改动无关）。

**现象**：用输入框的会话 chip 引用一段历史会话并发送后，用户气泡里除了自己写的话，还整块列出 `<attached-session title="…" path="…">` 及其中的每一轮 user/assistant 原文；气泡顶部另出现若干文件卡片，卡名是引用内容里的 @ 提及（如 `cli`、`core`）。侧栏该会话的行标题同样变成 `<attached-session title=…`。

**根因**：`host/rpc/prompt.ts` 把 `@session:<path>` 标记替换成 `formatSessionReference()` 生成的内联块（模型输入），同一段文本也进了 transcript、`user_message` 回显和会话首消息。前端 `UserMsg` 直接渲染 `item.text`，且 `atMentions()` 会扫描整段文本，把引用内容里的 `@xxx` 当成用户自己打的提及抽成卡片。`sessionLabel` 虽在早期已剥离 `attached-*` 块，但只处理 `firstMessage` 的 80 字符预览：块头被截断（没有 `>`）就匹配不上；host 侧标题也可能直接取自块内文本。

**修复**：把"剥离宿主注入的附件框架"收成一处——`ui-src/lib/conversation-quote.ts` 的 `splitQuote()`（所有展示面都走它）新增 `stripAttached()`：删除 `<attached-file>` / `<attached-session>` 块、容忍属性值里的 `>`、并丢掉被截断的块尾；`sessionLabel` 改为 `splitQuote(title).body`，标题与首消息同口径。回显去重（`ui-src/store/session.ts` 的 `user_message`）改成按**展示形态**比较：乐观气泡带的是 `@session:<path>` 标记，host 回显带的是内联块，逐字比较永不相等，于是首条消息会画出两个气泡；命中后采用回显文本，使气泡与重载后的 transcript 完全一致。

**验证**：`scripts/conversation-quote.test.ts` 新增两例（含引用的真实 prompt、被截断的块头/块尾），5 例全过；`bun run check` 全绿。真机：`bun run dev:browser` 连真实 host，发一条 `@session:<path>` + 文本的消息——气泡只显示用户原话、无卡片、单气泡；同一会话里旧的泄漏气泡重载后也恢复干净；侧栏行标题由 `<attached-session…` 变回 `sum` / `hi` / `（空会话）`。落盘 prompt（`agent/sessions/…jsonl`）确认仍带完整块，模型输入未受影响。

**教训**：同一段文本既喂模型又喂界面的地方，必须显式区分"线上格式"与"展示格式"；判断两者是否为同一条消息也不能比原文。

**后续（同日补齐）**：剥离造成"编辑即丢失"——编辑回填的 body 里既没有引用块也没有元数据。现在编辑一条历史消息会把它当初的**全部附件形态**恢复到输入框：`@path` 与 `@session:<path>` 重建为 chip（`lexical/flat.ts:$setText` 走 `splitRefs` 重建 `ChipNode`，chip 的 token 与原文字节一致）、图片挂进附件行（`AttachRow` 读 `editingEntry.images`，可查看/剔除）、`<conversation_quote>` 批注复原为 chip 并在提交时重新拼前缀（含右侧栏"选中 N 块"那类带 `file`+`lines` 的 note）。批注由 composer 在编辑期间 park、退出时回滚，用户自己未发送的 pending 批注不会与消息的批注互相污染。

另一处必须同时修的是 host：`edit_resend` 不过 `handlePrompt`，原来不解析 `@session:` 标记，重发会把裸标记当普通 @ 提及交给底座（底座会把 `.jsonl` 当文件读）。标记解析已抽成 `session-context.ts:inlineSessionRefs`，prompt 与 edit_resend 共用。

### BUG-166: 缩放命令弹窗上栏越界且滚动少一行——旧矩形算行数、视觉像素算滚动

**日期**：2026-11-14

**分诊**：①确认回归（弹窗改成固定整数行后，缩放边界仍可越界）。

**现象**：提高界面缩放后，技能/命令弹窗为了保留过多行数而把上栏顶出窗口；部分档位第一次向下滚动只移动 39px，选中行不能完整落入中栏。

**根因**：行数用卡片自身的 `getBoundingClientRect()` 反推可用空间，同一帧内的两次测量仍可能读到旧底边；WebKit 随后稳定输入框的缩放位置，行数却不再更新。滚动又把缩放后的视觉坐标除以 store zoom 后与布局像素混算，小数误差可把 40px 滚动量取成 39px。

**修复**：`placePaletteCard` 改从输入框的实时 DOM 几何计算 zoom 和上方可容纳高度并返回，`PaletteMenu` 据此直接取 5/4/3/2/1 整数行，并在下一帧复测；连一行都放不下时压缩该行及垂直内边距，优先保住完整三栏。滚动改用 `offsetTop` / `offsetHeight`，不再经过视觉坐标。

**验证**：Playwright WebKit 连真实 host，修复前在 700px 高、1.5 倍缩放下复现卡片顶 -3.93px；修复后 560/700/900px × 1/1.1/1.25/1.5/1.75/2 倍共 18 组全部整卡可见且列表为整数行。⌘+ 到 1.5 倍后连续 ↓，源码与 `ui/dist` 均为 0/40/80… 的整行滚动，选中行始终完整；`bun run check`、`bun run ui:build` 全绿。

**教训**：CSS zoom 下不要混用视觉矩形与布局单位，也不要用被布局对象自己的旧盒子反推父级可用空间；WebKit 的缩放后位置需要跨帧验证。

### BUG-167: 远程刷新后运行中的子代理全部消失——名册 seed 帧发在 `session_created` 之前被丢弃

**日期**：2026-11-14

**分诊**：②确认存量缺陷（`createSubagentView` 的晚到者 seed 自加入起就与 `session_created` 顺序相反，与本次改动无关）。

**现象**：一个主会话起了 11 个 subagent，远程控制页面刷新后右栏只列出刷新那一刻已完成的那 1 个；其余 10 个仍在运行的看不见，直到各自结束（且结束后也不会自己出现，只有再刷新一次才由磁盘重放补上）。

**根因**：`handleLoadSession` 的 reuse 分支先 `attachEntry` 再发 `session_created`，而 `attachEntry` → `attachEntryUi` → `createSubagentView` 会在建视图时同步 seed 在跑的 subagent（`status: running/pending`）。前端 `updateSession`（`ui-src/store/session.ts:147`）按 `sessionId` 找 `openSessions` 槽，槽不存在就静默丢帧，而槽只在 `session_created` 处理器里创建；`openSessions` 不持久化，刷新后必然为空。同一时刻磁盘重放又跳过 60s 内仍在写的 transcript（`host/subagent-view.ts:485` 的 live-write 护栏）——两道来源同时失效，运行中的子代理一条都不剩，只有 mtime 已过窗口的完成项被重放。与 BUG-162 同一类顺序缺陷。

**修复**：两条 load 分支都把 `attachEntry` 移到 `session_created` 之后、`pushModelFallback` 之前（中间无 `await`，无事件丢失窗口）。前端没有 `session_start` 处理器，per-socket 帧后移不引入新行为；reuse 分支只在 `frontendReloaded` 时 attach，同 ws 切回仍不重放。

**验证**：代码级定位（两处顺序 + `updateSession` 早退 + `openSessions` 不持久化三条证据链闭合）；`bun run host:typecheck` 通过；`scripts/subagent-nested.test.ts`、`scripts/subagent-error-row.test.ts` 10 项全绿。**未做真机复现**（需要在跑着 11 个子代理的会话上重启宿主或另起 host 实例，会打断当前会话），实际刷新效果待用户下次远程刷新确认。

**教训**：per-socket 帧（名册 seed、池快照）与 `session_created` 的顺序是硬契约，不是可选优化——`session_created` 是 wholesale 重建，任何更早的帧等于没发；新增 per-socket 推送时必须问一句"前端此刻有槽吗"。

### BUG-168: 每轮都被要求「强力压缩」——percent 档位线在无窗口时被当成 25/50/75 token，会话永久 L3

**日期**：2026-11-14

**分诊**：①本次报告即存量缺陷（`tierMode=percent` 自 v10.2 起就只在会话创建时换算一次）。

**现象**：`acp.tierMode = "percent"`（l1/l2/l3 = 25/50/75）配 1M 窗口模型，会话上下文只有 ~66K、底座自身判定 `shouldCompact: false`，但 ACP 连续两轮要求并执行了「强力压缩」（`method: "strong"`），第二轮折叠 2496 token 还返回 `countedAsSuccess: false`，提示继续压。

**根因**：`acpParamsFromConfig` 的 percent 分支在 `contextWindow` 缺失时把用户存的百分数直接当 token 数（25/50/75 token）。窗口在两条路径上拿不到：`createSessionCore` 的 load/branch 调用点传 `initialModel = undefined`，`H.modelOverride` 又只在设了 `OMP_DESKTOP_MODEL` 时才有值；而 `params` 只在 runtime 构造时算一次，`rebindModel`（会话建立后才拿到真模型）只重算 zone/guard 两条窗口线，不碰档位线。于是 tier 线永久停在 75 token，`computeTier` 恒 L3、`computeRoundPlan` 恒 strong，每轮 status 都要求压缩。会话 `01a1d2cc`（桌面池 id `588a7a16`）的两条 `compress_context` 结果 `tier: "L3"` 且 `activeTokensAfter: 5972` 是该矛盾的直接证据。

**修复**：三层同时修。(1) `acpParamsFromConfig` 在 percent 且无窗口时不再采纳 l1/l2/l3 数值，保留默认绝对线（150K/250K/350K）并告警。(2) `AcpRuntimeDeps.resolveParams(contextWindow)` 新增钩子，`AcpRuntimeState.#applyWindow` 在构造与 `rebindModel` 时统一重算 zone 线、guard 线和档位参数，并重置里程碑游标。(3) `createSessionCore` 改传 `resolveParams: (window) => acpParamsFromConfig(readAcpRaw().acp, window)`，`params` 不再预先冻结。

**验证**：`scripts/smoke-acp-tiermode.ts`（回退契约改为「保留默认线」，1 条 warn）与 `scripts/smoke-acp-ephemeral.ts` 新增 H 段（无窗口构造 = 默认线；`rebindModel({contextWindow: 1_000_000})` 后 l1/l3 = 250K/750K）均通过；`smoke-acp-{strong,forced,pull,synth,projection,persist,tool,takeover,child-ownership}` 与 `scripts/acp-projection-pairing.test.ts` 11 项全绿；`bun run check` 全绿。**未做真机复现**：需要在跑着的桌面实例里重开会话观察 tier 由 L3 变 none，用户下次重开会话确认。

**教训**：百分比配置的每一步换算都必须承认「窗口可能还不知道」——把缺失当成「用数字本身」是最坏的默认值，它既保留了配置的外观，又产生了完全不同的量纲。凡是「窗口派生」的参数（tier 线、zone 线、guard 线）必须在同一个 `#applyWindow` 里一起重算，否则会出现一半正确一半荒谬的分裂状态。

### BUG-169: skill 消息不是用户节点——skill 派发只写 custom_message，无 user 行/entryId，编辑置灰且重载后消失

**日期**：2026-11-14

**分诊**：②确认存量缺陷（`/skill:` 命令自接入桌面起就走 `promptCustomMessage`，与本次 `$` 行内插入无关；`$` 只是把它从"偶发走斜杠命令"放大成常用路径）。

**现象**：发送带 skill 的消息后，气泡右下角「编辑重发」一直置灰（title=消息落盘后可编辑）；刷新或重开会话，这条用户消息整条消失，只剩过程组和助手输出。会话树里它显示成一条 custom_message 节点，不像用户回合。

**根因**：底座把 user-invoked skill 落盘为 `type:"custom_message", customType:"skill-prompt", attribution:"user"`，不是 `message(role:"user")`。桌面宿主三处没对齐这个语义：①`runSkillInvocation` 派发后 `return null`，跳过了普通 prompt 的 `entry.transcript.push({role:"user"})` 与跨通道 `user_message` echo，屏幕上那条只是发送时的乐观行，entryId 永远不回填 → `canEdit` 恒 false；②`entriesToTranscript` 的 `e.type !== "message"` 早退把 custom_message 全丢，重载后气泡消失（底座自己的 `isUserRequestEntry`/`isUserTurnInitiator` 已把它当用户请求，桌面没接）；③`edit_resend` 直连 `session.prompt`，编辑带 skill 的消息重发会把 `/skill:` 当普通文本。附带的时序坑：`promptCustomMessage` 的 Promise 要等**整轮结束**（底座 `#promptWithMessage` 内部 `await run`）才 resolve，所以 entryId 不能在派发处同步读——那时 leaf 早已移过该消息。

**修复**：①`entriesToTranscript` 对 `custom_message && isUserRequestEntry` 输出 user 行（text=`userTurnDraft`，即 details.prompt 原文；entryId=entry.id）并开新 turn；`treeEntryText` 同一条目改显示用户原稿。②`runSkillInvocation` 改两次回执：派发时 push transcript + echo（无 entryId，让所有通道立刻有气泡），回合结束的 `.then` 里用 `skillEntryIdOf`（沿 branch 倒查同文本的 skill-prompt 条目）回填 entryId 并再 echo 一次；前端 `user_message` 处理在 dedup 命中时写入 entryId，`startLocalRun` 接可选 entryId。③`edit_resend` 在 push 前对文本跑 `parseSkillInvocation`，命中就复用 `runSkillInvocation`。帧与边界：`user_message` 加 `entryId?`，`rpc/session.ts→rpc/prompt.ts` 登记到 ALLOWED_EDGES。

**验证**：真机（`dev-browser` + 真 host + `omp-desktop-dev`，MiniMax-M3.1-Flash）三条路径全绿：发送 `fix this $` 选 skill → 回合中置灰、回合结束后按钮变「编辑重发（原对话保留为分支）」且可点；`reload` 后重新打开会话，`.msg.user` 仍在（1 条）且编辑可点；点编辑回填 `fix this /skill:ai-sdk`，提交后新回合启动，会话文件 `skill-prompt` 计数由 1 变 2、`details.prompt` 两处一致。`bun run host:typecheck`/`ui:typecheck`、`check-host-boundaries`、`scripts/composer-trigger.test.ts`（9 项）全绿；`bun run check` 全绿（此前唯一红灯是 ui 中文注释基线 15→20，来源是未跟踪的原型页 `ui/prototypes/model-cap-icons.html`，已改英文注释）。

**教训**：底座对"用户发起"有两种落盘形态（`message(role:user)` 与 attributed custom_message），桌面的 transcript/回填/编辑三条链路都必须同时认这两种，只认前一种就会出现"看得见但改不了、刷新即消失"。另外别把 `promptCustomMessage` 当"已受理"用——它 resolve 在整轮结束，需要早期信号时用 `onPromptAdmitted`，需要最终 entryId 时在 settle 后沿 branch 回查。

### BUG-170: 远程端代码块复制按钮无效——streamdown 复制按钮在非安全上下文直接 return

**日期**：2026-11-14

**分诊**：②确认存量缺陷（自 `MdSurface.tsx` 接入 streamdown 的 `CodeBlockCopyButton` 起就如此；本地跑在 localhost 安全上下文，所以从未暴露）。

**现象**：远程访问（浏览器打开 `http://<LAN IP>:16800`）时，消息区代码块右上角的复制按钮点击无任何反应：图标不闪、无 toast、系统剪贴板不变。

**根因**：`MdSurface.tsx` 两处（普通代码块、mermaid/graphviz/svg 渲染失败时的降级代码块）直接使用 streamdown 的 `CodeBlockCopyButton`。该组件 onClick 首行即判断 `navigator.clipboard?.writeText`，不存在就调 `onError` 后 return。远程服务是纯 http + LAN IP（非 localhost），浏览器判定为非安全上下文，`navigator.clipboard` 为 `undefined` → 按钮空转。桌面端与 `dev:browser` 走 localhost，clipboard API 存在，所以只在远程暴露。

**修复**：`MdSurface.tsx` 改为自建 `MdCopyButton`，复用共享 `copyText`（内含 WKWebView 场景的 `document.execCommand("copy")` 兜底）与 `useCopyFeedback`（图标闪 check），保留 `data-streamdown="code-block-copy-button"` 属性以沿用 `ui/css/main/chat/streamdown.css` 既有按钮样式；文案走 i18n 新增 `chat.copyCode`（en/zh）。

**验证**：真机实测（`omp-desktop-test` profile + 独立 host + 远程服务 16850，有头 Chromium）：
- `http://192.168.20.18:16850`：`isSecureContext=false`、`navigator.clipboard=undefined`；点按钮后图标切 check，`pbpaste` 读出代码块原文 `hello-sub`（9 字节），此前哨兵值未被改动过。
- `http://127.0.0.1:16850`（安全上下文，`writeText` 存在）：同样写入 `hello-sub`，未回归。
- `ui:typecheck`、`check-i18n-keys` 全绿；`bun run check` 全绿（红灯仅为未跟踪原型页的中文注释，已改英文）。

**教训**：所有剪贴板写入必须走项目内的 `copyText`（带 execCommand 兜底），不要直接用第三方组件的 clipboard 调用——远程只读席是纯 http，非安全上下文根本没有 clipboard API。这条与 BUG-163（远程终端粘贴）是同一根因的两侧：粘贴侧靠原生 paste 事件，复制侧只能靠 execCommand。

### BUG-171: ACP 底座接管遇 custom_message 静默让路——视图对齐漏掉真实 entryId

**日期**：2026-11-16

**现象**：会话已有两次成功的 `compress_context`，中间却额外落了一条 `fromExtension:false, method:"soft"` 的底座压缩。真实会话回放显示，活跃区的 `xdev-mount-notice` 被标为 `view:0`，ACP 接管因此返回 `undefined`。

**根因**：`annotateView()` 的 journal 对齐只收 `type:"message"`；底座也会把 `custom_message` 转成 LLM 消息，导致这类消息只能拿到伪 ID。`takeoverBaseCompaction()` 为避免总结错位分支，拒绝任何含伪 ID 的活跃投影，于是静默让路底座。`from` 边界也只对普通 message 使用包含语义。

**修复**：`host/acp-refs.ts` 复用底座 `getMessageFromEntry()` 构造对齐 journal，让 custom/branch 等消息型 entry 都保留真实 ID；`from` 同样按该转换判断是否包含边界。`scripts/smoke-acp-takeover.ts` 在真实 `session.compact()` 链路加入 `custom_message`，并断言通知原文仍进入 ACP 摘要输入，不能用丢弃消息绕过。

**验证**：新增接管用例修复前红（`takeoverCalls 0 !== 1`），修复后全绿；`acp-base-baseline.test.ts` + `acp-branch-resync.test.ts` 共 27 项通过；原始会话只读回放由 `takeoverYields:true` 变为 `false`，通知 ID 恢复为真实 `d3b700b3`；两个改动文件 LSP 诊断无错误。

**教训**：view↔journal 对齐必须使用底座完整的 entry→message 语义，不能只认普通 `message`。伪 ID 是合法内部值，接管让路又故意静默，缺一个类型不会报错，只会在底座边界改变压缩路径；回归必须断言接管发生且 custom 内容未丢。

### BUG-172: 已发送消息的附件痕迹不全——注释、会话引用、文本附件在气泡里没有 chip

**日期**：2026-11-16

**分诊**：②存量缺陷（注释与 host 内联附件自 86335f0 起即如此，与本次改动无关）。

**现象**：composer 里能看到的附件在发送后的气泡里分三种情况缺失——①在助手输出里选中文本加注释（评论可留空）发送后，气泡里只有用户正文，看不到任何注释痕迹；②`@session:<path>` 会话引用发送后气泡无 chip；③粘贴的文本类附件（`kind:"text"`）发送后气泡无 chip。三者模型都正常收到，重载会话后同样不显示。

**根因**：
1. `ui-src/components/chat/UserMsg.tsx` 用 `splitQuote(item.text)` 取回 notes 后只渲染 `notes.filter((n) => n.file)`——即右侧栏文件/diff 面板那种带路径的引用块，选区注释（无 `file`）不在任何分支里。composer 的 `AnnotationChips` 早已按两类各出一 chip，气泡侧漏了同一拆分。
2. `splitQuote` 只返回 `sessions`（`<attached-session>` 里的 title/path），气泡从没渲染过；`<attached-file>` 的名称在 `stripAttached` 里被整块丢弃，显示侧没有可用数据。
3. 顺序坑：host 把 `<attached-file>` 块**前置**在 prompt 之前，而 `parseQuote` 要求文本以 `<conversation_quote>` 开头。于是文本附件与注释同时存在时，注释解析整体落空——气泡不但没有注释 chip，还会把 `<conversation_quote>{JSON}</conversation_quote>` 原样当正文显示。

**修复**：`ui-src/lib/conversation-quote.ts` 先剥 host 内联框架再解析 quote 块，并让 `stripAttached` 顺带收集 `<attached-file name>`（`splitQuote` 新增 `files`）；`UserMsg.tsx` 按 composer 同一口径渲染全部 chip：注释两类（只读 `Chip`，hover 展示原文与评论）、文本附件、会话引用（title，同 `ChipNode` 的 `comment` 图标）。`@file` mention 与图片原本就有渲染，未动。

**验证**：`scripts/conversation-quote.test.ts` 新增「host 在 quote 前缀之前前置文本附件」用例，旧解析顺序下红（`notes: []`）、修复后绿，7 项全过；happy-dom 渲染 `UserMsg`：`<attached-file>`+`<attached-session>`+注释+`@file` 四类 chip 同时出现、纯文本消息零 chip、`&quot;` 标题正确还原；`bun run ui:typecheck`、`bun run ui:build`、`bun run check` 全绿。未做 dev 实例真机点击验收。

**教训**：同一个显示口径出现在两处以上时（composer 与已发送气泡），必须由同一个分类决定渲染分枝；只实现其中一类不会报错，也不会影响模型侧，bug 只在"用户以为没发出去"时暴露。另外，显示侧解析 prompt 文本时必须先剥宿主内联框架再认前缀——宿主会把 `<attached-file>` 前置到 prompt 前，任何"文本以某前缀开头"的假设在附件同存时都会失效；这类顺序契约要有用例锁住，不能靠读代码推断。

### BUG-173: ACP 接管仍落底座 soft 压缩——原始历史地板触发边界，让路原因无日志

**日期**：2026-11-16

**状态**：已于 2026-11-17 完成根本修复：ACP owner 不再运行底座原始 journal 自动压缩；L3 三次强制失败后以 ACP preparation 驱动后备压缩。此前的让路日志与临时错误一次重试保留。原历史会话的具体接管错误无法回溯确认。

**现象**：会话 `01a1e2ef-2c29-76e0-8877-6e607c4aa67e` 在 14:44:25 成功执行一次 `compress_context`（折叠 212,547 tokens，`projectedTokensAfter=7,835`），15:05:35 却落了一条 `fromExtension:false, method:"soft", tokensBefore:340484` 的底座压缩。最后一次真实 provider 请求的 `promptTokens` 仅 77,309，说明 ACP 投影已缩小实际请求，但底座仍启动了压缩边界。

**根因**：已确认底座 `compactionContextTokens()` 取 provider tokens 与 `storedConversationEstimate` 的最大值，原始 journal 的估算地板可越过 ACP 投影触发底座维护；按现有设计，此时应由 `takeoverBaseCompaction()` 接管。修复前该函数对 degraded、快照/伪 ID/保留区重叠、模型缺失、摘要请求中止/error/空响应和 W4 超线等分支均静默让路，多数分支没有原因日志；macOS 宿主 stderr 采用继承输出，本次也未留持久日志。隔离真实回放已复现其中一个直接原因：ACP 接管调用同一 `bulita/gpt-6.1-terra` 生成摘要时得到 `upstream_error`（服务暂不可用），修复前该路径没有重试，得到临时错误后立即让路底座。原历史会话是否同一错误无法回溯确认。策略对照显示，该地板不是 18.20 新增：`v18.13.1` 已有相同实现。11 次 ACP、0 次底座压缩的旧会话 `01a18749-8de0-720b-93f7-c287f51b2655` 原始消息约 1,195,058 tokens，超过其 1M 窗口仍未触发，是因为当时宿主对 ACP 会话固定 `compaction.enabled=false`；`e9076b7`（2026-11-10）改为底座启动后由 ACP 接管，才重新暴露该触发口径。

**修复**：`host/acp-base-takeover.ts` 新增 `yieldToBase(reason)`，所有守卫、模型错误/空响应、候选超线及取消/超时让路均输出 `[ACP] base compaction takeover yielded: <reason>`；摘要请求的外部取消与内部超时分别记录，异常仍保留原有错误日志。摘要调用用底座 `AIError.classify/retriable` 判定临时错误，响应态 error 与抛出的网络错误都在 1 秒后重试一次；两次调用共享同一个 25 秒超时 signal，第二次失败才让路，非临时错误不重试。真实回放已确认 `upstream_error` 可触发同一让路链；原历史会话因缺少当时日志，无法回溯确认是否同一分支。v15 的非消息 token 计数修复只改变 ACP 档位触发口径，不是此问题的接管修复。

2026-11-17 根本修复：ACP owner 固定 `compaction.enabled=false` 与 `compaction.idleEnabled=false`，Advisor 通过既有 `advisorCompactionEnabled` 独立维护。L3 强制连续三次无成功压缩后进入持续后备，不再 re-arm 或恢复底座；后备以 ACP `projectedTokenEstimate()` 对比 `resolveModelCompactionSettings` + `resolveThresholdTokens`，达线或真实 overflow 时调用带 ACP preparation 的手动 compact。18.20.0 精确 patch 使 `CompactOptions.preparation` 跳过 raw `prepareCompaction`，底座所有回退只消费该投影。RPC、计划批准、扩展 compact 统一路由；投影异常显式失败，伪 ID、跨分支、非整轮切点及 zone/保留尾交叉均拒绝。失败按相同 journal 长度阻断紧凑重试，成功后清后备并重建基线。

**验证**：用当前代码只读回放该会话至压缩前，逐请求重建 ACP 快照并以假摘要响应检查守卫，得到 `activeNull:false`、`pseudoActive:[]`、`overlapCount:0`、`degraded:false`、`takeoverReturned:true`。这排除了持久化 journal 几何必然导致让路，但未执行真实模型接管调用，不能据此断定原运行时是超时、provider error 或其他分支。预压缩 speculation 路径已排除：底座存在 `session_before_compact` 处理器时禁用该路径。新增日志断言捕获伪 ID 让路的 stderr；新增重试用例在修复前以 3 个失败确认旧行为，修复后覆盖响应态/抛出临时错误第二次成功、连续临时错误停在两次、非临时错误不重试及两次调用共享超时 signal；`acp-compaction-guard.test.ts` 23/23 通过。

真实模型回放把 session tree 截断到 `5d5eebb3`，复制 `models.yml`、SQLite 认证库和配置到隔离临时目录，固定 `bulita/gpt-6.1-terra`、400K 窗口、ACP 25/50/75 与底座 85%。冷启动直接 prompt 时因尚无投影而以 `active projection is unavailable or stale` 让路，这是复制重开引入的差异；补做原会话已有的投影预热后再次进入 `reason=threshold`，ACP 接管实际返回 `summary model returned error: The service is temporarily unavailable. Please retry later. (upstream_error)`，证明真实摘要错误足以走通同一底座让路链。未做完整 `bun run check` 或桌面 dev 实例复现。

2026-11-17 验证：`scripts/acp-fallback.test.ts` 18/18 通过，覆盖三次失败退出且不 re-arm、ACP 投影阈值与严格 `>`、overflow、相同历史重试阻断、guidance+preparation、伪 ID/跨分支/zone 交叉零 compact、patch 默认路径不变及投影异常拒绝；`scripts/smoke-acp-forced.ts` 全绿；patch 在临时项目经真实 `bun install` 应用并确认安装产物含新接口。完整 `bun run check` 通过。未做真实 Tauri 后备压缩。

**教训**：接管/兜底链路的每个静默让路都是压缩所有权的转移，必须带机器可读原因；只记录最终 `fromExtension:false` 会让真实回归与有意降级在事后不可区分。

### BUG-174: 请求中途失败后流式工具行永久转圈——error 帧不结算 preview 行

**日期**：2026-11-17

**状态**：已修复。

**现象**：模型流式输出一次 `write` 调用时服务端返回 `upstream_error`（`The service is temporarily unavailable. Please retry later.`），卡片下方出现错误行，会话经底座自动重试后继续往下跑，但那张工具卡一直转圈不结束。

**根因**：`tool_args` / `tool_preview` 帧在参数流期间就创建了 `running: true` 的行（写文件正文 / 编辑 diff 预览）。请求中途失败时该调用参数没有补全，底座不会发 `tool_execution_start`，也就永远没有 `tool_update` 来结算这张行；`turn_end` 的 `clearRunningTools` 又只在整轮结束时运行，而底座重试时这一轮还在继续，于是行一直转。

**修复**：`ui-src/store/session.ts` 的 `error` 分支在插入错误行后调用 `clearRunningTools(s)`。失败发生在两次模型请求之间，此时不可能有工具真正在执行，与 `turn_end` 使用同一复位口径。

**验证**：`scripts/write-stream.test.ts` 新增用例「流式 write 行 + error 帧 → `running=false` 且错误行落在其后」；临时移除该调用复现红（12 pass / 1 fail），恢复后 13/13 通过。`bun run ui:typecheck` 通过。未做真机 dev 实例的失败重试复现。既有失败 `scripts/run-seal-error.test.ts`「trailing failure … past annotation rows」与本次改动无关（`run-seal.ts` 与测试文件均未改动）。

**教训**：`running` 由「开始帧置位、结束帧清除」配对维持，凡是会让结束帧缺席的路径（失败、中断、终态帧不发）都必须有复位点；预览类行在参数未补全时连开始帧都不会有，最容易被漏掉。

### BUG-175: 重排后新消息插到暂存消息前面，且暂存消息永久滞留——宿主只在 terminal agent_end 回填 parked

**日期**：2026-11-17

**状态**：已修复。

**现象**：连发 A、B 两条进入排队；把 B 重排到 A 之前，底座消费 B；此时再发 C，C 在队列卡片和实际执行里都排在 A 之前。再往后 C 也消费完，A 仍留在队列卡片里，永不执行。

**根因**：宿主把 followUp 队列拆成底座队列 + 暂存区（`entry.parkedFollowUp`），视图顺序固定为「底座在前、暂存在后」（`visibleQueued`），但两者相对顺序只靠这条隐含约定。底座 18.5 起自己 drain 底座队列并继续 run（该轮结束发 `agent_pause`，wire 上即 `agent_end isTerminal:false`），宿主却只在 terminal `agent_end`（真正 run 结束）才把暂存头回填。于是出现「底座队列空 + 暂存非空」的窗口：新 prompt 由底座 append 到底座队列尾部，直接排到暂存消息之前；而暂存里的消息此时也没有释放时机，run 结束后不再有 terminal 事件，就永久滞留。回填本身用 `agent.followUp()` 追加到队尾，即使回填也会排到已在底座队列里的新消息之后。

**修复**：`host/queue.ts` 新增 `pumpFollowUp`（把暂存头连同隐藏伴生消息以 `replaceQueue` **前插**到底座队首）与 `driveQueuedFollowUp`（空闲且底座有用户消息时 `continue`，`isStreaming` 时不动，busy 重试一次）。`host/rpc/prompt.ts` 在 `session.prompt()` 之前 pump，保证新消息永远 append 在暂存之后；`host/session-entry-core.ts` 的 terminal `agent_end` 分支与 `onQueueChange` 微任务都执行 pump + drive，使「底座自己 drain 走队首」也被覆盖。`releaseOneParked` 不再走 `followUp` 追加。

**验证**：`scripts/queue-pump.test.ts` 4 例通过（空队交付、已有队首时不动、一次一条保 FIFO、streaming 下 prompt 排到暂存之后）；`OMP_DESKTOP_MODEL=deepseek/deepseek-flash bun run smoke:queue` 19 步全绿，新增回归链断言「丙未插队」「暂存的甲被消费（不滞留）」「消费顺序甲→丙」；`bun run check` 全绿（含宿主边界、域预算、注释语言）。未做真实桌面 dev 实例的人工复现。

**教训**：一条 FIFO 被拆进两个容器时，两容器的相对顺序必须显式规定并只在单一入口维护，任何一方「在尾部追加」都会破坏它；同样不能假设队列消费只由宿主驱动——底座自己 drain 时不会发出 terminal 事件，回填/续跑必须挂到队列变更而不是某一个终态事件上。

### BUG-176: run 变更卡片缺卡或挂到下一轮——变更追踪只在 terminal agent_end 结算

**日期**：2026-11-18

**状态**：已修复。

**现象**：会话 `01a1ec78-eaf5-7585-bd18-96ad580a4d1d` 里，第二轮（"把输入框里的手动选择移除"）改了 9 个 web 文件，run 结束后回答下方没有 diff 总览卡片；同一批文件反而出现在第三轮（纯问答）的回答下方。第四轮改 6 个文件，卡片出现在第五轮。journal 证据：第二轮 anchor `b068d5f4` 后面没有任何 `desktopRunChanges` 条目，第三轮 anchor `33907954` 后的记录（`640118c8`）带的是第二轮的 9 个路径。重放 `entriesToTranscript` 得到 `b068d5f4 changes=0`、`33907954 changes=9`。

**根因**：`host/run-changes.ts` 的 tracker 以会话为键、只在 `host/session-entry-core.ts` 的 `agent_end && isTerminal !== false` 分支结算，且锚点在结算时用 `findLast(assistant && entryId)` 现取。底座 `session/agent-session.ts` 的 `#flushPendingAgentEnd`（约 2067-2100 行）在 prompt-in-flight 归零时 flush 被 defer 的 `agent_end`；此时若 `queuedContinuation`（`canDrain && !queuedMessageDrainBlocked && canAutoContinueForFollowUp() && agent.hasQueuedMessages()`）或 `ircContinuation` 为真，就 `{ ...pending, isTerminal: false }` 重标后 emit——用户消息刚好在 end 生成之后、flush 之前入队即可触发（本例两条 prompt 只隔 2 秒）。于是第二轮永远没有终态 end：tracker 跨到下一轮，下一轮终态 end 才结算，锚点取到下一轮回答。同时 `translateEvent` 对 `isTerminal === false` 直接 `return null`，UI 拿不到 draft 落地与 entryId 回填，即便锚点正确也挂不上卡片。

**修复**：`host/translate.ts` 的非终态 `agent_end` 不再返回 null：先 `flushAssistantDraft`，再 `backfillUserEntryIds` + `backfillAssistantEntryIds`，返回 `turn_end{settled:false}`（不带 `runEnd`/`usage`）；`host/session-entry-core.ts` 把 `settleRunChanges` 从 terminal 分支移到任何 `agent_end`（translateEvent 在同一回调里先执行，锚点已回到本段）；`ui-src/store/session.ts` 的 `settled === false` 分支落地 draft、回填 user/assistant entryId、清 running 行，但保留 `streaming`、`turnItemStart`（续跑仍属同一过程块）；`host/wire/payloads.ts` 的 `turn_end` 增加 `settled?: boolean`。历史会话里已经写坏的 anchor 不会自愈——journal 记录保持原样，需重开会话或手动改该 custom 条目。

**验证**：`scripts/run-changes.test.ts` 新增用例「非终态 agent_end 结算本段，续跑不再发第二张卡」（`settled:false`、`final:true`、`assistantEntryId=a1` 且无 `runEnd`，run_changes anchor 为 a1，续跑终态后仍只有 1 条），11 例全绿；新增 `scripts/turn-end-settled.test.ts` 3 例（落地 draft 与 entryId 且保持 streaming/turnItemStart；紧随其后的 `run_changes` 精确匹配到该行；本段输出在续跑 seal 后仍在顶层——去掉 `final` 后该用例立即变红，确认它锁住的是折叠回归），全部通过；`backfill-entryids`/`pool-idle-settle`/`snapshot-transcript`/`translate-diff`/`abort-settle`/`midrun-attach-fold`/`queue-pump`/`turn-final-lift` 共 35 例全绿；`bun run check` 全绿。未做真机 dev 实例的排队续跑复现。

**教训**：「终态事件」不是可靠的 run 边界——底座会把终态重标为非终态并可能不再补发终态（BUG-175 是同一机制的另一面）。以会话为键的 run 级状态必须在每次 `agent_end` 收口，锚点与 UI 的 entryId 回填也必须同刻落地，否则状态会静默漂移到下一轮。

### BUG-177: ACP 强制 strong 轮提示为 normal，且未明确承接旧压缩区

**日期**：2026-11-18

**状态**：已修复。

**现象**：总量保险线在 L3 以下触发强制请求时，状态行仍显示 `compress=normal`，但强制执行会按 strong 语义替换整个压缩区。L3 直接强压且压缩区未超 35% 线时，旧摘要仍在请求上下文中，却没有当轮提示说明它们也会被替换、仍需信息应写入新摘要。

**根因**：`host/acp-status-tool.ts` 的状态行只显示 `rs.method`，没有应用 forced 对执行方法的 strong 覆盖；L1/L2 指令也忽略 forced。L3 文案要求总结本轮清单，强制轮同样没有明确说明旧区被替换。`host/acp-compress.ts` strong 路径会 supersede 整个旧压缩区，但除 base 边界外不会自动拼入旧摘要正文，因此信息保留依赖模型遵守该语义。

**修复**：强制请求在所有档位均显示并说明 forced strong；所有 strong 状态都明确旧压缩区会被整体替换，并要求将仍需信息纳入新摘要。`docs/architecture/acp-compaction-spec.md` 补齐该提示契约。

**验证**：`OMP_PROFILE=omp-desktop-test bun run scripts/smoke-acp-strong.ts` 修复前在 L3、zone 未超线场景因缺少旧区替换提示失败；`OMP_PROFILE=omp-desktop-test bun run scripts/smoke-acp-forced.ts` 修复前在 L2 guard 强制场景因状态行未显示 `compress=strong` 失败。修复后两条命令均通过；`bun run host:typecheck` 通过。

**教训**：执行层覆盖档位计划时，模型看到的状态必须反映有效执行语义；会 supersede 历史内容的压缩操作不能只描述活跃清单。

### BUG-178: ACP 总量与 provider 实报输入不符，且待强力状态自行注入

**日期**：2026-11-19

**状态**：已修复（验证命令待主代理执行）。

**现象**：`context_status` 与状态行的 `projected` 总量与 provider 实报的输入上下文不一致：活跃区按本地块和乘以一个学到的比例，非消息上下文与 ephemeral/合成 status 对没有进入同一口径；压缩后同一轮再查 `context_status` 仍显示压缩前的总量。另一侧，压缩区超过 35% 线（待强力）时，即使总上下文处于 ≤L1 或 (L1, L2] 静默带也会每轮注入 ephemeral，并把里程碑游标重置为 0，导致跨线提醒节奏与实际里程碑不一致。

**根因**：`host/acp-runtime.ts` 的 `#ratio` 只用 `contextSnapshot.promptTokens` 校准本地块和（“活跃区 × 比例 + 非消息 + 压缩区”），provider 的实报值不直接决定总量；`projectView` 的注入条件 `rs.tier !== "none" || rs.pendingStrong` 把待强力当成注入触发器，并在该分支重置 `#delivered`；压缩成功只返回 `projectedTokensAfter`，没有同步 `#lastTotal`/`roundStatus`。

**修复**：按 spec v18 统一总量口径：`P_anchor(contextSnapshot.promptTokens) + L_current − L_anchor`，两侧 `L` 都覆盖非消息上下文 + 最终 ACP 投影消息（压缩区渲染、活跃区、ephemeral、合成 status 对），锚点绑定模型与分支并在换模型/切分支/降级时作废，删除 `#ratio`；压缩成功后立即发布 `#lastTotal` 与 `roundStatus` 的压缩后总量。待强力降为纯派生状态：自身不注入、不增加 hint 计数、不重置里程碑游标，只在已有 milestone/强制 ephemeral 与 `context_status` 中按最新状态显示，强力提示明确旧压缩区整体折叠为一个新摘要块且未写入的信息会丢失。

**验证**：`scripts/acp-drift.test.ts` 重写为锚点契约（投影不变 = `promptTokens`、新增消息加本地增量、压缩减本地差量、压缩后同轮可读、换分支作废）；`scripts/smoke-acp-strong.ts` B/H 改为待强力零注入并校验里程碑与 `context_status` 文案；`scripts/acp-compress-rejection.test.ts` 与 `scripts/acp-stats.test.ts` 同步快照字段与本地计数。待主代理执行：`bun run scripts/smoke-acp-ephemeral.ts`、`bun run scripts/smoke-acp-strong.ts`、`bun test scripts/acp-fallback.test.ts --pool=forks --poolOptions.forks.singleFork`、`bun test scripts/acp-compaction-guard.test.ts --pool=forks --poolOptions.forks.singleFork`、`bun run host:typecheck`（均带 `OMP_PROFILE=omp-desktop-test`）。


### BUG-179: 单实例下仍报「此会话正在被其他进程写入」——`sessionBusy` 漏看 `isStreaming`，turn 间隙放行 evict 后孤儿写入被轮询判成外部进程

**日期**：2026-11-21

**状态**：已修复（安装版需重新构建/打包后生效）。

**现象**：本机只有一个 OMP 桌面应用（进程表仅 `omp-desktop.exe` 与其子进程 `omp-host.exe`），会话运行中主区顶部仍弹「此会话正在被其他进程写入（如 CLI），视图可能不同步」提示条；用户确认没有任何 CLI 或第二个写入方。

**分诊**：②确认存量缺陷（`sessionBusy` 的窗口判据早于 BUG-045 的忙态拒绝，一直只做单向校正）。

**证据链**：①进程表只有一套桌面 + 宿主，排除第二实例；②会话 journal（`01a1fd0f`）在 07:44:50 与 07:45:54（UTC）各有一条 `custom:session_exit`（`reason:"dispose"`），而时间戳显示**同一轮生成在此后继续落盘**（07:44:53 assistant、07:45:43 toolResult）；③把该文件离线全量重放（`SessionManager.open` → `getEntries()`）得 99/99 行全部命中、`foreign=0`，证明内容层本身不会误报——误报只能来自「重放快照之后由另一个 manager 写出的行」。

**根因**：`host/rpc/session.ts` 的 `sessionBusy` 只在外层 `activeStartedAt !== null` 分支内检查 `entry.session.isStreaming`。SDK 的 `isStreaming` 覆盖 `promptInFlightCount`，会在 `agent_start` 事件到达宿主订阅**之前**就为 true，此刻宿主的活动窗口仍为 null → `sessionBusy` 返回空 → `session_unload` / `reload_session` / `sweepIdlePoolSessions` 放行驱逐。被驱逐的 `AgentSession` 没有停在原地（dispose 期间在途的工具结果照旧落盘），成为无人订阅的孤儿写入者；用户再点回该会话时 `SessionManager.open` 读的是驱逐瞬间的文件快照，孤儿随后写出的 assistant / toolResult 行不在新 manager 索引里，`pollExternalWrites` 即判为「别的进程写入」（与 BUG-045 同一判据缺陷的第二入口）。

**修复**：`sessionBusy` 把 `isStreaming` 提为独立判据——窗口非空且 `!isStreaming` 时结算漂移窗口（保留原有自愈），随后 `isStreaming` 为 true 一律报「仍在生成」；函数头注释同步为 `isStreaming` 双向权威。

**验证**：`scripts/smoke-delete-session.ts` 补齐隔离的内存 `H.settings` 夹具，新增 E2 直调 `session_unload`：`activeStartedAt=null + isStreaming=true` 必须拒绝，条目保持入池、订阅且未 dispose，覆盖 prompt 在途时被驱逐并闪回 welcome 的入口。Windows / Bun 1.4.2 下 A–F 全部通过；`bun run check` 全绿（含底座导入链接、编码、i18n 与 ui+host typecheck）。

**教训**：忙态判定的两个信号语义不同——宿主窗口是**事件派生的记账**，`isStreaming` 是**运行时事实**（含在途 prompt）。任何「放行破坏性收尾」的守卫都必须以事实为准、记账只用于结算漂移；只在一个信号非空时才看另一个，等于把最危险的窗口（刚发出 prompt、事件还没到）开成放行通道。

### BUG-180: Windows 路径大小写被当成两个会话——磁盘对账闪回 welcome，重进可能开出第二写入者

**日期**：2026-11-21

**状态**：已修复；新 MSI 安装后正式版人工复测通过。

**现象**：开发版可正常发送 prompt，旧 MSI 中发送后却瞬间回到 welcome；重新进入同一会话后提示「此会话正在被其他进程写入」。16:53 正式日志里的会话 `01a1fd4f` 完整保存了用户消息与 assistant 回复，没有 `session_exit/dispose`，因此这次现场不能继续用 BUG-179 的忙态驱逐解释。

**根因**：Windows 下底座磁盘扫描、`SessionManager.create/open` 与内存池可能保留同一路径的不同大小写。`buildSessionListPayload` 原样采用磁盘扫描拼写，前端 `session_list` 对账却用 `activePath` 精确匹配；一旦列表行拼写不同，前端就清槽回 welcome。池查询和 `load_session` 同样精确比较，点击大小写变体可能为同一物理 journal 再开一个 manager，后续写入即可能触发外部写入检测。正式前端帧未直接抓包，因此大小写变体是代码路径与回归证据支持的根因判断，不是现场帧级事实。

**修复**：池查询、`ensureSessionLoaded`、`handleLoadSession` 统一通过 `normalizePathForComparison` 比较当前及历史路径；磁盘列表若命中 live pool，沿用已交给前端的池路径拼写，列表去重也使用规范化路径。前端收到 `session_list` 时，若当前会话的池 UUID 仍在 `poolSessions`，磁盘缺行不再清槽，真正的出池仍由 `session_unloaded` 负责。

**验证**：新增 `scripts/session-list-reconcile.test.ts`，旧代码出现 1 pass / 1 fail，失败时 `activePath=null`；修复后 2/2 通过。`scripts/smoke-delete-session.ts` 新增 Windows 大小写变体删除测试，最终 A–G 全绿，确认清池、dispose 与删文件一致。编译宿主探针确认 `C:\...` / `c:\...` 复用同一池 UUID；本机 OpenAI-compatible 模拟服务下，编译宿主完整通过 create → prompt → terminal `turn_end` → list，保持原会话页，无 `session_unloaded`、`session_external_write` 或 error 帧。最终 `bun run check` 全绿。新 MSI 安装后，用户于 2026-11-21 在正式版发送 prompt 复测通过，不再闪回或出现外部写入误报。`scripts/smoke-newsession.ts` 因测试档案既有 `ready.defaultModel=null` 前置条件未执行到新增 3c，不能计作通过。

**教训**：Windows 文件路径是物理身份，不是可展示字符串。所有池查找、删除、磁盘对账与去重必须共用同一规范化比较；展示层可以保留原始拼写，但展示拼写不能反过来决定对象是否存活。

### BUG-181: 新建会话侧栏先显示「空会话」数秒——列表帧早于 prompt 到达宿主，兜底行 `firstMessage` 恒为空

**日期**：2026-11-21

**状态**：已修复（安装版需重新构建/打包后生效）。

**现象**：Mac 上新建会话发送首条消息后，左侧栏该行先显示「空会话」，数秒后才变成 prompt 文本；Windows 上同一行的标签变化更晚（用户感知为「发完消息 5~6 秒侧栏才出现这个会话」）。

**分诊**：②确认存量缺陷（自 pool 兜底行引入时 `firstMessage` 就写死空串，非本次改动引入）。

**证据链**：`dev:browser` + 原始 CDP 在 1440×900 桌面视口驱动欢迎页发送（Windows、Chromium，修复前）：WS 帧在 271ms 收到 `session_created`、294/301ms 收到两帧 `session_list`，侧栏行 273ms 出现，标签为 `(empty session)`；1714ms 出现 `session_finished` 后的 `session_list` 刷新，标签才变成 prompt 文本。即：行本身约 0.3s 就出现，用户看到的「延迟」是**空标签持续到下一次列表刷新**——底座在首条 assistant entry 落盘前不建文件，落盘后的列表刷新要等 2s 轮询或 run 结束。宿主侧同路径实测：`create_session` → `session_created` 194–749ms、`session_list` 334–920ms，可排除「Windows 宿主建会话/推列表慢」。

**根因**：`host/rpc/session.ts` 的 pool 兜底行 `firstMessage: ""` 是硬编码；`create_session` 返回后才 `refreshAllSessionLists`，而 prompt RPC 在 `session_created` 之后才由前端发出，所以首帧列表必然读不到 prompt。宿主内存 transcript 其实在 prompt 提交时已 push user 项（`rpc/prompt.ts`），只是兜底行没读它。

**修复**：①兜底行 `firstMessage` 改取 `entry.transcript` 首条 user 文本（与 `pushPoolSnapshot` 同口径、同 80 字符截断）；②前端 `sessionLabel(s, fallbackFirst?)` 增加「本通道乐观首条 prompt」回退——`SessionRow` 对无 title/firstMessage 的行读取 `openSessions` 中该会话的首条 user 文本，使行一出现就带标签，不等宿主下一次列表帧（跨端：另一端无本地 transcript 时仍依赖 ①）。

**验证**：新增 `scripts/sidebar-session-label.test.ts`（6 例：乐观回退生效、磁盘 firstMessage 优先、`(no messages)` 哨兵不压过回退、title 优先、附件块剔除、全空保留占位文案），与 `session-notice-render.test.ts` 同跑 10 pass；`bun run check` 全绿。CDP 复测（修复后，桌面视口）：行首次出现 298ms 且标签直接为首条 prompt，样本中不再出现 `(empty session)` 中间态。宿主探针：`prompt` 后 `list_sessions` 的 pending 行 `firstMessage="host probe prompt"`。

**教训**：列表帧的组装时刻与业务意图要一起看——「会话已创建」的帧发出时，属于该会话的第一条用户内容往往还没到宿主；任何「先建行、后填内容」的展示都必须在行内留一条同源的本地回退，否则空占位会持续到下一次全量刷新（落盘轮询或 run 结束），在慢回复上就是数秒的空会话。

### BUG-182: ACP 保护区把 `tailUserMessages` 当回溯起点，压缩恒被拒——10 条用户消息连带 10 个 turn（314K）进保护区

**日期**：2026-11-22

**状态**：已修复。

**现象**：1M 窗口会话（01a201e2，34 条用户发言）调用 `compress_context` 必失败，报 `keep (0 tokens) + protected tail (314517 tokens) = 314517 > target 100000`。活跃区约 490K，其中 10 条用户消息本体只有 1,011 字符，其余是它们引出的 198 条 assistant（762K 字符）与 211 条 toolResult（123K 字符）。

**根因**：`host/acp-runtime.ts` 的 `protectedZone()` 只在循环终止条件里用 `tailUserMessages`，而每轮回溯都把沿途的 result/assistant 组 `ids.add()` —— 于是「保护最近 N 条真实用户消息」实际是「保护区起点回溯到第 N 条用户消息」，等价于 `tailTurns: N`，把 N 个 turn 的 agent run 全部锁进保护区；`tailTokens: 5000` 被 floor 语义完全绕过（旧注释明确 "floor wins over the ceilings"）。10 个 turn 正好 314,517 tokens，超过默认 `target` 100K，校验在数学上无解。

**修复**：保护区拆成两个不相交部分——①`tailTurns`/`tailTokens` 的连续尾段（组原子，切点不拆 tool 对）；②`tailUserMessages` 稀疏集合，只加入这 N 条 user 块本身，其后的 run 仍是压缩候选（与设置页文案「最近的 N 条你自己发的消息一定不被压缩」一致）。两者取并集，floor 不再扩大连续段。后备路径 `acp-fallback.ts` 需要单一连续切点，改为 `protectedZone(blocks, { userFloor: false })`，避免稀疏切点把保留区拉回到最早的受保护消息。

**验证**：真实会话离线重放（splitBlocks + blob 真实尺寸 + deepseek-v3 Tokenizer，params 取 `omp-desktop.json`：tailTurns 2 / tailTokens 5000 / tailUserMessages 10）保护区 **6,715 tokens**（其中 10 条 user 块 1,038），活跃区 504,312 → 可折叠 497,597，`keep + protected ≤ target 100000` 成立。`bun run check` 全绿；ACP 单测 8 个文件 105 pass；10 个 `smoke-acp-*` 脚本全部通过（ephemeral 断言已按稀疏语义更新）。

**教训**：凡是「下限/floor」类参数，必须区分「回溯深度」与「保护集合」——前者天然把中间内容全部圈进来，后者才是名字承诺的语义。用户可见文案（i18n）已经写明「消息本身不被压缩」，实现与文案不一致时以文案承诺为准。

### BUG-183: 消息页数学公式原样显示——`MdSurface` 未接数学渲染且官方插件语法不对齐 TUI

**日期**：2026-11-26

**状态**：已修复。

**分诊**：②确认存量缺陷（Streamdown 统一消息渲染后一直未接数学插件）。

**现象**：会话 `01a21812-3a7a-7579-83cd-189e1e2daa8c` 的表格中，`$i$`、`$\sum d = Nd = I$` 等公式按原始文本显示；同一消息在底座 TUI 中显示为排版后的数学符号。

**根因**：`MdSurface` 的插件表只有 cjk/code，没有数学解析或 KaTeX 输出。官方 `@streamdown/math` 默认还禁用单 `$`，其 remark-math 语法不支持 TUI 的 `\(...\)`、`\[...\]` 与裸数学环境，并会把部分货币和转义场景误判成公式，不能只打开插件开关。

**修复**：统一在 `MdSurface` 前置数学识别，复用底座 `math-delimiters` 的定界符与反货币规则，将识别结果经不透明占位转成 mdast 数学节点，再由 KaTeX 排版；覆盖四种定界符、裸数学环境、表格/列表/引用、CRLF、反斜杠奇偶与代码/HTML 排除。块公式使用外层容器横向滚动，保留分数线和根号的垂直溢出。

**验证**：`scripts/md-math.test.tsx` 与既有 strong-autolink 回归合计 16 pass、54 断言；`scripts/smoke-stream-md.ts` 通过；`bun run ui:typecheck` 与 `bun run ui:build` 通过。隔离 profile 的真宿主浏览器实测最终回复包含 6 个 KaTeX 公式、2 个块级公式、0 个排版错误，截图确认表格、分数与裸 cases 环境均正常显示。

**教训**：渲染能力对齐要共享「什么算数学」的语法层，而不是依赖名称相近的 Markdown 插件默认值；终端的 Unicode/ANSI 表现可不同，但定界符、转义和上下文边界必须一致。

### BUG-184: ACP 活跃区按夹紧前的视图给图片计价——底座发请求前只保留上限内的图片，112 张截图的会话活跃区虚高 147K

**日期**：2026-11-28

**现象**：会话 `01a21d92-e5ee-77b9-bf02-70d2a24d80aa` 的上下文明细卡片总量 407.4K（38.9%），「消息[活跃区]」却显示 505.6K（124.1%），分区合计反超总量约 110K；同一时刻上下文查看器的类别明细合计正常。

**根因**：三件事叠加。①卡片活跃区 = `roundStatus.activeTokens`，是 host ACP 投影的原始本地估算，不锚定 provider usage；查看器的类别数值是 `allocateUsage` 按 `usedTokens` 等比分摊的结果，加总恒等于总量，所以只有卡片暴露偏差。②该会话 `read` 了 112 张截图（81 张 1568×882 webp），`splitBlocks` 按像素给每张计 1647 tokens，合计 152.4K。③底座在调用 provider 前用 `clampProviderContextImages` 把请求的图片数夹到模型上限（catalog `image-count-budget`，kimi-code 未分配 → 下限 5），丢弃最旧的图片块；这一步发生在 context 事件之后，而 ACP 投影挂在 context 事件上，拿到的是夹紧前的视图——107 张根本没发出去的图被照常计价。逐轮回归 262 轮 provider 用量确认：「只计最近 N 张图」在 N=5 时 RMSE 373（N=4/6 为 542/472，全部计入 2166）。

**修复**：`host/acp-projection.ts` 新增纯函数 `clampSourceImages`——先求活跃区保留集（块 id 不依赖夹紧，用零计数器），再对活跃区将发送的消息调用底座同一函数，把被改写的消息按 entry id 写回；`projectView` 与 `activeZoneMessages` 的 `splitBlocks` 和 `projectContext` 都以它的输出为输入，块计价与投影输出从此是同一份内容。`AcpRuntimeDeps.model` 由 `createAcpRuntime` 透传、`rebindModel` 更新。`lastSource` 保留未夹紧原文：夹紧不单调（最新图片被折叠后旧图回到上限内），必须每轮重算；夹紧放在 `annotateView` 之后，因为底座追加的占位文本会改变 fingerprint。

**验证**：`scripts/acp-projection-pairing.test.ts` 新增 2 例（上限外的最旧图片不计价、不进投影，块 tokens 与「底座夹紧后计数」逐块相等；折叠最新图片后旧图重新计价）。红绿判据：把 `projectView` 的计价输入临时换回原视图，2 例转红（e2 块 8 vs 期望 17），恢复后 13/13 绿。ACP 相关单测 9 个文件 113 pass；11 个 `smoke-acp-*.ts` 全部 exit 0。真实会话重放（真实 `AcpRuntimeState` + kimi-code/k3.1-pro + 截图时刻的 journal 前缀）：`roundStatus.activeTokens` 505,568 → 358,664，投影只剩 5 张图；provider 消息部分 395,954，差 37.3K 是 chat template 每条消息约 71 tokens 的封装开销（host 块模型不计，纯文本会话同样存在，属已知残差）。`bun run check` exit 0。未做：真机 Tauri 验证（需重建并重启 host）。

**教训**：①挂在某个事件上的本地计数，必须问「这个事件之后、上线路之前，底座还会改写什么」——同一份视图在管道两端的口径可以不同；②卡片把 provider 锚定的总量与本地估算的分区混排，分区口径的偏差会直接表现为百分比失真；查看器被 usage 等比分摊掩盖不等于没有偏差（同 BUG-119）；③这类对齐复用底座函数而不是抄阈值（上限来自 catalog 且按宿主变化），并用「与底座夹紧结果逐块相等」做回归断言。

### BUG-185: Windows 点变更卡片「打开」全机卡顿数秒——编辑器探测无条件 `spawnSync(where.exe)` 堵死宿主 + 文件页首屏同步渲染 1500 行

**日期**：2026-12-18

**状态**：已修复。

**分诊**：②确认存量缺陷（Windows 特有，叠加上游 Bun 首次控制台子进程创建开销）。

**现象**：Windows 上点击 agent 输出下方 diff 汇总卡片（`RunChanges`）某一项的「打开」按钮，整台电脑卡数秒、鼠标都卡。

**根因**：两处叠加。①宿主主线程同步 spawn：点「打开」展开右栏 `FilePage`，标题栏 `FileTabActions` 的 `OpenWithMenu`（`prefetch=true`）立即发 `list_open_apps`；`host/editors.ts` 的 `resolveEditorDefAppPath` 注释写「先查安装路径再查 CLI shim」，实现却无条件先跑 `Bun.spawnSync(["where.exe", cmd])`（本机实测首次 `getFileOpenTargets` 耗时 3157–6102ms）。Windows 上 Bun 进程（含 `bun build --compile` 产物）首次直接创建控制台子进程会触发约 2.85s 的内核/安全软件等待（本机火绒 HIPS + Win11 26300；GUI 子进程 54ms、`cmd.exe` 24ms、后续子进程 15–50ms；`windowsHide:true` 无效），`spawnSync` 把单线程宿主事件循环整体冻结。②前端首屏长任务：`FvBody` 打开整文件首屏即同步提交 1500 行 DOM，再对最多 120K 字符跑 Shiki 主线程分词并二次提交 token spans；119KB TS 实测点击后连续 232+206+334ms 长任务（合计 772ms，最大帧间隔 550ms）。

**修复**：①`host/editors.ts`：`resolveWindowsCommandPaths` 改异步 `Bun.spawn` + 3s 超时（对齐同文件 `run()`），`resolveEditorDefAppPath` 先查 `appPath`/`appPathCandidates` 命中即返回、未命中才异步回退 `where.exe`，`getInstalledEditors` 并行探测并用在途 Promise 去重，`openInEditor` 补 `await`。②`ui-src/components/main/right/FilePage.tsx`：`FvBody` 在无 `reqRange` 且未滚动时首屏窗口缩为 `INITIAL_WINDOW_LINES = 200`（上下 spacer 仍按真实总行数算，滚动条高度不变；首次滚动由既有 `onScroll` 在绘制前 `flushSync` 扩回 1500 行滑动窗口）。③新增 `ui-src/components/main/right/usePanelSettled.ts` 并接入 `FvBody` 与 `RunDiffPage`：右栏从折叠展开时，把代码行/差异行挂载与 Shiki 分词推迟到 `#right` 展开过渡结束后；面板已展开且无运行中过渡时同步就绪，切文件不增加延迟（注意 Blink 在 rAF 之后的样式重算阶段才创建新 CSS transition，需等第二帧 rAF 再用 `getAnimations()` 判定）。

**验证**：新增 `scripts/editors.test.ts`（用微任务/`setImmediate` 顺序做零墙钟断言：bundle 命中不发起异步查询、CLI 回退不阻塞事件循环；修复前 2 红且 bundle 用例耗时 2967ms，修复后 2 绿）。`run-changes.test.ts` + `lightweight-diff-rows.test.ts` + `editors.test.ts` 合计 21 pass；`bun run check` 13 项门禁 + 前后端 typecheck 全绿；`bun run ui:build` 通过。`omp-desktop-test` 真宿主 + 无头 Edge CDP 实测同一 119KB 文件点「打开」：宿主 RPC >100ms 阻塞降为 0，`file_content` 15.2ms 到达，前端长任务 772ms → 56ms，最大帧间隔 550ms → 83.3ms；接入 `usePanelSettled` 后，200ms 展开滑动窗口内 >20ms 慢帧从 2–3 个（50ms + 83~100ms）降为 **0 个**（重内容在 `transitionend` 后挂载）。未做：真实 Tauri 窗口人工复测（交由用户验证）；非 git 会话且宿主此前未 spawn 过任何进程时，首次点击的 `where.exe` 回退仍有异步的 ~2.8s 系统首次 spawn 开销（不堵宿主与文件渲染，仅首次填充打开方式列表略慢）。`.md` 文件默认走 `MdSurface` 预览，27KB md 实测仍有 ~353ms 预览长任务（Streamdown 全管线，未在本次范围内改动）。

**教训**：①注释声明的顺序（bundle 优先、CLI 兜底）不等于代码执行顺序——有副作用的兜底查询必须放在短路返回之后；②宿主单线程事件循环里任何 `spawnSync` 都是全 session 冻结点，Windows 首次进程创建还叠加系统级秒级开销，发现逻辑一律异步 + 超时；③虚拟滚动窗口的首屏 band 不必等于稳态 band，spacer 按总行数计算时缩小首屏 band 既不改变滚动几何，又能把首帧 DOM 与分词量降一个量级。
