# 太热爱杭州站 · 艾热 AIR 线下应援集星

到达 3 个线下应援点，用手机碰 NFC 标签或扫二维码，点亮一颗星；三颗都亮后生成打卡结果图，并引导去 [aircans.top 歌迷寄语](https://aircans.top/#messages) 留言。

纯静态页面，部署在 GitHub Pages，进度保存在浏览器本地（localStorage）。

## 点位网址（写入 NFC 标签 / 生成二维码）

| 点位 | 网址 |
|---|---|
| 第一站 · 风起处 | `https://snjor-kii.github.io/airstarwater/?spot=1&k=3046db` |
| 第二站 · 晴空下 | `https://snjor-kii.github.io/airstarwater/?spot=2&k=33996d` |
| 第三站 · 星河里 | `https://snjor-kii.github.io/airstarwater/?spot=3&k=d27a88` |

演示模式：`https://snjor-kii.github.io/airstarwater/?demo=1`，底部会出现模拟到达的按钮。用正式点位链接制作标签和二维码；同一浏览器打开三站链接才能累计进度。

部署到 GitHub Pages 时，在仓库的 Settings → Pages 选择 Deploy from a branch，发布 main 分支的 /(root)。

## 修改文案

页面、提示、完成页和结果图上的所有文字都在 `content.json` 里，改完提交，刷新页面就生效，不用动代码。

- 只改引号里的文字，不要删引号、逗号和括号；改完可以用任意 JSON 校验工具检查一下格式。
- `{name}` `{left}` `{rank}` `{n}` `{total}` 是占位符，会自动换成站名或数字，可以挪位置，不要改拼写。
- `result.title`、`sheet.howSteps` 是多行文字，一项就是一行。
- `idModal` 是集齐三颗星后填写 ID 的弹窗；填了 ID 会以 `@ID` 印在海报左下角的集星信息下方，选匿名则省略。海报不显示每站的打卡时间。

## 修改点位

编辑 `content.json` 里的 `spots`：`name` / `place` 是展示文案，`lyric` 是点亮这一站时弹窗里的歌词；`key` 是网址里的 `k` 参数，换掉后旧标签和旧二维码就失效；`x` / `y` 是星星在插画上的位置（百分比），已避开人物，换背景图时需要重新调整。

## 文件

- `content.json`：所有文案和点位
- `index.html` / `style.css` / `app.js`：页面
- `assets/bg.jpg`：星图和结果图共用的背景插画

## 水面动效与本地预览

这是从原版单独克隆的水面动效版本。点位参数和插画沿用原版，集星进度和排名与原版分开。

在本目录运行 `python3 -m http.server 8770 --bind 127.0.0.1`，打开 [水波演示](http://127.0.0.1:8770/?demo=1)。底部三站可以任意顺序点亮；点击「重置」可以重看。演示进度与正式打卡分开保存。也可以双击 `index.html` 体验动效；生成和保存结果图请使用上面的网页地址。

- 开场是浅蓝水彩水面和三只慢慢飞行的蓝蝶。触水会起涟漪，前两颗星从各自的星位逐步揭开原画局部，第三颗让全画浮现，再显示点亮弹窗。
- `water.js` 管理水波、折射和显影，`water-scene.js` 绘制蝴蝶和水花。无 WebGL 时自动使用二维版。可用星图右下角的按钮暂停水面动效；系统开启「减少动态效果」时，直接显示对应的静态进度。
- `content-preview.js` 是直接打开文件时使用的文案副本。改动 `content.json` 后，如需维护离线预览，可运行以下命令同步；正常网页始终读取 `content.json`。

```sh
node -e 'const fs = require("node:fs"); fs.writeFileSync("content-preview.js", "// Offline preview copy of content.json. The website reads content.json directly.\nwindow.airstarPreviewContent = " + fs.readFileSync("content.json", "utf8").trimEnd() + ";\n");'
```
