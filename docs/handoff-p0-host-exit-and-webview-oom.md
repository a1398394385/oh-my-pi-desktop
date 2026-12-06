# 交接：三起 P0（宿主静默退出断连 / WebView2 渲染进程 OOM 卡死 / 侧栏列表帧延迟）

**日期**：2026-11-28
**状态**：根因已定位，均未修复；修复后按 documentation.md §2 登记到 `.agents/BUGS.md`
**环境**：Windows 10.0.26200 / OMP Desktop（安装版由最新源码编译，用户确认）/ profile `omp-desktop`

## 0. TL;DR

| 编号 | 现象 | 根因（一句话） | 修复落点 |
|---|---|---|---|
| P0-A | 界面显示「已断开」，持续 131s，无自动恢复，只能重启应用 | 宿主进程退出码非 86 时，外壳既不重启宿主也不上报错误，前端拿着死端口无限重连 | `src-tauri/src/lib.rs:224-266`（退出处理）；前端 `ui-src/store/ws.ts` 重连循环 |
| P0-B | 窗口直接卡死、点击无任何反应，宿主仍在正常工作 | WebView2 渲染进程 OOM 崩溃（`0xe0000008`），wry 0.57.0 未监听 `ProcessFailed`，没有人 reload webview | 外壳注册 `ICoreWebView2::add_ProcessFailed` → `Reload()`；UI 侧降内存 |
| P0-C | 发送消息后左侧栏会话行不立即出现，实测 10 秒内自行出现 | 列表帧 `buildSessionListPayload` 每次全量扫盘（188 会话实测 0.72–0.81s），且刷新无 single-flight，并发调用线性叠加（实测连续 15 次升到 11s） | `host/rpc/session.ts:45`（全量构建）、`:228`（无合并）；先做 single-flight + 增量扫描 |

三起故障**互相独立**。A、B 同晚相隔 9 分钟先后出现；B 之后的第一次重启产生了宿主重叠，留下会话文件分叉（见 §5）。C 是长期存在的性能型缺陷，修复 BUG-181 后仍然可见。

## 1. 证据源（全部只读）

| 用途 | 路径 / 命令 |
|---|---|
| 宿主日志（jsonl，按启动 pid 分文件） | `~/.omp/profiles/<profile>/logs/omp.<date>.<pid>.log` |
| 外壳退出时刻（窗口状态插件落盘） | `%APPDATA%\com.xys.omp-desktop[.dev]\.window-state.json` 的 mtime |
| 进程创建时间 / 命令行 | `Get-CimInstance Win32_Process \| ? Name -match "omp-desktop\|omp-host"` |
| 渲染进程崩溃 | `Get-WinEvent -FilterHashtable @{LogName="Application"; Id=1000}` |
| 前端断连文案 | `ui-src/i18n/locales/ui/misc.zh.ts` `connDiag*` → 组件 `ui-src/components/main/ConnBanner.tsx` |

宿主日志文件名里的 pid 是该进程启动时的 pid；同一文件里可能出现其它 pid 的行（fork 子进程继承日志句柄），判断负责人进程要看首行时间与自身 pid。

## 2. P0-A：宿主静默退出 → UI 永久断连

### 2.1 现象

界面顶部诊断横幅：「OMP Desktop 连接诊断 / 等待时长: 131s / 状态: 已断开」，之后持续断连，无论等多久都不恢复；重启应用立即恢复。

### 2.2 时间线（本地时间 UTC+8）

| 时间 | 证据 | 事件 |
|---|---|---|
| 01:19:15 | `omp.2026-11-28.33024.log` 首行 | host 33024 启动（外壳同期，未单独记录） |
| 01:44:05 | `omp.2026-11-28.46136.log`（仅 6 行，4 秒后静默） | 同 profile 第二个宿主出现又消失，身份未确认（见 2.5） |
| 01:48:07.112 | 33024 最后一条日志（`agent_end ... stopReason:stop`） | 宿主最后一条输出 |
| **01:48:26** | 01:50:37 − 131s | 前端判定断连（`ws.onclose` → 「已断开」） |
| 01:50:37 | 用户诊断快照（UTC 17:50:37.429Z） | 断连已持续 131s |
| 01:51:11.17 | `%APPDATA%\com.xys.omp-desktop\.window-state.json` | **旧外壳仍存活**，此刻才正常退出 |
| 01:51:13 | `Win32_Process` 创建时间 | 新外壳 55448 + 新宿主 52872 |

