# ACP 双区增量压缩 · 实施 Spec

> **Status**: Accepted(2026-10-12) · 已实施(2026-11-17)；真实 Tauri 后备压缩待验收
> **审阅结论**: READY(2026-10-12,Decider 终审)
> **决策 SSOT**: [ADR-0005](../../.agents/notes/0005-acp-incremental-compaction.md)
> **修订**: v2 首轮审阅 6 项阻断(清单全列+幻觉 ID 拒绝;supersedes 重建+降级;acpSummary 纯持久层+投影口径;exclusive 互斥;L2/L3 退出条件;验收 9 收窄)。v3 二轮审阅 4 项阻断(合并继承 compressedIds/index;清单消费语义;清单截断方向与 L2 校验口径;summary 预算基数)。v4 Decider 澄清:合并=主动 L3 全量、无独立摘要调用。v5 隐患发散修正。v6 搭便车语义。v7(Decider 拍板体系重构):**压缩方式三级化**(一级普通累加/二级强力重置/三级 tool_choice 强制);豁免=可配置压缩目标线 target;清单按块大小降序截断;recall 走底座统一截断管道;强制失败即降级,删除模板/拼接硬压路径;L3 通牒轮次归属明确;参考 OMP 链路(预处理剪枝/进度守卫/失败封顶)。v8(四轮审阅):L2 档改名「加压档」消除与二级强力压缩的命名撞车;新增唯一二维决策表,边界统一严格大于;三级终态=「强制 turn 无成功压缩即降级」(极端碎块场景不特化,Decider 裁量);ADR Decision/Consequences 回改同步。v9(Decider 拍板实施宿主):**全量实施于 omp-desktop host 层,底座源码零改动**——投影/ephemeral 走 context 事件 extension,双工具走 `createAgentSession({ customTools })`,压缩块持久化走 SDK `SessionManager.appendCustomEntry`(customType="acpSummary"),精确计数 import `@oh-my-pi/pi-agent-core` Tokenizer;接缝实证补遗(exclusive 不可用→host 互斥锁;prune 两层门控;三级强制 setForcedToolChoice);P1/P2 兼容面探针结论回填。v10(Decider 拍板 pull 模式):**清单从 ephemeral 注入移入新工具 context_status 返回**(模型按需拉取,ephemeral 降为一行精简状态行、无档零注入,通牒送达机制保留);**短号 bN 替代 UUID 面向模型渲染**(§3:全局单调派号、不回收、确定性重放、持久层仍 entryId);context_status tool 对不进候选且在下次成功压缩后从投影整对摘除(保护区例外)。v10.1(Decider 拍板通牒伴随合成对):**通牒请求在活跃区末尾注入合成 context_status tool 对**(新造 assistant 承接,禁向既有 assistant 插 tool_use——签名/缓存/投影纪律;不落 journal、快照冻结、成功压缩后退场)——三级强制也是有依据的挑选,消除「被逼调用手里没清单只能全压或失败」的残余粗糙点。v10.3:模型可见面工具全局更名 context_status(§2/§5.1/§5.2/§6/§7/§10/§11/§12 同步);尾部保护区参数 tailTurns/tailTokens 入实验设置页 UI(§11,未配置仍回退默认 2/20K)。v10.4:**L1 段注入改里程碑节奏**——L1→L2 均分子线(默认 10,`acp.milestoneSteps` 可配置,0 = L1 段静默),跨新线注入一次(跳线不补发、降回重置),L2/L3/待强力保持每请求常驻(§5.1/§7/§11;冒烟 M 场景)。v11:**尾部保护区改 min 语义**(Decider 拍板)——倒序按组累计,先触发的限制生效(原 max 语义下超长单轮会整轮入保护区,压缩失效);组 = 一条 assistant 消息及其全部 result,切点只落组边界不拆 tool_use/result 对(§11)。
> **v12(2026-10-26,用户拍板):砍 recall_block**——生产 journal 84 个压缩块 0 次调用、60% 会话压缩后 0-1 轮即结束,索引目录(压缩块渲染体的 ~85%)成本恒付收益为零;压缩块渲染只留元数据头+摘要,索引清单不再渲染(持久层 index 数据保留作记账);§6 recall 工具节、§4.1 索引渲染、§11 索引截断行、验收 8/17 同步移除。
> **v13(2026-11-12,用户拍板)**:入口门槛从 minCompress 移至 L1 线(活跃区 ≤L1 两工具报错「上下文过小禁止压缩」,严格大于,minCompress 只保留单次成功判定);(L1, L2] 变为静默带零注入,里程碑子线改为 L2→L3 均分,L2 文案加强语气;强制轮新增宿主侧 `tool_call` 兜底拦截(非 compress_context 一律 block 并报错指回)。§5.1/§5.2/§6/§7/§11/验收 17 同步。

> **v14(2026-11-14,用户拍板)**:档位判定量从「活跃区」改为「投影总上下文」(活跃区 + 压缩区渲染 tokens;实现=`computeRoundPlan`/`computeTier`/`milestoneFor` 的入参,`AcpRoundStatus.projectedTokens`)。§5.1/§5.2/§6/§7/§11/验收 17、19 同步;入口门槛、里程碑与待强力搭车条件一律按总上下文判定。

> **v15(2026-11-16,用户拍板)**:档位判定量再改为「完整请求总量」= 非消息上下文(system prompt / tools / skills / 注入上下文,取底座 `getContextBreakdown()` 的 `usedTokens − messagesTokens`)+ 活跃区 + 压缩区渲染。原投影口径漏掉系统侧开销,模型看到的「上下文总量」比实际请求小。实现:`AcpRuntimeDeps.nonMessageTokens` 钩子(装配层接底座 breakdown,缺失时按 0 回落);§5/§5.1 的触发值含义同步,阈值默认值不变(等价于整体提前约 30–60K 触发,可按 `acp.l1/l2/l3` 调高)。

> **v16(2026-11-17,用户拍板)**:ACP 会话关闭底座原始 journal 自动压缩;L3 强制连续三次无成功压缩后进入持续后备状态,不再强制也不 degrade。后备状态以 ACP 完整投影对比底座 `resolveThresholdTokens` 阈值,达线或真实溢出时通过底座手动 compact 的 ACP `preparation` 入口压缩。原始 journal 只承载 entry ID、分支关系与持久化,不参与触发、切点、摘要输入或回退;禁止 degraded/接管失败时让路原始底座链。§4/§5/§10–§12/§14 同步。
> **v17(2026-11-18,用户拍板)**:三级强制不再调用 provider `setForcedToolChoice`、不修改 `tool_choice` 或缩减工具目录；保留宿主 forced-round 状态与 `tool_call` gate,强制请求工具声明与普通 ACP 请求完全一致。§5.2/§10/验收 5、7 同步。P2 provider 探针仅为历史能力事实,不再作为强制策略。

