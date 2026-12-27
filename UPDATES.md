# STL-Rep 升级日志 · Release notes

[打开播放器 · Open the viewer](https://cnstl.cn/stlrep/index.html)

## 1.5.38 自动观战更新 · Observer camera update · 2026-12-27

经典版和重制版现在按整个战场的开火和受损情况选镜头。取消离开画面越久加分越高的规则，避免平静时在两边基地反复切换。

Classic and Remastered now choose shots from combat activity and damage across each battlefield. Time spent offscreen no longer raises a location's score, so quiet bases stop trading the camera back and forth.

镜头优先留在正在交战的区域，交战结束后短暂停留。画面外明显更大的交战可以提前接管镜头，短时间内回切同一区域也有保护。

The camera stays with the current fight and briefly shows its aftermath. A substantially larger battle can take priority, and a short return delay reduces repeated cuts to the same area.

## 1.5.38 · 2026-12-22

### 潜伏者地刺 · Lurker spines

玩家明确点攻己方单位时，地刺现在可以命中该目标。旧版把指定目标也当作沿线的普通己方单位排除，导致伤害和后续战况偏离录像。

Lurker spines now hit a friendly unit when the player explicitly targets it. The old rule filtered out the intended target along with other friendly units in the path, causing damage and later combat to diverge from the replay.

### 最近选择组 · Recent selection groups

经典录像现在会还原 Alt 点击调用的自动编队，倒回重播也会恢复相应的选择历史。此前这些召回指令被忽略，后续命令可能用错单位。

Classic replays now restore the automatic groups recalled by Alt-click and preserve their selection history when seeking backward. The viewer previously skipped these recalls, so later commands could act on the wrong units.

### 探机建造与附属建筑训练 · Probe construction and add-on training

延迟到达的选兵指令可能在探机开始建造前触发规则核对。现在仍会尝试制动前判距规则，也会在试算实际遇到旧式雷达站或机械车间训练请求时核对旧队列，避免过早排除符合录像的规则。

A delayed selection can trigger verification before a Probe begins construction. The viewer now keeps the pre-braking range check available and tests the legacy queue if a trial reaches an older Comsat Station or Machine Shop training request. This keeps applicable rules from being discarded too soon.

### 核弹引导 · Nuclear strike targeting

幽灵对单位引导核弹时，经典版与重制版都会跟踪录制的目标单位。目标移动时，后续引导据此更新落点。

Both replay engines now keep the recorded unit as the Ghost’s nuclear strike target. The targeting logic follows that unit as it moves, so the strike uses the correct target position.

### 自定义地图 · Custom maps

开局按地图设置分配种族、基地和工人。区域触发器分别筛选地面与空中单位，并补充击杀、死亡、资源和倒计时等条件与动作。避免开局生成错误的单位，或因漏判触发条件而偏离地图脚本。

Custom maps now use their starting race, base and worker settings. Location triggers filter ground and air units separately, and the engine supports additional kill, death, resource and countdown conditions and actions. These rules keep starting units and scripted events aligned with what the map specifies.

### 胜负与退场 · Results and departures

地图后续触发器会保留已经判定的胜方，避免把胜方单位错误地转为中立。退出时间按录制的退出指令核对，避免把地图判负时间当成实际退场时间。

Later map triggers now preserve an established victory, preventing the winner’s units from being reassigned to neutral. Departure checks use the recorded leave command so that elimination and departure are tracked at their own times.

### 延迟选兵与观战指令 · Delayed selections and observer commands

核对延迟选兵时会查看单位被击杀前的状态、可见中立建筑及单选目标刚进入视野的时刻，避免把当时有效的点击判为失步。命令行将已核实的观战多选单列，并保留原始归属冲突计数。

Delayed selection checks now look at unit state just before lethal damage, visible neutral buildings, and when a single target entered view. This accounts for clicks that were valid when issued. The CLI reports verified observer selections separately and retains the raw ownership conflict count.

### 终帧指令与观战聊天 · Final-frame commands and observer chat

完整回放会读完落在最后一帧的指令。重制版命令行也会计入独立的观战聊天记录，避免回放已经结束时，指令核对仍因漏读而失败。

Full playback processes commands recorded on the final frame. The Remastered CLI also counts standalone observer chat, preventing command totals from disagreeing merely because these records were skipped.

### 跳转与嵌入播放 · Seeking and embedded playback

暂停时跳转仍可继续核对历史规则。嵌入播放会等核对完成或用户处理警告后再换局，避免画面停住时过早加载下一场。

Historical rule verification now continues during paused seeks. Embedded playback waits for verification or the user’s response to a warning, preventing an early switch to the next replay.

[早期修复记录 · Earlier fixes](replay-compatibility.md)

## Development notes

- Run native desktop UI verification minimized or headlessly. Do not foreground
  windows, move the user's pointer, or otherwise interrupt their desktop unless
  they explicitly request interactive testing.

- Keep the default web build and standalone viewer synchronized; use the maintained desktop output for `.rep` and remove obsolete duplicate artifacts.
