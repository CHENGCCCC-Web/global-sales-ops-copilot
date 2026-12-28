"""Small, deterministic fulfillment model. One order and at most one shipment per ID."""
from collections import Counter
from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
import posixpath
import xml.etree.ElementTree as ET
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
SAMPLE = ROOT / "data/orders.xlsx"
LATE, MISSING = "逾期未签收", "缺物流记录"
ON_TIME, SIGNED_LATE, MOVING = "准时签收", "逾期签收", "运输中"
COUNTRIES = {"印度": "India", "泰国": "Thailand", "新加坡": "Singapore",
             "马来西亚": "Malaysia", "印度尼西亚": "Indonesia", "菲律宾": "the Philippines"}


def workbook(path):
    """Read this template's literal values only. Never execute Excel formulas or macros."""
    ns = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
    rel = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"
    result = {}
    with ZipFile(path) as z:
        xml = lambda p: ET.fromstring(z.read(p))
        strings = []
        if "xl/sharedStrings.xml" in z.namelist():
            strings = ["".join(t.text or "" for t in s.iter(ns+"t"))
                       for s in xml("xl/sharedStrings.xml")]
        refs = {r.get("Id"): r.get("Target") for r in xml("xl/_rels/workbook.xml.rels")}
        book = xml("xl/workbook.xml")
        props = book.find(ns+"workbookPr")
        if props is not None and props.get("date1904") in ("1", "true"):
            raise ValueError("请使用 1900 日期系统")
        for sheet in book.iter(ns+"sheet"):
            name = sheet.get("name")
            if name not in ("订单核对", "周报", "物流"):
                continue
            target = posixpath.normpath(posixpath.join("xl", refs[sheet.get(rel)])).lstrip("/")
            cells = result[name] = {}
            for c in xml(target).iter(ns+"c"):
                addr = c.get("r")
                if c.find(ns+"f") is not None:
                    col = addr.rstrip("0123456789")
                    if ((name == "订单核对" and col in list("BCDEFGH")) or
                        (name == "物流" and col in list("BCD")) or
                        (name == "周报" and (addr in {"C5", "E5"} or
                         (col in list("BCD") and 8 <= int(addr[len(col):]) <= 13)))):
                        raise ValueError(f"请将 {name}!{addr} 改为直接输入的值")
                    continue
                val = c.findtext(ns+"v", "")
                if c.get("t") == "inlineStr":
                    val = "".join(t.text or "" for t in c.iter(ns+"t"))
                elif c.get("t") == "s":
                    val = strings[int(val)]
                if val and val.strip():
                    cells[addr] = val.strip()
    return result


def day(value):
    if "-" in value:
        return date.fromisoformat(value[:10])
    return date(1899, 12, 30) + timedelta(days=int(Decimal(value)))


def entries(tab, columns, stop):
    for i in range(7, stop + 1):
        row = [tab.get(c+str(i), "") for c in columns]
        if any(row):
            if not row[0]:
                raise ValueError(f"第 {i} 行缺订单号")
            yield i, row
    for addr in tab:
        col = addr.rstrip("0123456789")
        if col in list(columns) and int(addr[len(col):]) > stop:
            raise ValueError(f"{addr} 超出本示例表格的核对范围")


def analyze(data):
    summary = data["周报"]
    start, end = day(summary["C5"]), day(summary["E5"])
    rates = {}
    for i in range(8, 14):
        market = summary[f"B{i}"]
        rate = Decimal(summary.get(f"D{i}", "0"))
        if not rate.is_finite() or rate <= 0 or market in rates:
            raise ValueError(f"请检查市场和模拟汇率 D{i}")
        rates[market] = (summary[f"C{i}"], rate)
    tracking, numbers = {}, set()
    for i, (ref, number, signed) in entries(data["物流"], "BCD", 122):
        if ref in tracking or not number or number in numbers:
            raise ValueError(f"请检查物流第 {i} 行，运单重复或缺失")
        tracking[ref] = (number, day(signed) if signed else None, i)
        numbers.add(number)
    seen, duplicates, orders = {}, [], []
    for i, row in entries(data["订单核对"], "BCDEFGH", 129):
        ref, ordered, market, item, qty, unit, promised = row
        if ref in seen:
            if seen[ref] != row:
                raise ValueError(f"{ref} 同号订单内容冲突，请人工核对")
            duplicates.append(ref)
            continue
        seen[ref] = row
        order_date, due = day(ordered), day(promised)
        qty, unit = Decimal(qty), Decimal(unit)
        if (not start <= order_date <= end or due < order_date or
                qty <= 0 or qty != int(qty) or unit < 0 or not item):
            raise ValueError(f"{ref} 订单日期、件数、品类或金额无效")
        currency, rate = rates[market]
        local = unit * qty
        cents = int((100 * local / rate).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
        number, signed, log_row = tracking.get(ref, ("", None, None))
        days = max(0, ((signed or end) - due).days) if number else None
        if not number:
            status = MISSING
        elif signed:
            if not order_date <= signed <= end:
                raise ValueError(f"{ref} 签收日不在订单日和截止日之间")
            status = SIGNED_LATE if days else ON_TIME
        else:
            status = LATE if days else MOVING
        orders.append(dict(ref=ref, market=market, item=item, qty=int(qty), unit=str(unit),
                           currency=currency, local=str(local), rate=str(rate), cents=cents,
                           ordered=str(order_date), due=str(due), tracking=number, days=days,
                           signed=str(signed) if signed else "", status=status,
                           source=f"订单核对!B{i}:P{i}",
                           shipment=f"物流!B{log_row}:D{log_row}" if number else "未匹配"))
    if not orders:
        raise ValueError("没有可用订单")
    return dict(start=str(start), end=str(end), orders=orders, duplicates=duplicates,
                orphans=sorted(set(tracking) - set(seen)))


def totals(rows):
    counts = Counter(r["status"] for r in rows)
    signed = counts[ON_TIME] + counts[SIGNED_LATE]
    return dict(orders=len(rows), usd_cents=sum(r["cents"] for r in rows),
                overdue=counts[LATE], missing=counts[MISSING], delivered=signed,
                on_time=counts[ON_TIME], in_transit=counts[MOVING],
                punctual_pct=round(100*counts[ON_TIME]/signed, 1) if signed else None)


def rank(rows, priority="days", limit=5):
    if priority not in ("days", "amount") or not 1 <= limit <= 20:
        raise ValueError("排序方式须为 days 或 amount，数量须在 1 到 20 之间")
    def key(r):
        a, b = (-r["days"], -r["cents"])
        return (a, b, r["ref"]) if priority == "days" else (b, a, r["ref"])
    return sorted((r for r in rows if r["status"] == LATE), key=key)[:limit]


def draft(row):
    """Template only. No external requests and no send path."""
    ref, due, track = row["ref"], row["due"], row["tracking"]
    if row["status"] == MISSING:
        return (f"Subject: Tracking details needed | {ref}\n\nHi Operations team,\n\n"
                f"I couldn't match order {ref} to a shipment record. Could you confirm "
                "whether it has shipped and share the carrier and tracking number if available?"
                "\n\nThank you.")
    if row["status"] != LATE:
        return ""
    return (f"Subject: Delivery status request | {track}\n\nHi Logistics team,\n\n"
            f"The promised delivery date for {ref} was {due}. Our records do not yet show "
            f"delivery for tracking number {track}. Could you check the latest scan and "
            "share an updated delivery estimate? If delivered, please send proof of delivery."
            "\n\nThank you.")