> **v18(2026-11-19,用户拍板)**:①总量口径改为 **provider 锚点 + 本地差量**:`P_anchor(最近一次 provider 实报 contextSnapshot.promptTokens / 同源 usedTokens,绝不含输出的 usage.totalTokens)+ L_current − L_anchor`。L 两侧都覆盖同一组完整请求内容 = 非消息上下文 + 最终 ACP 投影消息(压缩区渲染、活跃区、ephemeral、合成 status 对);投影不变时精确等于 `P_anchor`,新增消息加本地增量,压缩净减少减本地差量。锚点绑定模型与分支,换模型/切分支/无法配对即作废,首次无锚点用本地完整请求估算;删除 v11 的 0.7–1.6 比例校准。②待强力状态降为**纯派生状态**:不再自行触发、维持或重复 ephemeral,不增加 hint 计数,也不重置里程碑游标;L1/L2 静默带即使待强力仍零注入;其他原因已有注入时按最新状态附加强力提示,context_status 实时显示。强力提示明确「旧压缩区整体折叠为一个新摘要块,未写入新摘要的信息会丢失」。§5/§5.1/§5.2/§7/§8/验收 17/19 同步。
>
> **v19(2026-11-28,用户拍板)**:**块计价与投影输出对齐底座图片夹紧**——底座在调用 provider 前把请求的图片数夹到模型上限(丢最旧的图片块;`clampProviderContextImages`,catalog `image-count-budget`,未分配宿主下限 5),发生在 context 事件之后;host 此前按夹紧前的视图计价,截图密集会话的活跃区虚高(112 张截图虚增 147K,BUG-184)。现在对齐 entry id 后对活跃区将发送的消息调用底座同一函数,夹紧结果同时作为块计价输入与投影输出;`lastSource` 保留未夹紧原文。§4/§8/验收 22 同步。


## 1. 目标与非目标

**目标**:
1. 模型主动管理上下文构成:已完成任务的历史及时压缩离场,活跃区保持尽量小。
2. 增量压缩不破坏压缩区前缀缓存;压缩动作对持久历史零改写(投影层重组)。
3. 压缩后老历史由持久摘要代表;被折叠细节不再提供取回通道(v12 砍 recall),摘要文本须自足(路径/数值/决策写入摘要)。
4. ACP 全程拥有压缩上下文与触发权;底座只提供 ACP preparation 的执行、回退、落盘与恢复能力,任何失败都不得退回原始 journal 压缩。

**非目标**:
- 不做跨会话/跨 branch 的压缩状态迁移;会话内 strategy 不变,切换仅影响新会话。
- 不做压缩质量评分体系。
- 不改变未启用 ACP 的 OMP 原生压缩链路。

## 2. 术语表

| 术语 | 定义 |
|---|---|
| 块(block) | 压缩协议的最小选择单位,全局唯一 ID |
| 活跃区 / 压缩区 | 上下文两段;组成 [tools][system][压缩区][活跃区] |
| 候选集 | 本次压缩可被选中的块 = 活跃区 − 尾部保护区 |
| 当轮清单 | 最近一次 context_status 返回展示的候选块短号列表(**按块大小降序**,超限截断);压缩范围以当轮清单为准;一次成功提交即被消费(v10:从 ephemeral 注入改为工具返回) |
| 保留清单(keep) | AI 在 compress_context 中列出的要留下的块 ID(⊆ 当轮清单) |
| 被压集 | (当轮清单 − keep) ∩ 当前活跃块 |
| 豁免块 | 因清单截断未展示的候选块:本轮不可被压,下轮重新进入清单 |
| 尾部保护区 | 活跃区强制保留集：连续尾段 ∪ 稀疏用户消息块,不进候选集(可配置,可为 0;见 Open Questions) |
| **压缩目标线 target** | 压缩后允许的活跃区大小(keep + 保护区 ≤ target);可配置,默认 = L1,可调更低(更极端压缩);普通/强力压缩统一生效 |
| 普通压缩(一级) | 活跃区 ≤L3 且压缩区未超限时的压缩:压缩块**累加**到压缩区末尾 |
| 强力压缩(二级) | 活跃区 >L3 **或**压缩区达限额时的压缩:全量选保留,被压块与全部旧压缩块融合为一个纯摘要初始压缩块,**重置压缩区**(supersedes 全部,depth+1) |
| 强制压缩(三级) | L3 通牒送达后下一轮仍无成功压缩,或总量保险线触发:宿主标记 forced round,由 `tool_call` gate 仅放行 compress_context,工具目录不变;连续三次无成功压缩后进入后备状态 |
| 后备状态 | 三次强制失败后持续保持的状态:不再强制、不 degrade,正常继续会话;以 ACP 投影监控底座阈值,达线或真实溢出时执行 ACP preparation 压缩,成功后复位 |
| 待强力状态 | 压缩区 > 窗口×35% 期间;纯派生状态(v18):不自行注入、不增加 hint 计数、不重置里程碑游标;已有 milestone/强制 ephemeral 与 context_status 按最新状态附加强力提示「旧压缩区整体折叠为一个新摘要块,未写入新摘要的信息会丢失」;无持久标记,按压缩区大小实时判定;无轮次上限 |
| 降级 | ACP 无法安全投影时停用工具与提示并显式报错;不得开启 OMP 原始 journal 压缩链 |
| tool 对 | tool_use + 其 tool_result 的不可分整体,ID 挂 result |
| ephemeral 提示 | 发送时拼在请求末尾、不落历史的状态注入 |

## 3. 块模型与 ID 规则

存储层不动(底座 SessionEntry 原样,每 entry 一个 UUID)。逻辑块拆分:

| 原 entry | 拆成块 | 块 ID |
|---|---|---|
| user / bashExecution / hookMessage 等 | 各 1 块 | entry id |
| assistant | thinking 块(0/1) + text 块(0/1) + tool 对块 × N | thinking/text: `entryId#t` / `entryId#x`;tool 对: result 的 entry id |
| tool_use 本体 | 不单独成块,依附于 tool 对;其 name+arguments 成本计入 tool 对块 tokens | — |
| 压缩块(acpSummary) | 压缩区成员,不进候选;可被强力压缩 supersede | 自身 custom entry id |

**配对不变量**(投影输出必须满足,宿主断言):每个 tool_use 有对应 result;每个 result 有对应 tool_use。成对保留、成对消失均合法;单边留存非法。

**thinking 块规则**:默认独立可选;若探针 1 失败(签名不容忍 block 级过滤),降级为 thinking 强制与同消息全部 tool 对共进退(见 Open Questions)。

