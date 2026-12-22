# 💡 Secuenciador de Luces de 4 Canales — Club Fortín Barracas

Sistema unificado para operar en vivo, simular en 3D y documentar las luces de cajones de piso del **Club Fortín Barracas** (distribución en **"U"** de **15 cajones**: `6 derecha + 4 frente + 5 izquierda` = **105 lámparas cálidas**, con la parte abierta de la "U" mirando hacia el telón).

> **Estrategia de Respaldo (*Backup*):** Este equipo se construye desde cero como unidad nueva con control continuo por perilla, conservando el secuenciador original intacto como *backup* listo para conectar en vivo.

---

## 🏗️ Arquitectura de 2 Pilares

1. **Pilar 1 — Hardware / Firmware Embebido (`firmware/`) — ✅ Implementado y Probado en Tinkercad:**
   - Controlador **Arduino Uno / Nano (`ATmega328P`)** en **C/C++11** sin bloqueos por `delay()` (100% basado en `millis()`).
   - Lógica determinística por operadores y máscaras de 4 bits (`0001`, `0010`, `0100`, `1000`).
   - Sketch modular para placa física ([`firmware/secuenciador/secuenciador.ino`](./firmware/secuenciador/secuenciador.ino) + [`firmware/secuenciador/sequencer_core.h`](./firmware/secuenciador/sequencer_core.h)) y sketch autocontenido para **Tinkercad Circuits** ([`firmware/tinkercad/secuenciador_tinkercad.ino`](./firmware/tinkercad/secuenciador_tinkercad.ino)).
   - Suite de pruebas unitarias C++ en consola sin hardware ([`firmware/scripts/test-firmware.sh`](./firmware/scripts/test-firmware.sh)).
2. **Pilar 2 — Simulador Web 3D y Consola Interactiva (Raíz SPA, `deploy_target: vercel`) — ✅ Fase 1.5 Completa:**
   - Aplicación web en **React 19 + Vite + TypeScript + Three.js (`@react-three/fiber`, `@react-three/drei`) + Tailwind CSS v4 + Framer Motion + Zod**.
   - Motor TypeScript **1:1 bit a bit** (`src/engine/sequencerBitEngine.ts`), inercia térmica rápida de filamento incandescente (`16/38 ms` en `src/engine/filamentThermal.ts`) con tono amarillo-naranja vibrante (`[1.0, 0.66, 0.14]`), puente preparado para **Web Serial USB** (`src/engine/serialBridge.ts`), maqueta procedural fiel del **Club Fortín Barracas** (cancha `11.6 m × 25.0 m`, marcación FIBA adaptada con uniones continuas en líneas rojas `9.05` y triples tangentes `5.27..5.33` de `180°`, pasillo `2.30 m` en tribuna baja izquierda, pared derecha azul con banco corrido continuo bajo el balcón, aro delantero en `+10.925, Y = 3.24`, telón en `-11.3`, mesa del operador en `-9.1` y 2 lingas de 5 florones agarradas de pared a pared `20.9 m` en `Z = -9.2, Y = 4.55` y `Z = +10.45, Y = 4.35` con toggle `Florones ON/OFF`), 15 cajones metálicos plateados brillantes (`#e4e4e7`) de `2.90 m` en "U" pegados punta con punta sobre la línea blanca con 105 lámparas elevadas (`BULB_WORLD_Y = 0.198`) + **105 tapas protectoras de acrílico transparente en perfil `Π` abiertas a los costados** + **shader GLSL en `ParquetLitFloor.tsx`** con reflejo compacto e intenso (`< 1.35 m`) por cada bombita y luz de florones aéreos a 60 FPS, cámara libre estilo Unity (`WASD` / Flechas + `Q/E` + `Shift` + giro infinito con `Pointer Lock` y *cursor wrap* + colisión estricta contra paredes y techo) + 3 presets interiores y consola HUD con monitor binario vivo (`0001`..`1111`).

---

## 📌 Pinout Oficial y Controles (Arduino Uno / Nano & Simulador 3D)

| Pin | Modo | Control / Salida | Comportamiento Exacto |
| :---: | :--- | :--- | :--- |
| **`D2..D5`** | `OUTPUT` | Canales 1 a 4 | Salidas digitales (`0001`, `0010`, `0100`, `1000`), inicializadas apagadas en `setup()` |
| **`A0`** | `INPUT` | Potenciómetro `10 kΩ` | **Izq (`GND`) → Centro (`A0`) → Der (`5V`)**. **Zona Freeze** en `ADC < 50` (primer ~5%, fija el canal actual). **Zona Activa** (`50..1023`): regulación continua de `1500 ms` a `80 ms` girando en sentido horario |
| **`D6`** | `INPUT_PULLUP` | Llave **Blackout** (atajo `B`) | Cerrada a `GND` (`LOW`) fuerza **`0000`** manteniendo la térmica de 220V arriba |
| **`D7`** | `INPUT_PULLUP` | Pulsador **Full On** (atajo `F`) | Pulsado a `GND` (`LOW`) enciende **`1111`** **pisando al Blackout** *(sujeto a `ENABLE_FULL_ON`)* |
| **`D8`** | `INPUT_PULLUP` | Pulsador **Patrón** (atajo `P`) | Antirrebote `35 ms`. Cicla 3 patrones de 25%: **1. Giro Normal (`->`)**, **2. Giro Invertido (`<-`)**, **3. Rebote (`<->`, 6 pasos)** |

