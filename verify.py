"""Run with Python 3.10+ from the project root. No third-party dependencies."""
from src.operations import SAMPLE, LATE, MISSING, analyze, draft, rank, totals, workbook


def verify():
    cells = workbook(SAMPLE)
    report = analyze(cells)
    rows = report["orders"]
    base = totals(rows)
    assert (base["orders"], base["usd_cents"]) == (120, 5836004)
    assert (base["overdue"], base["missing"]) == (10, 5)
    assert (base["delivered"], base["on_time"]) == (57, 48)
    assert len(report["duplicates"]) == 3
    assert report["orphans"] == ["SO-2599"]
    sets = []
    for priority, amount, days in [("days", 199251, 19), ("amount", 536932, 9)]:
        selected = rank(rows, priority)
        assert len(selected) == 5 and all(row["status"] == LATE for row in selected)
        assert sum(row["cents"] for row in selected) == amount
        assert sum(row["days"] for row in selected) == days
        sets.append({row["ref"] for row in selected})
        print(priority, [row["ref"] for row in selected], f"USD {amount/100:,.2f}")
    assert sets[0] & sets[1] == {"SO-2624"}
    assert "Operations team" in draft(next(r for r in rows if r["status"] == MISSING))
    assert "Logistics team" in draft(rank(rows)[0])
    assert cells["物流"]["B7"] == "SO-2601"
    cells["物流"]["D7"] = "2026-12-26"
    updated = analyze(cells)["orders"]
    assert totals(updated)["overdue"] == 9 and totals(updated)["delivered"] == 58
    assert totals(updated)["usd_cents"] == base["usd_cents"]
    assert "SO-2601" not in {r["ref"] for r in rank(updated)}
    print("PASS | 120 orders | USD 58,360.04 | 10 overdue -> 9 after simulated receipt")


if __name__ == "__main__":
    verify()
