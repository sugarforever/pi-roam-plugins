# 现有产品调研：能不能满足 Planbook 的需求

- 查看日期：2026-12-28。文中链接、版本、star 数和价格都是这一天看到的。
- 对照依据：[REQUIREMENTS.md](REQUIREMENTS.md)。
- **本次没有安装或运行任何产品。** 所有“支持”都是根据官方文档、源码、许可证或收费页判断的，不是实测结果。

## 1. 结论

1. **没有找到一个装好就能满足全部需求的产品。** 最难凑齐的是这几项：milestone → feature → issue 逐级汇总、requirement 单独验收、最右侧的会话栏，以及能正常聊天的会话。
2. **最接近的是 Nimbalyst。** 它是 MIT 许可的本地桌面应用，支持 Claude Code 和 Codex。它自带里程碑、任务、bug、里程碑进度、任务与多个会话的关联，也能直接聊天。主要缺口是没有现成的 feature 和 requirement 类型，要自己配置；会话列表在左侧，不在最右侧。
3. **建议先试用 Nimbalyst，再决定是否继续自研。** 试用期间，Pi Roam 插件先不要扩大范围。试用通过就直接用；只差少量功能，就优先用配置或扩展补上；关键项不通过，或者你明确要把这些放在 Pi Roam 里，再继续做插件。
4. **Multica 的功能也很成熟，但不符合严格意义上的“开源”。** 它的许可证在 Apache-2.0 上加了限制。个人或单一组织内部自部署可以免费使用。如果你能接受这一点，它值得作为备选。

## 2. 标记说明

| 标记 | 含义 |
|---|---|
| 支持 | 文档或源码中有对应功能 |
| 部分支持 | 要靠配置、换一种用法，或者只满足一部分 |
| 不支持 | 查到的资料表明没有，或收费版才有 |
| 未确认 | 查过的资料没有说明，不能当作有 |

“开源”只指 OSI 认可的许可证，例如 MIT、Apache-2.0、AGPL-3.0。源码公开但另有限制的，写作“源码可见”。

## 3. 重点产品逐条对照

| 编号 | 需求 | Nimbalyst | Multica 自部署 | It's a Plan 社区版 | Kandev | Backlog.md | Paperclip |
|---|---|---|---|---|---|---|---|
| U1 | 左侧项目列表 | 支持 | 支持 | 支持 | 部分支持 | 支持 | 部分支持 |
| U2 | 主区域以计划为主 | 支持 | 支持 | 支持 | 部分支持 | 支持 | 支持 |
| U3 | 最右侧会话栏 | 部分支持 | 部分支持 | 部分支持 | 部分支持 | 不支持 | 部分支持 |
| U4 | 打开会话正常聊天，关闭不影响执行 | 部分支持 | 部分支持 | 部分支持 | 部分支持 | 不支持 | 部分支持 |
| S1 | issue 对应执行会话 | 支持 | 支持 | 支持 | 支持 | 不支持 | 支持 |
| S2 | issue 上看到当前和以往会话 | 支持 | 支持 | 支持 | 支持 | 不支持 | 支持 |
| S3 | 分配后开工 | 支持 | 支持 | 支持 | 支持 | 部分支持 | 支持 |
| S4 | 不打开会话也知道结果和问题 | 部分支持 | 支持 | 支持 | 部分支持 | 部分支持 | 支持 |
| P1 | 里程碑下有 feature | 部分支持 | 部分支持 | 部分支持 | 不支持 | 部分支持 | 部分支持 |
| P2 | feature 对应多个 issue | 部分支持 | 部分支持 | 部分支持 | 部分支持 | 部分支持 | 部分支持 |
| P3 | bug 单独建 issue | 支持 | 支持 | 支持 | 支持 | 支持 | 支持 |
| P4 | 管理 requirement 及其完成情况 | 部分支持 | 部分支持 | 部分支持 | 不支持 | 部分支持 | 部分支持 |
| P5 | feature 和里程碑进度 | 部分支持 | 部分支持 | 部分支持 | 不支持 | 部分支持 | 不支持 |
| P6 | 成熟工程做法 | 支持 | 支持 | 支持 | 部分支持 | 支持 | 支持 |
| A1 | 通过对话增改计划 | 支持 | 支持 | 支持 | 部分支持 | 支持 | 部分支持 |
| C1 | 搭配 Codex、Claude Code | 支持 | 支持 | 支持 | 支持 | 支持 | 支持 |
| C2 | 开源、可自己运行 | 支持 | 部分支持 | 支持 | 支持 | 支持 | 支持 |
| C3 | 不付产品方费用 | 支持 | 支持 | 支持 | 支持 | 支持 | 支持 |

