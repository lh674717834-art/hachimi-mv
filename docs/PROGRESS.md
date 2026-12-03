# PROGRESS

每轮结束写一条：做了什么、哪里没照 BRIEF 做、下一轮做什么。最新的写在最上面。

## 2026-12-03 第 3 轮：F 段动画（F.arch → F.crash，等验收）

**做了**
- `src/scenes/F.js`（新），在 `src/scenes/index.js` 里注册。五个镜头：
  - 镜头 1 `F.arch`→`F.flip`：B 段 Riff 再现。45 颗星的星阵每小节换一种构图（ring/grid/diag/scatter），一拍一动；E 收尾的横线拱成 ∧；Quota 条滑入，显示 100%；`pose_02_smug` 以剪影落在 ∧ 顶上。红色只出现在星的描边和 Quota 条尾端，混色 ≤ 30%（BRIEF 2.5）。
  - 镜头 2 `F.flip`→`F.quota50`：∧ 在重拍上翻成 ∨（`match` + flash 0.3，71 小节只有这一次闪）。`pose_04_panic`★ 从画面里面落下，在 ∨ 底部弹跳，只整体抖动。关键词句 27 オーバードーズ、30 毒電波用画面内大字，逐个十六分音符出字。星散开下沉，Quota 从 100 按拍跌到 51。
  - 镜头 3 `F.quota50`→`F.accel`：色板切到 panic，她切走，所以 glitch 不会碰到立绘。第一张满强度报错卡（WARNING），79 小节只有这一次闪。歌词 32 句再砸一张。
  - 镜头 4 `F.accel`→`F.roll`：每句一张报错卡（歌词 33、34），slice 切入 + 短 glitch。四张主卡上下错开排，互不遮字。
  - 镜头 5 `F.roll`→`F.crash`：军鼓滚奏，每一击砸一张报错卡（取 hits.json 的军鼓；不足 8 击时按十六分网格）。卡上的字原样取自 C/E 的梗文案（`danmaku[0..5]` + `chat.capsules`），直到铺满全屏；Quota 在 `F.crash` 归零。
- 色彩上限：为了让 H.peak 仍是全片最浓，从 `F.quota50` 起在底图和星上盖一层暗色低饱和遮罩；只有第一张卡是满红，其余主卡 heat 0.6，梗文案卡 0.3；卡头改薄（0.78 × 字号）。`tools/c_diag.py` 用来拆一帧的色彩度来自哪里（红色卡头曾占 86%）。
- 新工具 `tools/check_peak.py`：读 flash_check 的逐帧 json，按 cue 分段列出 C / Yc 的最大值，并判断有没有帧达到 H.peak（只判第一个 cue 之后的帧，H.peak 不和自己比）。
- 共用数据 `data/copy_script.json`：新增 `quota.label`、`quota.format`。改完后拿 A/B/H 的切点帧和 `out/qa_h_after/` 逐像素比：最多差 3/255，H.peak 有 670 个像素不同，其余几帧只有零星像素，属于渲染抖动。
- **flash_check**（f5400–7700）：**通过**。最大面积 0.057（上限 0.25），红闪 0，C 最高 f7533 0.170，Yc 最高 f5461 0.864（这帧是 F.arch 之前 E 的底图，不计）。
- **check_peak**（从 F.arch 起）：**通过**。C 和 Yc 达到 H.peak（0.203 / 0.836）的帧数都是 0。各段 C 最高：arch 0.155、flip 0.150、quota50 0.149、accel 0.169、roll 0.170、crash 0.068。
- 修 `F.flip`：v1 里 pose_04 从 ∧ 顶上往下掉，第一帧头被画面上沿切掉。改成从画面里面起落，头顶离上沿 20 px。
- 事故：用 PowerShell 5 的 `Get-Content` / `Set-Content -Encoding UTF8` 改 F.js，文件被按 GBK 读、按带 BOM 的 UTF-8 写回，日文和 ∧/∨ 全成了乱码，页面加载失败，导出和 sheet 都超时。已经按 UTF-8 重写，并去掉 BOM，和其他场景文件一致。**以后改含非 ASCII 字符的文件只用 Edit/Write，或者 `[IO.File]` 加无 BOM 的 UTF8Encoding。**
- 存档：`archive/F_section_20261203/`（F.js、index.js、copy_script.json、check_peak.py、c_diag.py、flash_check json、审片图）。

