import json
from src.operations import SAMPLE, ROOT, analyze, workbook, draft, COUNTRIES

def build():
    cells = workbook(SAMPLE)
    report = analyze(cells)
    rates = {cells["周报"][f"B{i}"]: f"周报!D{i}" for i in range(8,14)}
    for row in report["orders"]:
        row.update(mail=draft(row), fx=rates[row["market"]], country=COUNTRIES[row["market"]])
    (ROOT / "docs/data.js").write_text("const data = " + json.dumps(report, ensure_ascii=False, indent=1), encoding="utf8")

if __name__ == "__main__":
    build()

