# audiometria-fk

Flujo: skill `dev-workflow-fk`. Archivos de gestión en `/management/`. Commit y push solo con "pumbi".

Específico del proyecto:
- Sin framework ni build; JS vanilla con módulos ES. No agregar dependencias.
- Textos en español rioplatense, sin guion largo. UI minimalista: blanco, gris y acentos pastel (cian, carmesí, azul, violeta).
- Niveles siempre relativos (0 dB = tope de seguridad). Nunca llamarlos dB HL.
- Los errores generales no se muestran hasta Resultados.
- Datos solo en el dispositivo (IndexedDB). No agregar servidores ni analítica.
- `sw.js`: red primero con copia offline. Al agregar un archivo, sumarlo a ASSETS y subir la versión de CACHE.
