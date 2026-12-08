# Changelog

## [Unreleased]
- Lado equivocado: cuenta como error general, descarta el estímulo y pasa al siguiente.
- Más rápida: subida de 6 dB/s (antes 4), inicio en -55 dB, delay de 0,8 a 2,8 s y silencio de 0,7 s entre estímulos.
- Se puede hacer la sesión completa o una sola fase; resultados, historial y promedios aceptan sesiones parciales; tendencia por fase.
- Cada medición guarda los parámetros de subida (`cfg`).
- Borrar una fase suelta desde Historial (resta sus errores; si era la última, borra la medición).
- Borrar la medición desde Resultados (con segundo toque de confirmación), además del historial.
- PWA inicial: calibración de volumen, 3 fases con delay al azar y rampa constante, errores generales ocultos hasta el final.
- Resultados por oído con promedio histórico (siempre, 30 días, 90 días, 1 año), tendencia mensual animada, respaldo JSON.
- Datos en IndexedDB, uso offline con service worker.
