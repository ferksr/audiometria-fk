// Parámetros de la prueba. Todos los niveles son relativos al tope de seguridad (0 dB = tope).
export const FREQS = [125, 250, 500, 750, 1000, 2000, 3000, 4000, 6000, 8000];
export const REPS_PER_FREQ = 2; // 10 frecuencias x 2 = 20 por oído
export const MAX_AMP = 0.5; // tope de seguridad: amplitud lineal máxima (0 dB)
export const START_DB = -55; // nivel inicial de la rampa, inaudible
export const RATE_DB_S = 6; // subida constante en dB por segundo
export const DELAY_MIN_S = 0.8;
export const DELAY_MAX_S = 2.8;
export const GAP_S = 0.7; // silencio entre estímulos
export const NOISE_DB = -25; // ruido blanco fijo en el oído contrario
export const CALIBRATION_DB = -30; // tono de referencia de 1 kHz
export const PHASES = [
  { id: 1, name: 'Ambos oídos', ears: ['L', 'R'], noise: null },
  { id: 2, name: 'Solo izquierdo', ears: ['L'], noise: 'R' },
  { id: 3, name: 'Solo derecho', ears: ['R'], noise: 'L' },
];
export const EAR_NAME = { L: 'Izquierdo', R: 'Derecho' };
export const dbToGain = (db) => MAX_AMP * Math.pow(10, db / 20);
export const DB_VERSION = 1;