### 🎮 Controles de Cámara 3D (Estilo Unity Scene View)

| Entrada | Acción |
| :--- | :--- |
| **`W / S` o `↑ / ↓`** | Avanzar / retroceder en dirección de la cámara |
| **`A / D` o `← / →`** | Desplazamiento lateral (*strafe*) |
| **`E / Q`** | Subir / bajar verticalmente |
| **`Shift`** | Acelerar vuelo (*sprint* `17.5 m/s`) |
| **Arrastrar Mouse (Izq/Der)** | Rotar vista libremente en primera persona sobre el canvas |
| **Rueda del Mouse** | Zoom suave (*dolly*) a lo largo del eje de visión |

---

## 🧰 1. Prerrequisitos

- **Simulador Web 3D:** **Node.js `>= 20`** y **`pnpm`** (`>= 9`).
- **Tests C++ Locales sin Hardware:** `g++` con soporte C++11 (`bash firmware/scripts/test-firmware.sh`).
- **Compilación y Carga Física en Placa:** **Arduino IDE 2.x** o **`arduino-cli`** (`>= 1.0`) con core `arduino:avr` y placa **Arduino Uno** o **Nano** (`ATmega328P`).

---

## ⚙️ 2. Configuración de Variables de Entorno

Copiá la plantilla de ejemplo si necesitás personalizar variables locales:

```bash
cp .env.example .env
```

Variables documentadas en `.env.example`:

| Variable | Valor por Defecto | Uso |
| :--- | :--- | :--- |
| `VITE_APP_TITLE` | `"Club Fortín Barracas — Simulador 3D & Secuenciador"` | Título mostrado en el encabezado de la app web |
| `VITE_ENABLE_BLOOM` | `"true"` | Activa o desactiva el efecto `Bloom` cálido en WebGL (`"true"` \| `"false"`) |
| `ARDUINO_FQBN` | `arduino:avr:uno` | Placa objetivo para `arduino-cli` (`uno` o `nano`) |
| `SERIAL_PORT` | `/dev/ttyUSB0` | Puerto USB local para carga física de firmware |
| `SERIAL_BAUD` | `9600` | Velocidad del monitor serie |

---

## 📦 3. Instalación de Dependencias y Desarrollo Local

```bash
pnpm install
pnpm run dev
```

Abrí **`http://localhost:5173`** en tu navegador.

### Scripts de Verificación y Testing

```bash
# Tests unitarios y de componentes (Vitest)
pnpm test

# Chequeo estricto de tipos TypeScript
npx tsc --noEmit

# Compilación de producción (Vite)
pnpm run build

# Tests End-to-End en navegador real (Playwright)
pnpm run test:e2e

# Suite C++11 del firmware embebido y compatibilidad Tinkercad
bash firmware/scripts/test-firmware.sh
```

---

## 🚀 Despliegue en Producción

El Simulador Web 3D tiene `deploy_target: vercel` (SPA 100% estática y stateless sin base de datos ni cookies/analytics, con reescritura SPA configurada en [`vercel.json`](./vercel.json)).

1. Importar el repositorio en **Vercel** (rama `main` para producción).
2. Configurar los parámetros de build:
   - **Framework Preset:** `Vite`
   - **Install Command:** `pnpm install`
   - **Build Command:** `pnpm run build`
   - **Output Directory:** `dist`
3. Cargar en **Project Settings → Environment Variables** las variables `VITE_*` definidas en [`.env.example`](./.env.example):
   - `VITE_APP_TITLE`
   - `VITE_ENABLE_BLOOM`
4. **Firmware Embebido:** Se compila y graba por separado en la memoria Flash del ATmega328P vía USB (`arduino-cli upload` o Arduino IDE).

### ⚡ Checklist de Seguridad Eléctrica Antes de Conectar a 220V (Club Fortín Barracas)
1. **Aislación 5V / 220V:** Verificar fuente de 5V DC aislada y optoacoplamiento íntegro (SSR con cruce por cero o `MOC3021`/`MOC3041` + `BT136`/`BT138`) antes de enchufar las 2 tiras de canales de la pista.
2. **Verificación de Térmica y Modo *Full On*:** En secuencia normal de 1 canal solo está encendido el **25%** de las lámparas incandescentes. **No utilizar *Full On* (`1111`, 4x consumo + corriente de irrupción en frío)** en vivo hasta medir el consumo por canal con pinza amperométrica y contrastarlo contra el calibre de la térmica del tablero y la corriente nominal + disipación de los SSR/Triacs.
3. **Backup en Pista:** Mantener el secuenciador original desconectado pero disponible al lado del tablero con la misma ficha para cambio rápido ante cualquier contingencia.