**没照做 / 待定**
- 可选的 `pose_07_peek` 没用：F.accel 段画面已经被报错卡占满。
- `F.crash` 这一帧属于 G。G 还没做，所以 F.crash 之后只画底色，刚好也符合「下一小节几乎全空」。G 做的时候要接住 F 的残骸（`drawErrCard`、`quotaAt` 已经导出，给 G 用）。
- E 段还没做：F.arch 之前那一小节是 E 的底图。E 的收尾横线必须和 F 第一帧对上（y 620，x 250–1670，粗细和颜色见 `F.js` 的 `drawArchF`）。

**下一轮**：E 段（`E.chorus`–`F.arch`），然后 G → C → D → B → A → I。

---

## 2026-12-03 第 2 轮：H 段动画（H.retry → H.peak）

**做了**
- 验收 1 通过：H.peak 签收为 v10（`archive/peak_v10_signed_20261203/`）。v2–v9 各自存档在 `archive/peak_v*_20261203/`。
- H 段四个镜头倒推到 H.peak。`drawPeak` 和它调用的函数一行没改，H.peak 这一帧仍然只走 `drawPeak`。
  - 镜头 1 `H.retry`：Retry 按下、水波纹清屏，亮剪影从底部升起，∨ 拱半透明。
  - 镜头 2 `H.unflip`：∨ 翻回 ∧（`match`，带残影），pose_06★ 升起、光翼展开；关键词句 44/46/48 用画面内大字；最后一小节她收成一颗水晶星。
  - 镜头 3 `H.starSea`：星炸开成 5 圈星海（每圈错开 3 帧），拖尾全速。
  - Solo `H.flash1–4`：四格闪回（四芒星 / 👍👎 / ∨ / Retry），`cut+hit` 进入；底部键帽按 `keys[]` 亮起。第 138 小节所有旋转、抖动、遮罩收到 0，落到签收静帧。
- 色彩棘轮：舞台上盖一层深靛蓝遮罩（不盖她），浓度只在镜头内往下降。Solo 四张卡的颜色差别大，每张卡各用一条曲线（`H.js` 的 `SOLO_I`，失败的两版参数写在注释里）。
- 共用文件 `src/engine/timeline.js`：`keys[]` 存的字段是 `strength`，原来读 `h.s`，键帽亮度一直是 NaN，已修。改前后 A/B 切点帧对比（`out/qa_h_before/`、`out/qa_h_after/`）：最多差 1/255、几十个像素，是渲染抖动。
- H.peak 和签收存档比：最多差 5/255、693 个像素；同一帧渲染两次本身就差 6/255、约 750 个像素，属于 GPU 抖动。
- 检查脚本 `tools/ratchet_h.py`：读 flash_check 的逐帧数据，按镜头查 C 的走势。
- **flash_check**（f9300–12230）：**通过**，最大面积 0.038（上限 0.25），红闪 0，最浓 f12192 C 0.203，中心最亮 f12192 Yc 0.836。

| 段 | C 结尾 | C 最高 |
|---|---|---|
| 镜头 1 retry | 0.125 | 0.127 |
| 镜头 2 unflip | 0.168 | 0.179 |
| 镜头 3 starSea | 0.180 | 0.187 |
| ★ 卡 | 0.183 | 0.189 |
| 👍👎 卡 | 0.186 | 0.195 |
| ∨ 卡 | 0.190 | 0.198 |
| Retry 卡 | 0.197 | 0.198 |
| **H.peak** | **0.203** | — |

  每个镜头内 C 没有回落；H.peak 之前没有一帧的 C 或 Yc 达到它。
