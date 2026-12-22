# 词库来源与许可

本页面不抓取“不背单词”或其他商业应用的私有数据库。词汇选择来自以下公开资源。

## NGSL 1.2（日常高频）

- 作者：Charles Browne、Brent Culligan、Joseph Phillips
- 官方来源：<https://www.newgeneralservicelist.com/new-general-service-list>
- 数量：2,809 个词目
- 用途：现代日常英语的高频基础词汇
- 许可：Creative Commons Attribution-ShareAlike 4.0 International（CC BY-SA 4.0）

## NAWL 1.2（学术英语）

- 作者：Charles Browne、Brent Culligan、Joseph Phillips
- 官方来源：<https://www.newgeneralservicelist.com/new-academic-word-list>
- 数量：957 个词目
- 用途：与 NGSL 配套的通用学术英语词汇
- 许可：Creative Commons Attribution-ShareAlike 4.0 International（CC BY-SA 4.0）

## 人教版小学、初中与高考词汇

- 来源项目：Qwerty Learner
- 原始文件：`PEPXiaoXue3_1_T.json` 至 `PEPXiaoXue6_2_T.json`、`PEPChuZhong7_1_T.json` 至 `PEPChuZhong9_1_T.json`、`GaoKao_3500.json`
- 用途：构建 `01` 小学、`02` 初中新增和 `03` 高中新增三个阶段

## CET-4、CET-6、TOEFL、GRE

- 来源项目：Qwerty Learner
- 仓库：<https://github.com/RealKai42/qwerty-learner>
- 导入版本：`06dcad0c3dfc25e709dfe0413483c03d4277f8da`
- 原始文件：`CET4_T.json`、`CET6_T.json`、`TOEFL_3_T.json`、`GRE_1500.json`、`GRE3000_3_T.json`
- 项目许可：GNU General Public License v3.0（GPL-3.0）；本目录附有完整 [LICENSE](LICENSE)

`08 TOEFL 核心高频词汇` 使用 Qwerty Learner 的 `coca20000.json` 作为常用频率排序参考，从完整 TOEFL 词表中选出优先级最高的 2,000 个候选词；随后继续排除前七个阶段已经出现过的词。

## 递进式去重

网站中的 11 个学习词库不是相互独立的完整词书。构建脚本按 `01` 到 `11` 的顺序累计记录已经出现的单词，后一级只保留此前未出现的词。因此网页显示的数量是该阶段真正需要新学的数量，通常小于原始词书的总量。

TOEFL 与 GRE 词库是开源社区整理的学习词表，并非 ETS 官方或 ETS 认可的固定词表。ETS 明确说明 TOEFL 没有由其创建或认可的固定词汇清单；GRE 同样不存在公开的官方固定词表。因此，本页面将这些词库视为复习范围，而不是考试命题清单。

## 发音

本页面不保存或分发商业词典音频。朗读由设备浏览器的 Web Speech API 和本机可用英语语音生成；不同系统上的声音可能略有差异。

## 本页面代码

`vocabulary/` 目录中的应用代码按 GPL-3.0 许可使用，以便与所采用的 GPL 词库保持兼容。NGSL 与 NAWL 的衍生数据继续遵循 CC BY-SA 4.0。
