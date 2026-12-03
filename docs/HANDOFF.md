# 交接文档：哈基米.exe × INTERNET OVERDOSE MV

交接时间：2026-12-03，截至第 3 轮（F 段做完，等验收）。换电脑后先读这份，然后读 `docs/BRIEF.md`（唯一的制作说明）和 `docs/PROGRESS.md`（每轮记录，最新的在最上面）。

---

## 1. 项目是什么

给 KOTOKO《INTERNET OVERDOSE》做的程序化 MV，全长 220.97 s，151 小节，60 fps，1920×1080 逻辑坐标，可以导出 4K。主角是哈基米（猫耳少女 AI），讲的是一次「讨好 → 中毒 → 坠落 → 重启 → 起飞」的过程。

- 渲染：浏览器 Canvas 2D，纯 ES module，没有构建步骤。
- 时间只来自 `data/cues.json`（38 个卡点、49 句歌词、`keys[]` 起音），不准手写秒数。
- 屏幕上的字只来自 `data/copy_script.json`。
- 全片分 9 个乐章 A–I，一个乐章一个场景文件 `src/scenes/X.js`。

## 2. 仓库结构

仓库：<https://github.com/lh674717834-art/hachimi-mv>（公开）。仓库根目录 = 原机器上的 `F:\MV\hachimi-mv`。

**歌曲和歌词不进仓库**（有版权）。它们要放在仓库的**上一级**，因为 `preview_server.py` 的根目录是上一级（`F:\MV`），`config.json` 里的音频地址 `/03%20INTERNET%20OVERDOSE%20feat.%20KOTOKO.mp3` 也是相对这个根目录写的。

```
F:\MV\                                    ← 不是仓库，只放音轨
├── 03 INTERNET OVERDOSE feat. KOTOKO.mp3   ← 音轨（预览、导出都要用；不在 git 里，要单独拷）
├── 03 INTERNET OVERDOSE feat. KOTOKO.lrc   ← 原始歌词（不在 git 里，要单独拷）
└── hachimi-mv\                           ← git 仓库根目录
    ├── index.html            预览/导出页（?t= ?cue= 空格 ←→ D 调试层；mode=sheet|export）
    ├── cue_check.html        卡点核验页
    ├── preview_server.py     本地静态服务（端口 8765，根目录是上一级 F:\MV，支持 Range）
    ├── 启动卡点校验.bat / 启动卡点核验页.bat
    ├── config.json
    ├── assets\               立绘（处理过的），raw\ 是原图；hachimi_char/cutout/silhouette 是 v1 的旧图
    ├── data\                 cues.json  hits.json  copy_script.json  audio_features.json  structure_analysis.json
    │                         lyrics.json 不在 git 里，由 tools\parse_lrc.py 从 .lrc 生成（见 3.4）
    ├── docs\                 HANDOFF.md（本文档） BRIEF.md（v2，唯一说明）  PROGRESS.md  STORYBOARD_v5.md（已并入 BRIEF）
    ├── src\engine\           engine.js  timeline.js  post.js  util.js
    ├── src\components\       visuals.js  stars.js
    ├── src\scenes\           A.js B.js F.js H.js index.js（C D E G I 还没写）
    ├── tools\                export.mjs  flash_check.py  check_peak.py  ratchet_h.py  c_diag.py  sheet.py  detect_hits.py  detect_keys.py  parse_lrc.py …
    ├── archive\              每次改关键东西前的存档；git 里只有 peak_v10_signed_20261203\（见第 6 节）
    ├── out\                  渲染和审片图；git 里只有 flash_render_H_f9300-12230_s1.json（见第 6 节）
    └── README.md  SPEC.md  SCENE_SCRIPT.md  project\  kirara_*.py  *_vsqx.py  make_cutout.py …
                              ← v1 时期的文档、歌声工程和脚本，只作参考，当前流程不用
```

## 3. 换电脑：环境搭建

### 3.1 拉代码、拷音轨