判定依据：旧外壳在 01:51:11 才落盘窗口状态，说明 01:48:26 ~ 01:50:37 期间 **UI 活着、宿主没了**，外壳没有拉起新宿主。Windows 事件日志该时段无 `Application Error`/`WER` 记录 → 宿主不是原生崩溃。

### 2.3 根因

`src-tauri/src/lib.rs` 的 stdout 读取线程（spawn_host 内，约 204-266 行）：

```rust
// stdout EOF = host exited
if exit_code == Some(86) {
    // 仅此分支：清 state.url、按 RestartGate 限速重启
    spawn_host(...)
}
// 其它退出码：什么都不做 —— url 保留（死端口）、error 不设
```

后果链：

1. `HostState.url` 保留旧端口，`error` 为空；
2. 前端 `ws.ts` 的 `connect()` 每次 `invoke("ws_url")` 都立即拿到死端口；
3. `new WebSocket(死端口)` 必然失败 → `ws.onclose` 设「已断开」→ `scheduleReconnect`（延迟 100ms…3s 封顶，`ws.ts:186-191`）无限循环；
4. `ConnBanner`（阈值 30s，`ConnBanner.tsx:16`）只展示诊断，不提供恢复动作；
5. 唯一出路是用户重启整个应用。

`ws.ts:84-89` 的 `ws_url` 失败重试**只覆盖「宿主从未 READY」**（`host-exit-early` / `host-not-ready`），不覆盖「READY 之后退出」。

### 2.4 已排除

- **内存看门狗 86**：若为 86，外壳会重启并清 url，UI 会显示「连接中」而非持续 131s「已断开」；且新宿主 52872 的父进程是**新外壳 55448**，不是旧外壳的重启（旧外壳 01:51:11 才退出）。
- **原生崩溃**：事件日志无 Application Error。
- **前端不重试**：代码确认每 ≤3s 重试一次，131s 约 40 次，全部打在死端口上。

### 2.5 未确认（交接必须处理）

1. **宿主 33024 的真实退出码与死因**。Windows GUI 子系统下宿主 stderr 经 `eprintln!("[host] {line}")` 输出到无控制台的外壳（`lib.rs:196-201`），**全部丢失**；宿主 stdout 只解析 `READY`，其余行丢弃。这是本起 P0 唯一的观测盲区。
2. **01:44:05 的 46136 身份**：6 行内容与宿主启动序列完全一致（model discovery ×3 / settings / proxy / OAuth），但 4 秒后静默且无 `Session moved` 之类后续，更像是「起了就退出的一次性宿主」（CLI 或探针），无法证明与主宿主互杀。
3. 更早是否发生过：底座日志只保留「当前 + 前 4 个自然日、每进程每天一份」（oh-my-pi 仓库 `packages/utils/src/logger.ts` 的 `RETAINED_STALE_LOG_DAYS`），且生产 profile 在 11-27 20:46 之前无日志，**无法排除**。

### 2.6 修复建议

**A1（治本，必做）**：`ready` 之后**任何**退出都进入重启路径，不再只认 86。

- 清 `state.url`（否则前端永远拿到死端口）；
- 设置 `state.error = "host-exited:<code>"`（新增错误码，前端 `HOST_BOOT_ERRORS` 映射一条翻译文案）；
- 复用现有 `RestartGate` 限速（连续快速重启 >3 次停止，提示 `host-restart-stopped`），避免崩溃循环。

权衡：重启宿主会中断进行中的 agent turn；但 journal 逐条同步落盘，重启后可恢复会话，可接受。若不想自动重启，至少必须清 url 并给出「宿主已退出，点击重启」的动作面，不能让 UI 停在假连接状态。

**A2（观测，必做）**：外壳把 `[shell]` 与 `[host]` 的 stderr、宿主退出码写入 `~/.omp/profiles/<profile>/logs/shell.log`（或窗口日志目录）。没有这一条，同类事故仍然无法定位死因。

**A3（体验，可选）**：`ConnBanner` 增加「重启宿主」按钮（新 tauri command：kill + spawn + 重新 `ws_url`），避免必须重启整个应用。

### 2.7 验证

