# Disruption Planner

I made this for the person who has to call the warehouses when a supplier goes down. It shows how long the stock might last and puts the numbers on a page you can hand over.

Run this from the project folder with Python 3.10 or newer.

```sh
python plan.py
```

The terminal has one row per product and warehouse. Open `out/report.html` for the purchase orders and daily figures. A day number starts at 1 on the scenario's start date.

The sample puts S3 offline for a week. Pass another scenario as the first argument or choose a report path with `--output`. The field notes are in [DEVLOG.md](DEVLOG.md).

The CSVs are in `data/`. The lane quote sheet lists delivery time in days from booking, maximum units and the rate per unit. Stock is the balance just before day 1.
 
The monthly review still ends with somebody working out what to do about each shortage.

