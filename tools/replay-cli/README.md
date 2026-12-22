# STL 录像命令行工具

在仓库根目录用 PowerShell 执行。需要 Python 3.10 或更新版本。构建出的三个程序默认从 `agent/output/stl-rep-cli` 查找，可用 `--bin-dir` 指定其他位置。

```powershell
$cli = 'tools/replay-cli/stl_rep.py'
$rep = 'D:/Replays/LastReplay.rep'
$data = 'D:/StarCraftData'
$terrain = 'D:/StarCraftData/terrain.mpq'

python $cli info $rep
python $cli commands $rep --type 'Leave'
python $cli build-order $rep --to-frame 3000
python $cli extract-map $rep --output 'agent/output/stl-rep-cli/replay.chk'
python $cli simulate $rep --data $data --terrain $terrain --frame 1000 --units
python $cli simulate $rep --data $data --terrain $terrain
python $cli check 'D:/Replays' --data $data --terrain $terrain --sample 100 --seed 20261125 --jobs 4 --output 'agent/output/stl-rep-cli/my-check.jsonl'
```

- `info` 读取录像头、版本范围、地图、玩家、APM/EAPM、退场指令及估计胜队。胜队估计为 0 时表示未知。
- `commands` 按指令帧导出，支持按玩家 ID、类型和帧区间过滤。指令解码异常会附在输出末尾，标有 `parse_error`。
- `build-order` 筛选玩家发出的建造、生产、变形、科技和升级指令。实际资源、建筑数、单位数可在 `simulate --frame` 的引擎状态中查看。
- `extract-map` 写出 REP 内嵌的 `scenario.chk` 数据。输出路径必须是新文件。
- `simulate` 按网页端使用的 REP 文件头规则选择经典版或重制版 OpenBW。默认跑到录像头声明的结束帧，`--frame` 提前停在指定帧，返回 `checkpoint`。该帧状态在处理该帧指令之前读取。`--units` 额外输出参与玩家的单位快照，各项依次为单位槽位、代数、类型 ID、玩家槽位、精灵坐标 X 和 Y，快照跳过运输舱内单位和炮塔子单位。胜方来源 `engine` 表示游戏引擎判胜，`last_player_remaining` 表示根据双人局的退场情况推断。
- `check` 同时运行解析器和模拟器，对照录像声明的总帧数和引擎观察到的退场帧，并检查剩余指令字节及解析器报告的指令错误。某玩家已经有胜负结果时，引擎会消费其后续退场指令而保留玩家状态，这类退场指令记作 `exit_after_result_frame`。跑完和通过这些对照只代表当前检查通过，原版逐帧一致性需另行验证。

批量命令支持同时传入文件和多个目录，递归查找 REP。去掉 `--sample` 会扫描全部，`--jobs` 控制并发，`--timeout` 控制每个子进程的超时秒数。每份录像独立运行，单份失败后继续处理其余录像。

