#!/usr/bin/env python3
"""Fetch latest New Taipei City pre-sale transactions from MOI Open Data
and incrementally update public/data/projects/*.json and public/data/projects.json.
"""

from __future__ import annotations

import csv
import datetime as dt
import io
import json
import os
import re
import ssl
import sys
import urllib.request
import zipfile

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

MOI_ZIP_URL = "https://plvr.land.moi.gov.tw/Download?type=zip&fileName=lvr_landcsv.zip"
M2_TO_PING = 0.3025

# Map project ID -> list of substrings to match in MOI '建案名稱'
PROJECT_MATCHERS: dict[str, list[str]] = {
    "baoya": ["寶亞世界公"],
    "tatung": ["大同新紀元"],
    "fengsen": ["豐森大境"],
    "heyu": ["嘉潤和御", "和御"],
    "jiatai": ["家泰嘉潤", "丰藏"],
    "youzuo": ["友座明明德"],
    "xinshuo": ["新碩永傳"],
    "weiju": ["偉鉅中山"],
    "shuangjieyun": ["偉鉅雙捷"],
}


def parse_roc_date(roc: str) -> str:
    roc = roc.strip()
    if len(roc) == 7 and roc.isdigit():
        year = 1911 + int(roc[:3])
        return f"{year}/{roc[3:5]}/{roc[5:7]}"
    if len(roc) == 6 and roc.isdigit():
        year = 1911 + int(roc[:2])
        return f"{year}/{roc[2:4]}/{roc[4:6]}"
    return roc


def parse_building_unit(raw: str, floor_fallback: str) -> tuple[str, str, str]:
    """Parse MOI '棟及號' like 'A棟A5-11F號', 'H棟14F號', '乙棟D07-04F號'."""
    s = raw.strip()
    # Pattern 1: <tower>棟<unit>-<floor>F號
    m = re.match(r"^(.+?棟)([A-Za-z0-9]+)-(\d+)F號?$", s)
    if m:
        tower, unit, fl = m.group(1), m.group(2), f"{int(m.group(3))}F"
        return tower, unit, fl

    # Pattern 2: <unit>棟<floor>F號 (e.g. H棟14F號, B棟10F號)
    m2 = re.match(r"^([A-Za-z0-9]+)棟(\d+)F號?$", s)
    if m2:
        unit, fl = m2.group(1), f"{int(m2.group(2))}F"
        return f"{unit}棟", unit, fl

    # Fallback: extract floor number from '移轉層次'
    return "", s, floor_fallback


def chinese_floor_to_str(fl_raw: str) -> str:
    num_map = {
        "一": 1, "二": 2, "三": 3, "四": 4, "五": 5,
        "六": 6, "七": 7, "八": 8, "九": 9, "十": 10,
    }
    s = fl_raw.replace("層", "").strip()
    if s.isdigit():
        return f"{int(s)}F"
    if s in num_map:
        return f"{num_map[s]}F"
    if s.startswith("十") and len(s) == 2 and s[1] in num_map:
        return f"{10 + num_map[s[1]]}F"
    if "十" in s:
        parts = s.split("十")
        tens = num_map.get(parts[0], 1)
        ones = num_map.get(parts[1], 0) if parts[1] else 0
        return f"{tens * 10 + ones}F"
    return fl_raw


def download_moi_csv(url: str = MOI_ZIP_URL) -> list[list[str]]:
    ctx = ssl.create_default_context()
    ctx.verify_flags &= ~getattr(ssl, "VERIFY_X509_STRICT", 0)
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
            "Accept": "*/*",
        },
    )
    with urllib.request.urlopen(req, timeout=45, context=ctx) as resp:
        zip_bytes = resp.read()

    if zip_bytes[:2] != b"PK":
        return []

    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as zf:
        target = next(
            (n for n in zf.namelist() if n.lower() == "f_lvr_land_b.csv"),
            None,
        )
        if not target:
            return []
        raw = zf.read(target).decode("utf-8-sig", errors="replace")
        return list(csv.reader(io.StringIO(raw)))


def tx_signature(tx: dict) -> tuple[str, str]:
    """Deduplicate by physical apartment (floor, unit) within a project."""
    fl = re.sub(r"^0+", "", str(tx.get("floor", "")).strip().upper())
    unit = str(tx.get("unit", "")).strip().upper()
    return (fl, unit)


def compute_sparkline(txs: list[dict]) -> list[dict]:
    q_map: dict[tuple[int, int, str], list[float]] = {}
    for t in txs:
        parts = str(t.get("date", "")).split("/")
        if len(parts) >= 2 and parts[0].isdigit() and parts[1].isdigit():
            y, m = int(parts[0]), int(parts[1])
            qn = (m - 1) // 3 + 1
            qk = f"{str(y)[-2:]}Q{qn}"
            q_map.setdefault((y, qn, qk), []).append(float(t["unitPrice"]))
    return [
        {"q": qk, "avg": round(sum(vals) / len(vals), 2), "n": len(vals)}
        for (_, _, qk), vals in sorted(q_map.items())
    ]


