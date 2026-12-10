# 太热爱杭州站 · 艾热 AIR 线下应援集星

到达 3 个线下应援点，用手机碰 NFC 标签或扫二维码，点亮一颗星；三颗都亮后生成打卡结果图，并引导去 [aircans.top 歌迷寄语](https://aircans.top/#messages) 留言。

纯静态页面，部署在 GitHub Pages，进度保存在浏览器本地（localStorage）。

## 点位网址（写入 NFC 标签 / 生成二维码）

| 点位 | 网址 |
|---|---|
| 第一站 | `https://snjor-kii.github.io/airstar/?spot=1&k=3046db` |
| 第二站 | `https://snjor-kii.github.io/airstar/?spot=2&k=33996d` |
| 第三站 | `https://snjor-kii.github.io/airstar/?spot=3&k=d27a88` |

演示模式：`https://snjor-kii.github.io/airstar/?demo=1`，底部会出现模拟到达的按钮。

## 修改文案

页面、提示、完成页和结果图上的所有文字都在 `content.json` 里，改完提交，刷新页面就生效，不用动代码。

- 只改引号里的文字，不要删引号、逗号和括号；改完可以用任意 JSON 校验工具检查一下格式。
- `{name}` `{left}` `{rank}` `{n}` `{total}` 是占位符，会自动换成站名或数字，可以挪位置，不要改拼写。
- `result.title`、`result.invite`、`sheet.howSteps` 是多行文字，一项就是一行。
- `idModal` 是集齐三颗星后填写 ID 的弹窗；填了 ID 会以 `@ID` 印在结果图「你是」上方，选匿名则这里留空。

## 修改点位

编辑 `content.json` 里的 `spots`：`name` / `place` 是展示文案，`lyric` 是点亮这一站时弹窗里的歌词；`key` 是网址里的 `k` 参数，换掉后旧标签和旧二维码就失效；`x` / `y` 是星星在插画上的位置（百分比），已避开人物，换背景图时需要重新调整。

## 文件

- `content.json`：所有文案和点位
- `index.html` / `style.css` / `app.js`：页面
- `assets/bg.jpg`：星图和结果图共用的背景插画

## 水面实验（本地 ripple-water 分支）

这是从原版单独克隆的版本，仅修改星图背景及点亮弹窗出现的时机。点位参数、插画、结果图和现场打卡入口沿用原版。

在本目录运行 `python3 -m http.server 8770 --bind 127.0.0.1`，打开 [水波演示](http://127.0.0.1:8770/?demo=1)。底部三站可以任意顺序点亮；点击「重置」可以重看。演示进度与正式打卡分开保存。

- 水面使用 `assets/water-dusk.jpg`，水下是原画 `assets/bg.jpg`。波心从页面实际星位读取。前两次让局部原画透出来，第三次让水纹扫过最远的角落，回到未加滤镜的原画。
- `water.js` 管理折射、显影及进度恢复。无 WebGL 时使用相同水面和柔边遮罩；开启「减少动态效果」时直接显示对应的静态进度。完成或静止后不持续绘制。