**短号规则(v10)**:面向模型的一切清单/keep 校验反馈渲染使用短号 `bN`(N 全局单调递增);持久层(index/compressedIds/supersedes/JSONL)一律存 entryId,短号映射不落盘。派号:块首次进入活跃集时按序取号,被压/被 supersede **不回收不复用**(防悬空歧义);重启重建按 entries 顺序确定性重放同一编号。工具入口(compress_context 的 keep)接受短号,在执行锁内解码为 entryId;幻觉短号(不存在/失效)按既有校验拒绝并附完整候选集。被压块的旧短号:keep 引用 → 已压缩拒绝。

## 4. 上下文组成与投影算法

发送前经 transformContext 投影生成请求消息;持久历史不改写。**acpSummary 是 SDK custom entry(customType="acpSummary",经 `SessionManager.appendCustomEntry` 写入),不进 LLM 上下文**(SDK 官方语义:`buildSessionContext` 忽略 custom entry;接口文档明确「persist extension state across reloads, scan entries for customType to reconstruct」);host 投影层直接把压缩块渲染成 user 角色文本段进入输出。

1. **压缩区渲染**:只渲染未被 supersede 的压缩块,按原序各渲染为:元数据头(压缩时间/depth/被压块数/method) + 整体摘要。索引清单不渲染(v12 随 recall 一并移除;持久层仍保完整 index 作记账)。当前分支最新 reset 后如有底座 compaction,先合成 `[acp-base]` 基线根块;所有基线与 acpSummary 渲染体都带 `historyRewriteAt=createdAt`,原始 `compactionSummary` 不再重复进入投影。
2. **活跃区重组**(按保留集过滤):
   - assistant 消息 M 含 tool_use U1..Un:保留的 tool 对 → 其 tool_use block 留在 M';被压的 → 从 M' 摘除,其 result 同步摘除。
   - thinking/text 块按保留集同样过滤。
   - M' 无任何 content block → M 整条消失;result 消息过滤后为空 → 整条消失。
   - result 消息按 provider 形态重组(Anthropic: tool_result blocks 聚合进 user 消息;OpenAI: 多条 role=tool 消息)。
3. **配对断言**:对投影输出校验配对不变量,失败即抛错(实现期防御)。
4. **ephemeral 提示**:拼在请求消息序列末尾(见 §7)。

**时序与快照**:压缩范围 = 当轮清单(模型可见的集合,即最近一次 context_status 返回),不是执行时刻候选集;清单返回后新到块不在清单内,天然豁免。快照一致性由此保证,不依赖执行时刻状态。

**与底座预处理管道的关系**(v16 修订):prune 分两层——**stale prune**(supersedeReads / dropUseless,独立设置默认 true,每轮跑)在 compaction.enabled 门控**之前**执行;**overflow prune**(pruneToolOutputs)在门控**之后**,只在 compaction.enabled=true 时运行。ACP 会话固定 `compaction.enabled=false`,因此 stale prune 照常运行,overflow prune 不再执行;ACP 以自身投影和后备压缩接管溢出处理。Advisor 使用既有 `advisorCompactionEnabled` 独立开关,不随主会话关闭。

**图片夹紧**(v19):底座在 provider 调用前把请求的图片数夹到模型上限(`clampProviderContextImages`:丢最旧的图片块并留占位文本;上限取 catalog `image-count-budget`,未分配宿主下限 5),这一步发生在 context 事件之后。host 投影在 `annotateView` 对齐 entry id 之后,对活跃区将发送的消息调用底座同一函数(`clampSourceImages`):夹紧后的内容既用于块计价(§8)也用于投影输出;`lastSource` 保留未夹紧原文——夹紧不单调(最新图片被折叠后旧图回到上限内),每轮请求重新夹紧;已折叠块内的图片不占上限。

## 5. 档位、三级压缩与降级

判定量(v18):**provider 锚点 + 本地差量的完整请求总量**。公式 `P_anchor + L_current − L_anchor`:`P_anchor` 为最近一次 LLM provider 实报的输入上下文 token(`contextSnapshot.promptTokens`,同源可用 `usedTokens`;绝不用含输出的 `usage.totalTokens`),`L` 为本地计数,两侧都覆盖同一组完整请求内容 = 非消息上下文(底座 `getContextBreakdown()` 的 `usedTokens − messagesTokens`)+ 最终 ACP 投影消息(压缩区渲染、活跃区、ephemeral、合成 status 对,经 `countMessages` 计价);压缩区只在最终投影里计一次,不重复叠加。投影不变时总量精确等于 `P_anchor`;新增消息加本地增量,压缩净减少减本地差量。锚点与上一请求的本地计数配对,绑定模型与分支:换模型、切分支、降级或无法配对即作废,下一次实报前用本地完整请求估算。每轮结束后判定档位。

**计价口径(v18 取代 v11 比例)**:块 token = 块内文本计数 + 加密推理计价(底座 catalog 的 `thinking-replay-tokens` 轴:`none` 不计签名、`output` 按该轮 output、未声明按签名字节;ACP 读取 base `countMessage` 差值而非自带 provider 表)。不再维护 provider/本地比例系数;编码误差由锚点差量自然吸收。所有总量消费者(自动注入、context_status、L1/L2/L3、里程碑、总量保险线、后备触发、`projectedTokenEstimate`)共用同一锚点总量;`target`/`minCompress`/清单等本地块计数语义不变。

### 5.1 提示档位(ephemeral 注入,见 §7)

| 档 | 触发(总上下文) | ephemeral 文案 |
|---|---|---|
| 无档 | ≤ 150K | **零注入**(压缩时机完全归模型:工具描述引导,经 context_status 自取清单;待强力同样零注入) |
| L1 静默档(v13/v18) | > 150K | **零注入**:整个 (L1, L2] 带完全静默,压缩时机归模型;两工具可用(过了 L1 调用下限),只是宿主不提醒;待强力不改变这一点 |
| L2 加压档 | > 250K | **里程碑注入(v10.4/v13)**:L2→L3 均分 N 条子线(默认 10,`acp.milestoneSteps` 可配置,0 = 该段静默),跨过一条新线注入一次(跳线不补发;降回 ≤L2 重置重计),文案 = 状态行(带 `milestone=k/N` 标记)+ 加强语气指令(不得开新工作、本步结束即压缩、拖延只会更接近强制轮)+ 指向 context_status;若此时待强力,按最新状态附加值强力提示 |
| L3 截断档 | > 350K | 同里程碑机制(线分布饱和于 L3):跨线时注入一次 L3 通牒(「下一轮必须成功压缩,否则宿主将强制压缩」);强制链条由 `#ultimatumAt` 在到达 L3 的首个请求上锚定,不依赖每轮文案 |

(命名约定:档位用「激活/加压/截断」,压缩方式用「普通/强力/强制」,两者不同名以防混淆。)

