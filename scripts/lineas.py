"""Guarda una foto diaria de las líneas de los próximos partidos en data/lineas.csv (fuente: nflverse).
Solo añade filas: nunca modifica las anteriores. Lo ejecuta GitHub Actions una vez al día."""
import csv, datetime as dt, io, os, urllib.request
URL = "https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv"
DST = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "lineas.csv")
COL = ["fecha_utc", "temporada", "semana", "partido", "linea_local", "total", "ml_local", "ml_visitante"]
now = dt.datetime.now(dt.timezone.utc); hoy = now.date()
rows = csv.DictReader(io.StringIO(urllib.request.urlopen(URL, timeout=60).read().decode("utf-8")))
prox = [r for r in rows if r["gameday"] and r["home_score"] in ("", "NA") and r["spread_line"] not in ("", "NA")
        and hoy <= dt.date.fromisoformat(r["gameday"]) <= hoy + dt.timedelta(days=14)]
ya = set()
if os.path.exists(DST):
    with open(DST, encoding="utf-8") as f: ya = {(r["fecha_utc"][:10], r["semana"], r["partido"]) for r in csv.DictReader(f)}
nuevas = []
for r in prox:
    p = f'{r["away_team"]}@{r["home_team"]}'
    if (hoy.isoformat(), r["week"], p) not in ya:
        nuevas.append([now.strftime("%Y-%m-%dT%H:%MZ"), r["season"], r["week"], p, r["spread_line"], r["total_line"], r["home_moneyline"], r["away_moneyline"]])
vacio = not os.path.exists(DST)
if nuevas:
    with open(DST, "a", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        if vacio: w.writerow(COL)
        w.writerows(nuevas)
print(len(nuevas), "líneas nuevas de", len(prox), "partidos")
