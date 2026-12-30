# 回光放映室 · 双盘穿片校检

**[启动三维展台](app/index.html)**　·　[阅读委托](brief/request.md)　·　[查看验收表](rubric/checklist.md)　·　[来源与许可](input/rights.md)

一个 WebGL 三维场景开发题。画面里有台双盘放映机，按动张紧轮会改变下段片长，拨动反向导轮会改变胶片过门的位置。观众能分开前压盖查路径，再合拢试映一段《纸上星河》。

![离线展台的浏览器实拍](rubric/evidence/start-1440.png)

## 三分钟试用

1. 完整解压。使用开启 WebGL 2 的近期 Chromium 浏览器直接打开 app/index.html。可以离线运行。拖动机身转动，滚轮缩放。点击任一卷盘或下方轮位，观察金色选框与半径。
2. 点击“载入偏移故障”。过门偏差 **9.479 mm**，下段片长 **285.659 mm**。点击放映会提示走片锁定。先把 G 滑动到 0，只有第一项通过。再把 E 设为居中，下段回到 **272.573 mm**。
3. 点击“放映”。手动暂停后可以单步核对。拖到第 480 步，左盘放出 3648.000 mm，右盘收进 3648.026 mm。两个卷盘之间的片路缩短了约 0.026 mm。点“下载记录 CSV”，和 [卷尾实测](rubric/evidence/end.csv) 交叉检查。
4. 切到分解视图，看前压盖离开胶片。再切其他机位能从侧面观察层次，点“合拢”装回。外观页可换珐琅、照明、主光比例和 −90° 至 +90° 的环绕角度。“高清 PNG”只下载透明背景的三维画面。

## 独立放映与定位

对位并合拢后，点“放大原画”。[放映窗口](rubric/evidence/projection.png) 按 24 步每秒读取《纸上星河》的 960 × 540 原画。左右逐格或拖动进度，点“返回机台”或按 Esc，卷盘、13 段片路和时间码都会停在相同步号。片门偏移、片长超界和分解状态会锁住入口。

## 拆装和近看

进入“拆装”后先合拢，再看 [卷盘](rubric/evidence/view-hub.png) 的铣孔、[片门](rubric/evidence/view-gate.png) 的两条标尺和 [镜组](rubric/evidence/view-glass.png) 的调焦齿、镀膜与光阑。换到 [后盖](rubric/evidence/view-back.png) 检查散热叶片和两臂支承。保持同一机位比较 [晚场光](rubric/evidence/view-wine.png) 与 [检修光](rubric/evidence/view-blue.png)。

## 这道三维题如何复验

从 [全景](rubric/evidence/view-hero.png) 切换到卷盘特写，分别看转动的轮盘、材质高光和开孔后的卷带。改变导轮偏移，检查片路重建与仪表读数。机位、光照、机件和数值由同一个带场景树的 WebGL 展台驱动。评测重点落在八轮装配、反向切线、卷带收放和可操作的三维拆装。原画作为装置的显示输出。

另备 Playwright 1.62.1 和 Chromium 时，可运行 `node rubric/browser.cjs` 操作解压后的网页，检查三维选件、走片锁定、原画往返及 PNG 和 CSV 下载。默认宽度 1440 与 390，追加 `--all` 可覆盖六档。设置 PW_BROWSER 可以指定本机 Chromium。普通使用和数值验算可独立进行。

## 给出题和评测人员

|部分|独立材料|
|---|---|
|一　原始需求|[策展人、放映员和讲解员的三轮模拟委托](brief/request.md)，R1–R10|
|二　输入|[装配与公式](input/spec.md)、[八轮几何表](input/rollers.csv)、[五个目标位置](input/cases.csv)、[离线数据](input/bench.js)|
|三　参考成品|[入口](app/index.html)、[运行和程序结构](app/run.md)、[独立校验程序](app/verify.cjs)、本地 Three.js 运行库|
|四　判定与证据|[逐项勾选](rubric/checklist.md)、[复测记录](rubric/report.md)、[分解图](rubric/evidence/layers-1440.png)、[浏览器观测表](rubric/evidence/browser.csv)|

复验可在工程根目录执行 `node app/verify.cjs`。程序以另一个求解方法核对 15 种档位组合下的 7,215 个位置。按步号、机位和档位查阅实拍、下载件和 CSV。界面美术、遮挡及动画的判断另见验收表。

本件为 AI 辅助原创的模拟展馆开发题。尺寸是假设输入，截图和观测表源自实际软件运行。自有内容许可覆盖商业 AI 训练、评测和改写。Three.js 的 MIT 许可单独随包提供。