下面是各产品的判断依据。每组链接后面的编号，说明它支撑哪些条目。

### 3.1 Nimbalyst（2,252 star，v0.87.2，MIT）

- **U1、U2**：有可切换多个项目的项目栏，默认每个窗口 8 个，可以放开限制。计划有列表、表格、看板、时间线等视图。[功能清单][nim-inv]
- **U3**：会话列表在左侧栏，不在最右侧；它能分组显示等待输入、正在运行和未读的会话。另有会话看板。[会话文档][nim-session]
- **U4**：会话是可以直接输入的聊天界面，Agent 的提问和授权请求会保存，重启后仍在。[交互提示文档][nim-prompts] 但文档没有说明关闭项目窗口或退出应用后，正在运行的会话是否继续，所以只标“部分支持”。
- **S1、S2、S3**：任务详情可以启动新会话，也可以关联已有会话，并列出多个关联会话。[关联文档][nim-link]、[任务详情源码][nim-detail]、[启动会话源码][nim-launch]
- **S4**：任务状态由 Agent 按提示更新，并非完全由系统判断，所以可能漏更新。等待你处理的会话会在列表、通知和菜单栏中显示。[功能清单][nim-inv]
- **P1、P2**：内置类型有 bug、task、idea、decision、plan、milestone、release，没有 feature。[类型文档][nim-types] 可以用 YAML 自定义类型和关系。[自定义类型文档][nim-custom]
- **P4**：没有内置 requirement，类型文档也没有提到验收条件字段。可以自定义 requirement 类型并单独设状态。
- **P5**：里程碑会按状态统计成员并计算百分比，放弃的成员不计入。源码会把带有 `has-item` 关系的自定义类型也当作集合。[进度源码][nim-rollup] 但计算**只看直接成员**：里程碑里放 feature 时，得到的是“完成了几个 feature”，不会把下面所有 issue 一起算进去。
- **P6**：有依赖、可开工视图、待分拣列表和审核状态。Agent 可以提交审核，但不能自己批准，这与“由用户验收”一致。[功能清单][nim-inv] 要注意，带有 `Fixes 编号` 的提交会自动把任务标为完成，试用时应避免这种写法。
- **A1**：Agent 可通过 tracker 工具创建、更新和查询条目，默认开启，可以按项目关闭。[功能清单][nim-inv]
- **C2、C3**：桌面应用和核心流程为 MIT。官网说明本地应用免费。[许可证][nim-license]、[收费页][nim-price] 协作同步服务是单独项目，不在这个仓库中。[许可说明][nim-licensing] 收费页没有说明团队同步的价格，也没有直接说明本地使用是否要登录。

### 3.2 Multica 自部署（61,980 star，源码可见）

