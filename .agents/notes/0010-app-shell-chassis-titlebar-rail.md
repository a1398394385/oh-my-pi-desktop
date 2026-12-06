# ADR-0010: 桌面壳层重构——统一 TitleBar + 左侧活动栏 + 底盘一体化

**Status**: Accepted(2026-11-22)
**Decider**: 用户(桌面端)
**Informed by**: 2026-11-22 交互式示例迭代会话(单文件 HTML 原型 → 落地实现 → 真机 dev 窗口逐项修正);现有三列壳代码(`ui-src/App.tsx`、`components/main/MainHeader.tsx`、`components/main/right/RightPanel.tsx`、`components/main/sidebar/Sidebar.tsx`、`components/settings/Settings.tsx`、`ui/css/main/*.css`);平台窗口契约(`src-tauri/tauri.conf.json`、`src-tauri/tauri.windows.conf.json`)

**实施状态(非决策状态)**: 落地版本在 2026-11-22 会话中实现，`bun run check` 全绿并通过真机截图验证；但**当前 main 未包含该改动**（HEAD 无 `TitleBar.tsx` / `ActivityRail.tsx`，`App.tsx` 仍是旧三列结构）。重做时以本文的决策与几何契约为准，文件级落点为参考实现。

## Context(背景)

现状桌面壳是三列各自带 header，加上两处额外入口：

- **三条割裂的 header**：侧栏用 `#sidebar` 的 48px 空白顶带(不算真正的 header)、中栏 `.chat-head`、右栏 `.sp-head`。三者高度相同但视觉各自成块，窗口顶部没有统一的 chrome。
- **设置入口寄生在侧栏底端**：头像 + profile 名 + 设置按钮共处 `.side-foot`，与「切换页面」的语义混在一起；profile 名是侧栏脚部唯一的应用身份标识。
- **设置 = 全屏 fixed overlay**：`Settings.tsx` 常驻渲染，靠 `#settings` 的 `hidden` 类做 display 切换，打开时盖住整个窗口（含侧栏与顶部）。
- **窗口控制按折叠态重复渲染**：`WindowControls` 在三处条件分支（右栏收起时的 `MainHeader`、右栏展开时的 `RightPanel`、设置页自身），同一份按钮有多条挂载路径，位置随折叠态跳。
- **列宽是内联 CSS 变量**：`shell.ts` 的 resizer 写 `--left-w` / `--right-w`；侧栏收起时右栏经 CSS 加宽 `--left-w / 2`(`shell.css` 注释与 `shell.ts:190-196` 的 bonus 反算)。任何与列对齐的顶部元素都必须复用这两个变量，否则拖宽时会漂移。

需求（用户逐轮明确的验收点）：

1. 左侧新增活动栏，切换**主区**在「主页 / 设置」之间显示；现有全部页面收编为「主页」。
2. 侧栏底端 头像/profile/设置 整组移除，设置入口只留活动栏一处。
3. 三栏 header 上抽为**一条**贯穿 titlebar，分区与合并前**位置一致**（用短竖线分区）。
4. titlebar + 活动栏 + 侧栏三者同底色，连成整个应用的**底盘**；中/底/右栏是浮在底盘上的卡片。
5. Windows 与 macOS 都要适配（自绘无框 vs Overlay 红绿灯）。
6. 某栏收起 ⇒ 它的 header 分区、分区线、伸缩缝**一起消失**。
7. 活动栏与侧栏之间的竖线贯穿到窗口底，与「中栏 + 底栏」叠放总高等高，侧栏收起时隐藏。

## Decision(决策)

### D1 底盘 / 卡片两层

- 底盘 = `#titlebar` + `#rail`（活动栏，`--rail-w` 54px）+ `#sidebar`，三者背景透明，露出窗口 base(`--base`，dark `#292B2C` / light `#dcdce0`)。
- 卡片层 = `#center`(中栏 + 底栏)、`#right`(右栏)，维持 `--card`(`#161616` / `#f6f6f8`)，靠 `--shell-gap` 8px 间隔浮起。
- `#sidebar` 去掉 48px 空白顶带，改 `padding: var(--shell-gap) 0`；titlebar 独立于其上方，不再由各列留白模拟。
- 新增 token `--rail-w: 54px`，同时驱动活动栏列宽与 titlebar 的 rail 占位，保证上下列对齐。

