# 🧠 Cómo Funciona el Código del Secuenciador (Guía Paso a Paso)

Este documento explica en lenguaje claro, bloque por bloque y sin dar nada por sentado, cómo funciona por dentro el código en **C/C++** del secuenciador de 4 canales del **Club Fortín Barracas**.

---

## 1. ¿Por qué hay dos versiones del código en `firmware/`?

Si mirás la carpeta `firmware/`, vas a ver dos variantes que **hacen exactamente lo mismo bit a bit**:

1. **`firmware/tinkercad/secuenciador_tinkercad.ino` (Todo en 1 archivo para Tinkercad):**
   - El simulador web de **Tinkercad Circuits** usa un compilador viejo y quisquilloso que se marea si ponés varios archivos (`.h`), `struct`, `enum` o `#include`.
   - Por eso esta versión tiene toda la lógica junta en un solo archivo `.ino` usando únicamente tipos básicos de C (`int`, `bool`, `unsigned int`, `unsigned long`).
2. **`firmware/secuenciador/secuenciador.ino` + `sequencer_core.h` (Versión modular para Arduino real y tests):**
   - Separa el **"cerebro matemático"** (`sequencer_core.h`, C++ puro sin depender de cables físicos) de la **"capa de pines de Arduino"** (`secuenciador.ino`).
   - Gracias a esa separación, la computadora puede correr pruebas automáticas (`firmware/scripts/test-firmware.sh`) verificando miles de casos en menos de 1 segundo sin necesitar tener un Arduino enchufado.

> **En resumen:** Para entender toda la lógica del equipo alcanza con seguir el recorrido de `secuenciador_tinkercad.ino`, porque el algoritmo es idéntico en ambos.

---

## 2. El Mapa Mental General (Ciclo de Vida en Arduino)

Todo programa de Arduino tiene solo dos funciones principales:
- **`setup()`:** Corre **una sola vez** apenas le llega energía de 5V a la placa. Configura qué pines son entradas y cuáles son salidas.
- **`loop()`:** Corre **en bucle infinito miles de veces por segundo** mientras el equipo esté encendido.

En cada vuelta ultrarrápida de `loop()` (tarda fracciones de milisegundo), el programa hace siempre estos **4 pasos en orden**:

```text
[1. LEER CONTROLES]  --> Potenciómetro (A0), Llave Blackout (D6), Botón Full On (D7), Botón Patrón (D8) y Reloj (millis)
        |
        v
[2. CALCULAR PASO]   --> ¿Cambió el patrón? ¿Está en Freeze? ¿Ya pasó el tiempo para avanzar al siguiente LED?
        |
        v
[3. APLICAR PRIORIDAD] -> 1° Full On (1111)  >  2° Blackout (0000)  >  3° Patrón normal (ej. 0010)
        |
        v
[4. ESCRIBIR PINES]  --> Traduce los 4 bits de la máscara a 5V (HIGH) o 0V (LOW) en los pines D2, D3, D4 y D5
```

---

## 3. El Corazón del Diseño: Las Máscaras de 4 Bits

En vez de escribir decenas de `if / else` preguntando *"si está prendido el LED 1 apagá el 2, 3 y 4..."*, representamos **el estado completo de los 4 canales en un solo número de 4 bits** (del `0` al `15`):

| Número decimal | En binario (4 bits) | Bit 3 (`D5` / Canal 4) | Bit 2 (`D4` / Canal 3) | Bit 1 (`D3` / Canal 2) | Bit 0 (`D2` / Canal 1) | Qué se ve en la pista |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `0` (`0x00`) | **`0000`** | 0 (Apagado) | 0 (Apagado) | 0 (Apagado) | 0 (Apagado) | **Blackout** (todo a oscuras) |
| `1` (`0x01`) | **`0001`** | 0 | 0 | 0 | **1 (Prendido)** | Solo **Canal 1** encendido (25%) |
| `2` (`0x02`) | **`0010`** | 0 | 0 | **1 (Prendido)** | 0 | Solo **Canal 2** encendido (25%) |
| `4` (`0x04`) | **`0100`** | 0 | **1 (Prendido)** | 0 | 0 | Solo **Canal 3** encendido (25%) |
| `8` (`0x08`) | **`1000`** | **1 (Prendido)** | 0 | 0 | 0 | Solo **Canal 4** encendido (25%) |
| `15` (`0x0F`) | **`1111`** | **1** | **1** | **1** | **1** | **Full On** (los 4 canales juntos, 100%) |

*(Nota: `0x0F` en hexadecimal es simplemente otra forma de escribir `15`, que en binario es `00001111`).*

