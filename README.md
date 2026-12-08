# Audiometría exploratoria

PWA para hacer una prueba auditiva exploratoria y comparar tus mediciones en el tiempo. No es una prueba clínica.

- Podés hacer la sesión completa o una sola fase.
- Tres fases: ambos oídos (20 estímulos por oído, al azar), solo oído izquierdo con ruido blanco en el derecho, y al revés.
- Cada estímulo espera un delay al azar (0,8 a 2,8 s) y sube a ritmo constante (6 dB/s) hasta que lo detectás.
- Los errores (tocar antes del sonido o el lado equivocado) se cuentan en general y se muestran al final. Con el lado equivocado se descarta ese estímulo y se pasa al siguiente.
- Los niveles son relativos al tope de seguridad del auricular y volumen que uses (0 dB = tope). Sirven para comparar entre mediciones con el mismo equipo y el mismo volumen, no son dB HL.
- Los datos quedan en IndexedDB, solo en el dispositivo. Hay respaldo en JSON desde Historial.

## Usar

Sin build ni dependencias. Se publica tal cual en GitHub Pages.

```
npm run serve   # http://localhost:8080
npm test        # pruebas unitarias (Node)
```

## Estructura

- `js/config.js` parámetros de la prueba.
- `js/session.js` lógica de una fase (sin audio ni DOM, testeable).
- `js/audio.js` Web Audio: tono por canal con merger, ruido blanco, rampa exponencial.
- `js/stats.js`, `js/store.js`, `js/chart.js`, `js/app.js` promedios, IndexedDB, gráficos SVG y pantallas.
- `management/` roadmap, changelog, lecciones y tarea actual (flujo dev-workflow-fk).
