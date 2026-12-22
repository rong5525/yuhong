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


def merge_master(decks: list[tuple[str, list[dict]]]) -> list[dict]:
    merged: OrderedDict[str, dict] = OrderedDict()
    for tag, entries in decks:
        for entry in entries:
            word = entry["w"]
            if word not in merged:
                merged[word] = {
                    "w": word,
                    "us": entry.get("us", ""),
                    "uk": entry.get("uk", ""),
                    "zh": entry.get("zh", ""),
                    "en": entry.get("en", ""),
                    "tags": [tag],
                }
                continue

            current = merged[word]
            if tag not in current["tags"]:
                current["tags"].append(tag)
            for field in ("us", "uk", "zh", "en"):
                if not current.get(field) and entry.get(field):
                    current[field] = entry[field]
    return list(merged.values())


def write_json(path: Path, value: object) -> None:
    path.write_text(
        json.dumps(value, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    decks = [
        ("ngsl", load_ngsl()),
        ("nawl", load_nawl()),
        ("cet4", load_qwerty("CET4_T.json", "cet4")),
        ("cet6", load_qwerty("CET6_T.json", "cet6")),
        ("toefl", load_qwerty("TOEFL_3_T.json", "toefl")),
        ("gre", load_qwerty("GRE3000_3_T.json", "gre")),
    ]

    labels = {
        "ngsl": ("日常高频 · NGSL", "现代英语最常用词，适合先修正日常发音"),
        "nawl": ("学术英语 · NAWL", "申请、论文和学术交流常用词"),
        "cet4": ("大学英语四级", "CET-4 常用词"),
        "cet6": ("大学英语六级", "CET-6 常用词"),
        "toefl": ("TOEFL", "大学课堂与学术场景词汇"),
        "gre": ("GRE 3000", "高阶阅读与逻辑表达词汇"),
    }

    manifest = []
    for tag, entries in decks:
        filename = f"{tag}.json"
        write_json(OUT / filename, entries)
        name, description = labels[tag]
        manifest.append(
            {
                "id": tag,
                "name": name,
                "description": description,
                "count": len(entries),
                "file": f"data/{filename}",
            }
        )

    master = merge_master(decks)
    write_json(OUT / "master.json", master)
    manifest.insert(
        0,
        {
            "id": "master",
            "name": "统一总词库",
            "description": "日常、学术、四六级、TOEFL 与 GRE 去重合并",
            "count": len(master),
            "file": "data/master.json",
        },
    )
    write_json(OUT / "manifest.json", manifest)

    print("Generated word lists:")
    for item in manifest:
        print(f"  {item['id']}: {item['count']}")


if __name__ == "__main__":
    main()