1. 用测试 profile 启动外壳（禁止污染 `default`/`omp-desktop`）：`bun run dev` 或 `OMP_PROFILE=omp-desktop-test`。
2. 确认 UI 连接成功后，`taskkill /F /PID <omp-host.exe pid>`（模拟非 86 退出）。
3. 断言：外壳在限速窗口内拉起新宿主；前端在数秒内显示「连接中」→ 已连接；会话列表与进行中会话可恢复。
4. 回归：`taskkill /F` 连续 4 次，断言第 4 次后停止重启并显示 `host-restart-stopped`。

### 2.8 风险

- 自动重启 + 现有 `RestartGate` 的「5 分钟内稳定则清零」逻辑必须一起验证，否则崩溃-重启循环会放大 CPU。
- 新宿主启动时旧宿主可能仍在退出中（本次 01:59 已观察到重叠窗口）；会话所有权冲突由底座 `open-elsewhere` 机制兜底，但会在 UI 留下重复会话文件（§4）。

## 3. P0-B：WebView2 渲染进程 OOM → 窗口冻结

### 3.1 现象

应用窗口保留最后一帧画面，点击、滚动、输入全部无反应；任务管理器里外壳 `Responding=True`，宿主持续工作并写日志。只能强杀/重启应用。

### 3.2 证据

Windows 事件日志 `Application` / `Application Error` (1000)，2026-11-28 01:57:15：

```
出错应用程序名称: msedgewebview2.exe
版本: 158.0.4370.45
出错模块名称: KERNELBASE.dll  (+0xc408a)
异常代码: 0xe0000008
出错进程 ID: 0xB45C (46172)
Faulting 应用路径: C:\Program Files (x86)\Microsoft\EdgeWebView\Application\158.0.4370.45\msedgewebview2.exe
Report ID: 28d589e4-5263-4c3e-acd0-15f889ad44d7
```

`0xe0000008` 是 Chromium 的固定 OOM 崩溃码：`base::TerminateBecauseOutOfMemory` 在内存分配失败时 `RaiseException(0xE0000008, EXCEPTION_NONCONTINUABLE, …)`，落在 `KERNELBASE.dll` 的 `RaiseException` 上，与偏移一致。Crashpad `reports/` 目录为空，没有本地 dump。

同期宿主（52872）日志**完全正常**：01:58:29 `todo nudge`、01:58:55 `agent_end`、01:59:23 `agent_end` —— 证明是纯前端进程死亡。

历史同码崩溃（`Application Error` 过滤 `msedgewebview2`，最近 400 条事件窗口内仅这 3 条）：

| 时间 | runtime | pid |
|---|---|---|
| 2026-10-06 17:48:19 | 154.0.4258.53 | 27036 |
| 2026-10-06 19:27:33 | 154.0.4258.53 | 33464 |
| 2026-11-28 01:57:15 | 158.0.4370.45 | 46172 |

10-06 两条的归属（是否本应用）无法确认：WER 报告已清理，事件日志不含命令行。

### 3.3 根因

`wry 0.57.0` **没有任何 `ProcessFailed` 处理**：

```
grep -r ProcessFailed ~/.cargo/registry/src/*/wry-0.57.0/src/
→ No matches
```

`src-tauri/src` 也没有（`grep ProcessFailed|process_failed` → 无匹配）。

WebView2 的语义：渲染进程（`--type=renderer`）崩溃后，宿主收不到任何回调就**不会重载或报错**，窗口保持最后画面、输入无人处理 —— 与用户描述完全一致。Tauri 2 也未在更高层补这个事件。

**为什么 OOM**：未取得渲染进程崩溃前的内存曲线（进程已死、无 dump）。可解释的高内存来源是长会话里的图片块：`ui-src` 直接渲染原图（`blob:` 引用由宿主 BlobStore 提供），本地历史中存在单个会话 112 张 1568×882 截图；解码后每张约 5.4MB RGBA。这一条是**推断，未验证**。

### 3.4 修复建议

**B1（兜底，跨平台，最小改动）**：前端每 2s 向 `window.__TAURI__.event.emit("ui-heartbeat")`；外壳侧 15s 收不到心跳就 `webview.reload()`。不依赖 COM，Windows/macOS 都适用。

**B2（Windows 正解）**：通过 `app.get_webview_window("main").with_webview(...)` 拿到底层 `ICoreWebView2`，注册 `add_ProcessFailed`；`COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED` 时调用 `Reload()`。`windows` crate（0.62）已在依赖中，无需新依赖。

**B3（降内存，治本方向）**：图片改缩略图 + 视口懒加载；长会话列表虚拟化。需单独评估，风险面大。