```powershell
New-Item -ItemType Directory F:\MV -Force
git clone https://github.com/lh674717834-art/hachimi-mv.git F:\MV\hachimi-mv
# 再把 mp3 和 lrc 从旧机器（或原始来源）拷到 F:\MV\ 下，文件名不能改
```

最好也放在 `F:\MV\hachimi-mv`，这样下面这些绝对路径都不用改。

旧机器上的 `out\` 和 `archive\` 大部分不在 git 里（几百 MB，都能重新生成）。要看旧的审片图、整段渲染、H.peak v2–v9 历史版本，就把这两个文件夹整个打包拷过来，放回 `hachimi-mv\` 下面。

### 3.2 要装的东西

| 东西 | 原机器上的版本 / 路径 | 用途 |
|---|---|---|
| Python 3.11 | `C:\Program Files\Python311\python.exe`（3.11.9） | 本地服务、所有 tools\*.py |
| pip 包 | `numpy 2.4.6` `pillow 12.3.0` `scipy 1.17.1` `playwright 1.64.1` `imageio-ffmpeg` | 检查、审片、音频分析 |
| Microsoft Edge | `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe` | sheet.py（playwright channel=msedge）、export.mjs（无头） |
| Node.js ≥ 18 | v24.22.1，`C:\Users\Administrator\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe`（不在 PATH 上） | export.mjs |
| ffmpeg | 6.1.1，`F:\APP\B04-026626a\qa-tools\ffmpeg.exe` | export.mjs 编码、flash_check 解码 |
| git | 原机器上也不在 PATH：`C:\Users\Administrator\.cache\codex-runtimes\codex-primary-runtime\dependencies\native\git\cmd\git.exe` | 版本管理 |

```powershell
pip install numpy pillow scipy playwright imageio-ffmpeg
```

### 3.3 新机器上要改的硬编码路径

如果仓库不在 `F:\MV\hachimi-mv`、音轨不在 `F:\MV`，或者工具装在别的地方，改这些：

| 文件 | 行 | 内容 |
|---|---|---|
| `tools\export.mjs` | 14–17 | `NODE` `FFMPEG` `EDGE` `AUDIO` |
| `tools\flash_check.py` | 25 | `FFMPEG` |
| `tools\parse_lrc.py` | 8–9 | `ROOT` `LRC_PATH` |
| `tools\sheet.py` | 51 | `--out` 的默认值（命令行传了 `--out` 就不用改） |
| `tools\analyze_audio.py` | 8 | `AUDIO_PATH`（只有重新分析音频才要） |
| `启动卡点校验.bat`、`启动卡点核验页.bat` | 3、5 | `cd /d F:\MV\hachimi-mv`、`PY=` |

`tools\analyze_structure.py` 用的是相对路径（仓库上一级的 mp3），不用改。

### 3.4 生成 lyrics.json，检查环境装好了没有

```powershell
cd F:\MV\hachimi-mv
python tools\parse_lrc.py     # 从 F:\MV\*.lrc 生成 data\lyrics.json（预览页和 timeline.js 都要读它）
python preview_server.py      # 浏览器打开 http://127.0.0.1:8765/hachimi-mv/index.html ，能播能拖
# 另开一个窗口：
python tools\sheet.py --cues H.peak --cols 1 --full out\qa_check --out out\qa_check.png
# 拿 out\qa_check\H_peak_f12192.png 和 archive\peak_v10_signed_20261203\H_peak_f12192.png 逐像素比，最多差约 6/255（GPU 抖动）就算对
```

## 4. 常用命令（都在 `hachimi-mv\` 下运行，要先开着 preview_server）

```powershell
# 导出一段（帧号 = 秒 × 60）
node tools\export.mjs --from 5400 --to 7700 --scale 1 --out out\render_F_f5400-7700_s1.mp4
# 闪光安全 + 逐帧 Y/C/Yc → out\flash_render_*.json
python tools\flash_check.py out\render_F_f5400-7700_s1.mp4 --from 5400
# 色彩上限：按 cue 分段，查有没有帧达到 H.peak（默认参照 out\flash_render_H_f9300-12230_s1.json，在 git 里）
python tools\check_peak.py out\flash_render_F_f5400-7700_s1.json --cues F.arch,F.flip,F.quota50,F.accel,F.roll,F.crash
# H 段色彩棘轮（读同一个 H 的 json）
python tools\ratchet_h.py
# 审片图（cue±帧、或帧号）
python tools\sheet.py --cues E.chorus,E.chorus+6 --frames 4100 --cols 4 --full out\qa_e --out out\qa_e_1.png
# 一帧的色彩度来自哪里
python tools\c_diag.py "out/qa_e/*.png"
```

## 5. 进度

| 乐章 | 小节 | 状态 |
|---|---|---|
| 共用引擎 | — | ✅ 第 1 轮 |
| A 开机 | 1–9 | ✅ 第 1 轮 |
| B 品牌 | 10–18 | ✅ 第 1 轮 |
| C 讨好 | 19–34 | ⬜ 只画底 |
| D 中毒 | 34–46 | ⬜ 只画底 |
| E 拉扯 | 47–62 | ⬜ 只画底，**下一个做** |
| F 坠落 | 63–86 | ✅ 第 3 轮，**等验收** |
| G 安静 | 87–106 | ⬜ 只画底 |
| H 起飞 | 107–138 | ✅ 第 2 轮；H.peak v10 已签收 |
| I 在线 | 139–151 | ⬜ 只画底 |

每一轮的细节（做了什么、哪里没照做、检查数据）都在 `docs/PROGRESS.md`。

## 6. 参考图（审片用）

标 **git** 的在仓库里；其余只在原机器的 `out\` / `archive\` 里，换电脑要么按 3.1 拷过来，要么用第 4 节的命令重新生成。

| 内容 | 位置 |
|---|---|
| **H.peak 签收版 v10**（全片最浓最亮的一帧） | `archive/peak_v10_signed_20261203/`（**git**）；1080p / 4K 导出在 `out/peak/`、`out/peak4k/` |
| H 段逐帧 Y/C/Yc（check_peak、ratchet_h 的参照） | `out/flash_render_H_f9300-12230_s1.json`（**git**） |
| H.peak v2–v9 历史版本 | `archive/peak_v*_20261203/` |
| H 段审片图 | `out/qa_h_1.png` `qa_h_2.png` `qa_h_3.png`，单帧在 `out/qa_h/` |
| F 段审片图（最终版） | `out/qa_f_3.png`、`out/qa_f_flip.png`，单帧在 `out/qa_f/`、`out/qa_f_flip/` |
| F 段颜色诊断 | `out/qa_f_diag.png` |
| A/B 回归基准（改共用文件后拿来比） | `out/qa_h_after/`（最新基准），`out/baseline_v1_AB.png`（v1 旧引擎）；没拷过来的话，改共用文件前先用当前 `main` 重新出一份 |
| 整段渲染 | `out/render_H_f9300-12230_s1.mp4`、`out/render_F_f5400-7700_s1.mp4` |
| 各段存档 | `archive/H_section_20261203/`、`archive/F_section_20261203/`、`archive/v1_20261203/`（旧引擎）；git 历史里也都有对应提交 |

## 7. 后续任务（按顺序）

0. **用户验收 F 段**（`out/qa_f_3.png`、`out/render_F_f5400-7700_s1.mp4`）。
1. **E 拉扯**（`E.chorus`–`F.arch`，BRIEF §5/E）：
   - 每句切一次：いいね → 米白底 + 巨型 👍；よくないね / 毒 → 电光紫反相 + 👎。按歌词 t 切，间隔 ≥ 1.4 s。
   - `E.half2` 改成左右半屏对切（天使 / 恶魔），反相只在半屏里发生。
   - 歌词 19–26；关键词いいね / よくないね、Internet girl（允许一次 glitch）、Needy girl；可选 pose_02 / 03 / 12。梗文案（弹幕）必须用 `copy_script.json` 里 F.roll 也在用的那几条。
   - 结尾收成一条横线，`star` 进 F：位置、粗细、颜色要和 F.arch 第一帧对上（y 620，x 250–1670，见 `F.js` 的 `drawArchF`）。做完拿 F.arch−1 和 F.arch 逐像素比。
   - 风险：整屏反相和米白底容易超过 H.peak 的 C / Y，也容易触发 flash_check。米白用 `#ECE8E0`（A 段为了这个压过）。
