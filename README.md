# NFL Data Master 2026

Web estática con el power ranking NFL 2026 de un modelo propio: ranking semanal, jornada (modelo frente a mercado), clasificación y proyección de playoffs, revisión de predicciones congeladas, comparador, fichas de equipo y noticias verificadas.

**Web:** https://thorito27.github.io/NFLDataMaster/

## Estructura
- `index.html`, `assets/` — la web (sin dependencias externas: Chart.js y PapaParse van en `assets/vendor/`).
- `data/*.csv` — datos que genera el modelo en cada actualización (martes, jueves, viernes y sábado).
- `data/meta.json` — jornada, fecha de actualización y puntos pendientes de confirmar.
- `data/playoffs.csv`, `data/decisivos*.csv` — simulación del cuadro completo y efecto de cada partido pendiente.
- `assets/simulador.js`, `data/temporada.csv` — simulador interactivo: seeds con los desempates de la NFL y cuadro según los resultados que elija el usuario.
- `data/rankings/` — ranking publicado en cada jornada; la columna «Mov.» compara con el anterior.
- `data/predicciones/` — predicciones congeladas antes del primer partido de cada jornada. No se reescriben.

## Fuentes
nflverse (resultados, play-by-play, lesiones, rosters, depth charts, snap counts) y líneas de mercado. Las noticias manuales citan su fuente en cada entrada; lo no confirmado se marca como «Pendiente».

Proyecto personal no oficial, sin relación con la NFL ni con sus equipos.