def main() -> int:
    repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    data_dir = os.path.join(repo_root, "public", "data")
    projects_dir = os.path.join(data_dir, "projects")
    index_path = os.path.join(data_dir, "projects.json")

    urls = [MOI_ZIP_URL]
    for arg in sys.argv[1:]:
        if arg.startswith("--season="):
            season = arg.split("=", 1)[1].strip()
            urls.append(
                f"https://plvr.land.moi.gov.tw/DownloadSeason?season={season}&type=zip&fileName=lvr_landcsv.zip"
            )

    rows: list[list[str]] = []
    for u in urls:
        part = download_moi_csv(u)
        if len(part) >= 3:
            rows.extend(part[2:])

    if not rows:
        print("MOI CSV has no data rows.")
        return 0

    # Group incoming rows by project id
    incoming: dict[str, list[dict]] = {pid: [] for pid in PROJECT_MATCHERS}
    for r in rows:
        if len(r) < 31:
            continue
        case_name = r[28].strip()
        cancel_note = r[30].strip()
        if cancel_note:
            continue  # Skip cancelled pre-sale contracts

        matched_pid = None
        for pid, keys in PROJECT_MATCHERS.items():
            if any(k in case_name for k in keys):
                matched_pid = pid
                break
        if not matched_pid:
            continue

        try:
            b_m2 = float(r[15] or 0)
            p_m2 = float(r[24] or 0)
            tot_ntd = float(r[21] or 0)
            p_tot_ntd = float(r[25] or 0)
            u_m2 = float(r[22] or 0)
        except ValueError:
            continue

        net_ping = round((b_m2 - p_m2) * M2_TO_PING, 2)
        if net_ping <= 0 or u_m2 <= 0:
            continue

        unit_price = round(u_m2 / M2_TO_PING / 10000.0, 2)
        date_str = parse_roc_date(r[7])
        fl_fallback = chinese_floor_to_str(r[9])
        tower, unit, floor = parse_building_unit(r[29], fl_fallback)
        room_cnt = r[16].strip()
        room_type = f"{room_cnt}房" if room_cnt.isdigit() else "住宅"
        price_str = f"{round(tot_ntd / 10000):,}萬"

        if p_tot_ntd > 0:
            parking_str = f"{round(p_tot_ntd / 10000)}萬"
        elif p_m2 > 0:
            parking_str = "含車位"
        else:
            parking_str = "無車位"

        incoming[matched_pid].append(
            {
                "date": date_str,
                "floor": floor,
                "unit": unit,
                "tower": tower,
                "type": room_type,
                "ping": net_ping,
                "price": price_str,
                "parking": parking_str,
                "unitPrice": unit_price,
                "official_label": r[29].strip(),
            }
        )

    with open(index_path, encoding="utf-8") as f:
        meta = json.load(f)

    total_added = 0
    all_dates: list[str] = []
    total_tx_all = 0

    for summary in meta["projects"]:
        pid = summary["id"]
        p_path = os.path.join(projects_dir, f"{pid}.json")
        with open(p_path, encoding="utf-8") as f:
            detail = json.load(f)

        existing_txs: list[dict] = detail.get("transactions", [])
        seen = {tx_signature(t) for t in existing_txs}

        added = 0
        for new_tx in incoming.get(pid, []):
            sig = tx_signature(new_tx)
            if sig not in seen:
                seen.add(sig)
                existing_txs.append(new_tx)
                added += 1

        if added > 0:
            total_added += added
            existing_txs.sort(key=lambda x: str(x.get("date", "")), reverse=True)
            detail["transactions"] = existing_txs

            prices = [float(t["unitPrice"]) for t in existing_txs if t.get("unitPrice")]
            if prices:
                detail["kpi"]["mainPrice"] = f"{sum(prices) / len(prices):.1f}"
                detail["kpi"]["range"] = f"{min(prices):.1f}~{max(prices):.1f}"
            detail["kpi"]["count"] = len(existing_txs)

            with open(p_path, "w", encoding="utf-8") as f:
                json.dump(detail, f, ensure_ascii=False, indent=2)

            print(f"[{pid}] +{added} new transactions (total {len(existing_txs)})")

        dates = sorted([t["date"] for t in existing_txs if t.get("date")])
        all_dates.extend(dates)
        total_tx_all += len(existing_txs)

        summary["kpi"] = detail["kpi"]
        summary["txCount"] = len(existing_txs)
        summary["dateSpan"] = f"{dates[0]} ～ {dates[-1]}" if dates else "尚無資料"
        summary["latestDate"] = dates[-1] if dates else "—"
        summary["sparkline"] = compute_sparkline(existing_txs)

    all_dates.sort()
    meta["totalTransactions"] = total_tx_all
    if all_dates:
        meta["dateRange"] = f"{all_dates[0]} ～ {all_dates[-1]}"
    meta["calibratedDate"] = dt.datetime.now(
        dt.timezone(dt.timedelta(hours=8))
    ).strftime("%Y/%m/%d")

    with open(index_path, "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)

    print(f"Done. Total newly added: {total_added}, grand total: {total_tx_all}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
