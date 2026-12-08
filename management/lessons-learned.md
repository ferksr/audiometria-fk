# Lessons learned

- Una rampa exponencial de ganancia en Web Audio equivale a dB por segundo constantes: el nivel al tocar se calcula con el reloj del audio, sin leer el gain.
- Un error por lado equivocado o por tocar antes de tiempo no corta el estímulo: sigue subiendo. Decisión tomada para respetar "no es error de esa nota".
- El entorno de la sesión no puede crear repos de GitHub; el usuario los crea y se instala el app de Claude.
- Para probar en navegador sin esperar minutos: sobrescribir `AudioContext.currentTime` con un reloj acelerado (ver prueba E2E).
