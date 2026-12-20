# 💡 Secuenciador de Luces de 4 Canales — Club Barracas

Secuenciador electrónico de 4 canales en **C/C++ para Arduino (Uno / Nano)** diseñado para operar en vivo las luces de cajones de piso (distribución en "U" sobre cancha de básquet) durante los festivales de patín artístico del **Club Barracas**.

> **Estrategia de Respaldo (*Backup*):** Este equipo se construye desde cero como unidad nueva con control continuo por perilla, conservando el secuenciador actual intacto como *backup* listo para conectar en vivo.

---

## 🎯 Características del Diseño (MVP v1)

- **Control continuo de velocidad en vivo:** Potenciómetro analógico de `10kΩ` para ajustar el ritmo suavemente durante cada coreografía sin saltos bruscos.
- **Lógica por máscaras y operadores de bits:** Secuencias sobre 4 bits (`0001`, `0010`, `0100`, `1000`) con temporización 100% no bloqueante (`millis()`), permitiendo modificar o sumar patrones por software sin alterar el cableado.
- **Controles de operación directa:**
  - **Potenciómetro (`10kΩ`):** Regulación continua de velocidad.
  - **Botón Blackout:** Apagado inmediato de los 4 canales (`0000`).
  - **Botón Full On:** Encendido simultáneo de los 4 canales (`1111`) — *condicionado a verificación previa de consumo y llave térmica*.
  - **Botón de Patrón:** Selección cíclica de secuencias (normal, invertido, rebote / ida y vuelta).
- **Aislación galvánica 5V DC / 220V AC:** Etapa de lógica separada de la línea de potencia, conmutando mediante **Relés de Estado Sólido (SSR)** o **Triacs con optoacopladores** (sin relés mecánicos).

### 🗺️ Roadmap
- **v1 (Actual):** Simulación en **Tinkercad Circuits**, firmware modular en C/C++ con máscaras de bits, control por potenciómetro, Blackout, Full On seguro y cambio de patrón.
- **v2 (Futuro):** Modo **Audiorítmico** con micrófono conmutable con el modo manual. *(Tap Tempo descartado en favor del control analógico continuo por perilla).*

---

## 🧰 1. Prerrequisitos

- **Para Simulación (Etapa 1 — Sin hardware físico):**
  - Navegador web con cuenta en **[Tinkercad Circuits](https://www.tinkercad.com/)** (o **Wokwi**).
- **Para Compilación y Carga Física en Placa (Etapa 2):**
  - **Arduino IDE 2.x** o **`arduino-cli`** (`>= 1.0`).
  - Core AVR instalado: `arduino-cli core install arduino:avr`.
  - Placa **Arduino Uno** o **Arduino Nano** (`ATmega328P`) + cable USB.

---

## ⚙️ 2. Configuración de Variables de Entorno (Entorno Local)

Este proyecto es de firmware embebido (`deploy_target: local-only`). Si utilizás `arduino-cli` desde terminal, copiá la plantilla de configuración local:

```bash
cp .env.example .env
```

Variables documentadas en `.env.example`:
- `ARDUINO_FQBN`: Placa objetivo (`arduino:avr:uno` o `arduino:avr:nano`).
- `SERIAL_PORT`: Puerto USB local donde aparece el Arduino (`/dev/ttyUSB0`, `/dev/ttyACM0` o `COM3`).
- `SERIAL_BAUD`: Velocidad del Monitor Serie para diagnóstico (`9600`).

---

## 📦 3. Instalación de Herramientas (Opcional para CLI)

Si compilás desde consola con `arduino-cli`:

```bash
arduino-cli core update-index
arduino-cli core install arduino:avr
```

*(En **Tinkercad Circuits** o **Arduino IDE** no hace falta instalar dependencias externas: el código utiliza únicamente registros/funciones estándar del core de Arduino en C/C++).*

---

## ▶️ 4. Cómo Correr y Simular el Proyecto

### A. En Simulación (Tinkercad Circuits)
1. Crear un nuevo circuito en **Tinkercad Circuits** con:
   - 1x **Arduino Uno R3**
   - 4x **LEDs** + 4x **Resistencias de `220Ω`** (simulando los 4 canales de salida)
   - 1x **Potenciómetro de `10kΩ`** conectado a `5V`, `GND` y entrada analógica
   - Pulsadores para **Blackout**, **Full On** y **Patrón**
2. Abrir la pestaña **Código (Texto / C++)**, pegar el sketch `.ino` del repositorio e iniciar la simulación (**Start Simulation**).

### B. Compilación Local (Verificación de Sintaxis)
Con `arduino-cli` (una vez creado el sketch en el repositorio):

```bash
source .env
arduino-cli compile --fqbn "$ARDUINO_FQBN" ./firmware/secuenciador
```

---

## 🚀 Despliegue en Producción (`local-only` — Hardware Embebido)

- **Plataforma (`deploy_target`):** `local-only` (grabación directa en memoria Flash del microcontrolador ATmega328P vía USB; sin servidor web ni nube).
- **Comando de Compilación y Carga a la Placa:**
  ```bash
  source .env
  arduino-cli compile --fqbn "$ARDUINO_FQBN" ./firmware/secuenciador
  arduino-cli upload -p "$SERIAL_PORT" --fqbn "$ARDUINO_FQBN" ./firmware/secuenciador
  ```
  *(O desde **Arduino IDE**: seleccionar placa `Arduino Uno` / `Arduino Nano`, elegir el puerto USB y presionar **Upload**).*

### ⚡ Checklist de Seguridad Eléctrica Antes de Conectar a 220V (Club Barracas)
1. **Aislación 5V / 220V:** Verificar fuente de 5V DC aislada y optoacoplamiento íntegro (SSR o `MOC3021`/`MOC3041` + `BT136`/`BT138`) antes de enchufar las 2 tiras de canales de la pista.
2. **Verificación de Térmica y Modo *Full On*:** En secuencia normal de 1 canal solo está encendido el **25%** de las lámparas incandescentes. **No utilizar *Full On* (100% simultáneo, 4x consumo + corriente de irrupción en frío)** en vivo hasta medir el consumo por canal con pinza amperométrica y contrastarlo contra el calibre de la térmica del tablero y la corriente nominal + disipación de los SSR/Triacs.
3. **Backup en Pista:** Mantener el secuenciador original desconectado pero disponible al lado del tablero con la misma ficha para cambio rápido ante cualquier contingencia.
