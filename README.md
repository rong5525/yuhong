# Yuhong · 个人网站

一个不依赖框架、部署在 GitHub Pages 并使用自定义域名 `yuhong.li` 的个人网站仓库。

这个仓库集中保存两部分：

- 根目录：中英双语个人主页与简历。
- `vocabulary/`：带独立账号和 11 级递进词库的发音与背单词工具。

账号、词库、检查和重新发布的完整流程见 [MAINTENANCE.md](MAINTENANCE.md)。

## 本地查看

直接双击 `index.html`，或在编辑器中启动任意静态文件服务。

## 替换内容

优先在 `index.html` 中替换以下信息：

- 姓名、个人简介与所在地
- 邮箱和社交账号链接
- 工作或实践经历
- 代表项目
- 教育背景、荣誉与技能

顶部导航可跳转到各个栏目；右上角的 `中 / EN` 用于切换语言。

视觉样式集中在 `styles.css`，打印 / 存为 PDF 功能位于 `script.js`。

## GitHub Pages

仓库地址：`https://github.com/rong5525/yuhong`

Pages 使用主分支根目录部署；`CNAME` 文件会把站点绑定到 `yuhong.li`。
