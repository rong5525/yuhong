# 发音卡

一个支持独立账号、无广告、进度只保存在浏览器里的个人英语发音与词汇练习页面。

## 功能

- 手机默认只显示单词和美式音标，上次词库、筛选和当前单词会自动恢复；轻点学习画面才显示统一的底部控制条。
- 底部控制条集中提供释义显示/隐藏、美音、慢速、收藏、网页全屏和学习选项；再次轻点学习画面即可收起。
- 四向漏斗手势：左滑“不认识”、右滑“认识且会读”、上滑“认识但发音待练”、下滑“熟练掌握”；桌面键盘支持四个方向键。
- 调用浏览器系统语音朗读美音和美音慢速发音。
- 11 个带两位编号的递进词库，从小学、初中和高中一直到 TOEFL、GRE。
- 后一级自动排除前面阶段已经出现过的单词，避免重复背诵。
- 自动保存认识、错词、收藏和学习次数。
- 可筛选未完全掌握、不认识、发音待练、已熟练和已收藏单词。
- CSV 可直接用 Excel 打开，包含中英文、音标、认识状态、0—3 熟练度、发音状态、各类判断次数、收藏和最后判断时间。
- 可安装为 PWA；访问过的词库会被缓存以便离线使用。
- 用户名和密码登录；每个账号的学习进度、错词和收藏彼此隔离。

## 账号维护

账号配置位于 `config/accounts.json`，其中只保存加盐后的密码校验值。新增或修改账号请在仓库根目录运行：

```powershell
.\vocabulary\scripts\manage-account.ps1 -Username alice -DisplayName "Alice"
```

完整维护和重新发布流程见仓库根目录的 `MAINTENANCE.md`。

独立域名 `word.rongheng.li` 的 Cloudflare Workers Static Assets 部署包可通过以下命令生成：

```powershell
.\vocabulary\scripts\build-cloudflare-package.ps1
```

## 本地预览

从仓库根目录启动静态服务器：

```powershell
python -m http.server 4173
```

然后访问 `http://127.0.0.1:4173/vocabulary/`。

## 重新生成词库

原始数据保存在 `data/raw/`。执行：

```powershell
python .\vocabulary\scripts\build-wordlists.py
```

脚本会生成 `01`–`11` 的递进词库及 `manifest.json`。TOEFL 核心部分依据 COCA 常用频率排序，所有阶段累计去重。

## 数据与隐私

每个账号的学习记录分别使用 `localStorage` 保存在当前浏览器，不会上传。清理浏览器数据会同时清除进度，请定期使用页面内的 CSV 导出功能备份。

词库来源及许可见 [ATTRIBUTIONS.md](ATTRIBUTIONS.md)。