### D2 统一 TitleBar 三区（几何复刻列布局）

`#titlebar`(48px，`z-index: 70`，高于列卡片/resizer 的 60) 内部是 `.tb-zones`，按下方 `#stage-row` 的同一套 flex 几何排布：

`[rail spacer][tb-side | tb-div d1 | tb-center | tb-div d2 | tb-right]`

- `.tb-rail-spacer` 宽 `--rail-w`；`.tb-side` 宽 `--left-w`；`.tb-right` 宽 `--right-w`(侧栏收起时加 `--left-w / 2` 的 bonus，与 `shell.css` 的右栏加宽同源)；分割槽宽 `--shell-gap`。列宽变化靠同一变量同步，无需额外测量。
- **左区**：profile 名(`hostSettings.activeProfile`) 在前，侧栏收起开关在后，内容顶到最左；侧栏收起时左区 `width: auto`（缩为内容宽）而不是隐藏。
- **中区**：`MainHeader` 原样渲染（props 从 `{onToggleSidebar, onToggleRight}` 收敛为 `{onToggleRight}`），移除其内部的侧栏展开按钮与窗口控制；中区只承载会话标题/项目芯片/会话动作。
- **右区**：`.sp-head` 的 DOM 归属不变，由 `RightPanel` 用 `createPortal` 挂进 `#tb-right-zone`；标签拖拽/菜单/`TooltipProvider` 上下文全部保留。收起态由 CSS 隐藏右区。
- 中栏 header 上收：`MainColumn` 增加 `bare` prop，桌面不渲染 in-column `MainHeader`，narrow 保留。
- 拖拽：`#titlebar` 带 `data-tauri-drag-region` + `noMaximizeOnDoubleClick`；内部按钮/输入/菜单 `-webkit-app-region: no-drag`。

### D3 分区线规则

- 分区线是 `.tb-div::after`：1×16px、垂直居中、落在伸缩缝轴线上，不接触 bar 的上下边。
- **某栏收起 ⇒ 分区区 + 分区线 + 伸缩缝三者一起消失**：`body:has(#sidebar.collapsed) .tb-div.d1 { display: none }`、`body:has(#right.collapsed) .tb-div.d2 { display: none }`（右区整体隐藏，中区直接顶到窗口控制前）；侧栏收起时 `.tb-side` 缩为 `auto`。
- 依赖 `:has()` 而非 JS 状态：折叠态已由 DOM class 表达，避免再引一份状态副本。

### D4 活动栏（ActivityRail）

- 内容顺序：**主页按钮** 在上，**设置按钮**紧接着在其下，`rail-spacer` 撑开，**应用图标**停在栏底（原位是旧侧栏脚部的头像位置）。
- 主页按钮 = 关闭设置（回舞台），设置按钮 = 打开设置；选中态 `--select` 底板。
- 更新提示从侧栏脚部迁到设置按钮的 `.rail-dot`（`updateVersion` 存在时显示）。
- 入口门禁沿用旧设置按钮：`invoke && !REMOTE`（纯浏览器 dev 与远程客户端没有设置面）。
- 侧栏 `.side-foot` 与侧栏收起按钮整体删除（收起按钮迁到 titlebar 左区）。

### D5 设置 = 舞台内覆盖层

- `App.tsx` 桌面分支改为 `#shell`(`TitleBar` + `#stage-row`)；`#stage-row` 是 `display: flex` + `position: relative` + `isolation: isolate`。
- `#settings` 从 `position: fixed` 改为 `position: absolute; inset: 0; z-index: 300`：覆盖范围是舞台（rail 右侧、titlebar 下方），rail 与 titlebar 常驻可见，可从设置直接点主页返回。
- 打开设置时舞台列**互斥挂载**（`{!settingsOpen && <>列</>}`）：不是旧实现的 `display: none`。关闭设置再打开时列从 store 重放，DOM 级瞬时状态（滚动位置/局部输入）不保留。
- `isolation: isolate` 必须保留：否则设置的 `z-index: 300` 会越过 titlebar 的 70。
- narrow(≤768px) 分支不变：单页 ZCode 模型 + in-column header，设置仍是视口级全屏 overlay（其祖先无 positioned 元素，`absolute` 自然退化为视口范围）。