### ¿Cómo genera los 3 patrones la función `patternStepMask(mode, stepIndex)`?
Usa el **operador de desplazamiento de bits a la izquierda (`<<`)**:
- Escribir `1 << shift` toma el binario `0001` y empuja ese `1` hacia la izquierda `shift` lugares:
  - `1 << 0` = `0001` (Canal 1)
  - `1 << 1` = `0010` (Canal 2)
  - `1 << 2` = `0100` (Canal 3)
  - `1 << 3` = `1000` (Canal 4)

Con esa sola línea salen los 3 patrones cambiando únicamente cuánto vale `shift`:
1. **Giro Normal (`PATTERN_NORMAL`, 4 pasos: `0, 1, 2, 3`):**
   - `shift = safeStep % 4` $\rightarrow$ vale `0, 1, 2, 3` $\rightarrow$ secuencia `0001 → 0010 → 0100 → 1000`.
2. **Giro Invertido (`PATTERN_REVERSE`, 4 pasos: `0, 1, 2, 3`):**
   - `shift = 3 - (safeStep % 4)` $\rightarrow$ vale `3, 2, 1, 0` $\rightarrow$ secuencia `1000 → 0100 → 0010 → 0001`.
3. **Rebote / Ida y Vuelta (`PATTERN_BOUNCE`, 6 pasos: `0, 1, 2, 3, 4, 5`):**
   - Cuando `idx` va de `0` a `3`, `shift = idx` (`0, 1, 2, 3`).
   - Cuando `idx` vale `4` o `5`, `shift = 6 - idx` (`2, 1`).
   - Resultado: `0, 1, 2, 3, 2, 1` y vuelve a empezar en `0`.
   - **¿Por qué 6 pasos y no 8 (`0,1,2,3,3,2,1,0`)?** Porque si tuviera 8 pasos, el Canal 4 (`3, 3`) y el Canal 1 (`0, 0`) quedarían prendidos el **doble de tiempo** en cada punta y el rebote parecería "trabarse" en los extremos. Con 6 pasos rebota fluido con ritmo parejo.

---

## 4. ¿Por qué NO usamos `delay()`? (El Secreto de `millis()`)

En los tutoriales básicos de Arduino suelen escribir `delay(1500)` para esperar 1,5 segundos entre un LED y otro. **Para operar un show en vivo eso sería fatal**: durante ese segundo y medio el microcontrolador queda "sordo y ciego", así que si apretás *Full On*, activás *Blackout* o girás la perilla, el equipo no te daría bolilla hasta terminar la espera.

En su lugar usamos **`millis()`**, que es un cronómetro interno que cuenta cuántos milisegundos pasaron desde que se prendió el Arduino:
1. Guardamos en `gLastStepChangeMs` en qué milisegundo exacto dimos el último paso (ej. `10000 ms`).
2. En cada vuelta de `loop()`, miramos la resta:
   ```cpp
   if ((unsigned long)(nowMs - gLastStepChangeMs) >= gCurrentIntervalMs)
   ```
3. Si todavía no pasó el tiempo elegido con la perilla, **no frena nada**: sigue de largo leyendo los botones al instante.
4. Recién cuando la diferencia alcanza el intervalo (ej. `80 ms` o `1500 ms`), suma `+1` a `gStepIndex` y anota la nueva marca de tiempo `gLastStepChangeMs = nowMs`.

> **Detalle pro contra cuelgues:** Hacer la resta con `unsigned long` (`nowMs - gLastStepChangeMs`) hace que el código ni siquiera falle cuando el cronómetro interno de 32 bits de Arduino da la vuelta a cero a los ~49,7 días continuos.

---

## 5. Cómo Funcionan la Perilla (`A0`), la Velocidad y el Modo *Freeze*

El pin analógico `A0` mide el voltaje del centro del potenciómetro (entre `0V` y `5V`) y lo convierte en un número entero de **`0` a `1023`** (conversor ADC de 10 bits):

### A. Zona *Freeze / Quieto* (`isPotentiometerFrozen`)
- Si el valor leído es menor a `50` (`potAdc < 50`, es decir, el primer ~5% girado todo a la izquierda cerca de `0V`), `gIsFrozen` pasa a `true`.
- Mientras está en `Freeze`, el código actualiza `gLastStepChangeMs = nowMs` sin avanzar `gStepIndex`. Así la pista queda **quieta en el canal actual** (1 lámpara prendida cada 4, 25% de consumo), y apenas subís la perilla arranca suave sin pegar un salto brusco.

