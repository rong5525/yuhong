from __future__ import annotations

import csv
import json
from collections import OrderedDict
from pathlib import Path

from openpyxl import load_workbook


ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data"


def clean(value: object) -> str:
    return " ".join(str(value or "").strip().split())


def normalize_word(value: object) -> str:
    return clean(value).lower()


def dedupe(entries: list[dict]) -> list[dict]:
    result: OrderedDict[str, dict] = OrderedDict()
    for entry in entries:
        word = normalize_word(entry.get("w"))
        if word and word not in result:
            entry["w"] = word
            result[word] = entry
    return list(result.values())


def load_qwerty(filename: str, tag: str) -> list[dict]:
    records = json.loads((RAW / filename).read_text(encoding="utf-8"))
    entries = []
    for record in records:
        translations = [clean(item) for item in record.get("trans", []) if clean(item)]
        entries.append(
            {
                "w": normalize_word(record.get("name")),
                "us": clean(record.get("usphone")),
                "uk": clean(record.get("ukphone")),
                "zh": "；".join(translations),
                "en": "",
                "tags": [tag],
            }
        )
    return dedupe(entries)


def load_qwerty_many(filenames: list[str], tag: str) -> list[dict]:
    entries: list[dict] = []
    for filename in filenames:
        entries.extend(load_qwerty(filename, tag))
    return dedupe(entries)


def load_ngsl() -> list[dict]:
    workbook = load_workbook(
        RAW / "NGSL_12_with_English_definitions.xlsx",
        read_only=True,
        data_only=True,
    )
    sheet = workbook.active
    definitions = {
        normalize_word(word): clean(definition)
        for word, definition in sheet.iter_rows(min_row=2, values_only=True)
        if normalize_word(word)
    }
    entries = []
    with (RAW / "NGSL_12_stats.csv").open(encoding="utf-8-sig", newline="") as handle:
        for row in csv.DictReader(handle):
            word = normalize_word(row.get("Lemma"))
            if word:
                entries.append(
                    {
                        "w": word,
                        "us": "",
                        "uk": "",
                        "zh": "",
                        "en": definitions.get(word, ""),
                        "tags": ["ngsl"],
                    }
                )
    return dedupe(entries)


def load_nawl() -> list[dict]:
    definitions: dict[str, str] = {}
    with (RAW / "NAWL_12_with_en_definitions.csv").open(
        encoding="utf-8-sig", newline=""
    ) as handle:
        for row in csv.DictReader(handle):
            word = normalize_word(row.get("Meanings"))
            if word:
                definitions[word] = clean(row.get("English Definition"))

    ranked: list[tuple[int, str]] = []
    with (RAW / "NAWL_12_stats.csv").open(encoding="utf-8-sig", newline="") as handle:
        for row in csv.DictReader(handle):
            word = normalize_word(row.get("Word"))
            if word:
                ranked.append((int(row.get("Rank") or 999999), word))
    ranked.sort()

    return dedupe(
        [
            {
                "w": word,
                "us": "",
                "uk": "",
                "zh": "",
                "en": definitions.get(word, ""),
                "tags": ["nawl"],
            }
            for _, word in ranked
        ]
    )


def take_new_words(entries: list[dict], seen: set[str]) -> list[dict]:
    result = [entry for entry in entries if entry["w"] not in seen]
    seen.update(entry["w"] for entry in result)
    return result


def write_json(path: Path, value: object) -> None:
    path.write_text(
        json.dumps(value, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    primary_files = [
        "PEPXiaoXue3_1_T.json",
        "PEPXiaoXue3_2_T.json",
        "PEPXiaoXue4_1_T.json",
        "PEPXiaoXue4_2_T.json",
        "PEPXiaoXue5_1_T.json",
        "PEPXiaoXue5_2_T.json",
        "PEPXiaoXue6_1_T.json",
        "PEPXiaoXue6_2_T.json",
    ]
    junior_files = [
        "PEPChuZhong7_1_T.json",
        "PEPChuZhong7_2_T.json",
        "PEPChuZhong8_1_T.json",
        "PEPChuZhong8_2_T.json",
        "PEPChuZhong9_1_T.json",
    ]

    primary = load_qwerty_many(primary_files, "primary")
    junior = load_qwerty_many(junior_files, "junior")
    senior = load_qwerty("GaoKao_3500.json", "senior")
    ngsl = load_ngsl()
    cet4 = load_qwerty("CET4_T.json", "cet4")
    cet6 = load_qwerty("CET6_T.json", "cet6")
    nawl = load_nawl()
    toefl = load_qwerty("TOEFL_3_T.json", "toefl")
    gre_core = load_qwerty("GRE_1500.json", "gre-core")
    gre_full = load_qwerty("GRE3000_3_T.json", "gre")

    coca = load_qwerty("coca20000.json", "coca")
    coca_rank = {entry["w"]: index for index, entry in enumerate(coca)}
    toefl_ranked = sorted(
        enumerate(toefl),
        key=lambda pair: (coca_rank.get(pair[1]["w"], 10**9), pair[0]),
    )
    toefl_core = [entry for _, entry in toefl_ranked[:2000]]

    sources = [
        ("01-primary", primary),
        ("02-junior", junior),
        ("03-senior", senior),
        ("04-ngsl", ngsl),
        ("05-cet4", cet4),
        ("06-cet6", cet6),
        ("07-nawl", nawl),
        ("08-toefl-core", toefl_core),
        ("09-toefl-full", toefl),
        ("10-gre-core", gre_core),
        ("11-gre-full", gre_full),
    ]

    labels = {
        "01-primary": ("01 小学核心词汇", "人教版小学三至六年级，学习路线起点"),
        "02-junior": ("02 初中新增词汇", "已排除小学阶段出现过的单词"),
        "03-senior": ("03 高中新增词汇", "高考 3500 中尚未在小学、初中出现的单词"),
        "04-ngsl": ("04 日常高频补充 · NGSL", "NGSL 中前三级尚未覆盖的现代日常高频词"),
        "05-cet4": ("05 大学英语四级新增 · CET-4", "四级词库中前四级尚未覆盖的单词"),
        "06-cet6": ("06 大学英语六级新增 · CET-6", "六级词库中前五级尚未覆盖的单词"),
        "07-nawl": ("07 学术英语新增 · NAWL", "申请、论文和学术交流所需的新增词"),
        "08-toefl-core": ("08 TOEFL 核心高频词汇", "从完整托福词库按 COCA 常用频率筛选的核心部分"),
        "09-toefl-full": ("09 TOEFL 完整补充词汇", "完整托福词库中前八级尚未覆盖的单词"),
        "10-gre-core": ("10 GRE 高频核心 1500", "GRE 1500 中前九级尚未覆盖的单词"),
        "11-gre-full": ("11 GRE 完整补充 3000", "GRE 3000 中前十级尚未覆盖的单词"),
    }

    manifest = []
    seen: set[str] = set()
    for deck_id, entries in sources:
        progressive_entries = take_new_words(entries, seen)
        filename = f"{deck_id}.json"
        write_json(OUT / filename, progressive_entries)
        name, description = labels[deck_id]
        manifest.append(
            {
                "id": deck_id,
                "name": name,
                "description": description,
                "count": len(progressive_entries),
                "file": f"data/{filename}",
            }
        )
    write_json(OUT / "manifest.json", manifest)

    print("Generated word lists:")
    for item in manifest:
        print(f"  {item['id']}: {item['count']}")


if __name__ == "__main__":
    main()
