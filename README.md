# 哈基米.exe × INTERNET OVERDOSE — 代码逐帧歌词 MV 项目

> 面向 **哈基米（Gemini 4 Neon / 氖基米）** 的非盈利同人代码逐帧 MV 工程。  
> 灵感来源：真寻Mahiro《【4K60】用10亿token 13017帧 画出Claude眼中的世界 | world.execute(me);》（`BV186pc65E68`）

## 📂 核心文件导航（明天上班直接从这里续做）
- **`SPEC.md`**：完整视觉规范、配色表（暖米白 `#F4F2EC` + 矢车菊蓝紫 `#6374FF` + 樱花粉 `#F3A8EE` ↔ 深靛蓝 `#110E24`）、温暖 AI 数字化语言、角色克制出场原则、6 套表情资产清单及双曲线反重力 Logo 规范。
- **`SCENE_SCRIPT.md`**：对应《INTERNET OVERDOSE》（3:44）原曲歌词的 **76 镜头逐镜分镜脚本**（平均 2.9s/镜）。
- **`storyboard_preview.html`**：60fps 可交互 Canvas 动态分镜 Demo（含双曲线反重力 Logo 升空/坠落物理动效、Self-Attention 星图、Next-Token Softmax 采样条、Loss 梯度曲线等）。
- **`assets/`**：6 张统一画风透明抠图猫娘立绘 + 轮廓剪影：
  - `hachimi_cutout.png`（基准 `pose_01_wink`）
  - `pose_02_smug.png`（得意叉腰眨眼）
  - `pose_03_heart.png`（双手比心星星眼）
  - `pose_04_panic.png`（炸毛飞机耳圈圈眼惊慌）
  - `pose_05_shy.png`（微红脸害羞挠头）
  - `pose_06_soar.png`（张臂仰望星空飞翔）
  - `hachimi_silhouette.png`（背景极简剪影）

## 🚀 下一步待办
1. 准备《INTERNET OVERDOSE》原曲音频（不纳入 Git 仓库），用 `librosa` 提取精确鼓点与节拍时间轴 JSON。
2. 搭建 Canvas 2D + WebGL 后期管线（Bloom / RGB 色差 / CRT / 3D 摄像机），按 `SCENE_SCRIPT.md` 76 镜逐镜实现精确卡点。
3. 无头浏览器逐帧导出 PNG + FFmpeg 封装 4K60 MP4。
