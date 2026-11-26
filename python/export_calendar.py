"""Regenerate the bounded XNYS session table used by the web application."""
import json
from pathlib import Path
import exchange_calendars as xcals

calendar = xcals.get_calendar("XNYS", start="2025-01-01", end="2028-12-31")
rows = []
for label, row in calendar.schedule.iterrows():
    rows.append({
        "date": label.strftime("%Y-%m-%d"),
        "open": row["open"].isoformat().replace("+00:00", "Z"),
        "close": row["close"].isoformat().replace("+00:00", "Z"),
    })
# Cross-check published NYSE 2026-2028 holiday and early-close exceptions.
by_date = {row["date"]: row for row in rows}
for day in ["2026-07-03", "2026-11-26", "2027-06-18", "2027-12-24", "2028-06-19"]:
    assert day not in by_date, day
for day in ["2026-11-27", "2026-12-24", "2027-11-26", "2028-07-03", "2028-11-24"]:
    assert by_date[day]["close"][11:16] in ["17:00", "18:00"], day
assert "2027-12-31" in by_date  # Saturday New Year's Day is not observed on Friday.
target = Path(__file__).resolve().parents[1] / "lib/index-forecast/us-sessions.json"
target.parent.mkdir(parents=True, exist_ok=True)
target.write_text(json.dumps({
    "calendar": "XNYS", "package": "exchange_calendars " + xcals.__version__,
    "verifiedAgainst": "https://www.nyse.com/trade/hours-calendars",
    "coverageStart": "2025-01-01", "coverageEnd": "2028-12-31", "sessions": rows,
}, separators=(",", ":")), encoding="utf8")
print(f"Exported {len(rows)} XNYS sessions.")