### B. Cálculo de Velocidad de `1500 ms` a `80 ms` (`computeStepIntervalMs`)
Cuando la perilla pasa de `50` hasta `1023`, hace una regla de tres inversa (a más giro, menos milisegundos de espera = más rápido):
- En `potAdc = 50` $\rightarrow$ devuelve **`1500 ms`** (1,5 segundos por paso, bien lento).
- En `potAdc = 1023` $\rightarrow$ devuelve **`80 ms`** (muy rápido, ~12,5 pasos por segundo).

```cpp
const unsigned long spanAdc  = (unsigned long)(ADC_MAX - FREEZE_ADC_THRESHOLD); // 1023 - 50 = 973
const unsigned long deltaAdc = (unsigned long)(clamped - FREEZE_ADC_THRESHOLD); // Cuánto giraste desde 50
const unsigned long spanMs   = (unsigned long)(MAX_STEP_MS - MIN_STEP_MS);      // 1500 - 80 = 1420
return (unsigned int)(MAX_STEP_MS - ((deltaAdc * spanMs) / spanAdc));
```
> **¿Por qué convierte a `unsigned long` antes de multiplicar?**
> En un Arduino Uno/Nano, un `int` común es de **16 bits** y solo llega hasta `32767` (o `65535` sin signo). Cuando estás al máximo, `deltaAdc * spanMs` da `973 * 1420 = 1.381.660`. Si se hiciera con `int` comunes, desbordaría la cuenta dando velocidades locas a mitad de giro. Con `unsigned long` (32 bits, soporta hasta 4.294 millones) la cuenta da exacta en todo el recorrido.

---

## 6. Los Botones sin Resistencias (`INPUT_PULLUP`) y el Antirrebote

### A. ¿Por qué `LOW` significa "apretado"?
En `setup()` configuramos `D6`, `D7` y `D8` como `INPUT_PULLUP`:
- El propio chip del Arduino conecta internamente una resistencia suave a `5V` (`HIGH`).
- Por eso, cuando **no tocás el botón**, el pin lee `HIGH`.
- Cuando **apretás el botón** (o cerrás la llave de Blackout), unís el pin con `GND` (`0V`), entonces el pin lee **`LOW`**:
  ```cpp
  const bool blackoutActive       = (digitalRead(PIN_SW_BLACKOUT) == LOW);
  const bool fullOnPressed        = (digitalRead(PIN_BTN_FULL_ON) == LOW);
  const bool patternButtonPressed = (digitalRead(PIN_BTN_PATTERN) == LOW);
  ```
- **Ventaja real:** Te ahorrás soldar 3 resistencias externas en el gabinete y evitás cables de `5V` yendo al panel frontal de botones (solo viajan señales y `GND`).

### B. El Antirrebote (*Debounce*) de `35 ms` en el Botón de Patrón (`D8`)
Mecánicamente, cuando apretás un pulsador real, las chapitas internas rebotan durante unos pocos milisegundos haciendo falso contacto 5 o 10 veces antes de quedar firmes.
- Si no filtráramos eso en `D8`, un solo clic tuyo haría saltar 2 o 3 patrones de golpe.
- El código exige que el botón mantenga el mismo estado estable durante **`35 ms`** seguidos (`DEBOUNCE_MS`) antes de dar por válido el clic y pasar al siguiente patrón (`gPattern = (gPattern + 1) % PATTERN_COUNT`).

---

## 7. La Jerarquía de Prioridad (`Full On > Blackout > Secuencia`)

Toda la magia que permite dejar la pista a oscuras en la parte tensa de una canción y tirar golpes de luz con un solo dedo está en estas 7 líneas de `sequencerStep()`:

```cpp
if (ENABLE_FULL_ON && fullOnPressed) {
  gLogicalMask = MASK_ALL_ON;                      // 1° Prioridad: 1111 (Prende los 4 canales)
} else if (blackoutActive) {
  gLogicalMask = MASK_ALL_OFF;                     // 2° Prioridad: 0000 (Apaga todo)
} else {
  gLogicalMask = patternStepMask(gPattern, gStepIndex); // 3° Prioridad: Giro normal (25%)
}
```

- Como el `if` de **Full On** se evalúa **primero**, si apretás *Full On* gana siempre aunque la llave de *Blackout* siga activada.
- Apenas soltás el botón de *Full On*, cae al `else if (blackoutActive)` y vuelve instantáneamente a oscuridad total (`0000`).
- Además, si en el tablero real de 220V todavía no mediste la térmica y querés bloquear el *Full On* por seguridad, alcanza con cambiar arriba del todo `ENABLE_FULL_ON = false` y ese botón queda anulado por software.

---

## 8. Salida Segura a los Pines y Arranque sin Chispazos

