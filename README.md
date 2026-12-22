# 💡 Secuenciador de Luces de 4 Canales — Club Fortín Barracas

Sistema unificado para operar en vivo, simular y documentar las luces de cajones de piso del **Club Fortín Barracas** (distribución en **"U"** de **15 cajones**: `6 derecha + 4 frente + 5 izquierda` = **105 lámparas cálidas**, con la parte abierta de la "U" mirando hacia el telón).

> **Estrategia de Respaldo (*Backup*):** Este equipo se construye desde cero como unidad nueva con control continuo por perilla, conservando el secuenciador original intacto como *backup* listo para conectar en vivo.

---

## 🏗️ Arquitectura de 2 Pilares

1. **Pilar 1 — Hardware / Firmware Embebido (`firmware/`) — ✅ Implementado y Probado en Tinkercad:**
   - Controlador **Arduino Uno / Nano (`ATmega328P`)** en **C/C++11** sin bloqueos por `delay()` (100% basado en `millis()`).
   - Lógica determinística por operadores y máscaras de 4 bits (`0001`, `0010`, `0100`, `1000`).
   - Sketch modular para placa física ([`firmware/secuenciador/secuenciador.ino`](./firmware/secuenciador/secuenciador.ino) + [`firmware/secuenciador/sequencer_core.h`](./firmware/secuenciador/sequencer_core.h)) y sketch autocontenido para **Tinkercad Circuits** ([`firmware/tinkercad/secuenciador_tinkercad.ino`](./firmware/tinkercad/secuenciador_tinkercad.ino)).
   - Suite de pruebas unitarias C++ en consola sin hardware ([`firmware/scripts/test-firmware.sh`](./firmware/scripts/test-firmware.sh)).
2. **Pilar 2 — Simulador Web 3D y Manual Interactivo (Raíz SPA, `deploy_target: vercel`) — 🚧 Próximo en Épica 2 (`FAC-338`):**
   - Aplicación web interactiva en **React 19 + Vite + TypeScript + Three.js (`@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`) + Tailwind CSS v4 + Framer Motion** con paridad 1:1 bit a bit respecto al firmware y réplica 3D del galpón del **Club Fortín Barracas**.

---

## 📌 Pinout Oficial y Controles (Arduino Uno / Nano)

| Pin | Modo | Control / Salida | Comportamiento Exacto |
| :---: | :--- | :--- | :--- |
| **`D2..D5`** | `OUTPUT` | Canales 1 a 4 | Salidas digitales (`0001`, `0010`, `0100`, `1000`), inicializadas apagadas en `setup()` |
| **`A0`** | `INPUT` | Potenciómetro `10 kΩ` | **Izq (`GND`) → Centro (`A0`) → Der (`5V`)**. **Zona Freeze** en `ADC < 50` (primer ~5%, fija el canal actual). **Zona Activa** (`50..1023`): regulación continua de `1500 ms` a `80 ms` girando en sentido horario |
| **`D6`** | `INPUT_PULLUP` | Llave **Blackout** (con retención) | Cerrada a `GND` (`LOW`) fuerza **`0000`** manteniendo la térmica de 220V arriba |
| **`D7`** | `INPUT_PULLUP` | Pulsador **Full On** (momentáneo) | Pulsado a `GND` (`LOW`) enciende **`1111`** **pisando al Blackout** *(sujeto a `ENABLE_FULL_ON`)* |
| **`D8`** | `INPUT_PULLUP` | Pulsador **Patrón** (antirrebote `35 ms`) | Cicla 3 patrones de 25% de carga: **1. Giro Normal (`->`)**, **2. Giro Invertido (`<-`)**, **3. Rebote (`<->`, 6 pasos)** |

---

## 📂 Archivos del Firmware

