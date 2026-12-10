// Offline preview copy of content.json. The website reads content.json directly.
window.airstarPreviewContent = {
  "_说明": "页面上的所有文案都在这里。只改引号里的文字，不要删引号和逗号。花括号里的 {name} {left} {rank} {n} {total} 是占位符，会自动换成对应的数字或站名，可以挪位置，不要改拼写。改完保存，刷新页面就生效。",

  "page": {
    "title": "太热爱杭州站 · 艾热 AIR",
    "description": "艾热 AIR 线下应援集星：到达三个应援点，点亮三颗星。"
  },

  "links": {
    "home": "https://aircans.top/#journey",
    "messages": "https://aircans.top/#messages"
  },

  "nav": {
    "brand": "艾热",
    "brandEn": "AIR",
    "tag": "线下应援 · 集星"
  },

  "sky": {
    "eyebrow": "OFFLINE",
    "title": "太热爱杭州站",
    "count": "已点亮 {n} / {total}"
  },

  "spots": [
    { "id": "1", "name": "风起处", "lyric": "就像一阵风出现", "place": "应援点位 A · 地点待定", "key": "3046db", "x": 12, "y": 28 },
    { "id": "2", "name": "晴空下", "lyric": "乌云都消失不见", "place": "应援点位 B · 地点待定", "key": "33996d", "x": 86, "y": 13 },
    { "id": "3", "name": "星河里", "lyric": "银河里闪耀的星", "place": "应援点位 C · 地点待定", "key": "d27a88", "x": 89, "y": 58 }
  ],

  "sheet": {
    "lead": "走到一个应援点，用手机碰一碰那里的标签，就能点亮一颗星。三颗都亮起来，把想说的话留给他。",
    "statusLit": "✦ 已点亮",
    "statusPending": "待点亮",
    "viewResult": "查看打卡结果图",
    "goMessage": "去写下寄语 ↗︎",
    "howTitle": "怎么点亮",
    "howSteps": [
      "到达任意一个线下应援点，顺序不限",
      "手机碰一下「碰这里」的 NFC 标签，或用相机扫旁边的二维码",
      "在打开的页面里，看这颗星亮起来"
    ]
  },

  "litModal": {
    "eyebrow": "第 {count} 颗星 · 已点亮",
    "next": "去下一站",
    "left": "还差 {left} 站：{names}",
    "finish": "查看打卡结果",
    "finishNote": "三颗星都亮了"
  },

  "idModal": {
    "eyebrow": "最后一步",
    "title": "留下你的 ID",
    "note": "会以 @ID 的样子印在结果图上",
    "placeholder": "输入你的 ID",
    "empty": "还没有填写 ID，也可以选择匿名",
    "submit": "生成结果图",
    "anonymous": "匿名生成"
  },

  "toast": {
    "already": "{name}已经亮过啦",
    "unknownSpot": "没有找到这个应援点",
    "invalidLink": "这个链接无效，请在应援点现场碰标签或扫码",
    "saveHint": "如果没有自动下载，长按图片保存",
    "reset": "已重置，可以重新体验"
  },

  "done": {
    "title": "装载音符表达爱",
    "rank": "你是第 {rank} 位点亮三颗星的人",
    "noRank": "三颗星都亮了",
    "loading": "正在生成结果图…",
    "failed": "结果图生成失败，刷新试试",
    "hint": "长按图片可保存或分享",
    "goMessage": "去写下寄语 ↗︎",
    "save": "保存结果图",
    "close": "回到星图"
  },

  "result": {
    "eyebrow": "ALL LIT · {total} / {total}",
    "title": ["装载音符", "表达爱"],
    "idPrefix": "@",
    "rankBefore": "你是",
    "rankPrefix": "第",
    "rankSuffix": "位",
    "rankAfter": "点亮三颗星的人",
    "noRank": "三颗星都亮了。",
    "invite": ["空气罐头收集星光，", "也寄存你想对他说的话。"],
    "footer": "艾热 AIR · 太热爱杭州站",
    "credits": "Credits  策划@整点玫瑰",
    "fileName": "太热爱杭州站-打卡成功.jpg"
  },

  "demo": {
    "label": "演示 · 模拟到达",
    "reset": "重置"
  },

  "a11y": {
    "skyArt": "插画：蓝天云海中，一人抱着另一人轻轻飞起",
    "sky": "集星进度",
    "list": "应援点位",
    "demo": "演示控制",
    "resultImg": "打卡成功结果图：三颗星已点亮"
  }
};