档位数值运行时动态可调(`acp.l1/l2/l3`,见 §11);可达性硬线是总量保险线(窗口 − effectiveReserveTokens,默认约 0.85×窗口,见 §5.3 与 §11):L3 越过保险线则通牒档永不触发,只剩保险线的强制压缩兜底。

### 5.2 压缩方式三级

| 级 | 触发 | 行为 |
|---|---|---|
| 一级·普通压缩 | 总上下文 ≤L3 且压缩区未超限,模型主动 compress_context | keep 自选(校验 §6);压缩块**累加**到压缩区末尾;method="normal" |
| 二级·强力压缩 | 总上下文 >L3(与 L3 档同线),**或**待强力状态下模型主动 compress_context | 同一工具同一 schema;执行按强力语义:新压缩块 supersedes 全部未 supersede 压缩块、depth+1、method="strong",compressedIds/index 继承被取代块全集并并入本次新压部分;压缩区渲染只剩单块 |
| 三级·强制压缩 | L3 通牒送达后下一个 assistant turn 结束仍无成功压缩;或总量保险线触发 | 宿主为下一请求设置 forced round,按强力语义执行(`meta.forced=true`);ACP 不调用 `AgentSession.setForcedToolChoice`,不设置 provider-level `tool_choice`,也不按 provider 收窄工具目录。普通 ACP 请求与 forced 请求发送相同的完整工具声明。宿主 extension 的 `tool_call` gate 只放行 `compress_context`,其他工具调用由宿主拒绝并返回指引。P2 能力探针是历史事实,不是当前策略。强制 turn 无成功压缩或 API 错误记为连续失败,第三次进入后备状态 |

**唯一二维决策表**(状态 → ephemeral 文案档位 → 本次 compress 执行方式;边界一律严格大于,总上下文恰好 = L3 值 → L2 档 + 普通压缩):

| 总上下文 | 压缩区 | 档位文案 | compress 方式 |
|---|---|---|---|
| ≤L1 | 未超线 | 零注入(模型经 context_status 自决) | 普通 |
| (L1, L2] | 未超线 | 零注入(v13 静默带) | 普通 |
| (L2, L3] | 未超线 | L2 加压(加强语气) + target | 普通 |
| >L3 | 任意 | L3 通牒 | 强力 |
| >L1 | 超线(待强力) | 已有注入时加注「下次为强力压缩」;无注入时零注入 | 强力 |
| ≤L1 | 超线(待强力) | 零注入(纯派生状态;v14 下两工具在 ≤L1 一律拒绝,此行仅描述决策表语义) | 普通(不搭车) |
| 三级触发 | 任意 | — | 强力(forced) |

**强力提示契约(v18)**:状态行的 `compress` 必须显示本次有效执行方式;三级强制无论当前档位均按 `strong` 呈现,并明确要求立即压缩。强力提示统一说明:下一次为强力压缩,旧压缩区会整体折叠为一个新摘要块,未写入该新摘要的信息会丢失。所有 strong 提交都要把其中仍需的信息与本轮未保留清单一并写入新摘要。提示由最新轮次状态派生:已有自动注入(milestone / 强制 ephemeral)时附带,`context_status` 返回同样实时显示;待强力本身不产生任何注入。

**轮次归属**(回应审阅):档位轮末判定,通牒随下一次请求注入(ephemeral);**通牒送达后的下一个 assistant turn 结束**才判"未响应";无自然下一请求(空闲)则等待,不主动唤醒(空闲时活跃区不增长,无风险;探针证实 assistant 结尾无法自动续请求)。**通牒伴随合成 status 对(v10.1)**:凡注入通牒文案的请求(L3 档,或三级强制已武装/保险线直接触发),同时在活跃区末尾、通牒行之前注入一对**合成** context_status tool 对(规则见 §6)——被强制调用时模型手里已有清单,强制也是有依据的挑选。

**待强力状态(v18)**:压缩区 > 窗口×35% 期间为**纯派生状态**——不再自行触发、维持或重复 ephemeral,不增加 hint 计数,也不因自身重置里程碑游标。总上下文 >L1 时下一次 compress 按强力语义执行;总上下文 ≤L1 的主动 compress 保持普通压缩(不搭车);无轮次上限(压缩区不超线不增长,总量保险线兜底),不打断任务流。

**总上下文调用下限(v14)**:投影总上下文 ≤ L1(即无档,严格大于判档)时,`context_status` / `compress_context` 均快速失败并报错「上下文过小禁止压缩」,不生成/替换清单、不消费清单、不写压缩块;总上下文增长过 L1 后工具自动恢复。此门槛按整个投影总上下文判定,位于 §6 校验序列最前,与下面的单次折叠量判定独立。minCompress 不再承担入口门槛职责,只判定单次成功压缩。

**压缩量下限与成功判定**:通过总上下文调用下限后,成功压缩 = 被压集 ≥ minCompress(默认 20K,防模型每轮压一块偷懒)。L2 档未达 → 放行带 warning;L3 档未达 → 放行但视为「无成功压缩」,计入三级触发。**三级终态**:强制请求的网络/API 错误、模型未调用、工具校验失败及 turn 结束仍无成功压缩都记一次连续失败;成功压缩清零,前两次继续启动宿主 forced round 与 gate,第三次后停止启动并进入持续后备状态(无 provider tool_choice 需要清理)。后备状态不得在下一轮重新武装 L3;只有后备压缩成功或新压缩周期明确复位才清除。(极端碎块导致清单可压总量 < minCompress 的场景不做特化:三次无进展后同样进入后备,不得死循环或让路 OMP 原始历史。)

### 5.3 保险线与降级

**总量保险线**:判定量 = **投影后总量**(ACP 投影是协议行为而非 on-wire 作弊,不使用底座 `compactionContextTokens` 的 stored 地板)。投影总量 > 窗口 − 15% reserve(复用底座 effectiveReserveTokens)→ 直接触发三级强制压缩;连续三次失败后按 §5.2 进入后备状态,不再 degrade。

**后备触发线**:后备状态每轮以同一 ACP 完整投影对比 `resolveThresholdTokens(model.contextWindow, resolveModelCompactionSettings(...))`,严格 `>`;百分比、固定阈值与 reserve 沿用底座算法,但不得调用会被 `compaction.enabled=false` 短路的 `shouldCompact()`,也不得使用 `storedConversationEstimate`。达到后备线或真实上下文溢出时,由宿主在安全点调用 `session.compact({ preparation })`;准备、切点、摘要输入与全部回退仅使用 ACP preparation。失败保持后备并显式报错,不得让路原始 journal,不得紧凑循环重试;成功后清除失败计数和后备状态并从新边界重建。

