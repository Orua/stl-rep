# STL-Rep 升级日志 · Release notes

[中文](#中文) · [English](#english) · [打开播放器 / Open the viewer](https://cnstl.cn/stlrep/index.html)

## 中文

### 1.5.38 · 2026-12-22

- **潜伏者地刺**　明确点攻己方单位时，地刺可以命中指定目标。沿线其他己方单位仍然免伤。
- **最近选择组**　经典录像可还原 Alt 点击调用的 10–17 号自动编队。倒回重播时，选择历史随快照一起恢复。
- **旧版规则匹配**　早期选兵延迟触发核对时，播放器会保留后续可能用到的探机建造距离规则。试算中遇到旧式附属建筑训练请求时，也会核对对应的训练队列。

409 份能播到结尾但存在操作矛盾的录像中，79 份恢复通过。其中 PvZ 45 份、TvZ 19 份，其余对局 15 份。516 份对照未发现新增异常。仍有 330 份待查。

发布前另抽取 200 份随机经典录像、100 份涉及潜伏者的经典录像和 24 份重制版录像，与 1.5.34 对跑。新版 324 份全部通过，胜负和退场帧不变。一场原先被清空的胜方保留了单位和建筑。两场重制版录像补计了观战聊天指令。

### 1.5.37 · 2026-12-22

修复地图后续触发器将已获胜玩家再次判负的问题。核对选兵时增加致死伤害前的状态、可见中立建筑和单选目标的可见时刻。命令行工具单列已核实的观战多选，保留原始归属冲突计数。

### 1.5.36 · 2026-12-22

修复自定义地图的初始种族、基地和工人生成，以及区域对地面和空中单位的筛选。补充击杀、死亡、资源和倒计时触发器。地图已淘汰玩家时，仍按录像中的真实退出指令核对退场时间。

### 1.5.35 · 2026-12-22

修复幽灵对单位引导核弹时的目标跟踪、终帧指令遗漏和部分旧版附属建筑训练队列问题。重制版命令行工具计入独立观战聊天。网页暂停跳转时可以继续核对规则，嵌入播放会等待核对或警告处理完再换局。

检查包括终帧、指令消费、退场对账，以及经典版的选兵与归属核验。通过这些检查仍无法证明每一帧都和原客户端一致。

## English

### 1.5.38 · 2026-12-22

- **Lurker spines** now hit a friendly unit when the player targets it directly. Other friendly units along the attack path remain unharmed.
- **Recent selections** restore the eight automatic groups used by Alt-click in classic replays. Seeking backward also restores their history.
- **Historical rules** remain available when a delayed selection starts verification before a Probe attempts construction. If a trial reaches a legacy add-on training request, the viewer can also check the older queue behavior.

Of 409 replays that reached the end with command conflicts, 79 now pass, including 45 PvZ games, 19 TvZ games and 15 other matches. No new issues appeared in 516 controls. Another 330 replays still need investigation.

We also compared 1.5.38 with 1.5.34 on 200 randomly selected classic replays, 100 classic replays involving Lurkers and 24 Remastered replays. All 324 passed on the new version. Winners and exit frames were unchanged. One winner retained units and buildings that the old version had removed. Two Remastered replays now account for previously omitted observer chat commands.

### 1.5.37 · 2026-12-22

Later map triggers no longer mark a winner as defeated. Selection checks now consider the instant before lethal damage, visible neutral buildings and the timing of single-unit visibility. The CLI reports verified spectator selections separately and retains the raw ownership conflict count.

### 1.5.36 · 2026-12-22

Corrected starting races, bases and workers on custom maps, along with location filters for ground and air units. Added support for kill, death, resource and countdown triggers. Exit checks now use the recorded leave command even after a map eliminates a player.

### 1.5.35 · 2026-12-22

Fixed Ghost targeting for nuclear strikes, commands on the final frame and legacy add-on training queues. The Remastered CLI counts standalone observer chat messages. Verification continues during paused seeks, and embedded playback waits for reviews and warnings before advancing.

Checks cover final frames, command consumption and exits, plus unit selection and ownership in classic replays. Passing these checks cannot establish frame-by-frame accuracy against the original client.

[早期修复记录 / Earlier fixes](replay-compatibility.md)

## Development notes

- Run native desktop UI verification minimized or headlessly. Do not foreground
  windows, move the user's pointer, or otherwise interrupt their desktop unless
  they explicitly request interactive testing.

- Keep the default web build and standalone viewer synchronized; use the maintained desktop output for `.rep` and remove obsolete duplicate artifacts.