### D6 活动栏 | 侧栏 竖线

- `#rail::after`：1px 宽，`top/bottom: var(--shell-gap)`，即从 titlebar 下沿贯穿到窗口底（与「中栏 + 底栏」叠放总高等高），不接触任何上下边界。
- `body:has(#sidebar.collapsed) #rail::after { display: none }`。
- 全窗口竖线只有三类：titlebar 两条分区线（随栏收起消失）、活动栏|侧栏这条（随侧栏收起消失）、各列 resizer 的 hover 指示线。

### D7 平台适配

- **Windows**：`decorations: false`(`tauri.windows.conf.json:20`)。`WindowControls` 只渲染一份，位于 `#titlebar` 右上角(`.tb-win`)；窗口按钮的 92px 预留必须放在 `.sp-head` 内部(`padding-right: 92px`)，**不能**放在右区容器上——否则 tab 条被压窄、右区与下方右栏宽度失配、分区线 d2 落位偏移。
- **macOS**：`hiddenTitle: true` + `titleBarStyle: "Overlay"` + `trafficLightPosition {x:25, y:30}`(`tauri.conf.json:22-27`)。红绿灯悬浮在内容上，`.tb-side` 的 `padding-left = calc(var(--top-toggle-left) + 8px - var(--rail-w))` 把内容推到灯右侧；`--top-toggle-left` 已除过 `--ui-zoom`，不再二次缩放。右端不渲染窗口按钮。
- `Settings.tsx` 自带的窗口控制块删除（titlebar 已是唯一出口）。

## Consequences(后果)

**正面**:

- 窗口顶部只有一个 chrome，三区与下方列严格同轴；拖侧栏/右栏宽度时分隔线自动跟随，无独立测量逻辑。
- 设置入口唯一且始终可见（rail 不随设置被覆盖），主页↔设置切换不再整窗重排。
- 窗口控制从三条条件分支收敛为单点（Windows），少一类「折叠态换位置」的状态组合。
- 两平台共用同一组件树，差异只在 padding 与是否渲染窗口控制。

**负面**:

- `#titlebar` 成为布局契约中心：以后新增任何与列相关的宽度都必须同源到 `--left-w` / `--right-w` / `--rail-w`，否则分区线与列错位。
- 右区 DOM 归属与视觉归属分离（portal）：调试右栏头部时元素挂在 titlebar，不再是 `#right` 的后代。
- 设置与舞台列互斥挂载：聊天列的 DOM 级状态（滚动位置、未提交的局部 UI 状态）在进出设置后丢失；store 状态不受影响。
- 收起联锁依赖 `:has()` 与 DOM class（`#sidebar.collapsed` / `#right.collapsed`）；改 class 名必须同步 CSS 联锁。

**风险/不确定性（实测踩过）**:

- **无 Preflight**：项目未引入 Tailwind Preflight，未设背景的 `<button>` 露出 UA 深色 buttonface（`rgb(107,107,107)`），表现为「永久高亮」。`.rail-item` 必须显式 `background: none`；额外用 `button.rail-item:focus-visible` 排除 `controls.css` 的通用焦点底板，否则焦点态会模仿 `.on`。
- 92px 窗口按钮预留放错层级会直接压塌右区（实测 tab 条被压到 228px、收起按钮悬空）。
- `#titlebar` 的 z-index 与 `#stage-row` 的 `isolation` 是一对：任一被改都会让设置覆盖 titlebar。
- `dev:browser` 的 profile 契约是「环境里显式 `OMP_PROFILE` 优先于 `-dev` 默认值」：从本桌面应用内终端启动会继承 `OMP_PROFILE=omp-desktop`，此时按设计跑 `omp-desktop`（不是 bug）。验证壳层时用 `bun run dev`(脚本内钉 `omp-desktop-dev`) 或显式指定测试 profile。
- 折叠动画期间 `.tb-side` 从固定宽度切到 `auto` 是即时跳变（原实现同样处理）；需要平滑需改为测量内容宽，本决策未做。