**底座边界与降级**:ACP 会话固定 `compaction.enabled=false`,threshold/idle/overflow/incomplete 不进入底座原始自动压缩链。18.20.0 精确 patch 给手动 compact 增加可选 preparation;未传时 CLI 默认行为不变。当前分支最新 reset 后的最新 compaction 仍重建为 ACP 基线根块。ACP 无法安全投影时,compress_context / context_status 拒绝、ephemeral 停止并显式报错,不得投影原始视图或恢复底座原始压缩;reset、回退或切分支离开不支持边界后可按同一 `rebuildAcpState(branch)` 推导恢复。

## 6. 工具契约


### context_status(v10:清单 pull 通道)

```json
{ "name": "context_status", "input": {} }
```

模型按需拉取压缩仪表盘。返回:当前档位 + 本次允许的压缩方式(普通/强力)/ 活跃区 tokens / 投影总量 tokens / 档位指令文案(L1 建议、L2 加压+target、L3 最后通牒;待强力加注)/ **当轮候选清单**:候选块按大小降序全列,每行 `bN | tokens | 短标签`（工具结果保留工具名，优先取非空调用 intent，缺失或空白时回退到该次调用 input）(短号,§3);清单渲染超 8K token 截尾部(较小块豁免,下轮重进,多轮收敛);返回整体走底座工具结果截断管道(50KB 内联,全文落盘 read 分段)。工具描述引导模型:随时可用,建议完成阶段性任务后主动查询并压缩(动机来自工具描述,档位提示仅作仪表盘与通牒)。

**status tool 对的投影剔除**:context_status 的 tool_use/tool_result 对**不进压缩候选**(模型压不到它);并在**下一次成功 compress_context 执行后**从投影中整对摘除(旧清单已失效,留着是误导;即使落在保护区也摘——保护区例外)。存储不动,配对断言不变(成对摘除)。

**通牒伴随的合成 status 对(v10.1)**:注入通牒文案的请求(§5.2:L3 档,或三级强制已武装/保险线直接触发)在活跃区末尾、通牒行之前注入一对**合成**消息——assistant(tool_use: context_status)+ user(tool_result: [context-status] 当轮清单)——使被强制调用的模型手里已有清单。约束:**只造新 assistant,不得向既有 assistant 插入 tool_use**(thinking 签名风险 = OQ2 同源、中段改动破坏前缀缓存、投影纪律禁改既有消息内容);合成对不落 journal(每轮由注入条件驱动重放);清单快照冻结(注入条件持续且无新块则逐字节稳定);成功压缩后停止注入旧快照(语义同剔除规则——旧清单失效),若仍处通牒态则以新快照继续注入(新一轮通牒)。合成对不进压缩候选。wire 形态为双面正常工具回合(P2 实证重组合法);官方面复测加形态确认。

### compress_context

```json
{
  "name": "compress_context",
  "mutex": "host per-session 互斥锁(锁内完整校验序)",
  "input": { "keep": ["blockId"], "summary": "被压块整体摘要(强力压缩时为压缩区总摘要)" }
}
```

**互斥与清单消费**(v9 补遗修正):customTools 通道拿不到 `concurrency:"exclusive"`(ExtensionToolWrapper 未实现该字段,默认 shared),**改由 host per-session 互斥锁串行化 compress 执行**——锁内跑完整校验序,并发第二个调用在锁内重校验时被拒。防投机无需处理:投机执行是 opt-in(工具须自带 `ToolSpeculationPolicy`),ACP 工具不声明即永不投机。**当轮清单被一次成功提交即消费**:同轮后续调用一律拒绝"清单已消费,等待下轮新清单";**校验失败的调用不消费清单**(可修正重试)。

**校验**(按序;任一失败 → tool error 返回原因,零副作用、不消费清单):

前置:投影总上下文 ≤ L1(无档,严格大于)→ 拒绝并报告当前值与 L1 线,文案「上下文过小禁止压缩」。`context_status` 在返回仪表盘前执行同一检查,失败时不生成/替换清单。

1. 当轮清单已消费 → 拒绝。
2. keep 中存在幻觉 ID(不存在 / 非活跃 / 保护区块 / 已被压缩)→ **拒绝整个调用**,error 附当前完整有效候选 ID 集合。
3. keep + 保护区 > target(§11,默认 100K)→ 拒绝,报当前值与需再减的差额。普通/强力统一适用。
4. summary 为空 → 拒绝。
5. summary token > min((本次被压 + 参与重置旧摘要) token ÷ 3, 8K) → 拒绝,报上限。(纯重置时本次被压=0,基数仍含旧摘要,不死锁。)
6. 被压集 =(当轮清单 − keep)∩ 当前活跃块;为空 → 拒绝"无可压缩块"。**例外:强力压缩允许空被压集**(纯重置:仅融合旧摘要,预算基数 = 参与重置旧摘要总 token)。

(通过总上下文调用下限后,被压集 ≥ minCompress 才计为成功压缩;该判定不影响校验通过与否,只影响三级触发计数,见 §5.2。)

**执行**(校验通过):
- 一级:压缩块 entry 追加压缩区末尾;
- 二级:新压缩块 supersedes 全部未 supersede 压缩块,compressedIds/index 继承其全集并并入本次新压部分,depth+1;压缩区渲染剩单块;
- 消费当轮清单;活跃区 = keep ∪ 保护区 ∪ 豁免块 ∪ 清单注入后新到块;
- tool_result 返回:被压块数/token、keep 块数/token、活跃区新大小、新档位。
- **UI 回放**:完成阶段行可点击展开本次 `summary`(Markdown 渲染,滚动区上下边缘羽化);host 的实时/历史工具参数投影必须透传该字段,否则历史回放退化为不可点击标签。

**保留不继承**:每轮候选 = 全部活跃块 − 保护区;上轮 keep 无特权。

### recall_block(已移除,v12)

曾提供按块 id 取回被压原文/完整索引的通道;生产 journal 84 个压缩块 0 次调用、60% 会话压缩后 0-1 轮即结束,索引目录(压缩块渲染体的 ~85%)成本恒付收益为零,整工具连同索引渲染移除(持久层 index 数据保留作记账)。

## 7. ephemeral 状态提示契约

