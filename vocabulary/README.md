# 发音卡

一个无账号、无广告、进度只保存在浏览器里的个人英语发音与词汇练习页面。

## 功能

- 手机左滑“不认识”、右滑“认识”；桌面键盘支持方向键。
- 调用浏览器系统语音朗读美音、英音和慢速发音。
- 日常高频、学术、CET-4、CET-6、TOEFL、GRE 与去重总词库。
- 自动保存认识、错词、收藏和学习次数。
- 错词复习、未掌握模式与完整 CSV 导出。
- 可安装为 PWA；访问过的词库会被缓存以便离线使用。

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

脚本会生成各独立词库、去重后的 `master.json` 及 `manifest.json`。

## 数据与隐私

学习记录使用 `localStorage` 保存在当前浏览器，不会上传。清理浏览器数据会同时清除进度，请定期使用页面内的 CSV 导出功能备份。

词库来源及许可见 [ATTRIBUTIONS.md](ATTRIBUTIONS.md)。