- **U1、U2**：工作区下有项目和任务，项目可以放进文件夹。[项目文档][mul-project]
- **U3、S2**：任务右侧有“执行日志”，列出这个任务的所有运行。它按任务显示，不是整个项目的会话栏。[运行文档][mul-task]
- **U4**：可以在运行中追加指示，也有独立聊天。但任务运行主要通过评论和运行记录查看，与“直接打开那个会话聊天”不同。[聊天文档][mul-chat]
- **S1、S3、S4**：把任务指派给 Agent 就会开始；完成后进入待审核，失败会改变状态并通知。[任务文档][mul-issue]
- **P1、P2、P5**：没有里程碑对象。可以用文件夹代表代码项目、项目代表里程碑、父任务代表 feature、子任务代表 issue。项目和父任务都能看到进度，但含义要靠约定。[项目文档][mul-project]
- **P4**：requirement 只能写成描述、清单、子任务或自定义属性。
- **A1**：聊天中可以查询和创建任务。[聊天文档][mul-chat]
- **C2**：许可证在 Apache-2.0 上附加了条件：不能未经许可向第三方提供托管服务或嵌入商业产品，也不能去掉品牌信息；单一组织内部使用不需要商业许可。因此不是 OSI 开源。[许可证][mul-license] 项目文件夹和评论密钥扫描又属于单独的 EE 条款，目前免费，将来可能要求 key。[EE 条款][mul-ee]
- **C3**：官方说明自部署没有套餐、计费和用量限制。[计费文档][mul-billing]

### 3.3 It's a Plan 社区版（3,517 star，AGPL-3.0）

- **U1、U2、P1、P2、P5**：有项目、initiative、issue 和子 issue。可以用 initiative 代表里程碑，父 issue 代表 feature。initiative 的进度只算直接关联的 issue，不会自动逐级汇总。[initiative 源码][its-init]
- **U3、S1、S2**：issue 上有运行记录面板，一个 issue 可有多次运行；没有找到项目级的右侧会话栏。[运行面板源码][its-runs]
- **U4**：Agent 在你的电脑上无人值守运行，不能中途回答，只能通过评论让它接着做。另有独立聊天。[runner 文档][its-runner]
- **S3、S4**：把 issue 委派给 Agent 即可开工，运行成功、失败和取消都有记录。[runner 文档][its-runner]
- **P4**：issue 有清单，可以记录 requirement，但没有跨 issue 的验收汇总。[清单源码][its-check]
- **A1**：提供项目 MCP，Claude Code 等工具可以操作计划。MCP 默认关闭，需要手动开启。
- **C2、C3**：核心是 AGPL-3.0，社区版可免费自部署。[许可证][its-license]、[自部署文档][its-self] 社区版限 1 个工作区，项目数不限；Agent 工作流、AI 预算、报表等属于付费版。[收费页][its-price]

### 3.4 Kandev（1,347 star，v0.111.0，AGPL-3.0）

- **U3、U4、S1、S2、S3**：一个任务可以有多个会话，能正常聊天、回答问题、处理授权、看改动和恢复会话。会话属于任务，不是整个项目的右侧列表。没有确认关闭界面后的全部行为，所以 U4 标“部分支持”。[会话文档][kan-session]
- **U1、U2、P1、P2、P4、P5**：结构是工作区、看板、任务和子任务，没有里程碑、feature 或 requirement 的进度汇总。[任务文档][kan-task]
- **S4**：任务状态可以在看板上看。“Needs you”收件箱仍在开发，正式版默认关闭，而且只覆盖当前工作区。[功能状态][kan-status]
- **A1**：可以通过 MCP 管理任务，但没有里程碑和 feature 可管理。[MCP 文档][kan-mcp]
- **C2、C3**：AGPL-3.0，本地运行，未见付费功能锁。[许可证][kan-license]

### 3.5 Backlog.md（7,928 star，v2.1.1，MIT）

以下条目的依据都是 [README][back-readme]，许可见 [LICENSE][back-license]。

- **U1、U2、P1、P2、P5**：支持多个仓库、任务、子任务、里程碑和里程碑进度。没有独立的 feature 层，可以用父任务代替。
- **P4**：每个任务可以有验收条件。还有未勾选的条件时，不能直接标为完成，除非强制执行。但没有独立、跨任务的 requirement 汇总。
- **S4**：有跨仓库的“Waiting for you”，汇总 Agent 的提问、待定决策和草稿。它不包含会话运行状态。
- **U3、U4、S1、S2**：README 中没有启动、显示或关联 Agent 会话的功能，要另配会话工具。
- **A1、C1**：Agent 可以通过命令行读写计划，适用于 Claude Code 和 Codex。