- **位置**:请求消息序列末尾追加一条 user 角色消息,文本以 `[compress-hint]` 开头;**不落历史**。
- **分层注入(v10,v13,v18 修订)**:总上下文 ≤L1(无档,无论待强力)**零注入**——历史前缀完全稳定,压缩时机归模型(工具描述引导);(L1, L2] 静默带(v13)同样零注入,待强力不改变;L2/L3 按里程碑注入**一行精简状态行**:档位 + 本次允许的压缩方式 + 活跃区/投影总量 tokens + 该档指令文案(L2 加强语气加压+target、L3 最后通牒)+ 指向 context_status 取清单;待强力时按最新状态追加一行强力提示。**不含清单本身**——当轮候选清单(短号、降序、8K 截尾豁免、多轮收敛)移至 context_status 返回(§6)。
- **档位里程碑节奏(v10.4,v13,v18 修订)**:L2..L3 段(>L2 且 ≤L3、非强制请求)不每请求注入——L2→L3 均分 N 条子线(默认 10,`acp.milestoneSteps` 可配置,0 = 该段静默;`host/acp-plan.ts` `milestoneFor`),首次跨过一条新线才注入一次(状态行末尾带 `milestone=k/N` 标记,文案取当前档位指令 + context_status 指针);单请求跨多条线只发最高那条、**不补发**;降回 ≤L2、降档或进入强制请求才重置游标,再爬升从第一条线重新提醒。跨线后不再重复——沉默到下一档位提示或 L3 强制链条接管(`#ultimatumAt` 在到达 L3 的首个请求上锚定,`onTurnEnd` 当轮未成功即 arm force)。待强力**不**重置游标、不增加 hint 计数、不维持任何注入;强制请求保持每请求常驻。游标仅存内存:宿主重启后最多重发一次最高已跨线,自愈无害。
- **缓存安全**:零注入期持久前缀(tools/system/压缩区/活跃区)逐字节稳定;注入期档位不变时状态行逐字节稳定,最大化末尾局部缓存复用。

## 8. token 计数

- 复用底座 Tokenizer(Rust native BPE;文本 LRU 缓存):块大小清单、keep 校验、本地差量统一用同一实例。**注意**:底座消息级 memo 是 WeakMap(对象引用键),而 context 事件每轮交付 deep copy 新引用——host 侧该 memo 每轮 miss;host 自建 fingerprint → tokens 的 Map memo(复用 ACP 原型 messageFingerprint 机制),仅对新增/变更块计数。
- 总量(v18):provider 锚点 `contextSnapshot.promptTokens` + `countMessages(最终投影)` 与锚点请求本地计数的差量;非消息侧取底座 `getContextBreakdown()` 的 `usedTokens − messagesTokens`。压缩区渲染只在最终投影里计一次,`zoneTokens` 仅作展示与压缩区 35% 线判定,不叠加进总量;ephemeral 与合成 status 对同样计入本地侧。
- acpSummary 不参与底座消息计数;压缩块 token 数 = 投影层对其渲染文本做 countTokens。
- 块大小在块 settled(流式结束)且 stale prune 运行后计算并 memo;流式中的块不进候选。
- unknown encoding 兜底 byte 估算(三档判定同步降级,可接受)。
- 图片/加密 reasoning 按底座现有估算规则计入所属消息块；持久化图片为 `blob:sha256:` 引用时，先经 `BlobStore` 还原字节再读取像素尺寸，并按引用缓存尺寸，禁止把引用字符串当 base64 而按未知尺寸上限计价。
- 只计请求实际携带的图片(v19):块计价与投影输出都以底座图片夹紧后的内容为准(见 §4「图片夹紧」),上限外的图片块按底座留下的占位文本计价。

## 9. 持久化与状态重建

- 压缩块 = SDK custom entry(customType="acpSummary"),session JSONL 持久化(**纯持久层:`appendCustomEntry` 官方通道,`buildSessionContext` 忽略之;运行时经 host 投影渲染,不进底座消息转换与计数**),`data` 字段:
  - `summary: string`、`shortSummary?: string`
  - `index: [{ id, tokens, intent }]`(完整索引;强力压缩块继承全集,不受渲染截断影响)
  - `meta: { createdAt, depth, method: "normal" | "strong", forced?: boolean, keepIds, compressedIds, supersedes: string[], supersedesBase?: string, tokensBefore, tokensAfter }`
  - `meta` 遥测附加字段(用量统计 ACP 分栏,缺失表示旧 journal,UI 显示未知):`summaryTokens?`(本块渲染体 token 数,写入前用 `nextRef()` 预测 bN 计数)、`statusTokens?`(喂给本次压缩的 context_status 返回 token 数)、`hints?`(上次成功压缩/会话开始以来的 `[compress-hint]` 注入次数,宿主内存计数,成功压缩后归零)
- **重建**(只对 `getBranch()` 的当前分支推导):
  1. 最新 reset 是时代边界:其前 acpSummary 与覆盖集合不进 live 状态;最新 reset 后的最新 compaction 合成 `[acp-base]` 根块,原生回放/图像归档/坏边界才降级;
  2. 压缩区 = 未被吞的基线(若有) + 边界后未被 supersede 的 acpSummary;strong 经 `supersedesBase` 稳定吞并基线并继承其 compressedIds,摘要正文拼接基线内容;
  3. 消息块只按最终 live zone 的 compressedIds 判定已压缩;对齐从基线 boundaryEntryId、最新 reset id 或分支开头开始,保证保留尾部与 reset 后 64 窗口外消息仍获真实 id。
- ACP 接管底座压缩时只落 compaction entry,不同时写 acpSummary;基线根块不落盘,重启仍由当前分支重建。

## 10. 实施集成点(omp-desktop host 层)

| 点 | 位置(omp-desktop host 层) | 改动 |
|---|---|---|
| 会话装配 | `host/session-lifecycle.ts` ACP 注入段 + `createAgentSession({ extensions })` | ACP owner 固定 `compaction.enabled=false`,并以既有 `advisorCompactionEnabled` 保留 Advisor 独立维护;子代理没有 ACP 面,仍走其原有底座链。后备手动 compact 必须传 ACP preparation,禁止原始 journal 让路 |
| 档位判定 | host ACP 状态机 | 投影总上下文三档;**不**使用底座 `compactionContextTokens` 的 stored 地板 |
| 保险线 | 同上 | 投影后总量 vs 窗口 − 15% reserve |
| 投影 + ephemeral | context 事件 extension(`host/acp-context.ts` 现有 transformContext 同一接缝) | 块过滤重组 + 压缩块渲染为 user 文本段 + `[compress-hint]` 末尾追加(§4/§7) |
| 预处理 | 底座 prune 管道(不动) | stale prune 照常运行;`compaction.enabled=false` 后 overflow prune 停用,由 ACP 后备溢出链接管 |
| 工具注册 | `createAgentSession({ customTools })`(`host/acp-tools.ts` 先例,ToolDefinition 形态) | context_status / compress_context;compress 执行挂 host per-session 互斥锁(§6,exclusive 通道不可用);降级后不再注入 |
| 强制调用 | 三级触发:宿主 runtime 标记下一请求为 forced round;强制轮 extension 的 `tool_call` gate 拦截除 `compress_context` 外的调用 | ACP 不调用 `AgentSession.setForcedToolChoice`,不修改 provider `tool_choice`,不收窄工具声明;普通与 forced 请求工具目录一致。连续三次无成功压缩后停止 gate 并进入持续后备状态,后续轮次不重新武装 |
| 持久 entry | `SessionManager.appendCustomEntry` | customType="acpSummary"(§9) |
| 计数 | `@oh-my-pi/pi-agent-core` 导出 `Tokenizer`(18.8.6 验证) | 档位判定/清单/校验/保险线统一实例(§8) |
| 兜底 | ACP 后备状态 + `session.compact({ preparation })` | ACP 投影对比底座阈值;达线或真实溢出时执行。patch 保证 preparation 绕过原始 prepareCompaction 且默认路径不变;失败显式报错,绝不恢复 OMP 原始 journal 链 |