### A. Escritura bit por bit (`writeOutputsMask`)
Para mandar la máscara ganadora (por ejemplo `0100`, Canal 3) a los 4 cables físicos `D2, D3, D4, D5`, recorre los 4 canales con un `for` de `0` a `3`:
```cpp
const bool bitOn = ((physicalMask >> i) & 0x01) != 0;
digitalWrite(CHANNEL_PINS[i], bitOn ? HIGH : LOW);
```
- `(physicalMask >> i) & 0x01` "mira con lupa" exclusivamente el bit número `i` (`0` = Canal 1 en `D2`, `1` = Canal 2 en `D3`, `2` = Canal 3 en `D4`, `3` = Canal 4 en `D5`) y lo pone en `5V` (`HIGH`) o `0V` (`LOW`).

### B. Polaridad Configurable (`applyOutputPolarity` y `ACTIVE_LOW_OUTPUTS`)
- Con `ACTIVE_LOW_OUTPUTS = false` (como está ahora): `1` = `HIGH (5V)` prende, `0` = `LOW (0V)` apaga (ideal para LEDs en Tinkercad y SSR industriales `SSR-25DA`/`40DA`).
- Si el día de mañana comprás un módulo de relés de estado sólido que viene cableado al revés (prende con `0V` y apaga con `5V`), **no tenés que reescribir el programa**: cambiás `ACTIVE_LOW_OUTPUTS = true` y la función `applyOutputPolarity` invierte los 4 bits automáticamente (`(~clean) & 0x0F`).

### C. Protección en el Encendido (`setup()`)
```cpp
const int safeOffMask = applyOutputPolarity(MASK_ALL_OFF, ACTIVE_LOW_OUTPUTS);
for (int i = 0; i < CHANNEL_COUNT; ++i) {
  digitalWrite(CHANNEL_PINS[i], ((safeOffMask >> i) & 1) ? HIGH : LOW);
  pinMode(CHANNEL_PINS[i], OUTPUT);
}
```
Al escribir primero el valor de "apagado seguro" **antes** de activar el pin como salida (`OUTPUT`), garantizamos que al enchufar el secuenciador a 220V los 4 canales nazcan apagados sin pegar un destello simultáneo que pueda hacer saltar la térmica.

---

## 9. Telemetría por Monitor Serie (`logStateIfChanged`)

Cuando `ENABLE_SERIAL_LOG = true`, el Arduino manda por el cable USB (`9600` baudios) una línea corta **únicamente cuando cambia algo** (la máscara de luces, el patrón o el estado Freeze), por ejemplo:

```text
MASK:0001 PAT:0 INT:1500 FRZ:0
```
- `MASK:0001` $\rightarrow$ Qué canales están encendidos en este instante (`CH4 CH3 CH2 CH1`).
- `PAT:0` $\rightarrow$ Patrón activo (`0` = Normal, `1` = Invertido, `2` = Rebote).
- `INT:1500` $\rightarrow$ Tiempo actual entre pasos en milisegundos según la perilla.
- `FRZ:0` $\rightarrow$ `1` si está congelado en la zona *Freeze*, `0` si está girando.

*(Al imprimir solo cuando cambia de paso y no en cada vuelta del `loop()`, evitamos saturar el puerto USB y mantenemos la respuesta instantánea de los botones).*

---

## 10. Resumen de Constantes Fáciles de Ajustar (Arriba del Archivo)

Si en las pruebas querés personalizar el comportamiento del equipo, solo tenés que tocar estos valores en las primeras líneas del código:

| Constante | Valor actual | Qué cambia si la modificás |
| :--- | :---: | :--- |
| `MIN_STEP_MS` | `80` | Velocidad máxima con la perilla al tope derecho (en milisegundos). Subilo (ej. `110`) si en lámparas incandescentes reales `80 ms` resulta demasiado rápido para que el filamento llegue a brillar. |
| `MAX_STEP_MS` | `1500` | Velocidad más lenta antes de entrar a Freeze (en milisegundos). |
| `FREEZE_ADC_THRESHOLD` | `50` | Tamaño de la zona *Freeze* al inicio de la perilla (sobre `1023`). Si ponés `0`, desactivás el modo *Freeze* por completo. |
| `DEBOUNCE_MS` | `35` | Filtro antirrebote del botón de Patrón en milisegundos. |
| `ENABLE_FULL_ON` | `true` | Ponelo en `false` si querés bloquear por seguridad el botón de *Full On* hasta verificar el consumo en la térmica del club. |
| `ACTIVE_LOW_OUTPUTS` | `false` | Ponelo en `true` únicamente si tu etapa de potencia física enciende con `0V` (`LOW`) en lugar de `5V` (`HIGH`). |
| `ENABLE_SERIAL_LOG` | `true` | Ponelo en `false` en el equipo final cerrado dentro del gabinete si no va a usar conexión USB. |
