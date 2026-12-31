<div align="center">

<img src="public/assets/generated/logo_title/generated.png" width="360" alt="灵契·物华新章 青绿描金山水题图">

# 灵契 · 物华新章

**国风青绿描金 · 时序行动条战棋手游（H5 / Android 单机）**

48 位器者集结，五职业六属性相生相克，主线、演训、试炼、竞赛、派遣、抽卡、限时活动与全套养成一应俱全。

[下载 Android APK（v1.0.1）](https://github.com/LiQingfeng111/lingqi-tactics/releases/download/v1.0.1/lingqi-tactics-v1.0.1.apk) · [在线试玩说明](#下载与运行) · [游戏内容](#游戏内容)

</div>

---

## 游戏截图

<details open>
<summary>点击展开 / 收起全部截图</summary>

| 首页 · 今日事务与馆藏纪事 | 主线章节 · 蜿蜒路径地图 |
|---|---|
| ![首页](docs/screenshots/01-home.png) | ![主线地图](docs/screenshots/02-map.png) |

| 时序战棋 · 棋盘与行动条 | 器者养成 · 属性与档案 |
|---|---|
| ![战斗](docs/screenshots/03-battle.png) | ![角色养成](docs/screenshots/04-character.png) |

| 阵容方案 · 推荐编队一键套用 | 器者招集 · 十连抽卡 |
|---|---|
| ![阵容](docs/screenshots/05-formation.png) | ![抽卡](docs/screenshots/06-gacha.png) |

| 限时活动「岁华迭影」 | 草莓熊的邮件 · 无限补给 |
|---|---|
| ![活动](docs/screenshots/07-event.png) | ![邮件](docs/screenshots/08-mail.png) |

</details>

> 截图由 `node tools/capture_readme_shots.mjs` 在本地开发服务上自动采集，真实反映游戏画面。

---

## 游戏内容

### 世界观与器者

以「器者与灵兽的时序契约」为包装，保留精灵原名，共 **48 位可用器者**（特出 12、优良 16、常驻 20），每位拥有独立立绘、属性谱系、出身地区、职业定位、档案描述与三招技能名。

- **五职业**：宿卫（护卫/嘲讽）、轻锐（高机动突进/击杀再动）、远击（远程狙击/贯穿）、构术（法阵 AOE/部署炮台）、战略（辅助/治疗/增益）。
- **六属性**：风、林、火、山、光、暗；克制环为「风 → 林 → 山 → 火 → 风」，光与暗互克。
- **职业与属性不重样**：技能射程、作用形态、行动力与效果按职业区分，配合属性克制形成编队策略。

### 战棋战斗

- **ATB 时序行动条**：按速度实时推进，顶部行动条预览出手顺序，行动力与射程共同约束每回合操作。
- **地形与灵脉**：平地、高地、林地、浅滩、障碍、灵脉节点，影响移动、伤害与增益。
- **技能形态**：单体、十字、九宫、直线贯穿、自身光环、全队增益、tiles 部署炮台，配合元素粒子、弹道、法阵、护盾、暴击星芒等特效与 WebAudio 合成音效。
- **战术操作**：技能范围预览、悔棋快照、1× / 2× / 3× 倍速、自动战斗、撤退。
- **统一评分 AI**：自动战斗与敌方共用同一套决策评分（站位、集火、克制、治疗、技能收益），不卡死、不站桩。

### 主线与剧情演出

- **主线五章 × 6 关 = 30 关**：来古、汴部、申海、鄂州、常安，蜿蜒路径章节地图 + 列表视图切换，通关解锁下一关。
- **剧情对话**：逐字演出、角色立绘、跳过剧情、章节终局对白；首次进入带 7 步新手引导。

### 全套养成

| 系统 | 内容 |
|---|---|
| 等级与考核 | 升级、一键升级、20/40/50/60 级考核突破 |
| 技能升级 | 常击 / 职业技能 / 绝技分别强化 |
| 深造 | 三学派 + 7 节点，按职业区分流派 |
| 致知 / 感应 | 致知 0–6 阶、感应 1–10 级 |
| 装备 | 灵器 / 契印 / 服饰 / 佩饰四槽，制造、装备、强化 |
| 套装效果 | 青绿、描金、松风、星斗、云纹、玄墨六套 2 件 / 4 件联动属性 |
| 编队与阵容 | 已上阵 / 未上阵同屏管理，6 套推荐阵容一键套用、自定义阵容保存 |

### 招集与开局福利

- 70 抽必出特出、55 抽后软保底、活动池 160 抽直领当期 UP、新手池 30 抽。
- 标准开局：新手池 30 抽、首日约 30 抽、赠送 1–2 位特出。
- 全部资源、奖励、材料、技能、导航、日志均配图标；日志显示中文资源名 + 图标。

### 外围玩法与真实节奏

- **演训**：培养、考核、装备三类资源本，支持单关 ×1/3/5 扫荡与整组一键扫荡。
- **试炼场 / 冬谷竞赛**：限编挑战，竞赛带「律法」机制改变通关条件。
- **派遣公司**：办公室派遣（按小时结算）、工作间制造、茶室四子棋、顿舍活力溢出存储、博览厅。
- **易物所 / 图鉴 / 签到 / 每日任务 / 成就**：常驻商店、48 名器者图鉴、14 日签到、每日任务、25 项分类成就与奖励。
- **真实手游节奏**：活力按真实时间恢复、每日 04:00 刷新、派遣按小时结算、活动按真实天数开放。
- **本地存档**：`localStorage` 自动保存，支持 `LQ1:` 存档码导入 / 导出，离线单机可玩。

### 限时活动「岁华迭影」

- 三幕剧情关卡按天解锁，另有「对质 / 辩论 / 审判」三档挑战共 9 关（各自带弱点职业与律法加成）。
- 活动商店、活动货币、按天开放与剩余天数倒计时，完整复刻限时活动节奏。

### 草莓熊的邮件 · 无限补给

- 收件箱内置草莓熊的两封来信：「给收藏家的无限补给包」与「初来乍到 · 草莓熊的见面礼」。
- 领取「无限补给包」后开启无限模式：所有货币与活力不再扣减，顶部资源栏显示 `∞`，方便直接体验全养成与全关卡；在邮件页可随时关闭，回到真实手游节奏。

### 隐藏开发者面板

在 **设置页连续点击版本号 5 次** 开启，可一键解锁全部器者、补满资源、推进活动天数、清空存档，便于快速验收全部内容。

---

## 下载与运行

### Android 单机 APK

直接下载 [lingqi-tactics-v1.0.1.apk](https://github.com/LiQingfeng111/lingqi-tactics/releases/download/v1.0.1/lingqi-tactics-v1.0.1.apk) 安装即可，无需联网、无需账号；所有进度保存在本机。

> Android 8.0（API 23+）及以上，竖屏运行。若系统提示「未知来源应用」，允许来自本安装包的安装即可。

### 浏览器本地开发

```bash
npm install
npm run dev
# 打开 http://127.0.0.1:5173/
```

### 生产构建与 APK 打包

```bash
npm run build
npx cap add android      # 首次
python tools/patch_android.py
npx cap sync android
cd android && ./gradlew assembleDebug
# 产物：android/app/build/outputs/apk/debug/app-debug.apk
```

冒烟测试（需本地开发服务在线）：`node tools/smoke.mjs`

---

## 技术栈与目录

- **前端**：Vite 6 + Phaser 3（战斗棋盘与特效）+ 原生 DOM/JS（UI），无后端依赖，支持 PWA。
- **打包**：Capacitor 7 + Gradle 8.9 / AGP 8.7.2 / JDK 21，Android SDK 35。

```
src/
  battle/   battleEngine.js（ATB、技能、AI）· BattleScene.js · vfx.js
  core/     state.js（存档/资源/真实时间）· progression.js · economy.js · audio.js · text.js
  data/     characters.json（48 器者）· stages.js · constants.js · story.js · achievements.js · mail.js
  ui/       app.js · views.js · views2.js · mapView.js · story.js · icons.js
tools/      extract_assets.py · fetch_icons.py · generate_key_art.py
            capture_readme_shots.mjs · smoke.mjs · patch_android.py
public/assets/   art/ icon/ front/ bg/ ui/ icons/ kenney/ repo/ generated/
```

---

## 素材来源与许可

本项目**未截取或解包《物华弥新》客户端素材**，全部资源来自合法公开渠道：

| 资源 | 来源 | 许可 |
|---|---|---|
| 器者立绘、小图、部分 UI / 活动图 | [spirit-beasts](https://github.com/LiQingfeng111/spirit-beasts) | 粉丝项目，个人非商用 |
| 7 张关键美术（题图、活动 banner、章节底图） | Agent Sprite Forge 生成 | 本项目自产 |
| 图标 SVG | [game-icons/icons](https://github.com/game-icons/icons) | CC BY 3.0（Lorc、Delapouite 等） |
| UI 小件 | Kenney UI Pack / RPG Expansion | CC0 1.0 |
| 音效 | WebAudio 实时合成，无外部音频文件 | 本项目自产 |

详见 [CREDITS-ICONS.txt](CREDITS-ICONS.txt)。

---

本项目为个人非商业同人作品，仅供学习与娱乐。