## 11. 参数表(SSOT,实现以本表为准)

| 参数 | 值 | 备注 |
|---|---|---|
| L1 / L2 / L3 | 150K / 250K / 350K(投影总上下文 token) | 默认值(`ACP_DEFAULT_PARAMS`),运行时动态调整;可达性硬线 = 总量保险线(见下),L3 越过它则该档永不触发、只剩保险线强制压缩兜底(默认 L3=350K 要求窗口 ≳ 412K;小窗口模型下调或改 `tierMode=percent`) |
| tierMode(v10.2 实现层) | `acp.tierMode`:"absolute"(缺省,l1/l2/l3 存 token 数)或 "percent"(l1/l2/l3 存百分数,按模型 contextWindow 换算为 token 线;**换算时机 = 每次拿到模型窗口**(构造时与 `rebindModel`,后者是 load/branch 路径唯一的窗口来源);窗口缺失/非正时保留默认绝对线并告警,绝不把百分数当 token 数) | 小窗口模型高档位不可达缺口的修复;UI 见实验设置页 ACP 区(absolute 输入单位 K,percent 单位 %) |
| **target(压缩目标线)** | 默认 100K,可配置,可调更高/更低 | 压缩后允许的活跃区大小:keep + 保护区 ≤ target;普通/强力统一生效(v7 Decider 拍板)。档位线抬到 150K/250K/350K 后 target **不再等于 L1**(刻意让压后回落到 100K,压得更狠、往返更少) |
| minCompress | 20K | 单次成功压缩的被压集下限(v7;v13 起不再担任调用门槛——该职责移至 L1 线,§5.2)。设置页按 K token 配置,与 tierMode 无关;清单可压总量低于它的极端碎块场景不特化,三级三次无进展后进入后备(v16) |
| summary 预算 | ≤ min((本次被压 + 参与重置旧摘要) ÷ 3, 8K) | v3 修正基数 |
| 压缩区限额线 | 窗口 × 35% | 进入待强力状态;总上下文>L1 时下一次 compress 搭车为强力压缩 |
| 总量保险线 | 投影总量 > 窗口 − `effectiveReserveTokens`(= max(15%×窗口, 16K),即约 0.85×窗口;小窗口实际 ≥83.6%) | 触发三级强制;连续三次失败进入后备 |
| 底座后备线 | `resolveThresholdTokens(contextWindow, resolveModelCompactionSettings(...))`,严格 `>` | 仅后备状态使用;输入始终是 ACP 完整投影,不含 storedConversationEstimate;达线或真实溢出时调用 ACP preparation 手动 compact |
| 尾部保护区 | 默认 min(最近 2 turn, 最近 20K token),可配置,可为 0;倒序按组累计,先触发的限制生效。组 = 一条 assistant 消息及其全部 result 块(user 块自成一组并闭合 turn),切点只落组边界,不拆 tool_use/result 对 | v11(原 max 语义超长单轮会整轮入保护区,压缩失效) |
| 用户消息保护下限 | 默认 0(关闭),`acp.tailUserMessages` 可配置;**稀疏**保护最近 N 条真实用户输入块本身,与上面的连续尾段取并集;每条消息之后的 agent run(assistant/result 块)仍是压缩候选,不随消息一起进保护区 | 只计 role=user 且非 synthetic 的消息(developer/synthetic 注入同样拆成 user 块,计入会让下限提前满足);设置页「尾部保护区(用户消息)」。旧实现按"回溯起点"处理,会把 N 条消息之间的全部 run 一并保护(1M 窗口密集会话实测 314K),令 `keep + protected ≤ target` 恒不成立、压缩必然被拒;后备路径需要单一连续切点,调用 `protectedZone(blocks, { userFloor: false })` 只用连续尾段 |
| 当轮清单截断 | context_status 返回内:短号按块大小降序;渲染超 8K token 截尾部(小块豁免,下轮重进) | v10 清单从 ephemeral 移入 context_status 返回;短号见 §3 |
| 档位里程碑子线(v10.4,v13,v18 修订) | 默认 10 条;`acp.milestoneSteps` 可配置,0 = L2..L3 段静默(`milestoneSteps`) | L2→L3 均分,跨线注入一次、跳线不补、降档重置(§7);待强力不改变节奏,强制请求保持每请求注入 |

## 12. 验收矩阵