### 3.6 Paperclip（124,823 star，v2026.1221.0，MIT）

- **U1、U2、P1、P2、P5**：结构是公司、目标、项目、issue 和子 issue。文档里提到 milestone，但属于目标设计，数据库中没有这个对象。[任务模型][pap-task]、[issue 数据表][pap-schema] 目标页也没有进度百分比。[目标页源码][pap-goal]
- **S1、S2、S3、S4**：issue 可以指派给 Agent，有运行记录，也有公司范围内的“需要我处理”页面。[运行记录源码][pap-run]、[待处理页源码][pap-needs]
- **U3、U4、A1**：issue 页有 Agent 聊天面板，也能通过对话建任务，但相关文档标为实验功能。[issue 页源码][pap-issue]
- **P4**：没有 requirement 对象，只能写在 issue 里或用子 issue 代替。
- **C2、C3**：MIT，可自部署，未见付费功能锁。[许可证][pap-license] 整体是按“AI 公司”设计的，对个人管理几个代码项目来说偏重。

## 4. 六个特别问题

| 问题 | 查到的情况 |
|---|---|
| milestone → feature → requirement → issue，并逐级汇总 | 重点产品都没有完整现成支持。Nimbalyst 可以自定义出这些层级，但里程碑只汇总直接成员。Multica、It's a Plan 和 Backlog.md 可以用父子任务代替 feature。 |
| 一个 issue 关联多次会话 | Nimbalyst、Multica、It's a Plan、Kandev、Paperclip 都支持。Backlog.md 不支持。 |
| 打开会话正常聊天 | Nimbalyst 和 Kandev 最符合。Multica、Paperclip 有聊天，但与任务运行不完全是同一种体验。It's a Plan 的任务运行不能中途对话。 |
| 跨项目“等我处理” | Nimbalyst 的 macOS 菜单栏会标出每个会话所属的项目，但这只覆盖会话，不是跨项目的待验收 issue 列表。[菜单栏设计][nim-menu] Multica 在工作区内跨项目汇总；Paperclip 在公司内汇总；Backlog.md 跨仓库汇总提问和决策。Kandev 的同类功能仍在开发，默认关闭。 |
| 通过对话创建和管理计划 | Nimbalyst、Multica、It's a Plan、Backlog.md 都支持。 |
| 自部署是否锁功能 | It's a Plan、AgentRQ 和 Plane 有明确的付费功能。Multica 自部署没有套餐限制，但有单独的 EE 条款。Nimbalyst、Kandev、Backlog.md、Paperclip 未见本地功能锁。 |

## 5. 推荐方案

### 方案一（首选）：Nimbalyst + 自定义 feature 和 requirement

**安装（根据文档，未实测）**

1. 从 [Nimbalyst Releases][nim-release] 下载适合自己电脑的安装包。Apple 芯片的 Mac 选 `Nimbalyst-macOS-arm64.dmg`。
2. 打开两到三个真实的代码项目。先不要登录，也不要建立团队，以确认本地能独立使用。
3. 在设置里确认 Claude Code 和 Codex 可用。如不希望发送匿名使用数据，在 Settings → Advanced 关闭。
4. 在 Settings → Project → Trackers → Customize 新建两个类型：
   - `feature`：有自己的状态，并有一个 `has-item` 关系，用来包含 task、bug 和 requirement。
   - `requirement`：状态可设为待实现、待验收、已通过、未通过。
5. 建一个里程碑，把 feature 放进里程碑的 Items，再把 issue 和 requirement 放进 feature。

feature 的关系字段可参考下面的写法。它是根据源码写的示意，**没有运行验证**，完整格式以[自定义类型文档][nim-custom]为准：

```yaml
- name: items
  type: relationship
  relationshipTypeKey: has-item
  targetTrackerTypes: [task, bug, requirement]
  multiValue: true
```