**B4（观测）**：UI 周期上报 `performance.memory`（或 `measureUserAgentSpecificMemory`）到宿主日志，为下一次 OOM 留下内存拐点。

### 3.5 验证

1. 启动应用（测试 profile），确认界面可用。
2. 列出 WebView2 子进程：`Get-CimInstance Win32_Process | ? Name -eq "msedgewebview2.exe"`，找到 `--type=renderer` 的那个（父进程为 WebView2 浏览器进程）。
3. `taskkill /F /PID <renderer pid>` 模拟 `RenderProcessExited`（比构造 OOM 可控，走的正是同一条 `ProcessFailed` 回调）。
4. 修复前预期：窗口冻结、无任何恢复。修复后预期：≤ 数秒自动 `Reload()`，回到可用界面（未提交的草稿可能丢失，见 3.6）。
5. 若做 B1：直接冻结渲染线程（但对 UI 线程注入不可行），可改用 `Stop-Process -Id <gpu/browser>` 观察心跳超时路径。

### 3.6 风险

- `Reload()` 会丢失前端内存态：输入框草稿、未落盘的右栏布局调整、正在进行的拖拽。恢复后应至少保住已持久化的会话与设置（localStorage 内）。
- 若 OOM 由单个超大会话触发，reload 后会再次复现 —— B1/B2 只是止血，B3 才是根因。

## 4. P0-C：发送消息后侧栏会话行延迟（10 秒内自行出现）

### 4.1 现象

在欢迎页新建会话或已有会话里发送消息后，左侧栏对应会话行不会立即出现；用户实测 **10 秒以内**自行出现。标签内容正常（BUG-181 的空标签已不复现），所以问题不是"行不存在"，而是"行到得太晚"。

### 4.2 协议层实测（当前 dev 版宿主 19904，只读）

方法：直接连宿主 WS（`Get-NetTCPConnection -OwningProcess <omp-host pid> -State Listen` 取得端口 51572），发 `list_sessions`。UI 侧栏的 `session_list` 与本请求共用 `buildSessionListPayload`，耗时等价；`handleListSessions` 只回给请求方，不影响前台 UI。

| 采样 | RTT |
|---|---|
| 静默后第 1 次 | 811ms |
| 间隔 6s 第 2 次 | 720ms |
| 间隔 6s 第 3 次 | 722ms |
| 连续 15 次（收到即发） | 867 → 1605 → 2374 → … → **11338ms** |

规模：188 个会话 / 13 个项目。

### 4.3 根因

1. `buildSessionListPayload`（`host/rpc/session.ts:45`）每次全量：`SessionManager.listAll()` 解析 188 个 jsonl 的 header → `applyActivityTimes()` 读每个文件尾部（8 并发）。
2. `refreshAllSessionLists`（`:228`）与 `handleListSessions`（`:239`）**无 single-flight、无结果复用**：N 次调用 = N × 0.75s；上表连续请求线性升到 11s 即此。
3. 触发点密集：`create_session` 末尾（`:380-383`）、`turn_end`（`host/rpc/prompt.ts:618`）、`host/session-poll.ts` 变化轮询、前端 `session_finished` 后的补拉（`ui-src/store/wsHandlers/session.ts` 的 `!attached` 分支）。
4. 侧栏行的唯一来源是 `session_list` 帧：`session_created` 不带侧栏行，前端也不会主动补拉。行到达时间 = 队列中列表帧的完成时间。

### 4.4 与 BUG-181 的关系

BUG-181 修的是展示层两处：池兜底行 `firstMessage` 取 `entry.transcript`、`SessionRow` 本地乐观回退。它解决"行先显示空会话"，**没有改变行的到达时间**。因此最新源码上标签正确，行仍旧晚到——用户观察到的"修复没有成功"成立，但缺陷本体是列表帧的成本与排队。

### 4.5 修复建议

**C1（必做，改动最小）**：`buildSessionListPayload` 加 single-flight——并发调用复用在途 promise。上表 11s 的积压可降到 ~0.8s。

**C2（治本）**：`listAll()` 的 header 解析按 `path + mtime + size` 缓存，只重扫变化文件；188 个文件通常只有 1 个变化，预期 <50ms。

**C3（可选）**：`create_session` 走轻量路径——该行数据前端已有（`session_created` + 乐观 prompt），先推增量补丁，下一帧再全量对账。

