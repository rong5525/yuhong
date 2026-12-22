# Yuhong 网站维护手册

这份仓库是网站的唯一维护源：

- 本地目录：`F:\People\yuhong_web`
- GitHub：`https://github.com/rong5525/yuhong`
- 网站：`http://yuhong.li`
- 背单词：`http://yuhong.li/vocabulary/`
- 背单词独立域名：`https://word.rongheng.li/`

## 目录说明

- 根目录的 `index.html`、`styles.css`、`script.js`：个人主页。
- `.nojekyll`：让 GitHub Pages 直接发布静态文件，不进行 Jekyll 转换。
- `vocabulary/`：背单词网站的全部页面、账号配置、词库和维护脚本。
- `vocabulary/config/accounts.json`：账号校验配置，只保存加盐后的校验值，不保存明文密码。
- `vocabulary/data/raw/`：词库原始数据。
- `vocabulary/data/01-*.json` 至 `11-*.json`：网站实际使用的递进词库。
- `vocabulary/scripts/`：账号、词库和检查工具。

## 新增或修改账号

在 PowerShell 中进入仓库根目录，然后运行：

```powershell
.\vocabulary\scripts\manage-account.ps1 -Username alice -DisplayName "Alice"
```

脚本会安全地提示输入密码，并新增或覆盖同名账号。不要直接把明文密码写入任何文件。

账号只负责登录和区分数据；学习进度仍保存在使用者当前浏览器中。同一个账号换电脑后不会自动同步进度。

登录状态会保存在当前浏览器，关闭后再次打开会自动进入上次的词库、筛选和当前单词；点击页面内的“退出”后才会要求重新登录。

学习页默认隐藏进度、四向判断和全部按钮。轻点单词卡空白区域会显示底部统一控制条，其中的“显示释义”可反复切换释义显隐，“全屏”可进入或退出浏览器全屏，“选项”用于打开词库、筛选、语速、导出和退出等设置。

## 学习漏斗与导出字段

- 左滑：不认识，认识状态为 `unknown`，熟练度为 `0`。
- 右滑：认识且会读，认识和发音均为 `known`，熟练度至少为 `2`。
- 上滑：认识但发音待练，发音状态为 `learning`。
- 下滑：熟练掌握，认识和发音均为 `known`，熟练度为 `3`。

导出的 CSV 可直接用 Excel 打开，包含认识状态、0—3 熟练度、发音状态、判断次数、最后判断和当前筛选命中标记，可用于继续过滤并生成个人词库。

## 更新词库

把原始数据放进 `vocabulary/data/raw/`，必要时调整 `build-wordlists.py`，然后运行：

```powershell
python .\vocabulary\scripts\build-wordlists.py
```

生成程序会重建 01—11 词库，并排除前面阶段已经出现的单词。

## 发布前检查

```powershell
.\vocabulary\scripts\validate-site.ps1
python -m http.server 4173
```

浏览器访问 `http://127.0.0.1:4173/vocabulary/`，检查登录、词库切换、朗读和进度。

## 重新发布

检查通过后执行：

```powershell
git status
git add vocabulary MAINTENANCE.md README.md
git commit -m "Describe this update"
git push origin main
```

GitHub Pages 会自动发布主分支。通常等待一两分钟后刷新线上网站即可。

## 发布 word.rongheng.li

先运行完整检查并生成 Cloudflare Workers Static Assets 部署包：

```powershell
.\vocabulary\scripts\validate-site.ps1
.\vocabulary\scripts\build-cloudflare-package.ps1
```

生成结果位于 `deploy\word.rongheng.li\word-rongheng-li.zip`。在 Cloudflare 的 Workers & Pages 中打开 `word-rongheng-li`，选择 **New deployment**，上传这个压缩包并部署，即可同时更新 `word.rongheng.li` 和备用的 `word-rongheng-li.rong55256636.workers.dev`。`deploy/` 是可重新生成的临时目录，不提交到 Git。

正式域名已经作为该 Worker 的 Production Custom Domain 绑定。更新网站时不需要再改 DNS 或重新绑定域名。

## 安全边界

当前网站分别由 GitHub Pages 和 Cloudflare Workers Static Assets 托管，都是静态网站。HTTPS 可用时密码通过 PBKDF2 加盐计算后校验；当前 HTTP 域名使用不含明文密码的兼容校验值。它足以作为个人使用和普通访问隔离，但静态网站无法提供服务端级别的保密能力。若未来要存放敏感数据、在线同步学习记录或开放给很多用户，应迁移到带数据库和服务端登录的部署方式。