- 存档：`archive/H_section_20261203/`（H.js、timeline.js、ratchet_h.py、flash_check json、审片图）。

**没照做 / 待定**
- 内沿 ∧ 的顶点被她的裙子挡住。用户 12-03 决定不处理。
- sheet.py 单帧取样时，Retry 卡（C 0.227）比 ∨ 卡（0.235）低：∨ 那一帧刚好是青色描边最亮的时候。棘轮按 flash_check 的逐帧数据判，各段都是往上走的。

**下一轮**：F 段（`F.arch`–`F.crash`），然后 E → G → C → D → B → A → I。

---

## 2026-12-03 第 1 轮：共用引擎 + H.peak（验收 1 已通过）

**做了**
- 立绘 14 张进 `assets/`：透明度 ≥250 的像素统一改成 255（原图存 `assets/raw/`）。检查过：没有杂点、没有灰黑污渍，pose_04 原尺寸看发梢干净，pose_07 只贴底边（探头构图）。
- 旧引擎存档：`archive/v1_20261203/`（src、index.html、config.json、cue_studio.html、align_shots_from_lrc.py）。改前 A/B 基准图：`out/baseline_v1_AB.png`。
- `src/engine/timeline.js`：时间只来自 cues.json。所有事件按记录的 frame/60 取时间，cue 所在那一帧 dt 正好是 0（`A.descend` 是第 796 帧，这一帧已经是 B）；读不到 cue 直接报错。
- `src/engine/util.js`：`rng(seed)` + `seedOf(cueId, n)`；shake 按拍数走。
- `tools/detect_hits.py` → `data/hits.json`：底鼓 459 / 军鼓 313 / 镲 536，吸附 1/8 网格，±40 ms 内没检测到的拍不算。底鼓不用 low 频段（反拍贝斯被侧链压缩后会在 low 频段鼓起来，被当成底鼓），改用频谱 b6+b7（97–144 Hz）的峰谷对比 + 1/8 局部峰。自查：C/E/H 每小节约 3.9 个、93% 在四分音符上；D 每小节 2.25 个（不是四踩）；G 87–93 为 0；偏移中位数 +29 ms（吸附后抵消）。
- `post.js` 改成随 scale 走（shake / RGB 分离按逻辑像素算）；`visuals.js` 改成 1920 坐标，立绘预载完才 ready，`drawPoseSlot` 不变形、有 `flush` 贴边、缺图画统一剪影；新增 `components/stars.js`（星阵，带 `redness`、`crack`，F 段复用）。
- `engine.js`：一个乐章一个场景，残影 2 层（t−2、t−4 帧），跟拍 bump 用 hits，字幕按 §6。
- 场景 A（米白底、灰界面冷启动、光敏提醒是第一行日志、逐字八分音符、独白气泡）、B（灰星 match 成光环第一次上色、pose_01 弹性落位、HACHIMI.exe 逐字、星阵每小节换构图、∧ 预告一次、B.fill 收成窗口）。
- `index.html` 重写：`?t=`、`?cue=`、空格、←→ 跳一小节、D 键开关调试层；`mode=sheet|export` 没有 UI。
- `tools/export.mjs`：零依赖，Edge 无头 → 原始 RGBA → ffmpeg（`F:\APP\B04-026626a\qa-tools\ffmpeg.exe` 6.1.1）。测试 f760–880：1080p 18.3 fps，导出帧和单帧截图逐帧一致（差 1.4/255，编码损失）。
- `tools/flash_check.py`：64×36，ΔY≥0.1 且暗侧<0.8，1 秒窗口内面积≥25% 超过 3 次算违规；另查饱和红闪；输出每帧平均亮度。测试段 f760–880：**通过**（最大面积 0.001）。
- `tools/sheet.py` 改成 1920 坐标，加 `--cues A.descend-1`、`--frames`、`--scale 2`、`--full`，每格标平均亮度 Y 和最大饱和度。
- `tools/detect_keys.py` → cues.json 新数组 `keys[]`：53 个起音（每格 12–15 个）。只写这一个数组，38 个卡点、49 句歌词、10 句已确认都没动。
- **H.peak（f12192）**：白金放射、24 道光芒、5 圈对称星海、一对镜像光翼、光环、∧ 光拱、pose_06 居中；没有文字、抖动、残影。Y 0.870（A 最亮 0.804，I.outro 0.769）。左右差（中间立绘带以外）0.31/255。4K 抽查清楚。
- shots_timing.json 删掉（存档在 `data/archive/`），preview_server.py 去掉写入接口，两个 bat 都打开新预览页。
- copy_script.json 新增 `boot.warning`、`boot.log`、`brand`（屏幕上的字都要来自这里）。

