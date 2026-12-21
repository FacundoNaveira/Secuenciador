# Guía de Armado y Simulación en Tinkercad Circuits (Club Fortín Barracas)

Esta guía permite armar y probar en **Tinkercad Circuits** el secuenciador de 4 canales usando el archivo único autocontenido [`secuenciador_tinkercad.ino`](./secuenciador_tinkercad.ino), antes de pasar al montaje en 220V AC con SSR/Triacs.

---

## 1. Lista de Componentes en Tinkercad

| Cant. | Componente en Tinkercad | Función en el Circuito |
| :---: | :--- | :--- |
| 1 | **Arduino Uno R3** | Controlador lógico (5V, pinout idéntico al Nano) |
| 4 | **LED (Amarillo / Naranja / Blanco cálido)** | Representan los **Canales 1 a 4** (en el club son 15 cajones × 7 lámparas = 105 lámparas cálidas en "U") |
| 4 | **Resistencia `220 Ω`** | Limitación de corriente para cada LED en `D2..D5` |
| 1 | **Potenciómetro (`10 kΩ`)** | Regulación continua de velocidad (`1500 ms` a `80 ms`) y zona **Freeze** (`< 5%`) |
| 1 | **Interruptor deslizante (*Slideswitch*)** | Llave **Blackout** (mantiene `0000` apagado con térmica arriba) |
| 2 | **Pulsador (*Pushbutton*)** | 1 para **Full On** (`1111` momentáneo) y 1 para **Patrón** (cicla 3 modos de 25%) |
| 1 | **Placa de pruebas (*Breadboard*) + cables** | Interconexión de `5V`, `GND` y señales |

---

## 2. Tabla de Conexiones Pin por Pin

| Pin Arduino | Modo | Componente | Conexión Exacta |
| :---: | :--- | :--- | :--- |
| **`D2`** | `OUTPUT` | LED Canal 1 (`0001`) | `D2` → Resistencia `220 Ω` → Ánodo (`+`) LED 1 → Cátodo (`-`) a `GND` |
| **`D3`** | `OUTPUT` | LED Canal 2 (`0010`) | `D3` → Resistencia `220 Ω` → Ánodo (`+`) LED 2 → Cátodo (`-`) a `GND` |
| **`D4`** | `OUTPUT` | LED Canal 3 (`0100`) | `D4` → Resistencia `220 Ω` → Ánodo (`+`) LED 3 → Cátodo (`-`) a `GND` |
| **`D5`** | `OUTPUT` | LED Canal 4 (`1000`) | `D5` → Resistencia `220 Ω` → Ánodo (`+`) LED 4 → Cátodo (`-`) a `GND` |
| **`A0`** | `INPUT` | Potenciómetro `10 kΩ` | Terminal 1 a `5V`, Terminal central (*Wiper*) a `A0`, Terminal 2 a `GND` |
| **`D6`** | `INPUT_PULLUP` | Slideswitch **Blackout** | Terminal común a `D6`, uno de los extremos a `GND` (el otro extremo queda libre) |
| **`D7`** | `INPUT_PULLUP` | Pushbutton **Full On** | Un lado a `D7`, lado opuesto a `GND` |
| **`D8`** | `INPUT_PULLUP` | Pushbutton **Patrón** | Un lado a `D8`, lado opuesto a `GND` |

### 💡 ¿Por qué `D6`, `D7` y `D8` no llevan resistencias externas?
El firmware configura `D6`, `D7` y `D8` con **`INPUT_PULLUP`**. El ATmega328P activa una resistencia interna hacia `5V`:
- Cuando el botón/llave está **abierto** (sin tocar `GND`), el pin lee **`HIGH`** (inactivo).
- Cuando el botón/llave **cierra a `GND`**, el pin lee **`LOW`** (activo).

---

## 3. Cómo Cargar el Código en Tinkercad

1. Abrí **Tinkercad** → **Circuits** → **Crear nuevo circuito**.
2. Armá los componentes según la tabla de la Sección 2.
3. Hacé clic en **Código** (arriba a la derecha) y cambiá el modo de **Bloques** a **Texto**.
4. Borrá el código de ejemplo y pegá completo el contenido de [`firmware/tinkercad/secuenciador_tinkercad.ino`](./secuenciador_tinkercad.ino).
5. Abrí el **Monitor en serie** (abajo del editor de código, `9600` baudios) para ver la telemetría en vivo (`MASK:0001 PAT:0 INT:1500 FRZ:0`).
6. Presioná **Iniciar simulación**.

---

## 4. Casos de Prueba Interactivos en Tinkercad

1. **Zona Freeze (`A0 < 50`, primer ~5%):**
   - Llevá el potenciómetro totalmente hacia el extremo de `GND`.
   - Verificá en el Monitor Serie `FRZ:1` y que el LED actual queda **encendido fijo** sin avanzar.
2. **Regulación de Velocidad (`1500 ms` ↔ `80 ms`):**
   - Subí apenas el potenciómetro pasando el 5% (`FRZ:0`, `INT:1500` aprox.): avanza lento.
   - Llevá el potenciómetro al extremo de `5V` (`INT:80`): avanza rápido a máxima velocidad.
3. **Ciclo de 3 Patrones (`D8`):**
   - Presioná el pulsador de `D8`:
     - `PAT:0` → **Giro Normal** (`0001 -> 0010 -> 0100 -> 1000`)
     - `PAT:1` → **Giro Invertido** (`1000 -> 0100 -> 0010 -> 0001`)
     - `PAT:2` → **Rebote** (`0001 -> 0010 -> 0100 -> 1000 -> 0100 -> 0010`)
4. **Prioridad `Full On > Blackout > Secuencia` (`D6` y `D7`):**
   - Deslizá la llave de `D6` hacia `GND`: todos los LEDs pasan a **`0000`** (`MASK:0000`).
   - Con el Blackout aún activo, mantené presionado el pulsador `D7`: los 4 LEDs encienden al mismo tiempo (**`1111`**, `MASK:1111`).
   - Soltá `D7`: los 4 LEDs vuelven inmediatamente a **`0000`**.

> [!WARNING]
> **Seguridad Eléctrica en 220V AC Real:** En el montaje real del club, **Full On (`1111`)** cuadruplica el consumo eléctrico respecto al funcionamiento normal de 1 canal (25%). Antes de habilitar `ENABLE_FULL_ON = true` en el tablero real, medí el consumo con pinza amperométrica y verificá la capacidad de la térmica y los SSR/Triacs.