2. **G 安静**（BRIEF §5/G）：接住 F.crash 的残骸（`F.js` 导出了 `drawErrCard`、`quotaAt`、`QUOTA`）；只用 fade / match，摄像机不 bump；光标在 `H.retry` 那一帧按下 Retry，要和 H 镜头 1 对上。
3. **C 讨好** → 4. **D 中毒** → 5. **B 复查** → 6. **A 复查** → 7. **I 在线**。
8. 全片：4K 整段导出，全片 flash_check + check_peak（全片只有 H.peak 是 C、Yc 最高的一帧），按 BRIEF §8 验收标准逐条查，§9 交付。

## 8. 硬性规则（踩过坑的）

- **H.peak（f12192）是全片 C 和 Yc 最高的一帧**（C 0.203，Yc 0.836）。每做完一段都要跑 `check_peak.py`。H.peak 那一帧只走 `drawPeak`，签收后一行不改。
- **闪光安全**（BRIEF §7）：每段都要跑 flash_check，必须 PASS；flash 至少 6 帧衰减；饱和红闪 0。
- **改共用文件**（engine、components、timeline、copy_script、index.js）之前先存基准，改完拿 A/B/H 切点帧逐像素比（命令见 PROGRESS 第 2、3 轮）。
- **先存档再改**：签收过的东西、整段做完都要复制一份进 `archive/<名字>_<日期>/`，同时提交一次 git。
- **每轮结束写 PROGRESS.md**：做了什么、哪里没照 BRIEF 做、下一轮做什么。
- **不要提交** mp3 / lrc / `data/lyrics.json`（版权），也不要用 `git add -f` 把 `out/`、`archive/` 整个塞进去。
- **编码**：Windows PowerShell 5 的 `Get-Content` 不加 `-Encoding UTF8` 会按 GBK 读，`Set-Content -Encoding UTF8` 会写 BOM。含日文 / 符号的文件只用编辑器或 Edit/Write 工具改，或者用 `[IO.File]::WriteAllText(path, s, (New-Object Text.UTF8Encoding $false))`。场景文件一律 UTF-8 无 BOM。`.gitattributes` 设了 `* -text`，git 不会改换行。
- 立绘不能变形、不能裁脸；有立绘在画面上时不做 glitch / RGB 分离（`fx.face = true`）。
- 红色 `err` 只在剧情允许的地方出现（BRIEF 2.5）：F.quota50 之前混色 ≤ 30%。

## 9. 已知问题

- 解码出来的音频是 220.899 s，meta.duration 是 220.970 s，差 71 ms。用户试听过，没有整体偏移，`globalOffsetMs = 0`。
- 立绘四周有一圈很淡的紫色光晕（BRIEF 3.1 严格说不允许），暂时保留。
- H.peak 内沿 ∧ 的顶点被裙子挡住，用户决定不处理。
- `out/_cmp_h.py`、`out/_probe_h.py` 是临时脚本，可以删（不在 git 里）。

## 10. 新会话开场可以这样说

> 读 `F:\MV\hachimi-mv\docs\HANDOFF.md`、`docs/BRIEF.md`、`docs/PROGRESS.md`，先按 HANDOFF 第 3.3 节把本机路径改好、跑一遍 3.4 的检查，然后从第 7 节的下一项继续做。