| # | 行为契约 | 验证方式 |
|---|---|---|
| 1 | 一轮 3 tool 保留 1:投影 assistant 只含该 call;配对断言通过 | 投影单元测试 |
| 2 | 全块被压的 assistant 整条消失;无 orphan use/result | 投影单元测试 |
| 3 | keep 含幻觉 ID(不存在/已压/保护区):整个调用拒绝,error 附完整有效候选集,零副作用、不消费清单 | 工具校验测试 |
| 4 | keep+保护区 > target:拒绝并报差额(普通/强力同一校验) | 工具校验测试 |
| 5 | L3 轮次归属:通牒送达轮不算;送达后下一轮有成功压缩(被压 ≥minCompress)免强制;无 → 宿主强制 round;普通与强制请求的完整工具声明列表相同,强制轮非 compress_context 调用由宿主 gate 返回错误;网络/API 错误、未调用与无成功压缩均计失败;前两次重试,第三次后进入持续后备,后续轮次不重新武装、不 degrade;空闲不主动唤醒 | 集成 smoke |
| 6 | 强力压缩:压缩区超 35% 进待强力(纯派生状态,不自行注入);已有自动注入或 context_status 按最新状态附加强力提示「旧压缩区整体折叠为一个新摘要块,未写入新摘要的信息会丢失」;总上下文>L1 时下一次 compress 按强力语义(S1{a}+S2{b}→M 新压 c → M.compressedIds/index 含 a,b,c;重建后 a,b,c 已压缩、压缩区单块、depth+1;多层强力同样成立;纯重置空被压集可提交);总上下文≤L1 时 compress 不搭车;总上下文>L3 时的 compress 直接按强力语义 | 集成 + 重建测试 |
| 7 | 投影总量>保险线:宿主强制 round;连续三次失败进入后备。强制前后工具表不收窄,非 compress_context 调用仍由宿主 gate 拒绝。后备中即使原始 journal 超线而 ACP 投影未达底座阈值也不 compact;ACP 投影达线或真实溢出时仅走 ACP preparation,失败无紧凑循环且不落原始底座摘要 | 集成测试 + patch 探针 |
| 9 | 压缩动作前后,tools/system/未被 supersede 压缩块的渲染前缀逐字节一致;活跃区缓存失效为预期 | 前缀字节对比 + usage 断言 |
| 10 | 重启后按当前分支重建基线/压缩区/活跃集;原生边界仅在当前时代降级,reset/回退后恢复 | 持久化测试 |
| 11 | keep 不继承:上轮 keep 块本轮未列即被压 | 集成测试 |
| 12 | 清单(context_status 返回)后新到块不进当轮清单、不被压 | 时序测试 |
| 13 | 同批两个 compress_context:host 互斥锁串行;第一个成功 → 清单已消费 → 第二个在锁内重校验被拒(含 keep=[] 场景);第一个校验失败 → 清单未消费,修正重试可成功;compress 永不被投机执行(未声明 ToolSpeculationPolicy) | 并发测试 |
| 14 | summary 超预算拒绝;纯重置(本次被压=0)以旧摘要为基数可正常提交 | 工具校验测试 |
| 15 | 清单按块大小降序,截断尾部小块豁免;极端块数(4000×100 token)下逐轮收敛无死锁;模型全保留致被压集空 → 拒绝促其修正 | 集成测试 |
| 16 | 活跃区 ≥minCompress 时,L3 档被压集 <minCompress:放行但不计入成功压缩(三级照常触发);L2 档放行带 warning | 工具校验测试 |
| 17 | 总上下文 ≤L1:context_status / compress_context 快速失败(「上下文过小禁止压缩」),零副作用、不生成/替换或消费清单;恰好等于 L1 仍拒绝(严格大于),过线一个 token 即恢复 | 工具校验测试 |
| 18 | prune 管道运行后块变小,档位判定用 prune 后值;prune 不破坏配对不变量 | 集成测试 |
| 19 | 边界一致:总上下文恰好 = L3 值 → L2 档文案 + 普通压缩(无通牒不强力);已有注入同时输出当前档位与本次允许的压缩方式 | 单元测试 |
| 20 | 总量锚点:provider 实报后投影不变时 projected/status 总量精确等于 `promptTokens`(不含 output);新增消息加本地增量、压缩净减少减本地差量;换模型/切分支作废锚点回落本地估算;压缩区只计一次;不使用 `usage.totalTokens` | 单元测试 |
| 21 | 待强力派生:自身不产生 ephemeral、不加 hint 计数、不重置里程碑游标;≤L1 与 L1..L2 静默带即使待强力零注入;milestone / 强制 ephemeral / context_status 按最新状态显示新强力文案 | 集成 smoke |
| 22 | 超过模型图片上限的最旧图片块不计价、不进投影输出:块 tokens 与「底座夹紧后计数」逐块相等,投影只剩上限内的图片,view 不被改写;夹紧每轮重算——最新图片被折叠后较旧的图回到上限内重新计价 | 单元测试(`acp-projection-pairing.test.ts`) |

## 13. 实现期探针(先于主实施,按序)

**P1/P2 兼容面已跑**(2026-10-12,脚本 `omp-desktop-acp/.local-probe/p1-anthropic-block-filter.ts` / `p2-openai-completions.ts`,env 覆盖可复测官方面):

1. **P1 · Anthropic thinking 签名**(MiniMax-M2.5 兼容面,9 请求):V1 留 tool 对摘 thinking(ACP 核心场景)✅ 200;V2 留 thinking(带 64-hex 签名)摘 1 tool 对 ✅ 200(该面不重放校验签名);V3 对照 ✅;**V4 诊断:单边 tool_use 无 result → 400「tool call result does not follow tool call (2013)」**——配对不变量被服务端强校验,§4 断言实证必要。MiniMax 面 thinking 可独立于 tool 对摘除(catalog `replayUnsignedThinking:true` 佐证)。**官方 Anthropic 待测**(明天凭证):V2 为最高风险场景(官方签名加密绑定前缀,预期可能 400;失败则 §3 降级为 thinking 与 tool 对共进退,OQ2 关闭);复测命令与清单见 `.local-probe/p1-last-run.json`。
2. **P2 · OpenAI completions 面**(kimi-k2.5 + MiniMax-M2.5-lightning,18 请求):①过滤重组(tool_calls 子集 + 对应 tool 响应子集 + 新 user)两面 ✅ 200(kimi 需 SDK 自动合成占位 content,`requiresAssistantContentForToolCalls` 已内建);②**named tool_choice 两面均被模型无视**(HTTP 200 但文本作答,两次独立运行一致);kimi `required`+工具集收窄为 `[compress_context]` ✅ 实际调用;MiniMax-lightning 连 required 也无视 → 该面三级只能降级。官方 OpenAI 待测:named 强制、`required`+收窄、gpt-5 系对强制 tool_choice 的限制。此为历史 provider 能力探针;v17 起 ACP 不再采用这些 provider-level 强制或工具集收窄策略。
3. **保护区 A/B**:0 vs 默认(max 2 turn / 20K),观察断片率与压缩意愿。→ 回填参数表(待全链路可用)。
4. **ephemeral 注入缓存实测**:各家 cacheRead 命中率对比(注入 vs 不注入)。

## 14. 已接受权衡

- 强力压缩下远端历史逐层稀薄(depth 记录 + 强力专用提示要求保留决策/结论/未决事项,缓解不阻止;持久层索引全程保真,渲染层自 v12 不再含索引)。
- 已完成任务的上下文被压掉是特性:长期目标/进度由外部文件承载。
- 每次压缩 = 活跃区缓存一次性失效(固有成本,压缩区前缀不受影响)。
- 极端块数下压缩需多轮分批收敛,期间档位提示持续存在。
- 三级强制最多连续三次,之后任务可继续到 ACP 投影的底座后备线;后备压缩若持续失败,上下文仍可能真实溢出,此时只重试 ACP preparation 并显式报错,不以原始 journal 摘要换取表面成功。
- ACP 会话关闭底座 overflow prune,溢出回收完全依赖 ACP 后备链;这是避免原始 journal 不可控增长的明确取舍。
- 任务进行中达到 L3 会被通牒/强制压缩打断(原始压缩方案顶到界限同样如此,固有代价)。

## 15. Open Questions

1. **尾部保护区参数** — 状态:待实测;决策人:xys;门禁:探针 3 完成后回填 §11 参数表并关闭本条。
2. **thinking 块独立性** — 状态:兼容面已测通过(MiniMax:thinking 可独立于 tool 对,§13.1);**官方面待复测**(V2 场景最高风险,签名加密绑定前缀);决策人:探针结果;门禁:官方 V1/V2 通过则维持"独立可选"并关闭本条,V2 失败则修订 §3 为"与 tool 对共进退"并关闭本条。