不要直接照搬里程碑的反向字段。内置 task 和 bug 的 `collection` 字段只允许指向 milestone 或 release，不接受 feature。

**日常使用**

1. 在聊天里说明目标，让 Agent 创建 feature、requirement 和 issue；你检查后放进里程碑。
2. 打开 issue，点 Launch Session，选择 Claude Code 或 Codex 开工。
3. 平时在任务页看进度，在会话列表或菜单栏看谁在等你。
4. Agent 完成后提交审核。你检查 requirement 和改动，再批准或要求修改。
5. 发现 bug 时单独建条目，并关联到对应的 feature。

**缺口**：会话列表在左侧；里程碑进度不包含 feature 下面的 issue；requirement 没有现成的汇总页；没有确认存在跨项目的待验收 issue 列表；关窗后的运行情况未确认。

### 方案二：It's a Plan 社区版 + 平时使用的 Claude Code 或 Codex

适合更看重计划管理，并接受任务在后台无人值守运行的情况。

**安装（根据[自部署文档][its-self]和 [runner 文档][its-runner]，未实测）**

需要先装好 Docker 和 Bun。

```bash
git clone https://github.com/croffasia/itsaplan.git && cd itsaplan && bun install && bun run setup
```

1. 选择 “Try it”，然后打开 `http://localhost:3001`。
2. 新建 External agent，保存它的 key，并开启项目 MCP。
3. 按 runner 文档，在代码仓库里配置 `.mcp.json` 和 `itsaplan-runner.json`。不要把 key 提交到 Git。
4. 在该代码仓库中启动 runner：

```bash
npx -y @itsaplan/runner
```

**日常使用**：用 initiative 当里程碑，父 issue 当 feature，子 issue 当具体工作，清单当 requirement。把子 issue 委派给 Agent，在 Inbox 和运行记录中看结果；要补充信息，就写评论让它继续。

**缺口**：不能在运行中正常聊天；没有右侧会话栏；父子 issue 与 initiative 的进度不会自动合并。initiative 只算直接关联的 issue，所以子 issue 也要直接关联，才能算进里程碑进度。Agent 默认能自动执行较多操作，应先用不重要的仓库试。

### 方案三：Backlog.md + Kandev

适合希望计划以 Markdown 保存在自己仓库中，同时重视会话体验的情况。

**安装（根据文档，未实测）**

```bash
npm i -g backlog.md
```

在代码项目中初始化，再打开计划页面：

```bash
backlog init
```

```bash
backlog browser
```

另开一个终端启动 Kandev：

```bash
npx kandev@latest
```

**日常使用**：在 Backlog.md 中管理里程碑、任务和验收条件。开工时在 Kandev 建一个会话任务，写上 Backlog 的任务编号，要求 Agent 先读取该任务，完成后更新它。提问和决策在“Waiting for you”中看，会话则在 Kandev 中看。

**缺口**：两边不会自动关联，同一项工作要建两次；计划页看不到以往会话。它可以用，但不能算完整满足需求。

### 如果能接受 Multica 的许可证

Multica 可以代替方案二。它的任务派发、运行历史和收件箱更完整。[官方自部署说明][mul-self]使用 Docker Compose。README 提供的安装命令如下，它会直接执行从网上下载的脚本，运行前应先查看脚本内容：

```bash
curl -fsSL https://raw.githubusercontent.com/multica-ai/multica/main/scripts/install.sh | bash -s -- --with-server
```

```bash
multica setup self-host
```

之后把项目当作里程碑、父任务当作 feature、子任务当作 issue。默认会发送匿名使用数据，可以设置 `DO_NOT_TRACK=1` 关闭。

## 6. 用现成的、扩展，还是自研

建议按下面的顺序决定。

