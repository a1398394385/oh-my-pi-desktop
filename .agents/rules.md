# 防回归铁律 (RULEs)

> 本文件列出本仓库"被破坏过"或"绕过代价极大"的规则。AI 改代码前**必须**先读本文件;review 时**必须**检查是否违反。
>
> 当前 15 条:体系随 [documentation.md §8](../docs/documentation.md) 建立于 2026-09-20,新 RULE 待真实事故或 Accepted ADR 背书后立入(判据:背书真实 + 可执行,见 §8「何时新增 RULE」)。

## 规则总览

| 编号 | 规则 | 影响范围 |
|------|------|---------|
| RULE-001 | 新增/修改工具标签必须同步扩展 host/translate-tool.ts 的参数白名单与结果摘要 | 前端渲染 + 宿主转发 |
| RULE-002 | 新增内嵌滚动容器必须 `overscroll-behavior: contain`,装饰元素不得放进滚动节点内 | 全部 UI 样式 |
| RULE-003 | 渲染函数必须纯渲染,RPC 请求只能由视图入口/事件处理器发起 | 全部 UI 渲染 + RPC |
| RULE-004 | 改动 import 区块禁止整行替换相邻 import;删改符号后必须核对本文件使用点 | host/ 与全部 TS 模块 |
| RULE-005 | 组件内的条件早退必须位于全部 hooks 之后 | 全部 UI 组件 |
| RULE-006 | 展开/详情渲染体不得无条件解引用异步到达的内容；整树必须包在 ErrorBoundary 内 | 全部 UI 渲染 |
| RULE-007 | 键盘上下导航切换选择的滚动列表必须绑定激活项 scrollIntoView 视口跟随 | 全部交互式列表与下拉浮层 |
| RULE-008 | 列出外部来源资产的宿主扫描必须复用底座来源判定,禁止自建目录枚举绕过来源开关 | host/ 资产发现层 |
| RULE-009 | 整文件回写源码必须显式 UTF-8,回写后必须核对非 ASCII 内容未变 | 全部脚本/生成器/批量改写 |
| RULE-010 | 升级 @oh-my-pi/* 底座版本后必须实跑 check 与 host:build,禁止只改 pin + install 就交付 | 依赖升级流程 |
| RULE-011 | 配额链路只允许 authStorage 的凭证与显式 env,禁止读取第三方工具的机器状态 | host/limits/ 全链路 |
| RULE-012 | 架构行数门禁走「域预算 + 单文件软硬线」,禁止再给单个文件写固定上限 | scripts/check-architecture.mjs |
| RULE-013 | 双端都渲染的状态帧禁止 `ws.send` 只发请求方,必须走扇出原语;新增共享帧必须登记 + 双通道断言 | host/ 全部推送点 + scripts/frame-fanout.json |
| RULE-014 | 相对时间（工作中 Ns / 已用时 / age）的起点必须由宿主随帧下发 epoch ms,禁止客户端就地取 `Date.now()` | host/wire + ui-src 展示层 |
| RULE-015 | 编译版应用禁止可被外部进程远程接管：不得启用 tauri `devtools` feature,Windows 非 debug 构建必须清掉 `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS` | src-tauri/ 壳层 |
| RULE-016 | 文件路径身份必须规范化比较；活跃会话不得仅凭磁盘列表缺行清槽 | host + ui-src 会话身份与生命周期 |

---

## 规则详情

### RULE-001: 新增/修改工具标签必须同步扩展 host/translate-tool.ts 的两处转发白名单

**规则**:在 `ui-src/components/chat/ToolRow.tsx` 给新工具加标签行(或改既有标签的摘要字段)时,必须同步检查并扩展 `host/translate-tool.ts`:
1. `toolArgsForUi()` —— 按工具白名单放行参数,新工具不加分支则前端只收到 `{}/path/files/content`;
2. `summarizeResult()` —— 按工具提取 `output/details`,新工具不加分支则展开卡永远「(无输出)」。

**Why**:UI 标签三层数据链路「底座事件 → translate-tool.ts 过滤 → 前端渲染」中,行能渲染 ≠ 有数据。BUG-001:新标签行渲染正常但展开卡全是 `{}` 与「(无输出)」,根因就是只改了渲染层。

**How to apply**:改 `ui-src/components/chat/ToolRow.tsx` 时 grep `toolArgsForUi` 与 `summarizeResult`,确认新工具名在两处都有分支且字段与 UI 摘要一致;大参数(questions/memories 等)过 `capValue()`。review  checklist:标签行出现新工具名 ↔ translate-tool.ts 同名词条成对出现。

**关联**:BUG-001

### RULE-002: 新增内嵌滚动容器必须 `overscroll-behavior: contain`,装饰元素不得放进滚动节点内

**规则**:给任何元素加 `overflow: auto/scroll` 使其可滚动时,必须同时判定它是否「内嵌」——祖先链上存在另一个滚动容器(本仓:`#stream`/`#rightBody`/`#setBody`/`#tasklist`/`#setNav`/`.welcome-screen` 等)即为内嵌,必须加 `overscroll-behavior: contain`。同时,装饰性元素(区域竖线、角标、装饰背景)必须用绝对定位伪元素等手段放在**外层非滚动节点**上,不得直接挂在滚动容器内。

**Why**:BUG-002 真实踩过两个坑,根因都是把滚动容器当成普通盒子:
1. scroll chaining——内嵌容器滚到顶/底后,剩余滚轮量与触控板惯性继续传给外层滚动区,用户滚一个小卡片却带动了整个会话流;
2. 绝对定位装饰(`.think-body::before` 竖线)属于滚动内容,随内容一起滚出视口。

**How to apply**:写 `overflow-y: auto` 时自问一句「它的祖先里有谁会滚?」——有 → 同行加 `overscroll-behavior: contain`;需要伪元素装饰 → 拆内层滚动节点,装饰留外层。豁免(不加):顶层滚动区(自身即区域唯一滚动层)、fixed 定位浮层菜单(无滚动祖先)、纯横向溢出容器(横向手势不会纵向传递)。review checklist:新增 `overflow(-y)?: auto|scroll` ↔ 相邻可见 `overscroll-behavior: contain` 或明确豁免理由。

**关联**:BUG-002

### RULE-003: 渲染函数必须纯渲染,RPC 请求只能由视图入口/事件处理器发起

**规则**:`render*()` 渲染函数体内禁止 `send(...)` 发 RPC 请求;数据拉取只能放在视图入口(按钮点击、页面激活、相关 done 消息处理器)发起。判据:若某消息 type 的响应处理器会调用渲染函数 R,则 R 体内不得发出触发该消息的请求——否则形成「渲染 → 请求 → 响应 → 再渲染」无限循环。

**Why**:BUG-003 真实事故——为让「已配置」徽标在登出后收敛,把 `send(get_all_providers)` 放进 `renderAddProviderView()`,而 `all_providers` 响应处理器也调用它,形成无限重绘:DOM 不断重建,hover 高亮闪烁、点击被吞。

**How to apply**:给渲染函数加请求前,先在 core.js grep 该消息 type 的响应处理器——若会调回本渲染函数,请求必须上移到入口。症状识别:UI hover 闪烁 + 点击无反应 ≈ 无限重绘。review checklist:渲染函数体内出现 `send(` ↔ 该消息的响应处理器不调回同一渲染函数。

**关联**:BUG-003

### RULE-004: 改动 import 区块禁止整行替换相邻 import;删改符号后必须核对本文件使用点

**规则**:在 `host/*.ts` 或任何 TS 模块的 import 区块插入新 import 时,只能**插入**——不得用「选中相邻既有 import 行 + 替换」的写法。任何被删除/被替换掉的 import 名(以及被替换的函数调用参数块中的每一行),必须立刻 grep 该符号在本文件的使用点,确认无残留引用。

**Why**:BUG-004(调用未 import 的函数 → ReferenceError 中断消息处理)与 BUG-011(ACP 提交插入 import 时整行吞掉 pty import → 前端断开即崩宿主进程)是同一根因的两次事故。本仓无 tsc/eslint 门禁,import 缺失只在运行期暴露,且暴露点常常是低频路径(WS close),启动冒烟看不见。

**How to apply**:改完 import 区块后跑 `grep -n "<被删符号>" host/host.ts`,逐个确认要么仍被 import、要么已无引用;host 改动后额外跑一次「连接 → 断开」存活冒烟(连一次 WS、收到 ready 后 close,断言进程仍在),覆盖 `close` 处理器路径。review checklist:diff 里出现 `-import ... from` ↔ 该行符号在本文件已无使用,或已被同文件其他 import 覆盖。

**关联**:BUG-004 / BUG-011

### RULE-005: 组件内的条件早退必须位于全部 hooks 之后

**规则**:函数组件里任何 `if (cond) return ...`（折叠态、空态、未就绪态）必须写在所有 `useState/useRef/useEffect/useLayoutEffect/useMemo/useCallback/useStore` 调用之后。组件已有早退分支时,新增 hook 只能插在早退**之前**。

**Why**:BUG-014 真实事故——`Sidebar` 的 `manageSnap` ref 落在 `if (collapsed) return` 之后,展开→折叠时 hooks 从 9 个变 8 个,React 抛 #300 并卸载整棵组件树(整界面白屏)。该早退分支长期无入口(⌘B 只在设置页登记未绑定),所以一直静默存在,直到快捷键把它接上才引爆。

**How to apply**:改组件前先扫 `return` 早退的位置,把 hooks 收拢到它上方;折叠/空态早退尤其要查(只在状态切换那一刻炸)。review checklist:diff 里新增 `use*(` 行 ↔ 该行位于其上方最近的 `if (...) return` 之前。

**关联**:BUG-014

### RULE-006: 展开/详情渲染体不得无条件解引用异步到达的内容

**规则**:凡「展开态由某个 `item.*Expanded` 标志驱动、展开体读取工具回包内容」的组件，`open` 判定必须同时校验内容对象存在（`open = item.xxxExpanded && !closing && !!内容`），展开体内不得对可能为 undefined 的嵌套对象直接取属性（`a.b.c`）。同时，React 根渲染必须始终包在 ErrorBoundary 内，禁止无边界裸 `root.render(<App/>)`。

**Why**:BUG-016——`ReadRow` 的 `open = item.readExpanded && !closing` 不看 `details.displayContent`，而「工具运行中默认展开」在 `tool` 帧就置位、内容要等 `tool_update`；目录读取则永远没有 `displayContent`。渲染异常无边界 → 整窗口黑屏。BUG-014 是同症状的第二次（hooks 顺序），两次都因缺边界而丢现场。

**How to apply**:写/改 `*Row.jsx`、`ExpandableRow`、`ReadRow` 这类展开组件时，检查展开体里每一处属性链——内容来自 `tool`/`tool_update`/RPC 异步帧的一律加 `?.` 或把存在性并入 `open`。review checklist:diff 里出现 `Expanded && <` ↔ 同行或上方有内容存在性判定。全站同类点已审计（BashRow/CmdCard/ContentCard/EditBrief 均有 `||` 兜底，仅 ReadRow 曾漏）。

**关联**:BUG-016 / BUG-014

### RULE-007: 键盘上下导航切换选择的滚动列表必须绑定激活项 scrollIntoView 视口跟随

**规则**:凡支持通过键盘上下箭头（ArrowUp / ArrowDown）在子项间切换选中态的滚动列表或下拉浮层（搜索框下拉、命令面板、自动补全、下拉菜单等），必须实现选中项自动滚动进可视区域（`scrollIntoView({ block: "nearest" })`），且筛选关键词变更重置选中项时必须复位滚动容器至顶部（`scrollTo({ top: 0 })`）。

**Why**:BUG-018 多次踩坑。内嵌滚动容器（`overflow-y: auto`）不会自动随 state 里的 `selectedIndex` 或 class 变化而滚动，仅更新索引导致可视区外的选中项对用户不可见，体验严重降级。

**How to apply**:给滚动容器绑定 `listRef`，以 `useEffect` 监听 `selectedIndex`（或通过键盘导航标记区分鼠标 hover 与按键），对激活元素执行 `el.scrollIntoView({ block: "nearest" })`；搜索词改变重设为 0 时调用 `listRef.current?.scrollTo({ top: 0 })`。review checklist:出现 `ArrowDown`/`ArrowUp` 修改选中 index ↔ 必有 `listRef` / `scrollIntoView` 联动。

**关联**:BUG-018

### RULE-008: 列出外部来源资产的宿主扫描必须复用底座来源判定,禁止自建目录枚举绕过来源开关

**规则**:宿主侧任何「枚举外部工具目录/配置并列表展示」的资产发现(技能、MCP 等)必须复用底座的来源判定:项级 `disabledExtensions` 之外,还要过来源主开关(底座 `isProviderEnabled`,设置键 `disabledProviders`)与用户级 opt-in(底座 `isUserSourceEnabled`,设置键 `enabledProviders`);用户级 claude/codex 目录另有技能级兼容开关 `skills.enableClaudeUser` / `enableCodexUser`。项目级目录只受主开关约束。禁止用 `loadCapability(..., { includeDisabled: true })` 让页面看到比运行时更多的外部来源(该选项等于 `includeOptOutUserSources`,会绕过 opt-in)。

**Why**:BUG-025——`host/assets.ts` 自建目录扫描硬编码 `~/.claude/skills` 等外部目录,只查项级开关不查来源开关,于是扩展页关掉来源后技能/MCP 页仍列出该来源资产(会话侧实际不加载),页面与现实不一致;底座 `filterProviders` 本来已按 `disabledProviders` 过滤,自建扫描等于把判定复制了一份并丢掉。

**How to apply**:新增/修改 `host/assets.ts` 内任何 `{ dir, provider }` 源列表时,列表循环里必须有 `isAssetSourceOn(provider, level)`(或等效的来源判定)在扫描前 continue;给 `loadCapability` 传参时不要带 `includeDisabled`,除非该调用专门为扩展中心这类「管理面板」服务。review checklist:diff 里出现新的 `path.join(os.homedir(), ".xxx"...)` 外部目录 ↔ 同一路径集合上有来源判定;出现 `includeDisabled: true` ↔ 该函数不是管理面板。回归验证:`bun scripts/probe-asset-sources.ts`(四组来源开关断言,改前红)。

**关联**:BUG-025

### RULE-009: 整文件回写源码必须显式 UTF-8,回写后必须核对非 ASCII 内容未变

**规则**:任何「读出全文 → 改写 → 写回」的操作(脚本批量替换、格式化、生成器、编辑器之外的文本通道)必须两个方向都显式 UTF-8:Node `fs.readFile(f, "utf8")` / `Buffer` + `TextDecoder`(默认 UTF-8);Python `open(f, encoding="utf-8", newline="")`;PowerShell 必须 `-Encoding utf8`,禁止依赖 `Get-Content`/`Set-Content`/`Out-File` 的 ANSI 默认值。回写后**必须**核对:diff 只命中预期行,且非 ASCII 文本零变化(乱码标记字符 `鈹 锛 銆 鈥` 与 U+20AC 计数为 0、抽查一段中文、`--numstat` 行数合理)。

**Why**:BUG-026——`9b077bd` 一次整文件回写把 `ui/style.css` 504 行中文注释变成 `鈹€鈹€ 涓诲璇濆尯鍩熸秷鎭竷灞€...` 这类双重编码乱码:UTF-8 字节被按中文 ANSI(CP936) 解码后重新以 UTF-8 写出,非法字节对按 `?` 兜底还吃掉了 ASCII 字节。文件仍是合法 UTF-8(grep/`file`/agent 读到的都是乱码但没有任何报错),坏点混在正常 diff 里直接提交,恢复不可逆(`?` 处字节已丢)。同批回写还夹带了真实代码改动,使「整份取父版本」的粗暴恢复方式失效。

**How to apply**:写批量改写脚本前先确认读/写两侧都显式 UTF-8;写回后立刻跑门禁 `bun run check:encoding`(或 `node scripts/check-encoding.mjs`;给未跟踪文件用 `node scripts/check-encoding.mjs <file>`)。门禁三项:非法 UTF-8 字节、乱码特征字符(GBK 误读 UTF-8 的标点/外来字母/PUA 残片)、双重编码指纹(阈值经 67455 行干净语料校准:0 误报、对坏版本召回 493/507 行)。提交侧由 `scripts/hooks/pre-commit` 拦暂存区——经全局 `~/.git-hooks/pre-commit` 在 gitleaks 之后链式调用;禁止把 `core.hooksPath` 指向仓库内目录,那会屏蔽全局密钥扫描(`--no-verify` 绕过需在 commit 描述写明理由)。确需在文档里引用乱码做证据,把该文件加进 `scripts/check-encoding.mjs` 的 `EVIDENCE_DOCS`(仅豁免乱码指纹,编码合法性仍查)。给 agent 的整文件改写任务(含 `scripts/`、`host/` 里的生成器)同样适用。review checklist:diff 里出现大段非 ASCII 中文改动 ↔ 是否预期;出现无 `encoding=` 的 `open(`、无 `-Encoding utf8` 的 `Set-Content`、`toString("latin1"/"binary")` ↔ 该处是否真的在处理非 UTF-8 数据源。真出事时的恢复顺序:先用「引入该次改动的提交 diff 的 `-`/`+` 行对」逐 hunk 精确回填,不要反解乱码(本例反推会漏 2/3 的行)。

**关联**:BUG-026

### RULE-010: 升级 @oh-my-pi/* 底座版本后必须实跑 check 与 host:build,禁止只改版本号就交付

**规则**:改动 package.json 里任何 `@oh-my-pi/*` 版本 pin(或重装 node_modules)后,必须依次实跑 `bun run check` 与 `bun run host:build`,两者全绿才算升级完成。check 内含 `check-omp-imports`(`scripts/check-omp-imports.mjs`):对 `host/host.ts` 与 `scripts/build-host.ts` 干跑 `bun build --target=bun`(打包不执行、链接期校验命名导出),底座导出改名或子路径 exports 删除会在此显式报错。仓库若带 `patches/@oh-my-pi/*.patch`,升级时该 patch **必须按新版本原始文件重新生成**(拉 tarball → GNU patch 打意图改动 → `diff -u` 重出 hunk、同步文件名与 `patchedDependencies` key),禁止照抄旧 hunk 行号或只改上下文;安装后判据是「安装结果与期望内容逐文件一致」,不是 `bun install` 不报错。升级收尾必须跑一次**产物冒烟**(至少 exe 启动到 READY、`~/.omp/natives/<ver>/` 重建)。

**Why**:BUG-036——底座 18.5.0 把版本哨兵方案重构为版本戳,`build-host.ts` 深路径 import 的导出名消失,`host:build` 加载期即炸;本仓 tsconfig 只覆盖 ui-src,`host/` 与 `scripts/` 对底座的子路径(`pi-tui/chat/transcript-entry` 等)与深路径(`pi-natives/native/...`)依赖零静态门禁,不实跑无从发现。上游对这两类取用路径不承诺稳定。BUG-065——18.8.6→18.10.3 两处静默失败:照抄旧行号的补丁被 bun 按行号落到错误位置(文件"能解析、语义全歪",只有 check-omp-imports 打包时才炸),以及上游 18.10.0 把 pi-natives 内嵌 addon 清单换成 zstd 帧协议后编译产物启动即崩——两者都不以「补丁冲突」形式报错。

**How to apply**:升级流程固定为:改 pin → 按新版本重新生成 patch → `bun install` → 逐文件比对安装结果 → `bun run check` → `bun run host:build` → 跑 exe 冒烟 → 需要发版再走 ui:build + tauri build。check 报 `No matching export` / `Could not resolve` 时按报错同步调用点(深路径参照 BUG-036 的内联处理)。check-omp-imports 报语法级怪错(`Unexpected ?` 之类)指向 node_modules 底座源码时,先怀疑 patch 错位而不是底座坏了;产物起不来时先查 `docs/PITFALLS.md` 的 native 内嵌清单协议条目(镜像来源永远是上游 `packages/natives/scripts/embed-native.ts`)。注意守卫的 tree-shake 边界:干跑只对「真实调用点」的漂移可靠,升级后仍须实跑 host:build 兜底。review checklist:diff 含 `@oh-my-pi/*` 版本变化 ↔ 同一改动内出现过 patch 重生成、check 与 host:build 的执行记录。

**关联**:BUG-036、BUG-065

### RULE-011: 配额链路只允许 authStorage 的凭证与显式 env,禁止读取第三方工具的机器状态

**规则**:`host/limits/index.ts` 的 `VENDOR_SPECS` 映射到的 vendor fetch,**只能**使用调用方传入的凭证(来自 `authStorage.getApiKey`)与显式 env 通道。禁止 vendor 自己去读任何第三方工具的机器状态:`~/.claude`、`~/.codex`、`~/.cline`、`~/.zcode`、`~/.grok`、`~/.factory/.env`、OpenCode 的 `auth.json`、Cursor 的 tokscale 凭据与 `state.vscdb`、MiMo Desktop 的 cookie 库、以及任何查询用 CLI 的 spawn。无凭证时的正确结果是 `notConfigured`,不是「本机扫一下」。

**Why**:移植 token-monitor 时把上游「零配置也能出数」的本地发现 lane 一并搬了进来,后果是配额卡可能显示**另一个账号/另一个工具登录态**的数据,且发起方是 OMP 的 RPC(用户以为是自己配的凭证)。用户明确要求去除全部本地兜底。

**How to apply**:新增/修改 vendor 时先问「这份数据从哪来」:只有 options 字段(由 index.ts 从 authStorage 构造)、`deps` 注入、或显式 env(`TOKEN_MONITOR_*`/厂商 token 名)算合规;出现 `os.homedir()`/`Library/Application Support`/`state.vscdb`/`child_process.spawn`/keychain/`node:sqlite` 读第三方库即为违规。适配层约定:无凭证时 index 直接返回 `notConfigured` 且**不调用** vendor(没有 `native` 开关了);env cookie 型供应商(stepfun/typesafe/alibaba/commandcode/ollama)保持「不吃 API key,只认 env」的既有惯例。回归验证:`host/limits/vendor/` 下任何新增读取点都必须有对应冒烟——假 HOME 里种带标记串的本机态文件 + `PATH=/nonexistent`,跑 vendor fetch 断言结果里不出现该标记串、零子进程。

**关联**:无(BUG 未单独立账,见 2026-10-08 会话)

### RULE-012: 架构行数门禁走「域预算 + 单文件软硬线」,禁止再给单个文件写固定上限

**规则**:`scripts/check-architecture.mjs` 的行数约束分三层——`DOMAIN_BUDGETS`(同域文件合计封顶,域内可自由长大)、`FILE_CAPS`(必须保持薄的个别文件,目前只有 `host/main.ts`)、全局 `FILE_SOFT_CAP`(700,只对本次改动触及的文件告警)/`FILE_HARD_CAP`(1500,失败)。2026-10-21 之前的逐文件「只降不升」常量已废弃:新增约束必须落在这三层里,禁止再为单个文件手写行数上限。

**Why**:旧的逐文件棘轮把每个文件钉死在拆分时的行数,3 行改动会被迫先拆出 50 行,奖励碎片化、惩罚内聚;而结构约束的真实护栏是 `scripts/check-host-boundaries.mjs`(声明边 + 孤儿符号),行数只是廉价的代理指标。

**How to apply**:文件过软线时优先按职责拆分;确实需要增长时确认所属域预算仍有余额,或把新职责放进同域新文件(自动计入域总量)。调高域预算必须在提交信息里写明理由与当前用量;给单文件加 `FILE_CAPS` 只允许用于「必须保持薄的调度壳/入口」,不得用于业务模块。

**关联**:无(BUG 未单独立账,见 2026-10-21 会话)

### RULE-013: 双端都渲染的状态帧禁止 `ws.send` 只发请求方——必须走扇出原语，新增共享帧必须登记并补双通道断言

**规则**:桌面端（本机 socket）与远程控制端（LAN socket）各自持有一份 UI 状态。凡「另一端也渲染」的帧（模型/推理档位、屏幕控制、计划模式、设置快照、权限模式、标题、完成/卸载通知、池快照），发送必须走下列原语之一，禁止裸 `ws.send`：
- `host/state.ts` 的 `sendSessionState(ws, entry, data)`：请求方 + 其余 attached socket（去重；会 toast 的回执不能重发）；
- `host/frames.ts` 的 `pushSettings()`：`eachUiWs` 广播的设置快照；
- `entryBus(entry)`：该会话全体 attached 通道；
- `eachUiWs(fn)`：全局帧。

共享帧清单登记在 `scripts/frame-fanout.json` 的 `broadcast` 数组（SSOT），`scripts/check-frame-fanout.mjs` 在 `bun run check` 里强制：登记过的帧只要出现裸 `ws.send`/`bus.send`、且所在函数不是扇出 helper，即失败。确属只给请求方的回执（如 `get_settings` 的读取回执、`set_desktop_env` 的 restartHint）必须在同一行写 `// fan-out: requester-only — 理由` 豁免。新增共享帧 = 加进 `broadcast` 数组 + 在 `scripts/smoke-dual-channel.ts` 补一条 `m.type === "<frame>"` 断言（脚本会打印尚未覆盖的帧）。

**Why**:BUG-100 一次性暴露 6 个现象，其中 5 个是同一形态复发（`session_model`/`session_thinking`/`cycle_model`/`computer_mode`/`settings`/`approval_mode` 全是裸 `ws.send`），而 `plan_mode` 早就在用 `entryBus`、远程密钥重生成早就在用 `eachUiWs`——说明靠记性不可靠：漏一处只是「另一端不动」，没有报错、没有日志、重开会话自愈，review 时极易滑过。远程的 `set_model`/`set_thinking`/`set_computer_mode`/`set_plan_mode` 又不在 `REMOTE_WRITE_DENYLIST` 里，双向可达。

**How to apply**:写新 RPC 时先问一句「这个帧另一端渲染吗」——是就把帧名加进 `frame-fanout.json` 并用扇出原语发送；不确定时按「另一端渲染」处理（多推一份幂等帧的成本远低于静默不同步）。改既有 `ws.send` 前先 `grep` 帧名在 UI 的 `ui-src/store/wsHandlers/` 里落到哪个 store 片段：落 `openSessions`（会话域）用 `entryBus`/`sendSessionState`，落全局 store 用 `eachUiWs`/`pushSettings`。门禁只查代码路径，双端真机行为仍由 `scripts/smoke-dual-channel.ts` 兜底。

**关联**:BUG-100

### RULE-014: 相对时间（工作中 Ns / 已用时 / age）的起点必须由宿主随帧下发，禁止客户端就地取 `Date.now()`

**规则**:任何「从 X 时刻起算」的展示（工作/流式计时、子代理用时、活跃时长、后台任务时长、列表 age），起点的唯一来源是宿主下发的 epoch ms 字段，且该字段在**每一个能重建该状态的帧**上都要带：
- 会话运行窗口 → `PoolEntry.activeStartedAt`，随 `session_created` 的 `busySince` 下发（`host/session-snapshot.ts`）；
- 子代理 → `registeredAt` + `usage.durationMs`；
- 会话统计 → `session_stats` 的 `statsAt`（与 `activeMs` 同一次采样）。

客户端只允许用这些宿主时间戳做 `now - ts` 的差，禁止把「本端第一次看到该状态的时刻」当起点——那等于把传输延迟和打开时机算进业务时长。

**Why**:BUG-100 里桌面显示「工作中 64 分 48 秒」、远程打开后从 0 秒重新起算；更糟的是中途打开的会话在长时间工具调用期间没有任何帧，客户端连补写的触发点都没有。同一课在 `hitRate`/`statsAt` 上早已付过学费（`receivedAt` 的注释写明「用落地时刻会把时长回退一个传输延迟」）。

**How to apply**:新增计时展示时，先在 host 侧找/加负责该状态的对象上的 `*StartedAt` 字段，把它加进快照帧；客户端用 `entry.turnStartAt = msg.busySince ?? null` 这类种子初始化，并在 `useEffect` 里做 250ms 轮询重算（`setInterval(1000)` 与起点不同相，主线程阻塞时会被压缩）。跨端一致性自检：两端在运行中打开同一会话，显示的秒数差应 < 2s。

**关联**:BUG-100

### RULE-015: 编译版应用禁止可被外部进程远程接管

**规则**:`src-tauri/Cargo.toml` 的 `tauri` 依赖**禁止**启用 `devtools` feature;Windows 非 debug 构建必须在创建 webview 之前清掉 `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS`(`src-tauri/src/lib.rs` 的 `run()`)。debug 构建(`bun run dev`)不受影响——devtools 在 `cfg(debug_assertions)` 下自动可用。

**Why**:tauri 的 `devtools` feature 语义是「让 **release** 构建也保留 devtools」;一旦打开,`tauri-runtime-wry` 会 `with_devtools(true)`,wry 随即在 macOS 上 `WKWebView.setInspectable(true)`(Safari Web Inspector 可附着并驱动页面)、Windows 上 `SetAreDevToolsEnabled(true)`——打包发布的应用就能被本机任意进程接管。Windows 还有第二条口子:WebView2 把 `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS` 追加在自身参数**之后**(同名开关后者生效),因此继承来的 `--remote-debugging-port` 在 release 里同样能开 CDP。

**How to apply**:验证通道需要 devtools / CDP 时只能跑 `bun run dev`(debug 构建),不要把 feature 加回 `[dependencies]`。Windows 侧要真机验证 CDP 时,同样用 `tauri dev`,release 构建里那条环境变量会被壳层丢弃。改动这两个位置后至少跑 `cargo check` 与 `cargo check --release`(后者确认 wry 的 devtools 代码在 release 里被编译掉)。

**关联**:2026-10-24 安全加固(无 BUG 账),文档见 `docs/DEVELOPMENT.md` §Verification channels

### RULE-016: 文件路径身份必须规范化比较，活跃会话视图不得仅凭磁盘列表缺行清槽

**规则**:Windows 上同一文件可能以不同大小写进入请求、磁盘扫描与内存池。凡路径用于判断对象身份——会话池查询、`load_session`、删除、历史位置匹配、列表去重——必须统一经 `normalizePathForComparison`（或同一语义的共享 helper），禁止对原始路径做 `===` / `Map` 精确键判断。原始拼写只用于展示与既有 UI 寻址，不得反向决定对象是否存活。

活跃会话仍由宿主池快照持有时，`session_list` 磁盘缺行或拼写变化不得清槽回 welcome；真正的视图销毁必须由宿主生命周期帧（当前为 `session_unloaded`）确认。新写任何「列表对账 → 移除当前对象」逻辑时，必须先检查是否已有权威存活信号。

**Why**:BUG-180 中，磁盘扫描与 `activePath` 的大小写不同，前端误判当前会话消失而闪回 welcome；重进时池查询再次精确匹配失败，可能给同一 journal 开第二个 manager，最终由 OMP 自己的写入触发「其他进程写入」。BUG-179 是另一条放大链：忙态误判放行卸载后，孤儿写入也会制造同一告警。两种症状都不能先归因于用户开了第二个实例。

**How to apply**:改会话路径相关代码时，review checklist：①所有身份比较是否共用规范化 helper，且覆盖 `previousPaths`；②列表刷新是否保留 live pool 已下发的展示拼写；③清槽是否以宿主出池为准，而非单次磁盘扫描；④Windows 回归是否同时覆盖 `C:\...` / `c:\...` 的加载复用、删除清池和列表对账。最低验证：`OMP_PROFILE=omp-desktop-test bun test scripts/session-list-reconcile.test.ts --pool=forks --poolOptions.forks.singleFork` + `bun scripts/smoke-delete-session.ts`；涉及完整首条消息链路时再跑编译宿主 create → prompt → terminal turn → list 冒烟。

**关联**:BUG-180 / BUG-179 / BUG-013
