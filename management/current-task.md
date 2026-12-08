# T-001 Audiometría PWA

Current step: 8/11 (revisión del resultado hecha por el propio autor, falta revisión humana)
Budget: none

## 1. Idea
App de audiometría exploratoria en 3 fases (ver README). PWA, cualquier auricular pero siempre el mismo, datos en el dispositivo.
## 2. Grill-me
Repo y publicación: público en GitHub Pages (1a). Defaults aceptados: 10 frecuencias x 2, un solo botón en fases 2 y 3, tope de seguridad y calibración, ruido fijo.
## 3. Plan
Vanilla JS, Web Audio, IndexedDB, SVG, service worker.
## 5. User decision
Aprobado ("Ok").
## 6. Execution
Completa. Repo remoto pendiente.
## 7. Walkthrough
15 pruebas unitarias OK. E2E en Chrome con reloj acelerado: 3 fases completas (40/20/20 estímulos), resultados, historial, IndexedDB, service worker sin errores de consola.
## 8. Adversarial QA
Revisión propia sobre plan y código: sin hallazgos bloqueantes. Abiertos: sesgo por latencia de reacción, tono por canal no verificado con auriculares reales.