**没照做 / 待定**
- 立绘四周有一圈很淡的紫色光晕，BRIEF 3.1 严格说不允许；暗场景里看不太出来，先保留。哪个场景碍眼再去掉。
- A 段米白底从 #F4F1EA 压到 #ECE8E0（boot 色板也改成灰），这样 H.peak 才能是全片最亮；还是米白。
- 旧 act1.js 的 S01–S10b 镜头没迁移：画风是「糖果色」，和 v2 A 段「灰色冷启动」相反。能用的组件（四芒星、∧、注意力图、字幕带、剪影）迁移了。
- H 段除了 H.peak 都只画底（H.peak 前一帧 Y 0.01，等你点头再倒推）。C–G、I 还没做，只画底。
- 4K 整段导出和全片 flash_check 还没跑；全片 1080p 预计约 12 分钟。

**下一轮**：用户确认 H.peak → 往前倒推 H 段动画（亮度棘轮），然后 F → E → G → C → D → B → A → I。

---

## 2026-12-03 第 0 轮：统一文档

**做了**
- 备份：`docs/archive/BRIEF_v1_20261203.md`、`data/archive/shots_timing_v1_20261203.json`。
- 写 BRIEF v2（`docs/BRIEF.md`），并入 STORYBOARD_v5，以后只认这一份。
- cues.json：10 句 initial 歌词改成 confirmed（用户 12-03 用 cue_check.html 试听通过，时间没改）；meta 加 `globalOffsetMs: 0` 和核验记录；A.descend 描述里的「橙色」改成「彩色」（橙色是参考工程的配色，不是本片的）。
- STORYBOARD_v5.md 顶部标注为已并入。
- cue_check.html 补上 `confirmed` 状态：状态标签显示「已确认」，列表左边框和时间轴刻度用绿色；加载时这 10 句按已确认算，丢弃草稿后也保持已确认；在页面上取消确认再导出时，状态退回 `initial`。导出用的是深拷贝，不会改到内存数据。

**没照做 / 待定**
- `data/shots_timing.json` 还留在原位：现有 index.html、act1.js、config.json 还在读它。引擎重做时去掉引用，再删掉原文件（存档已有）。
- ffmpeg 是否在本机、在哪，还没确认。
- 立绘 0 / 13，全部用剪影占位。

**下一轮**：BRIEF 第 4 节，共用引擎。

---

## 待用户
- 验收 1 已通过（H.peak v10）；H 段静帧用户 12-03 已看过，内沿拱不处理。
- 验收 F 段：看 `out/qa_f_3.png`、`out/qa_f_flip.png`，整段视频 `out/render_F_f5400-7700_s1.mp4`。

## 已知问题
- 解码出来的音频是 220.899 s，meta.duration 是 220.970 s，差 71 ms。用户试听确认没有整体偏移，globalOffsetMs = 0。