## Alternatives Considered(备选方案 — 必填，详细)

| 方案 | 优点 | 缺点 | 为什么没选 |
|---|---|---|---|
| A. 只加活动栏，保留三栏各自 header | 改动最小，无 DOM 上收风险 | 顶部仍有三条割裂的 header；活动栏与 titlebar 无归属关系，分区线无从谈起 | 用户明确要求三栏 header 合并为一条 |
| B. 用原生 titlebar（`decorations: true` + 系统菜单） | 零自绘成本，系统级拖拽/吸附免费 | Windows 系统 chrome 与 Dark+/Light+ 视觉不一致；无法承载 profile 名、右栏标签页；macOS 红绿灯位置由系统决定 | 与全站视觉 SSOT 冲突，且右栏头部无处可去 |
| C. 设置保留 `position: fixed` 全屏 overlay | 设置代码几乎不动，列全程常驻（状态零丢失） | 打开设置时活动栏被盖住，「从设置切回主页」的入口消失，活动栏语义失效 | 与「rail 切换主区」的核心需求直接矛盾 |
| D. 各列 header 用 CSS 视觉拼接（不改组件树，仅伪元素/绝对定位对齐） | 组件树零改动 | 分区线、拖拽区、宽度同步要在三处手写；拖宽依赖 JS 测量或重复绑定 resizer | 状态重复，必然漂移；违反「单一几何来源」 |
| E. titlebar 中区放模型选择器/视图名（示例初版形态） | 顶部信息密度高 | 模型选择器实物在 Composer（`composer.switchModel`），复制一份即双源；视图名与下方分区语义重复 | 示例阶段用户否决，中区只保留会话标题 |

## 落地落点（参考实现，2026-11-22 会话验证版本）

- 新增：`ui-src/components/TitleBar.tsx`（三区 + `SideHead` + Windows 窗口控制）、`ui-src/components/ActivityRail.tsx`、`ui/css/main/titlebar.css`（底盘/分区线/rail 全部样式）。
- 改：`ui-src/App.tsx`(`#shell` / `#stage-row` / 设置互斥挂载)、`components/main/MainHeader.tsx`(去侧栏开关与窗口控制，props 收敛)、`components/main/MainColumn.tsx`(`bare`)、`components/main/right/RightPanel.tsx`(portal 上收 headBlock)、`components/main/sidebar/Sidebar.tsx`(删 `.side-foot` 与收起钮)、`components/settings/Settings.tsx`(去自带窗口控制)、`ui-src/shell.ts`(缩放目标补 titlebar/rail)、`ui/css/global/tokens.css`(`--rail-w`)、`ui/css/main/sidebar.css`(去顶带/透明背景)、`ui/css/main/center.css`、`ui/css/main/remote.css`、`ui/css/global/overlays.css`、`ui/css/settings/common.css`(清旧规则)、`ui/style.css`(import 顺序)。
- i18n：新增 `misc.railHome`，删除 `sidebar.updateReady`（更新提示改走 `.rail-dot`，无文案）。
- 验证命令：`bun run check`；受影响冒烟 `smoke-advisor-toggle` / `smoke-remote-layout` / `right-welcome-slot`；真机用 `bun run dev`(omp-desktop-dev) 或 `dev:browser` + CDP 取几何，`?preview=1` 只能验静态渲染、不能代表真机。

## Related(关联)

- [docs/systems/frontend.md](../../docs/systems/frontend.md)：前端模块地图 / 样式域（落地时须同步 App 壳层结构）
- [docs/systems/ui-conventions.md](../../docs/systems/ui-conventions.md)：卡片、控件语言、token 使用（`--base` / `--card` / `--shell-gap`）
- [docs/DEVELOPMENT.md](../../docs/DEVELOPMENT.md)：profile 隔离与 `dev:browser` 契约
- [ADR-0008](0008-remote-control-lan-single-connection.md)：narrow(≤768px) 单页模型与远端无设置面；本决策不改动该分支
- 2026-11-22 会话 `01a201ec`：示例迭代与落地验证（`scripts/tmp-activity-rail-demo.html` 原型已随会话删除）