1. **先试用 Nimbalyst。** 用一个真实里程碑试一到两周，重点检查：
   - feature 和 requirement 能否按上面的方式配置，并正常显示进度；
   - 同一个 issue 能否看到两次以上的会话，并重新打开继续聊；
   - 关闭会话面板、关闭窗口时，执行是否继续；
   - Agent 是否能稳定更新状态，且不会自行关闭 issue；
   - 不登录能否完成以上操作；
   - 左侧会话列表和跨项目提醒是否够用。
2. **只差逐级汇总、requirement 汇总或布局时，优先扩展 Nimbalyst。** 它提供自定义类型和[扩展机制][nim-ext]。没有验证扩展能否把会话栏固定在最右侧，动手前要先确认。
3. **以下情况再继续 Pi Roam 插件：** 你希望计划和会话必须在 Pi Roam 里；上述关键检查不通过；或者最右侧会话栏和四层结构是不可让步的要求。自研时只做缺少的部分，不必重做聊天、终端和工作树管理。

这样判断的原因是：聊天、会话恢复、授权处理和任务关联都已有现成实现，重做的成本高。真正没有现成答案的部分比较窄，是四层计划、requirement 验收和你想要的布局。

## 7. 其他候选与没有推荐的原因

| 产品 | 许可证 | 判断 |
|---|---|---|
| [Orca](https://github.com/stablyai/orca) | MIT | 适合并行运行 Agent，也能从 GitHub、Linear、Jira 取任务；没有自己的里程碑层级。 |
| [T3 Code](https://github.com/pingdotgg/t3code) | MIT | 是多 Agent 会话界面；README 未见看板或里程碑。 |
| [Linear](https://linear.app/pricing) | 不开源 | 计划管理和 Agent 接入成熟，但不能自己运行，不满足 C2。 |
| [Paradev，原 superset](https://github.com/superset-sh/superset) | MIT | 以工作树和会话为主，没有计划层级；远程等功能属于 Pro。 |
| [Vibe Kanban](https://www.vibekanban.com/blog/shutdown) | Apache-2.0 | 原公司已宣布关闭，转为社区维护；包含看板 issue 和项目的远程服务已停止，不建议新用。 |
| [Camelot](https://github.com/T0ha/camelot) | GPL-2.0 | 有项目、任务、会话和计划审批；仍是 alpha，没有里程碑。 |
| [Plane](https://plane.so/pricing) | 社区版 AGPL-3.0 | epic、milestone、initiative 和 AI Agent 在收费页中属于付费版；社区版与免费版功能相当。[版本说明](https://developers.plane.so/self-hosting/editions-and-versions) |
| [Huly](https://github.com/hcengineering/platform) | EPL-2.0 | 可自部署的项目管理工具；README 未见编码 Agent 会话功能，里程碑支持未确认。 |
| [AgentRQ](https://github.com/agentrq/agentrq) | 核心 AGPL-3.0 | 项目、里程碑和 issue 属于 [AgentRQ Pro](https://github.com/agentrq/agentrq-pro)，需要许可证 key；Pro 不是 OSI 开源。个人可申请免费 key。 |
| [Beads](https://github.com/gastownhall/beads) | MIT | 适合让 Agent 记录 epic、任务和依赖；没有会话界面。 |
| [CCPM](https://github.com/automazeio/ccpm) | MIT | 用对话把需求拆成 epic 和 GitHub issue；没有自己的界面，并依赖 GitHub。 |
| [OpenAI Symphony](https://github.com/openai/symphony) | Apache-2.0 | 是把看板任务交给隔离 Agent 执行的规范和参考实现，不是完整的计划界面。 |
| [Emdash](https://github.com/generalaction/emdash) | Apache-2.0 | 支持并行会话和外部 issue；没有里程碑。 |
| [Cline Kanban](https://github.com/cline/kanban) | Apache-2.0 | 本地 Agent 看板；README 未见里程碑，最近一次提交是 2026-11-13。 |
| [yiy1x/project-manager](https://github.com/yiy1x/project-manager) | 没有许可证 | 只读跟踪 Codex 和 Claude Code 会话；没有授权条款，不能当作开源项目使用。 |
| Kanbanestrator | 未知 | GitHub 和网页搜索都没有找到同名项目，无法评价。 |

新发现的项目中，两个最相关：

- **[swarmloop](https://github.com/swarmloop/swarmloop)**（9 star，Apache-2.0）：可以和规划 Agent 商量里程碑、带编号的 requirement 和任务，也能使用 Claude 或 ChatGPT 订阅。[流程说明](https://github.com/swarmloop/swarmloop/blob/17b06fef77938a6319919ae2576461ec50b2e345/docs/how-it-works.md)、[连接说明](https://github.com/swarmloop/swarmloop/blob/17b06fef77938a6319919ae2576461ec50b2e345/docs/connections.md) 它的计划模型很接近需求，但重点是自动连续执行和合并，这正是当前暂不做的内容；项目 2026-10-29 才创建，使用者很少。
- **[FlowBoard](https://github.com/rasimme/FlowBoard)**（97 star，MIT）：有父子任务、验收条件和跨项目待处理，但主要面向 OpenClaw，不提供 Claude Code 或 Codex 会话聊天。

## 8. 尚未确认

- 没有实测任何安装步骤、界面或 Agent 执行效果。
- Nimbalyst：不登录时的完整可用范围；关闭窗口后的执行情况；自定义 feature 的界面显示；扩展能否调整会话栏位置。
- It's a Plan：收费页不同位置的价格不一致，购买前应重新核对。免费社区版的结论不受影响。
- Multica：EE 部分将来是否收费或要求 key。

[nim-inv]: https://github.com/Nimbalyst/nimbalyst/blob/34f8263e8bc4d97892118651b289250c64e7815a/docs/FEATURE_INVENTORY.md
[nim-prompts]: https://github.com/Nimbalyst/nimbalyst/blob/34f8263e8bc4d97892118651b289250c64e7815a/docs/INTERACTIVE_PROMPTS.md
[nim-detail]: https://github.com/Nimbalyst/nimbalyst/blob/34f8263e8bc4d97892118651b289250c64e7815a/packages/electron/src/renderer/components/TrackerMode/TrackerItemDetail.tsx
[nim-launch]: https://github.com/Nimbalyst/nimbalyst/blob/34f8263e8bc4d97892118651b289250c64e7815a/packages/electron/src/renderer/components/TrackerMode/trackerSessionLaunch.ts
[nim-rollup]: https://github.com/Nimbalyst/nimbalyst/blob/34f8263e8bc4d97892118651b289250c64e7815a/packages/runtime/src/plugins/TrackerPlugin/models/trackerCollections.ts
[nim-menu]: https://github.com/Nimbalyst/nimbalyst/blob/34f8263e8bc4d97892118651b289250c64e7815a/design/MenuBar/menu-bar-island.md
[nim-ext]: https://github.com/Nimbalyst/nimbalyst/blob/34f8263e8bc4d97892118651b289250c64e7815a/docs/EXTENSION_ARCHITECTURE.md
[nim-license]: https://github.com/Nimbalyst/nimbalyst/blob/34f8263e8bc4d97892118651b289250c64e7815a/LICENSE
[nim-licensing]: https://github.com/Nimbalyst/nimbalyst/blob/34f8263e8bc4d97892118651b289250c64e7815a/LICENSING.md
[nim-price]: https://nimbalyst.com/pricing
[nim-session]: https://nimbalyst.com/docs/session-management/agent-window-and-session-management/
[nim-link]: https://nimbalyst.com/docs/task-management/linking-sessions-and-tracked-items/
[nim-types]: https://nimbalyst.com/docs/task-management/item-types-and-fields/
[nim-custom]: https://nimbalyst.com/docs/task-management/custom-tracker-types/
[nim-release]: https://github.com/Nimbalyst/nimbalyst/releases/latest
[mul-project]: https://multica.ai/docs/zh/projects
[mul-task]: https://multica.ai/docs/zh/tasks
[mul-chat]: https://multica.ai/docs/zh/chat
[mul-issue]: https://multica.ai/docs/zh/issues
[mul-billing]: https://multica.ai/docs/billing
[mul-self]: https://multica.ai/docs/self-host-quickstart
[mul-license]: https://github.com/multica-ai/multica/blob/8f1ec349fd3bc656bf82721ea9264badc3b361f8/LICENSE
[mul-ee]: https://github.com/multica-ai/multica/blob/8f1ec349fd3bc656bf82721ea9264badc3b361f8/server/ee/LICENSE
[its-init]: https://github.com/croffasia/itsaplan/blob/d52724df0b2bed2bc6f63316ba9219f1ad929da7/apps/api/src/modules/initiatives/service.ts
[its-runs]: https://github.com/croffasia/itsaplan/blob/d52724df0b2bed2bc6f63316ba9219f1ad929da7/apps/web/src/features/issue/components/detail/IssueAgentRunsPanel.tsx
[its-check]: https://github.com/croffasia/itsaplan/blob/d52724df0b2bed2bc6f63316ba9219f1ad929da7/apps/web/src/features/issue/components/detail/IssueChecklistsPanel.tsx
[its-runner]: https://github.com/croffasia/itsaplan/blob/d52724df0b2bed2bc6f63316ba9219f1ad929da7/docs/runner.md
[its-self]: https://github.com/croffasia/itsaplan/blob/d52724df0b2bed2bc6f63316ba9219f1ad929da7/docs/self-hosting.md
[its-license]: https://github.com/croffasia/itsaplan/blob/d52724df0b2bed2bc6f63316ba9219f1ad929da7/LICENSE
[its-price]: https://itsaplan.dev/pro
[kan-session]: https://github.com/kdlbs/kandev/blob/783459cd4b526f365343ab0788e9a5434c1b4da6/docs/public/sessions-and-review.md
[kan-task]: https://github.com/kdlbs/kandev/blob/783459cd4b526f365343ab0788e9a5434c1b4da6/docs/public/tasks-and-workflows.md
[kan-status]: https://github.com/kdlbs/kandev/blob/783459cd4b526f365343ab0788e9a5434c1b4da6/docs/public/feature-status.md
[kan-mcp]: https://github.com/kdlbs/kandev/blob/783459cd4b526f365343ab0788e9a5434c1b4da6/docs/public/automation-and-mcp.md
[kan-license]: https://github.com/kdlbs/kandev/blob/783459cd4b526f365343ab0788e9a5434c1b4da6/LICENSE
[back-readme]: https://github.com/MrLesk/Backlog.md/blob/main/README.md
[back-license]: https://github.com/MrLesk/Backlog.md/blob/main/LICENSE
[pap-task]: https://github.com/paperclipai/paperclip/blob/e5bc3a99769b75d35cbf0a6df2a9c477dde9e7f3/doc/TASKS.md
[pap-schema]: https://github.com/paperclipai/paperclip/blob/e5bc3a99769b75d35cbf0a6df2a9c477dde9e7f3/packages/db/src/schema/issues.ts
[pap-goal]: https://github.com/paperclipai/paperclip/blob/e5bc3a99769b75d35cbf0a6df2a9c477dde9e7f3/ui/src/pages/GoalDetail.tsx
[pap-run]: https://github.com/paperclipai/paperclip/blob/e5bc3a99769b75d35cbf0a6df2a9c477dde9e7f3/ui/src/components/IssueRunLedger.tsx
[pap-needs]: https://github.com/paperclipai/paperclip/blob/e5bc3a99769b75d35cbf0a6df2a9c477dde9e7f3/ui/src/pages/WhatNeedsMe.tsx
[pap-issue]: https://github.com/paperclipai/paperclip/blob/e5bc3a99769b75d35cbf0a6df2a9c477dde9e7f3/ui/src/pages/IssueDetail.tsx
[pap-license]: https://github.com/paperclipai/paperclip/blob/e5bc3a99769b75d35cbf0a6df2a9c477dde9e7f3/LICENSE
