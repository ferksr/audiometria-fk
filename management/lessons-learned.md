# Lessons learned

- Una rampa exponencial de ganancia en Web Audio equivale a dB por segundo constantes: el nivel al tocar se calcula con el reloj del audio, sin leer el gain.
- Lado equivocado: error general y se pasa al siguiente estímulo (el usuario lo pidió tras probar). Tocar antes del sonido solo suma error y el estímulo sigue.
- Subir el ritmo de la rampa suma sesgo: el tiempo de reacción (0,25 a 0,5 s) se traduce en 1,5 a 3 dB a 6 dB/s, contra 1 a 2 dB a 4 dB/s. Las mediciones viejas (4 dB/s) no son exactamente comparables con las nuevas; por eso se guarda `cfg`.
- El entorno de la sesión no puede crear repos de GitHub; el usuario los crea y se instala el app de Claude.
- Para probar en navegador sin esperar minutos: sobrescribir `AudioContext.currentTime` con un reloj acelerado (ver prueba E2E).