模拟使用本地 `StarDat.mpq`、`BrooDat.mpq`、`patch_rt.mpq`。重制版另需 `terrain.mpq`，可放到数据目录或用 `--terrain` 指定。地形资源的读取优先于经典 MPQ，与网页一致。CLI 只读取本地资源，游戏文件和高清画面资源由使用者提供。网页的绘制、音频、迷雾显示、进度跳转和资源确认属于交互层，CLI 通过逐帧模拟和停帧快照提供诊断数据。 [网页使用的地形包清单](https://dgant.github.io/mpqs/remastered/terrain-manifest.json)

批量结果为 UTF-8 JSON Lines，标准错误输出汇总，`parsed` 统计成功读出的录像数，`finished` 统计到达最后一帧的录像数。报告包含 `status`、所用引擎、错误阶段、出错帧（若已进入模拟）及两个工具各自的结果。出现失败、差异或格式不支持时返回退出码 1，参数或文件路径有误时返回 2。录像帧按 42 毫秒换算，`duration_ms` 表示录像全长，`time_ms` 表示当前模拟位置。

经典虫族回放遇到工蜂建造受阻、取消普通建筑或首次钻地时，会从同一检查点试播，通常向后检查 8192 帧。默认规则至少出现 20 条异常选兵且分布在至少 6 帧，才会比较旧规则。若首次钻地的观察区间已到终局，至少 6 帧异常且同时出现多选归属错误，也会比较旧规则。只有候选在观察区间内消除了无法解释的选兵和多选归属错误，播放器才会采用该候选。区间之外仍有失步的可能。

- 采用旧工蜂动作时，JSON 中的 `drone_recovery` 为 `legacy_lift`，`selections_in_transit` 记录已核对的在途引用数。
- 钻地动画开始时释放碰撞的录像会返回 `burrow_collision`，值为 `animation_start`。
- 旧工蜂动作单独试播未通过且期间遇到隐式集结命令时，播放器还会尝试 1.12 以前的集结规则。仅在此前未应用右键集结时尝试。选中时 `rally_point` 的值为 `explicit_only`，明确下达的集结命令照常生效。

网页构建在这三份补丁后再应用小地图、操作警告和音频补丁。

在五帧指令周期中，模拟器对有证据的在途选兵最多回看 24 帧。采样会记录仍存活的单位、所属玩家和可见性，同时核对实际销毁时刻。已验证条目计入 `selections_in_transit`。经典网页和 CLI 使用同一规则。

1.5.30 对长局增加一项分段判断。已经选定旧工蜂规则、仅余钻地规则待判时，若默认走法在 3,000 帧内累计至少 20 条异常选兵、分布在至少 6 帧，且同时出现多选归属错误，则比较旧钻地规则。只有在该规则下首个选兵矛盾推迟超过 3,000 帧、此前没有多选归属错误或在途豁免，且前瞻窗口尚未覆盖终局时，才接受这次局部恢复。后续异常仍按实际发生帧报告。

## 经典版潜伏者、最近选择与历史规则复核 · 1.5.38

- 潜伏者地刺可以命中攻击指令明确指定的己方目标。自身和其他己方单位仍然排除，沿用原有命中半径及重复命中检查。
- 经典录像的 10–17 号组记录最近选择。按玩家分别保存编队、刷新时刻及完整单位编号，倒回时随快照恢复。0–9 仍为手动编队，18 及以上不受理。
- 如果在途点击先触发整场复核，保留尚未尝试的探机判距候选。若试算中实际遇到特殊附属建筑训练请求，常规候选用尽后再试旧队列。沿用原有五个版本组、选兵和指令消费检查。

## 经典版胜负与选兵复核 · 1.5.37

- 地图已判胜的玩家在后续触发器扫描中保留胜利结果，避免把胜方单位错误转给中立槽。地图显式指定的结果仍按原逻辑处理。
- 五帧指令周期沿用 24 帧上限。整局试算可核对采样帧内致死伤害发生前的单位状态。单选还核对第 19 帧、第 14 帧的历史记录，以及可见的中立非资源建筑。周期取值参考 [BWAPI Latency](https://bwapi.github.io/namespace_b_w_a_p_i_1_1_latency.html)。`classic_version.reviewed_clicks` 记录新增的试算依据，包含命令帧、采样帧、发令槽、完整单位编号和是否取自致死伤害前。`buffered_selections` 的采样帧按实际命中的记录输出。
- CLI 只在使用地图设置的完整回放中单列观战多选。该槽全程未拥有单位或资源，指令限于选择、视野、结盟、离场、标记和聊天。每条多选内的完整编号必须能在同一帧同时看到、同属一名参赛者，回看最多 9 帧。任一归属冲突无法核实时，该槽保留全部原判。确认时 `raw_wrong_owner_commands` 保留原始异主指令数，`observer_selections` 按槽列出观战指令数，`wrong_owner_commands` 列出仍未解释的数量。未解释选兵和首警仍独立检查。

## 经典版地图规则与退场记录 · 1.5.36

使用地图设置的录像按地图中开放人类槽的初始种族选项处理开局。可选种族槽生成基地和工人，固定种族槽使用预置单位。地图区域按地面与空中各自的高度掩码筛选单位。引擎还支持常规资源、击杀、死亡、倒计时、永不触发条件，以及区域击杀和死亡计数设置等动作。

若玩家已被地图判负并移出，后续实际读到的首条退出指令仍可记入 `exit_after_result_frame`，用于退场对账。判负时间和录像中退出命令的时间各自保留原有语义。

## 整场回放与终帧 · 1.5.35

经典版与重制版都会在完整播放时读完声明终帧上的指令，保留原帧号。指定 `--frame` 仍返回该帧执行指令前的状态。重制版的 `engine.action_count` 包括已完整读取的独立观战聊天，`engine.observer_chat_count` 单列这些记录。幽灵对单位瞄准核弹时，发射前按原目标单位跟踪。

经典版在实际遇到雷达站或机械车间的特殊训练请求、随后出现操作矛盾且常规候选全部失败时，从开局试算旧版附属建筑队列。候选须通过整场选兵、归属及指令消费核对才会采用。采用后 `engine.classic_version.addon_queue` 为 `legacy`。原生产单位、建筑条件、资源和取消检查仍然生效。

## 经典补丁匹配 · 1.5.34

命令行额外核对阵亡与移除时间不同的选兵记录。若发令周期符合五帧节奏、单位阵亡已超过 12 帧但移除未超过 12 帧，先查 24 帧前的存活快照。编号及所属玩家必须一致，单选其他玩家的单位还须当时可见。符合条件的引用记入 `engine.classic_version.buffered_selections` 和 `engine.selections_in_transit`，未通过的引用仍按原规则计数。每条明细保留操作帧、采样帧、发令者、单位编号、选择数量、阵亡和移除帧。采样帧是指令窗口边界，REP 不能给出玩家按下鼠标的精确帧。该统计不改变模拟、告警条件或网页播放。

自动模式在出现冲突后，可对各组规则分别试算探机制动前判距。只在已经进入建造距离、刹车后又滑出范围时产生差异。仍检查停稳、建造位置及可用资源。通过整场复核的这一变体会在 `engine.classic_version` 中输出 `"probe_range": "before_braking"`。可在手动版本后追加 `+probe` 单独复现，例如 `--classic-version 1.12b+probe`。不加后缀的手动模式保持原行为。这个选项无法确定原始补丁的精确版本。

五帧发令的录像中，刚被移除的单位仍可能被已发出的选兵指令引用。即使没有其他规则差异，也能为此触发一次完整核对。原有选兵记录、单位编号、存活及可见性检查仍生效。若后续存在其他未解释的操作，原告警保留。

`simulate` 默认自动匹配。需要复核某版行为时，指定 `--classic-version 1.12b`，可同时使用 `--units` 和 `--frame`。只接受 1.08 到 1.16.1 的已列入补丁，重制版走原有引擎。

```powershell
python $cli simulate $rep --data $data --classic-version 1.12b --units
```

| 规则组 | 工蜂建造终检失败 | 钻地解除碰撞 | 生产建筑右键集结 |
|---|---|---|---|
| 1.08–1.10 | 起飞并追加待命 | 动画开始 | 仅显式指令 |
| 1.11–1.11b | 起飞插入队首 | 动画开始 | 仅显式指令 |
| 1.12–1.14 | 起飞插入队首 | 动画开始 | 支持 |
| 1.15.x | 起飞插入队首 | 动画结束 | 支持 |
| 1.16.x | 直接恢复碰撞 | 动画结束 | 支持 |

自动模式在建造失败、取消普通建筑、钻地或生产建筑右键集结首次生效时检查后续选兵。局部比较要求默认模拟出现持续矛盾或终局强冲突。首次冲突贴近区间末尾且存在多选归属错误时，可延长到首次冲突后 3000 帧，仍使用原来的判断门槛。多组候选同样吻合时，暂缓决定存在分歧的次要规则。若已经出现追加编队指令，则这次比较排除 1.12 以前的规则组。同一次观察中未触及差异的版本共用一次试播。局部试播不会改写已生效的动作。

自动模式首次出现选兵告警或多选归属冲突时，还可从第 0 帧独立复核其他可能影响结果的规则组。每局至多启动一次。只有完整读取指令、到达终帧且没有未解释的选兵或归属错误，才会重置统计并从头按通过的规则重新模拟。没有通过的候选时保留原结果。手动指定版本不触发复核。经典版自动模拟默认超时 180 秒，手动版本、重制版和解析进程仍为 60 秒。长局可用 `--timeout 240` 留出额外时间。

`engine.classic_version` 中的 `date_hint` 来自录像头的上海日期，`profile` 为采用的规则组，`candidates` 列出试播吻合的组。`status` 取值有 `default`（证据不足时保留默认规则）、`matched_window`（当前观察段通过）、`verified_recovery`（切换规则后通过整场操作核对）、`partial`（仍有后续矛盾）、`manual`（指定版本）。`missing_commands` 和 `wrong_owner_commands` 分别统计已播放部分未解释的选兵与多选归属错误。`first_warning_frame` 是已触发的第一条选兵告警，`unresolved_frame` 可以来自前瞻。外层 `completed` 只表示模拟到终帧。该分组只覆盖表中核实的差异，版本号无法从经典 REP 唯一读出。

## 重新编译

安装 Go 1.26 和带 x64 C++ 工具的 Visual Studio。准备一份解压的 zlib 源码（已验证 1.3.1）。在新建的单独目录获取与本项目网页兼容的 Dan Gant OpenBW 源码，再应用仓库的经典版和重制版录像补丁。

```powershell
$engine = 'agent/temp/openbw-cli-source'
git clone --no-checkout https://github.com/dgant/openbw.git $engine
git -C $engine switch --detach 6285a936c386c883504094769b5cb68f03f4c9f6
git -C $engine apply (Resolve-Path 'build/patches/classic-replay-map-triggers.patch').Path
git -C $engine apply (Resolve-Path 'build/patches/remastered-replay-map-triggers.patch').Path
git -C $engine apply (Resolve-Path 'build/patches/classic-replay-drone-recovery.patch').Path
& 'tools/replay-cli/build.ps1' -EngineSource $engine -ZlibSource 'D:/Sources/zlib-1.3.1'
```

可用 `-VsDevCmd` 明确指定 Visual Studio 的 `VsDevCmd.bat`。构建产物位于 `agent/output/stl-rep-cli`，中间文件位于 `agent/temp/stl-rep-cli`。项目来源和 OpenBW 授权状态见仓库的 [ATTRIBUTION.md](../../ATTRIBUTION.md)。解析器使用 [screp v1.13.9（Apache-2.0）](https://github.com/icza/screp/tree/v1.13.9)，重制版模拟器链接 [zlib](https://zlib.net/)。
