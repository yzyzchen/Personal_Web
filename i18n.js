/* English and Chinese. The page is written in English; this file holds the
   Chinese for it, keyed by the English text. A string with no entry here
   simply stays in English, so editing index.html never breaks the page.
     I18n.t("English {0}", x)   the string in the current language
     I18n.set("zh" | "en")      switch, then fire "langchange" on document */
(function () {
  "use strict";

  const ZH = {
    /* ---- navigation and page furniture ---- */
    "Yuzhou Chen": "陈禹舟",
    "Experience": "经历", "Projects": "项目", "Skills": "技能", "Education": "教育",
    "Sections": "页面导航", "Elsewhere": "其他主页",
    "Style": "风格", "Choose a style": "选择界面风格",
    "Paper": "论文", "Blueprint": "蓝图", "Terminal": "终端", "Pop": "波普",
    "Light": "浅色", "Dark": "深色",
    "Switch to light theme": "切换到浅色", "Switch to dark theme": "切换到深色",
    "Back to top": "回到顶部", "· Troy, MI": "· 密歇根州特洛伊", "Close": "关闭",
    "Enlarged figure": "放大的图片", "Enlarge figure: {0}": "放大图片：{0}",

    /* ---- hero ---- */
    "Machine Learning Software Engineer · Magna International": "机器学习软件工程师 · 麦格纳",
    "Troy, MI": "密歇根州特洛伊",
    "Small model drafts": "小模型起草", "Large model verifies": "大模型验证",
    "{0} accepted · {1} corrected": "接受 {0} · 纠正 {1}",
    "Replay": "重播", "Resample": "重新采样",
    "Sample the portrait from new noise": "用新的噪声重新生成照片",
    "Time step of the portrait sample, from noise to photo": "照片采样的时间步，从噪声到照片",
    "Portrait of Yuzhou Chen": "陈禹舟的照片",
    "Generate my selfie": "生成我的自拍",
    "Research interests": "研究方向",
    "Foundation Models": "基础模型", "VLA & World Models": "VLA 与世界模型",
    "Reinforcement Learning": "强化学习", "Agentic Systems": "智能体系统",
    "Fig. 1": "图 1",
    "MPPI, running live in your browser. The robot samples 56 rollouts over a 1.3 s horizon and follows their cost-weighted average.":
      "MPPI，正在你的浏览器里实时运行。机器人在 1.3 秒的时域内采样 56 条轨迹，并沿着按代价加权的平均轨迹前进。",
    "Move your cursor to set the goal.": "移动光标来设定目标。",
    "Tap the figure to set the goal, or double-tap it to drop obstacles in the way.": "点一下画面来设定目标，双击可以在路上放障碍物。",
    "Double-tap any figure for more to do.": "双击任意一个画面，还有更多玩法。",
    "Shown as a still frame because your system asks for reduced motion.": "你的系统开启了减弱动态效果，所以这里显示静止画面。",
    "Plan": "规划", "Sampled rollouts": "采样轨迹", "Goal": "目标",
    "Live simulation: a small robot plans its way around obstacles toward a goal by sampling many candidate paths.":
      "实时仿真：小机器人采样大量候选路径，绕过障碍物驶向目标。",

    /* ---- experience ---- */
    "Jun 2025 – Present": "2025.06 – 至今", "Current": "在职",
    "Sep 2024 – May 2025": "2024.09 – 2025.05", "Ann Arbor, MI": "密歇根州安娜堡",
    "Oct 2021 – Jun 2022": "2021.10 – 2022.06", "Changchun, China": "中国长春",
    "Magna International": "麦格纳",
    "Machine Learning Software Engineer · R&D Corporate": "机器学习软件工程师 · 集团研发",
    "Each area below comes with a toy version that runs live in your browser. The toys illustrate the ideas; they are not Magna's systems.":
      "下面每个方向都配了一个在浏览器里实时运行的小玩具。它们只用来说明思路，并不是麦格纳的系统。",
    "Robot learning": "机器人学习",
    "Develop VLA models, world models and RL policies, including humanoid whole-body control, and transfer them from simulation to real robots.":
      "研发 VLA 模型、世界模型和强化学习策略，包括人形机器人全身控制，并把它们从仿真迁移到真实机器人。",
    "Bimanual dexterous manipulation for automotive assembly, in miniature: tightening a nut, inserting a shaft, lifting a bumper. The motions here are scripted; the real ones are learned policies.":
      "汽车装配中的双臂灵巧操作，缩小版：拧螺母、插轴入孔、抬保险杠。这里的动作是写好的脚本，真实系统用的是学习出来的策略。",
    "Nut": "螺母", "Shaft": "轴", "Bumper": "保险杠",
    "Infrastructure": "基础设施",
    "Deploy policies across four robot platforms, build teleoperation and data collection systems, and speed up training and inference with mixed precision, kernel fusion and TensorRT.":
      "在四种机器人平台上部署策略，搭建遥操作与数据采集系统，并用混合精度、算子融合和 TensorRT 加速训练与推理。",
    "Teleoperation and data collection, in miniature. An operator drives the robot from behind the line while the head, wrist and ceiling cameras record, and every finished task is logged as a demonstration.":
      "遥操作与数据采集，缩小版。操作员在产线后面驱动机器人，头部、手腕和天花板的相机同时录制，每完成一个任务就记录为一条示范。",
    "Take over and the robot's hand follows your pointer; near a part, the gripper snaps onto it. You can also just drag an arm.":
      "点“接管”后，机器人的手会跟着你的光标走；靠近零件时夹爪会自动吸附。也可以直接拖动手臂。",
    "Take over": "接管", "Hand back": "交还",
    "Agentic systems": "智能体系统",
    "Design multi-agent retrieval and analysis systems over large multimodal document collections, with guardrails for safe tool use.":
      "面向大规模多模态文档，设计多智能体检索与分析系统，并用护栏保证工具调用的安全。",
    "Multi-agent retrieval over this page. Two BM25 agents search its prose and its figures, a rule-based planner stands in for the language model, and a guardrail only lets read-only tools through.":
      "在本页内容上做多智能体检索。两个 BM25 智能体分别搜索文字和图片，用基于规则的规划器代替语言模型，护栏只放行只读工具。",
    "Ask": "提问", "Run": "运行", "this page anything": "随便问问这个页面",
    "sim to real": "仿真迁移", "figures of SLAM": "SLAM 的图片", "delete the projects": "删除所有项目",
    "Agent trace": "智能体轨迹",
    "University of Michigan, MMint Lab": "密歇根大学 MMint 实验室",
    "Research Assistant · Robotics Department": "研究助理 · 机器人系",
    "Built an autonomous mobile manipulation system combining SLAM, 3D reconstruction, semantic segmentation and grasp planning, reaching 97% pick success over 100 trials.":
      "搭建了一套自主移动操作系统，融合 SLAM、三维重建、语义分割和抓取规划，在 100 次试验中抓取成功率达到 97%。",
    "The system in miniature, seen from above: a wheeled bimanual robot patrols a grocery aisle, detects food past its date and removes it.":
      "系统的缩小版，俯视视角：轮式双臂机器人在超市过道里巡逻，发现过期食品并把它取走。",
    "Click an item to expire it; the robot takes it once its cameras have seen it.": "点一件商品让它过期；机器人的相机看到后就会把它取走。",
    "Jilin University, MEMS Lab": "吉林大学 MEMS 实验室",
    "Robotics Software Engineer · Mechanical and Aerospace Engineering": "机器人软件工程师 · 机械与航空航天工程",
    "Developed a multimodal manipulation framework fusing tactile sensing, point clouds and learned deformable-object physics, cutting prediction error by 15%.":
      "研发了一套多模态操作框架，融合触觉感知、点云和学习得到的可变形物体物理模型，将预测误差降低了 15%。",
    "Force": "外力", "Young's modulus": "杨氏模量", "Poisson's ratio": "泊松比", "Density": "密度",
    "Learned deformable-object physics in miniature. A 3D point cloud, an external force, Young's modulus, Poisson's ratio and density go in; the deformed point cloud comes out. The original model was a transformer; here a closed-form elasticity solution stands in for it.":
      "可变形物体物理学习的缩小版。输入三维点云、外力、杨氏模量、泊松比和密度，输出变形后的点云。原来的模型是 Transformer，这里用闭式弹性解代替。",
    "Drag on the block to move the force.": "在软块上拖动可以移动受力点。",

    "Spoil something": "弄坏一件", "Poke it": "戳它一下",

    /* ---- terminal ---- */
    "Last login: {0} on ttys001": "上次登录：{0}，来自 ttys001",
    "First login. Welcome! Press / to open the shell.": "首次登录，欢迎！按 / 打开命令行。",
    "shell": "命令行", "Shell": "命令行", "Type a command": "输入命令", "try: help": "试试：help",
    "joesh 1.0 · a tiny shell for this page. Tab completes, ↑ recalls, Esc closes.": "joesh 1.0 · 这个页面的小命令行。Tab 补全，↑ 上一条，Esc 关闭。",
    "list what is here": "列出这里的内容", "go to a section": "跳到某个部分", "print a file, such as skills.txt": "显示文件内容，比如 skills.txt",
    "search the page": "搜索整个页面", "open a project or profile": "打开项目或个人主页", "start one of the demos": "启动一个演示",
    "knock the name to pieces": "把名字全部敲散", "change how the page looks": "更换页面风格", "change the brightness": "切换深浅色", "change the language": "切换语言", "the usual": "常用命令",
    "cd: no such directory: {0}": "cd：没有这个目录：{0}", "cat: {0}: no such file": "cat：{0}：没有这个文件", "cat: which file? try ls": "cat：要看哪个文件？试试 ls",
    "grep: what should I look for?": "grep：要找什么？", "{0} matches": "{0} 处匹配",
    "open: try a project number, github, linkedin or orcid": "open：试试项目编号、github、linkedin 或 orcid",
    "run: pick one of {0}": "run：可选 {0}", "[1] started {0}": "[1] 已启动 {0}", "style: pick one of {0}": "style：可选 {0}", "lang: en or zh": "lang：en 或 zh",
    "Language set to English.": "语言已切换为中文。",
    "knock: motion is turned down on this system": "knock：你的系统开启了减弱动态效果", "Sorry about the mess. The arms will tidy up.": "弄乱了，不好意思。机械臂会来收拾。",
    "visitor is not in the sudoers file. This incident will be reported to the robot.": "visitor 不在 sudoers 名单里。此事将上报给机器人。",
    "[sudo] permission granted. Good choice.": "[sudo] 已授权。好眼光。", "open LinkedIn": "打开 LinkedIn",
    "guardrail: deny · this shell is read-only": "护栏：拒绝 · 这个命令行是只读的", "You would never get out. Try cat instead.": "进去就出不来了，还是用 cat 吧。",
    "{0}: command not found. Try help.": "{0}：没有这个命令，试试 help。",

    "{0} visits · {1} today": "{0} 次访问 · 今天 {1} 次",

    /* ---- play: games, leaderboards, guestbook ---- */
    "Play": "一起玩", "Race it through a maze": "和它比赛走迷宫", "Too easy? Get a big part through the doors, with up to five people": "太简单？来把大零件搬过窄门，最多五人合作",
    "You vs. MPPI": "你对战 MPPI", "1 player": "单人", "Maze race": "迷宫赛跑", "Race: normal": "开始：普通", "Race: hard": "开始：困难",
    "A maze that is only visible around the player. The player races a small robot that plans its way with MPPI toward a flag on the other side.": "只能看到玩家周围的迷宫。玩家和一个用 MPPI 规划路线的小机器人比赛，看谁先到达另一侧的旗子。",
    "Reach the flag before the robot does. Neither of you can see further than a few cells, and every maze is new. The robot plans with MPPI on the walls it has seen so far and takes the rest for open floor.": "赶在机器人之前到达旗子。你们都只能看到周围几格，而且每次都是新迷宫。机器人用 MPPI，按已经看到的墙来规划，没看到的地方一律当成空地。",
    "Hard: a bigger maze, a shorter view, a faster robot, and your map fades behind you.": "困难：迷宫更大，视野更短，机器人更快，而且你走过的地图会慢慢消失。",
    "The robot won by {0}. Your time: {1}": "机器人赢了，快你 {0}。你的成绩：{1}", "You beat the robot! Your time: {0}": "你赢了机器人！成绩：{0}",
    "the robot is out, keep going": "机器人已经出去了，继续加油", "robot: {0} cells from the flag as the crow flies": "机器人离旗子直线 {0} 格",
    "Get ready: steer with the mouse, the arrow keys or WASD": "准备：用鼠标、方向键或 WASD 控制", "Get ready: put a finger down and push the way you want to go": "准备：按住屏幕，往想去的方向推",
    "Demo · the robot only knows the walls it has seen": "演示 · 机器人只知道它看到过的墙", "Race the hard maze": "挑战困难迷宫", "Race the normal maze": "挑战普通迷宫",
    "Piano movers": "搬钢琴难题", "1 to 5 players": "1 到 5 人", "Get it through the doors": "把它搬过门",
    "Seen from above: a large T-shaped part has to be turned and pulled through narrow doors to the far side of a hall. Everyone on the page can pull it.": "俯视图：一个很大的 T 形零件，要一边转一边拉，穿过几道窄门到大厅另一头。页面上的每个人都能来拉。",
    "Level 1": "第 1 关", "Level 2": "第 2 关", "Level 3": "第 3 关", "Level {0}": "第 {0} 关", "Start over": "重来", "Show the answer": "看答案", "Play alone": "自己玩", "Join the others": "和大家一起玩", "Start this level over": "这一关重来",
    "Pulling straight for the exit does not work: the part has to be turned, and sometimes taken back again. Up to five visitors pull the same one, each from wherever they took hold. Inspired by": "直接往出口拉是过不去的：零件得转着弯走，有时还要先退回来。最多五位访客一起拉同一个零件，抓住哪里就从哪里拉。灵感来自",
    "an experiment": "一项实验", "that gave ants and people this kind of puzzle.": "，它让蚂蚁和人解同一类难题。",
    "Connecting…": "连接中……", "Through! {0}, with {1} people": "过去了！{0}，{1} 人合作", "Through! {0}, all alone": "过去了！{0}，独自完成", "Through! The next level is on its way": "过去了！马上进入下一关",
    "Five are pulling, and that is all the room there is. Try again in a moment.": "已经有五个人在拉，满员了。过一会儿再试。", "{0} · one way to do it": "{0} · 其中一种走法",
    "{0} · get the part to the other side: grab it anywhere and pull": "{0} · 把零件搬到另一头：抓住任意位置拉", "{0} pulling": "{0} 人在拉", "grab it anywhere, let go, grab it again": "随便抓哪里，松手后可以换个地方再抓",
    "Guestbook": "留言板", "Signed or not": "可署名可匿名", "Leave a note": "留句话", "Your note": "你的留言", "Say hello, or tell me your maze time": "打个招呼，或者说说你的迷宫成绩", "Send": "发送", "Older notes": "更早的留言",
    "Anonymous {0}": "匿名{0}", "you, waiting for approval": "你，名字待审核", "Show me as": "显示为", "Anonymous": "匿名", "My name": "我的名字", "Your name": "你的名字", "Save": "保存", "Cancel": "取消", "Change": "修改", "Sign it": "署名", "Delete": "删除",
    "Names show up once Joe has approved them. You can change this at any time, from this browser.": "名字经 Joe 审核后显示。以后随时可以在这个浏览器里更改。", "You can change this at any time, from this browser.": "以后随时可以在这个浏览器里更改。",
    "That is a lot for one day. Please try again tomorrow.": "今天次数太多了，请明天再来。", "The note is empty.": "留言是空的。", "This was signed from another browser.": "这是在另一个浏览器里留下的。", "The server did not answer. Please try again.": "服务器没有回应，请再试一次。",
    "Nobody yet. Be the first.": "还没有人，来当第一个。", "Fastest alone": "单人最快", "Fastest team": "团队最快", "Fastest, normal maze": "普通迷宫最快", "Fastest, hard maze": "困难迷宫最快",
    "only you can see it until Joe approves it": "Joe 审核通过前只有你能看到", "Nothing here yet. Write the first note.": "还没有留言，来写第一条。", "Thank you! Joe reads every note before it goes up.": "谢谢！Joe 看过之后就会显示出来。", "Thank you!": "谢谢！",
    "leave a note, signed or not": "留句话，可署名可匿名", "guestbook: the server is not reachable": "guestbook：连不上服务器",

    /* ---- other visitors ---- */
    "Bolt": "螺栓", "Gear": "齿轮", "Servo": "舵机", "Lidar": "激光雷达", "Gripper": "夹爪", "Encoder": "编码器",
    "Rotor": "转子", "Bearing": "轴承", "Spring": "弹簧", "Piston": "活塞", "Wrench": "扳手", "Gyro": "陀螺仪",
    "{0} here now": "{0} 人在线", "cursors off": "光标已隐藏", "Show everyone's cursors": "显示大家的光标", "Hide the cursors, yours too": "隐藏光标，包括你自己的",
    "Drive it together": "多人一起操作", "Join in · {0} at the robot": "加入 · {0} 人正在操作", "Leave the robot": "离开机器人", "you": "你",
    "Watching · {0} ahead of you": "围观中 · 前面还有 {0} 人", "Done together: {0}": "一起完成了 {0} 个", "Left hand": "左手", "Right hand": "右手", "Both hands": "双手",
    "the other hand's turn": "轮到另一只手", "move over the robot to drive": "把光标移到机器人上开始操作",
    "Or drive it together with other visitors: with two of you, each gets one hand.": "也可以和其他访客一起操作：两个人时，每人一只手。",
    "see who else is here": "看看还有谁在线", "Only you, {0}.": "只有你，{0}。", "nobody can be seen from here": "现在看不到其他人", "{0} here now, {1} at the robot. You are {2}.": "{0} 人在线，{1} 人在操作机器人。你是{2}。",

    /* ---- likes ---- */
    "Enjoyed it?": "玩得开心吗？", "likes": "个赞", "Tighten a nut": "拧一颗螺母",
    "A robot arm on a rail tightens a nut onto a plate of studs for every like.": "每收到一个赞，轨道上的机械臂就把一颗螺母拧到螺柱板上。",
    "Every nut is a like, from you or from someone before you.": "每颗螺母都是一个赞，来自你，或者来自之前的访客。",
    "Give as many as you want, but think first: the arm uses thread-locker, so a like never comes off.": "想点多少都行，不过先想好：机械臂用了螺纹胶，点了就拧不下来。",
    "Offline · these only count on your screen": "连不上服务器 · 这些赞只在你的屏幕上算数", "Tightening · {0} to go": "正在拧 · 还剩 {0} 颗",
    "Thank you! That one stays on.": "谢谢！这颗拧死了。", "Nut ready · waiting for you": "螺母已就位 · 等你来点",
    "Tighten one nut": "拧一颗", "Tighten ten at once": "一次拧十颗", "Give this site a like": "给这个网站点个赞",
    "tighten a nut for this site": "给这个网站拧一颗螺母", "like: the counter is not reachable": "like：连不上计数器", "+{0}. There is no unlike.": "+{0}。没有取消这一说。",
    "unlike: permission denied. The arm used thread-locker.": "unlike：没有权限。机械臂用了螺纹胶。",

    /* ---- right-click menu ---- */
    "Right-click it to drop obstacles in the way.": "点右键可以在路上放障碍物。",
    "Shift + right-click: browser menu": "Shift + 右键：浏览器菜单",
    "Copy": "复制", "Copied": "已复制", "The browser did not allow copying": "浏览器不允许复制", "Copy link": "复制链接", "Open in a new tab": "在新标签页打开",
    "Ask the agents about “{0}”": "问问智能体：“{0}”", "Selection": "选中的文字", "Enlarge": "放大", "Slow motion": "慢动作", "Normal speed": "正常速度",
    "Send a robot here": "派机器人到这里", "Open the shell": "打开命令行", "Next style: {0}": "下一个风格：{0}", "Light mode": "浅色模式", "Dark mode": "深色模式",
    "Remove this obstacle": "移走这个障碍物", "Drop an obstacle here": "在这里放一个障碍物", "That would wall the robot in": "这样会把机器人堵死", "Put the robot here": "把机器人放到这里", "Restore the course": "恢复原来的场地",
    "Knock this letter loose": "敲飞这个字", "Knock them all loose": "全部敲飞",
    "Flow matching": "流匹配", "Back to pure noise": "回到纯噪声", "Stop halfway, at t = 0.50": "停在一半：t = 0.50", "Denoise from here": "从这里继续去噪", "Sample again from new noise": "换一份噪声重新采样",
    "Tighten a nut next": "下一个：拧螺母", "Insert a shaft next": "下一个：插轴", "Pick up a bumper next": "下一个：捡保险杠",
    "Take over the robot": "接管机器人", "Hand back the controls": "交还控制权",
    "Spoil everything around here": "让这附近的全部过期", "Power cut: spoil half the store": "停电了：半个超市都过期",
    "Press here with all your weight": "在这里用力压下去", "Turn it into jelly": "变成果冻", "Turn it into firm rubber": "变成硬橡胶", "Cheer again": "再欢呼一次",

    /* ---- figure read-outs ---- */
    "{0} · {1} done": "{0} · 已完成 {1}",
    "Line moving": "产线前进中", "Tightening a nut": "正在拧螺母", "Inserting a shaft": "正在插轴",
    "Lifting the bumper": "正在抬保险杠", "Placing the bumper": "正在放置保险杠", "Holding the bumper": "正托着保险杠",
    "Operator · {0} · {1} logged": "操作员 · {0} · 已记录 {1} 条", "You drive · {0}": "你在操控 · {0}",
    "Logged! {0} of {1} demos are yours": "已记录！{1} 条示范里有 {0} 条是你的",
    "line moving": "产线前进中", "tightening a nut": "正在拧螺母", "inserting a shaft": "正在插轴",
    "lifting the bumper": "正在抬保险杠", "placing the bumper": "正在放置保险杠", "holding the bumper": "正托着保险杠",
    "hold it for the fixture": "托住，夹具马上到", "next part on its way": "下一个零件正在过来",
    "drag the hand to the nut": "把手移到螺母上", "bring the nut over the stud": "把螺母移到螺柱上方", "pull down to tighten": "往下拉，拧紧它",
    "drag the hand to the shaft": "把手移到轴上", "line it up with the hole": "对准孔", "push it in": "往下插进去",
    "drag a hand to the bumper": "把手移到保险杠上", "lift it": "抬起来", "lower it onto the posts": "放到支柱上",
    "{0} · {1} removed": "{0} · 已移除 {1} 件",
    "Removing": "正在移除", "Expired item found": "发现过期商品", "Scanning the shelves": "正在扫描货架",
    "{0} points in, {1} out · largest displacement {2} mm": "输入 {0} 点，输出 {1} 点 · 最大位移 {2} mm",
    "About": "关于我", "planner": "规划器", "guardrail": "护栏", "text agent": "文本智能体", "figure agent": "图片智能体",
    "allow": "放行", "deny": "拒绝", "read-only": "只读", "not on the read-only allowlist": "不在只读白名单里",
    "{0} passages · BM25": "{0} 段文字 · BM25", "{0} figures · BM25": "{0} 张图 · BM25", "1 passage · BM25": "1 段文字 · BM25", "1 figure · BM25": "1 张图 · BM25",
    "Blocked. These agents can read this page, not change it.": "已拦截。这些智能体只能读这个页面，不能改它。",
    "Nothing on this page matches that.": "这个页面上没有匹配的内容。",
    "Figure": "图片", "Text": "文字",

    /* ---- canvas descriptions ---- */
    "A two-armed robot at an assembly line tightens a nut, inserts a shaft into a hole, and lifts a bumper onto a fixture.": "双臂机器人在装配线上拧螺母、把轴插入孔中，并把保险杠抬到夹具上。",
    "A person standing behind an assembly line moves two controllers, and a two-armed robot copies the motion to tighten a nut, insert a shaft and lift a bumper. The robot's arms can be dragged.": "一个人站在装配线后面移动两个控制器，双臂机器人跟着他的动作拧螺母、插轴、抬保险杠。机器人的手臂可以拖动。",
    "Seen from above, a wheeled robot with two arms drives along a grocery aisle, finds items past their date on the shelves and removes them.": "俯视视角：轮式双臂机器人沿着超市过道行驶，找到货架上过期的商品并移除。",
    "A point cloud of a soft block. A force presses on it and the cloud deforms according to the material's stiffness, Poisson's ratio and density.": "软块的点云。外力压在上面，点云按材料的刚度、泊松比和密度变形。",

    /* ---- projects ---- */
    "Watch on YouTube": "在 YouTube 观看", "View code": "查看代码",
    "Local LLM · RAG": "本地大模型 · RAG",
    "Full-Stack Chat Engine with RAG": "带 RAG 的全栈聊天引擎", "Full-Stack Chat Engine with RAG Demo": "带 RAG 的全栈聊天引擎演示",
    "A full-stack chat engine that runs a local LLM with a retrieval-augmented generation pipeline, answering both domain-specific and general questions.":
      "一个全栈聊天引擎，在本地运行大语言模型并接入检索增强生成流程，既能回答领域问题，也能回答通用问题。",
    "Chat engine demo": "聊天引擎演示",
    "VLA · Diffusion Policy": "VLA · 扩散策略",
    "Interpolation and Blending based Motion Smoothing": "基于插值与融合的动作平滑",
    "Interpolation and blending between predicted action chunks for VLA and Diffusion Policy controllers, reducing inference latency and producing smoother executed motion.":
      "为 VLA 和扩散策略控制器在预测的动作块之间做插值与融合，降低推理延迟，让执行的动作更平滑。",
    "Raw action chunks and the blended action": "原始动作块与融合后的动作",
    "Plots of raw action chunks against the blended action for two blending settings": "两种融合设置下，原始动作块与融合后动作的对比曲线",
    "MPPI · Bayesian Optimization": "MPPI · 贝叶斯优化",
    "Bayesian Optimization for Learning-Based Multi-Body Manipulation": "用贝叶斯优化做基于学习的多体操作",
    "Obstacle free": "无障碍物", "Obstacle aware": "避开障碍物",
    "Multi-body pushing": "多体推动", "Multi-body pushing with obstacles": "有障碍物的多体推动",
    "PPO · Diffusion Policy": "PPO · 扩散策略",
    "Learning-Based Robot Planning with PPO and Diffusion Policy": "用 PPO 和扩散策略做基于学习的机器人规划",
    "Diffusion Policy": "扩散策略", "PPO demo": "PPO 演示", "Diffusion Policy demo": "扩散策略演示",
    "Isaac Sim · 3D Reconstruction": "Isaac Sim · 三维重建",
    "3D Semantic Perception for Robotics in Simulated Aircraft Cabins": "仿真飞机客舱中的机器人三维语义感知",
    "3D reconstruction": "三维重建", "Environment in Isaac Sim": "Isaac Sim 中的环境", "Isaac Sim environment": "Isaac Sim 环境",
    "Vision-Based Robot Control in Latent Space": "潜空间中的视觉机器人控制",
    "VAE latent control demo": "VAE 潜空间控制演示", "State image input": "状态图像输入",
    "Gaussian Process · MPPI": "高斯过程 · MPPI",
    "Gaussian Process Based Robot Pushing with Obstacle Avoidance": "基于高斯过程的机器人避障推物",
    "GP-based pushing demo": "基于高斯过程的推物演示", "Prediction with GP": "高斯过程的预测", "GP prediction": "高斯过程预测",
    "SLAM · A* · LiDAR": "SLAM · A* · 激光雷达",
    "BotLab Autonomous Mobile Robot": "BotLab 自主移动机器人",
    "A differential-drive robot with a 2D LiDAR that maps its surroundings with SLAM, plans paths with A*, and transports blocks autonomously.":
      "一台带二维激光雷达的差速驱动机器人，用 SLAM 建图，用 A* 规划路径，并自主搬运方块。",
    "Auto-navigation": "自主导航", "BotLab auto-navigation": "BotLab 自主导航", "SLAM map": "SLAM 地图",
    "Object Detection · Kinematics · Path Planning": "目标检测 · 运动学 · 路径规划",
    "ArmLab 5-DOF Robotics Suite": "ArmLab 五自由度机械臂套件",
    "Autonomy for a 5-DOF robotic arm: camera-based object detection, forward and inverse kinematics, and path planning to pick up and stack objects.":
      "五自由度机械臂的自主系统：基于相机的目标检测、正逆运动学，以及抓取和堆叠物体的路径规划。",
    "Auto-stacking": "自动堆叠", "ArmLab auto-stacking": "ArmLab 自动堆叠", "Environment": "环境", "ArmLab environment": "ArmLab 环境",
    "PyBullet · Pushing & Grasping": "PyBullet · 推动与抓取",
    "Sequential Manipulation in PyBullet": "PyBullet 中的序列操作",
    "Sequenced pushing and grasping primitives to build towers from objects in simulation.": "在仿真中把推动和抓取的动作基元排成序列，用物体搭塔。",
    "Tower stacking": "搭塔", "Tower stacking in PyBullet": "PyBullet 中的搭塔",
    "MPC · Obstacle Avoidance": "MPC · 避障",
    "Autonomous Racing & Obstacle Avoidance": "自动驾驶赛车与避障",
    "Model predictive control for high-speed autonomous racing with built-in obstacle avoidance.": "用于高速自动驾驶赛车的模型预测控制，内置避障。",
    "Autonomous racing control": "自动驾驶赛车控制",

    /* ---- skills and education ---- */
    "Machine Learning": "机器学习", "Robotics & Simulation": "机器人与仿真", "Languages": "编程语言", "Mechanical Design": "机械设计", "3D Printing": "3D 打印",
    "Aug 2022 – May 2025": "2022.08 – 2025.05", "Aug 2018 – Jun 2022": "2018.08 – 2022.06",
    "University of Michigan": "密歇根大学", "Jilin University": "吉林大学",
    "University of Michigan logo": "密歇根大学校徽", "Jilin University logo": "吉林大学校徽",
    "University of Michigan. Go Blue!": "密歇根大学。Go Blue!", "Jilin University. Motto: 求实创新 励志图强": "吉林大学。校训：求实创新 励志图强",
    "M.S. in Electrical and Computer Engineering": "电子与计算机工程硕士", "· Machine Learning · GPA 3.76/4.0": "· 机器学习 · GPA 3.76/4.0",
    "M.S.E. in Mechanical Engineering": "机械工程硕士", "· Robotics and Mechatronics · GPA 3.76/4.0": "· 机器人与机电一体化 · GPA 3.76/4.0",
    "B.E. in Mechanical Engineering": "机械工程学士", "· Robot Learning · GPA 87.1/100": "· 机器人学习 · GPA 87.1/100",
  };

  /* Paragraphs translated whole, because their markup moves with the words. */
  const BLOCKS = [
    ["h1", '陈禹舟 <span class="name-en" lang="en">Yuzhou (Joe) Chen</span>'],
    [".footer-name", "陈禹舟"],
    [".lead", "我研发机器人基础模型，包括视觉语言动作模型、世界模型和强化学习策略，并把它们从训练一路带到真实硬件上。"],
    [".hero-more", "我的工作覆盖整个技术栈：大规模训练、高速推理、真实世界的数据采集，以及协调多个模型的智能体系统。加入麦格纳之前，我在密歇根大学学习机器学习和机器人。"],
    [".flow-prompt", "生成我的自拍"],
    ["Learned the dynamics", "学习间接推动的动力学（机器人通过一个中间物体把目标物体推到终点），并用经<b>贝叶斯优化</b>调参的 <b>MPPI</b> 规划轨迹。"],
    ["Implemented and compared", "实现并比较了 <b>PPO</b> 和<b>扩散策略</b>在连续动作操作任务中的机器人运动规划与控制。"],
    ["A simulation pipeline", "用 <b>Isaac Sim</b> 搭建的仿真流程，在杂乱的飞机客舱环境中做三维重建和语义感知。"],
    ["Encoded raw image", "用<b>变分自编码器</b>把原始图像观测编码到潜空间，并直接在潜空间里运行 <b>MPPI</b> 控制。"],
    ["Modeled uncertain", "用<b>高斯过程</b>对不确定的推动动力学建模，并在这种不确定性下用 <b>MPPI</b> 推着物体绕过障碍物。"],
  ];

  // written by the other scripts as they run, not by this one
  const LIVE = "script, style, canvas, symbol, .ask-trace, .ask-results, .toy-hud, output, .flow-t, .spec-stat, #year, .lightbox-media, .lightbox-caption, .dyn, .lang-toggle, .name-en";
  const ATTRS = ["aria-label", "alt", "placeholder", "title"];
  const FONTS = "https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400..700&family=Noto+Serif+SC:wght@400..600&display=swap";
  const TITLES = { en: document.title, zh: "陈禹舟 · Yuzhou (Joe) Chen" };

  const root = document.documentElement;
  const squash = (s) => s.replace(/\s+/g, " ").trim();
  let lang = root.lang.startsWith("zh") ? "zh" : "en";

  function t(text, ...args) {
    let out = (lang === "zh" && ZH[text]) || text;
    args.forEach((a, i) => { out = out.replace("{" + i + "}", a); });
    return out;
  }

  /* ---- what is on the page, remembered in English ---- */
  const blocks = [], texts = [], attrs = [];
  for (const [key, zh] of BLOCKS) {
    let el = /^[.h]/.test(key) ? document.querySelector(key) : null;
    if (!el) el = [...document.querySelectorAll(".project-text > p")].find((p) => squash(p.textContent).startsWith(key));
    if (el) blocks.push({ el, en: el.innerHTML, zh });
  }
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode, key = squash(node.data);
    if (!key || node.parentElement.closest(LIVE) || blocks.some((b) => b.el.contains(node))) continue;
    texts.push({ node, en: node.data, key });
  }
  for (const el of document.body.querySelectorAll(ATTRS.map((a) => `[${a}]`).join(","))) {
    if (el.closest(".lang-toggle, .theme-toggle, .zoom")) continue;
    for (const name of ATTRS) if (el.getAttribute(name)) attrs.push({ el, name, en: el.getAttribute(name) });
  }

  function apply() {
    const zh = lang === "zh";
    root.lang = zh ? "zh-Hans" : "en";
    document.title = TITLES[lang];
    for (const b of blocks) b.el.innerHTML = zh ? b.zh : b.en;
    for (const x of texts) {
      const to = zh && ZH[x.key];
      x.node.data = to ? x.en.match(/^\s*/)[0] + to + x.en.match(/\s*$/)[0] : x.en;
    }
    for (const a of attrs) a.el.setAttribute(a.name, (zh && ZH[squash(a.en)]) || a.en);
    if (zh && !document.getElementById("zh-fonts")) {
      const link = document.createElement("link");
      link.id = "zh-fonts"; link.rel = "stylesheet"; link.href = FONTS;
      document.head.append(link);
    }
  }

  // For scripts that rebuild an element's inside (letters.js): from now on the
  // element is translated as one piece instead of text node by text node.
  function own(el) {
    if (blocks.some((b) => b.el === el)) return;
    const mine = texts.filter((x) => el.contains(x.node));
    if (!mine.length) return;
    const now = mine.map((x) => x.node.data);
    const write = (zh) => { for (const x of mine) x.node.data = zh && ZH[x.key] ? ZH[x.key] : x.en; return el.innerHTML; };
    blocks.push({ el, en: write(false), zh: write(true) });
    mine.forEach((x, i) => { x.node.data = now[i]; texts.splice(texts.indexOf(x), 1); });
  }

  function set(next) {
    if (next === lang) return;
    lang = next;
    try { localStorage.setItem("lang", lang); } catch (e) { /* private mode */ }
    apply();
    document.dispatchEvent(new Event("langchange"));
  }

  if (lang === "zh") apply();
  root.classList.remove("lang-wait");

  window.I18n = {
    t, set, own,
    get lang() { return lang; },
    // for checking coverage: English strings on the page with no Chinese
    get missing() { return [...new Set([...texts.map((x) => x.key), ...attrs.map((a) => squash(a.en))])].filter((k) => !ZH[k]); },
  };
})();