### 4.6 验证

1. 协议层：连宿主 WS 连发 5 次 `list_sessions`，断言总耗时 ≈ 单次（修复前 ≈ 5 倍）。
2. UI 层：`dev:browser` + CDP 在欢迎页发送，断言侧栏行出现 <300ms。
3. 本次限制：**未做 UI 像素层计时**——安装版关闭 CDP，本机 `dev:browser` 的 Vite 就绪探测超时（`vite not ready within 60s`）。0.72–0.81s 是同一构建函数的协议层实测，不是像素层。

## 5. 环境层发现（与 P0-A/P0-B 直接相关，与 P0-C 无关）

1. **两个安装版本共用同一个 profile**：`OMP Desktop Dev`（identifier `com.xys.omp-desktop.dev`）与正式版（`com.xys.omp-desktop`）的宿主日志都落在 `~/.omp/profiles/omp-desktop/logs`。单实例锁按 identifier 分离 → 两个版本可同时运行，却共用会话目录、`omp-desktop.json`、远程端口 16800。
2. **宿主重叠 → 会话分叉**：01:59:20 重启时新宿主 19904 与旧宿主 52872 重叠，新宿主记录两次：

```
01:59:31 Session moved to a new file  reason=open-elsewhere
         01a21e22-…  → 01a21e29-96ce-…
01:59:33 Session moved to a new file  reason=open-elsewhere
         01a21e16-…  → 01a21e29-9cb7-…
```

后果：侧栏出现重复行、旧行点开后可能回到欢迎页。这是已知类别（BUG-045）的复现，不是新 bug。

3. **建议**：dev 版固定独立 profile（启动脚本显式 `OMP_PROFILE=omp-desktop-dev`），或干脆只保留一个安装版本。两个版本共用 profile 时，任何宿主播死/重启都会被放大成"会话消失"。

## 6. 观测缺口清单（按优先级）

| # | 缺口 | 影响 | 落点 |
|---|---|---|---|
| 1 | 宿主退出码与 stderr 未落盘 | P0-A 死因永远查不出 | `src-tauri/src/lib.rs` spawn_host |
| 2 | 外壳 `[shell]` 日志（含 `宿主因内存超限退出，自动重启`）只走 eprintln | 重启/失败链路无记录 | 同上 |
| 3 | 前端不记录 WebSocket 连接尝试（端口、错误、耗时） | 断连只能靠用户截图 | `ui-src/store/ws.ts` |
| 4 | 渲染进程崩溃无 dump（Crashpad 空） | OOM 归因只能靠码值 | WebView2 宿主配置 |

## 7. 复现命令速查

```powershell
# 宿主与外壳生命周期
Get-CimInstance Win32_Process | Where-Object { $_.Name -match "omp-desktop|omp-host" } |
  Select-Object ProcessId,ParentProcessId,Name,CreationDate

# 外壳最后一次退出时刻（窗口状态落盘）
Get-Item "$env:APPDATA\com.xys.omp-desktop\.window-state.json" | Select-Object LastWriteTime

# 渲染进程崩溃
Get-WinEvent -FilterHashtable @{LogName="Application"; ProviderName="Application Error"; StartTime=(Get-Date).AddHours(-6)} |
  Where-Object { $_.Message -match "msedgewebview2" } |
  Select-Object TimeCreated, @{n="Code";e={$_.Properties[6].Value}}, @{n="Pid";e={$_.Properties[8].Value}}

# 模拟非 86 宿主退出 / 渲染进程死亡
taskkill /F /PID <omp-host.exe pid>
taskkill /F /PID <msedgewebview2.exe --type=renderer pid>
```

## 8. 交接清单

1. [ ] 实施 A2（观测）并单独提交 —— 它让 A1 的验证有日志可查。
2. [ ] 实施 A1 + A3，按 §2.7 验证，登记 BUGS.md。
3. [ ] 实施 B1（跨平台兜底）后实施 B2（Windows 正解），按 §3.5 验证，登记 BUGS.md。
4. [ ] 评估 B3 的图片内存问题（需要先补 B4 观测，拿一次真实 OOM 的内存拐点）。
5. [ ] 实施 C1（single-flight）后实施 C2（增量扫描），按 §4.6 验证，登记 BUGS.md。
6. [ ] 决定 dev 版 profile 隔离策略（§5.3），否则 §5.2 的重复会话会持续。