- [`firmware/tinkercad/secuenciador_tinkercad.ino`](./firmware/tinkercad/secuenciador_tinkercad.ino): Sketch autocontenido listo para copiar y pegar en **Tinkercad Circuits**.
- [`firmware/tinkercad/GUIA_ARMADO_TINKERCAD.md`](./firmware/tinkercad/GUIA_ARMADO_TINKERCAD.md): Guía paso a paso de armado, polaridad de LEDs, pulsadores, *Slideswitch* y operación en Tinkercad.
- [`firmware/secuenciador/sequencer_core.h`](./firmware/secuenciador/sequencer_core.h): Motor puro C++11 sin dependencias de hardware, compartido con la suite de tests.
- [`firmware/secuenciador/secuenciador.ino`](./firmware/secuenciador/secuenciador.ino): Sketch modular para compilación/carga física en Arduino Uno o Nano.
- [`firmware/scripts/test-firmware.sh`](./firmware/scripts/test-firmware.sh): Validación automática con `g++ -std=c++11` y chequeos de compatibilidad Tinkercad.

---

## 🧰 1. Prerrequisitos

- **Simulación en Navegador (Etapa 1):** Cuenta en **[Tinkercad Circuits](https://www.tinkercad.com/)**.
- **Tests C++ Locales sin Hardware:** `g++` con soporte C++11 (`bash firmware/scripts/test-firmware.sh`).
- **Compilación y Carga Física en Placa:** **Arduino IDE 2.x** o **`arduino-cli`** (`>= 1.0`) con core `arduino:avr` y placa **Arduino Uno** o **Nano** (`ATmega328P`).

---

## ⚙️ 2. Configuración de Variables de Entorno

Para compilación/carga física por consola con `arduino-cli`, copiá la plantilla de ejemplo:

```bash
cp .env.example .env
```

Variables documentadas en `.env.example`:
- `ARDUINO_FQBN`: Placa objetivo (`arduino:avr:uno` o `arduino:avr:nano`).
- `SERIAL_PORT`: Puerto USB local donde aparece el Arduino (`/dev/ttyUSB0`, `/dev/ttyACM0` o `COM3`).
- `SERIAL_BAUD`: Velocidad del Monitor Serie para diagnóstico (`9600`).

---

## 🧪 3. Verificación Local y Simulación

### A. Tests Unitarios del Firmware C++ (Sin Hardware)
```bash
bash firmware/scripts/test-firmware.sh
```

### B. Simulación en Tinkercad Circuits
Seguí la guía completa en [`firmware/tinkercad/GUIA_ARMADO_TINKERCAD.md`](./firmware/tinkercad/GUIA_ARMADO_TINKERCAD.md) y pegá el contenido de [`firmware/tinkercad/secuenciador_tinkercad.ino`](./firmware/tinkercad/secuenciador_tinkercad.ino) en la pestaña **Código → Texto**.

### C. Compilación y Carga Física en Arduino (`arduino-cli`)
```bash
source .env
arduino-cli compile --fqbn "$ARDUINO_FQBN" ./firmware/secuenciador
arduino-cli upload -p "$SERIAL_PORT" --fqbn "$ARDUINO_FQBN" ./firmware/secuenciador
```

---

## 🚀 Despliegue en Producción (`vercel` para Web 3D / Flash USB para Firmware)

- **Firmware Embebido:** Se graba directamente en la memoria Flash del ATmega328P vía USB (`arduino-cli upload` o Arduino IDE).
- **Simulador Web 3D (Épica 2 `FAC-338`):** Destino **`vercel`** (SPA estática con `vite build`, `vercel.json` rewrite y cero backend/DB).

### ⚡ Checklist de Seguridad Eléctrica Antes de Conectar a 220V (Club Fortín Barracas)
1. **Aislación 5V / 220V:** Verificar fuente de 5V DC aislada y optoacoplamiento íntegro (SSR con cruce por cero o `MOC3021`/`MOC3041` + `BT136`/`BT138`) antes de enchufar las 2 tiras de canales de la pista.
2. **Verificación de Térmica y Modo *Full On*:** En secuencia normal de 1 canal solo está encendido el **25%** de las lámparas incandescentes. **No utilizar *Full On* (`1111`, 4x consumo + corriente de irrupción en frío)** en vivo hasta medir el consumo por canal con pinza amperométrica y contrastarlo contra el calibre de la térmica del tablero y la corriente nominal + disipación de los SSR/Triacs.
3. **Backup en Pista:** Mantener el secuenciador original desconectado pero disponible al lado del tablero con la misma ficha para cambio rápido ante cualquier contingencia.
