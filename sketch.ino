/*
 * ============================================================
 *  Dos lenguas, un juego — Cofre del tesoro (prototipo de pruebas)
 *  HCI · Universidad Icesi · 2026-2
 * ------------------------------------------------------------
 *  Placa: Arduino Mega 2560
 *  (Los mismos pines sirven en Arduino Uno, salvo I2C:
 *   Mega SDA=20 / SCL=21  ·  Uno SDA=A4 / SCL=A5)
 *
 *  Controles:
 *    Verde (toque)        -> ✓ correcto / continuar
 *    Rojo  (toque)        -> ✗ intentar otra vez (no resta progreso)
 *    Rojo  (mantener 3 s) -> reiniciar juego
 *    Verde (mantener 3 s, en la pantalla inicial) -> prueba de hardware
 *
 *  Teclado 4x4 (solo en la pantalla del cofre):
 *    0-9 -> escribir dígito (se revisa solo al completar el código)
 *    *   -> borrar último dígito
 *    Rojo (toque) -> borrar todo
 *
 *  Flujo (v3 — "el código sale del juego"):
 *    Intro -> se sortea 1 carta-pista por nivel (código nuevo cada partida)
 *    -> Nivel (capitán) -> Jugando (N aciertos)
 *    -> Nivel completo: abre la caja (mazo de pistas del nivel) + LED,
 *       la LCD dice qué carta sacar ("Carta pista: 14")
 *    -> La carta es un mini-reto cuya respuesta es un número (1-9)
 *    -> ... x3 -> Cofre: escriben los 3 números -> Cofre abierto -> Fin
 * ============================================================
 */
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <Servo.h>
#include <Keypad.h>

// ===================== CONFIGURACIÓN =====================
#define LCD_ADDR 0x27   // Real y Wokwi: 0x27 (si no muestra nada, prueba 0x3F). Tinkercad: 0x20

// --- Pines ---
const uint8_t PIN_BTN_OK        = 2;            // Botón verde ✓ (a GND)
const uint8_t PIN_BTN_NO        = 3;            // Botón rojo ✗ (a GND)
const uint8_t PIN_SERVO_CAJA[3] = {4, 7, 8};    // Cajas de llaves nivel 1, 2, 3
const uint8_t PIN_SERVO_COFRE   = 9;            // Cofre final
const uint8_t PIN_VIB           = 6;            // PWM -> 1kΩ -> base 2N2222
const uint8_t PIN_BUZZER        = 10;
const uint8_t PIN_LED_NIVEL[3]  = {11, 12, 13}; // 1 LED por nivel superado

// --- Ajustes físicos ---
const uint8_t ANG_CERRADO  = 0;     // Ajusta según el montaje del cofre
const uint8_t ANG_ABIERTO  = 90;
const uint8_t VIB_POTENCIA = 150;   // 0-255. 150 ≈ 3 V promedio (motor de 3 V)
const unsigned long T_LARGO  = 3000; // ms para pulsación larga
const unsigned long T_REBOTE = 30;   // ms antirrebote

// --- Niveles ---
// \x06 = ñ (carácter personalizado). Se parte el texto ("se\x06" "as")
// para que el compilador no lea la "a" como parte del código hex.
const uint8_t NUM_NIVELES = 3;
const uint8_t ACIERTOS_META[NUM_NIVELES] = {3, 3, 3};   // máx. 6 por nivel
const char* const NOMBRE_NIVEL[NUM_NIVELES] = {   // máx. 16 caracteres
  "Playa: letras",
  "Jungla: palabras",
  "Cueva: verbos"
};
const char* const CAPITAN[NUM_NIVELES] = {   // El rol rota por nivel
  "Adulto",
  "Ni\x06" "o",
  "Juntos"
};

// --- Cartas-pista (código del cofre) ---
// Cada caja guarda el mazo de pistas de su nivel. Al pasar el nivel se
// sortea UNA carta; su respuesta (1-9) es el dígito de ese nivel.
// Numeración impresa en la carta: N1 = 11..19, N2 = 21..29, N3 = 31..39
//   número = (nivel × 10) + posición en la fila de abajo (empezando en 1)
// ⚠ Debe coincidir con las cartas impresas. Respuestas solo de 1 a 9.
const uint8_t CARTAS_POR_NIVEL = 8;   // máx. 9
const uint8_t RESPUESTA[NUM_NIVELES][CARTAS_POR_NIVEL] = {
  // N1 Playa (11-18): ¿cuántas letras tiene el nombre que el adulto deletrea?
  {3, 4, 5, 4, 6, 3, 5, 4},   // ANA, LUIS, MARIA, SARA, CAMILO, EVA, PEDRO, JUAN (ejemplo)
  // N2 Jungla (21-28): ¿cuántas letras tiene la palabra que armaron?
  {3, 4, 5, 7, 4, 4, 8, 3},   // SOL, CASA, PERRO, MANZANA, AGUA, FLOR, ELEFANTE, OJO (ejemplo)
  // N3 Cueva (31-38): ¿cuántas veces hacen la acción de la seña?
  {3, 5, 2, 4, 6, 2, 4, 3}    // saltar×3, aplaudir×5, girar×2, ... (ejemplo)
};
const uint8_t LARGO_CODIGO = NUM_NIVELES;   // 1 dígito por nivel
// Tras un intento fallido, muestra ●/○ por posición (● = dígito correcto en su lugar)
const bool MOSTRAR_PISTA_POSICION = true;

// --- Teclado 4x4 ---
// Cinta del teclado (de frente, izquierda→derecha): pines 1-4 = filas, 5-8 = columnas
const byte FILAS = 4, COLUMNAS = 4;
char TECLAS[FILAS][COLUMNAS] = {
  {'1', '2', '3', 'A'},
  {'4', '5', '6', 'B'},
  {'7', '8', '9', 'C'},
  {'*', '0', '#', 'D'}
};
byte PIN_FILAS[FILAS]       = {22, 24, 26, 28};
byte PIN_COLUMNAS[COLUMNAS] = {30, 32, 34, 36};

// ===================== ICONOS LCD =====================
// El niño aún no lee: el progreso y la respuesta se muestran con íconos.
const uint8_t IC_OK = 0, IC_NO = 1, IC_LLAVE = 2, IC_LLENO = 3,
              IC_VACIO = 4, IC_CORAZON = 5, IC_ENYE = 6;

byte icOk[8]      = {0b00000, 0b00001, 0b00011, 0b10110, 0b11100, 0b01000, 0b00000, 0b00000};
byte icNo[8]      = {0b00000, 0b11011, 0b01110, 0b00100, 0b01110, 0b11011, 0b00000, 0b00000};
byte icLlave[8]   = {0b01110, 0b10001, 0b10001, 0b01110, 0b00100, 0b00110, 0b00100, 0b00110};
byte icLleno[8]   = {0b00000, 0b00000, 0b01110, 0b11111, 0b11111, 0b01110, 0b00000, 0b00000};
byte icVacio[8]   = {0b00000, 0b00000, 0b01110, 0b10001, 0b10001, 0b01110, 0b00000, 0b00000};
byte icCorazon[8] = {0b00000, 0b01010, 0b11111, 0b11111, 0b01110, 0b00100, 0b00000, 0b00000};
byte icEnye[8]    = {0b01110, 0b00000, 0b10110, 0b11001, 0b10001, 0b10001, 0b10001, 0b00000};

// ===================== TIPOS Y ESTADO =====================
enum Estado { INTRO, NIVEL_INICIO, JUGANDO, NIVEL_COMPLETO, COFRE_LISTO, FIN };
enum Evento { NADA, CORTO, LARGO };

struct Boton {
  uint8_t pin;
  bool lectura;            // última lectura cruda
  bool estable;            // estado sin rebote (HIGH = suelto)
  unsigned long tCambio;
  unsigned long tPresion;
  bool largoDisparado;
};

LiquidCrystal_I2C lcd(LCD_ADDR, 16, 2);
Servo servoCaja[3];
Servo servoCofre;

Boton btnOk = {PIN_BTN_OK, HIGH, HIGH, 0, 0, false};
Boton btnNo = {PIN_BTN_NO, HIGH, HIGH, 0, 0, false};

Keypad teclado = Keypad(makeKeymap(TECLAS), PIN_FILAS, PIN_COLUMNAS, FILAS, COLUMNAS);

Estado estado = INTRO;
uint8_t nivel = 0;
uint8_t aciertos = 0;

char codigo[LARGO_CODIGO + 1];         // se arma en cada partida
uint8_t cartaElegida[NUM_NIVELES];     // índice 0..CARTAS_POR_NIVEL-1
uint8_t ultimaCarta[NUM_NIVELES] = {255, 255, 255};  // evita repetir la misma carta seguida

char entrada[LARGO_CODIGO + 1];
uint8_t nEntrada = 0;
bool hayIntento = false;
bool posCorrecta[LARGO_CODIGO];

// Prototipos
void prepararPartida();
uint8_t numeroCarta(uint8_t n);
void dibujarCodigo();
void teclaCodigo(char k);
void verificarCodigo();
Evento leerBoton(Boton &b);
void entrar(Estado e);
void dibujarJuego();
void icono(uint8_t i);
void limpiarLinea(uint8_t fila);
void vibrar(unsigned int ms);
void feedbackBien();
void feedbackOtraVez();
void celebrar();
void abrirCofre();
void reiniciarJuego();
void pruebaHardware();

// ===================== SETUP / LOOP =====================
void setup() {
  Serial.begin(9600);

  pinMode(PIN_BTN_OK, INPUT_PULLUP);
  pinMode(PIN_BTN_NO, INPUT_PULLUP);
  pinMode(PIN_VIB, OUTPUT);
  analogWrite(PIN_VIB, 0);
  pinMode(PIN_BUZZER, OUTPUT);
  for (uint8_t i = 0; i < 3; i++) {
    pinMode(PIN_LED_NIVEL[i], OUTPUT);
    digitalWrite(PIN_LED_NIVEL[i], LOW);
  }

  lcd.init();
  lcd.backlight();
  lcd.createChar(IC_OK, icOk);
  lcd.createChar(IC_NO, icNo);
  lcd.createChar(IC_LLAVE, icLlave);
  lcd.createChar(IC_LLENO, icLleno);
  lcd.createChar(IC_VACIO, icVacio);
  lcd.createChar(IC_CORAZON, icCorazon);
  lcd.createChar(IC_ENYE, icEnye);

  // Servos uno por uno para no generar un pico de corriente
  for (uint8_t i = 0; i < 3; i++) {
    servoCaja[i].attach(PIN_SERVO_CAJA[i]);
    servoCaja[i].write(ANG_CERRADO);
    delay(250);
  }
  servoCofre.attach(PIN_SERVO_COFRE);
  servoCofre.write(ANG_CERRADO);
  delay(250);

  Serial.println(F("=== Dos lenguas, un juego: listo ==="));
  entrar(INTRO);
}

void loop() {
  Evento ok = leerBoton(btnOk);
  Evento no = leerBoton(btnNo);
  char tecla = teclado.getKey();

  // Reinicio global: rojo sostenido 3 s
  if (no == LARGO) {
    reiniciarJuego();
    return;
  }

  switch (estado) {
    case INTRO:
      if (ok == CORTO) {
        prepararPartida();
        nivel = 0;
        entrar(NIVEL_INICIO);
      } else if (ok == LARGO) {
        pruebaHardware();
        entrar(INTRO);
      }
      break;

    case NIVEL_INICIO:
      if (ok == CORTO) entrar(JUGANDO);
      break;

    case JUGANDO:
      if (ok == CORTO) {
        aciertos++;
        Serial.print(F("  Acierto "));
        Serial.print(aciertos);
        Serial.print('/');
        Serial.println(ACIERTOS_META[nivel]);
        feedbackBien();
        if (aciertos >= ACIERTOS_META[nivel]) entrar(NIVEL_COMPLETO);
        else dibujarJuego();
      } else if (no == CORTO) {
        Serial.println(F("  Otra vez (sin penalidad)"));
        feedbackOtraVez();
        dibujarJuego();
      }
      break;

    case NIVEL_COMPLETO:
      if (ok == CORTO) {
        nivel++;
        if (nivel < NUM_NIVELES) entrar(NIVEL_INICIO);
        else entrar(COFRE_LISTO);
      }
      break;

    case COFRE_LISTO:
      if (tecla) {
        teclaCodigo(tecla);
      } else if (no == CORTO && nEntrada > 0) {
        nEntrada = 0;
        tone(PIN_BUZZER, 700, 60);
        dibujarCodigo();
      }
      break;

    case FIN:
      if (ok == CORTO) reiniciarJuego();
      break;
  }
}

// ===================== BOTONES =====================
// Toque corto se reporta al SOLTAR (así no choca con la pulsación larga).
Evento leerBoton(Boton &b) {
  bool l = digitalRead(b.pin);
  unsigned long ahora = millis();

  if (l != b.lectura) {
    b.lectura = l;
    b.tCambio = ahora;
  }

  if (ahora - b.tCambio >= T_REBOTE && l != b.estable) {
    b.estable = l;
    if (b.estable == LOW) {             // se presionó
      b.tPresion = ahora;
      b.largoDisparado = false;
    } else if (!b.largoDisparado) {     // se soltó antes de T_LARGO
      return CORTO;
    }
  }

  if (b.estable == LOW && !b.largoDisparado && ahora - b.tPresion >= T_LARGO) {
    b.largoDisparado = true;
    return LARGO;
  }
  return NADA;
}

// ===================== PANTALLAS =====================
void entrar(Estado e) {
  estado = e;
  lcd.clear();

  switch (e) {
    case INTRO:
      lcd.print(F("Dos lenguas,"));
      lcd.setCursor(0, 1);
      lcd.print(F("un juego!"));
      lcd.setCursor(15, 1);
      icono(IC_OK);
      Serial.println(F("[INTRO] Verde = empezar | Verde 3 s = prueba de hardware"));
      break;

    case NIVEL_INICIO:
      aciertos = 0;
      lcd.print(NOMBRE_NIVEL[nivel]);
      lcd.setCursor(0, 1);
      lcd.print(F("Cap:"));
      lcd.print(CAPITAN[nivel]);
      lcd.setCursor(15, 1);
      icono(IC_OK);
      tone(PIN_BUZZER, 1200, 100);
      Serial.print(F("[NIVEL "));
      Serial.print(nivel + 1);
      Serial.println(F("] Verde = empezar"));
      break;

    case JUGANDO:
      dibujarJuego();
      break;

    case NIVEL_COMPLETO:
      Serial.print(F("[NIVEL "));
      Serial.print(nivel + 1);
      Serial.print(F(" COMPLETO] Caja abierta. Carta pista: "));
      Serial.println(numeroCarta(nivel));
      lcd.print(F("Nivel "));
      lcd.print(nivel + 1);
      lcd.print(F(" listo! "));
      icono(IC_CORAZON);
      lcd.setCursor(0, 1);
      icono(IC_LLAVE);
      lcd.print(F(" Caja abierta"));
      servoCaja[nivel].write(ANG_ABIERTO);
      // LED del nivel parpadea durante la celebración y queda encendido
      for (uint8_t i = 0; i < 3; i++) {
        digitalWrite(PIN_LED_NIVEL[nivel], HIGH);
        delay(150);
        digitalWrite(PIN_LED_NIVEL[nivel], LOW);
        delay(150);
      }
      celebrar();
      digitalWrite(PIN_LED_NIVEL[nivel], HIGH);
      // Qué carta sacar del mazo de la caja
      lcd.clear();
      lcd.print(F("Carta pista: "));
      lcd.print(numeroCarta(nivel));
      lcd.setCursor(15, 0);
      icono(IC_LLAVE);
      lcd.setCursor(0, 1);
      lcd.print(F("Guarden el num."));
      lcd.setCursor(15, 1);
      icono(IC_OK);
      break;

    case COFRE_LISTO:
      Serial.println(F("[COFRE] Escriban el codigo con el teclado (* borra)"));
      nEntrada = 0;
      hayIntento = false;
      dibujarCodigo();
      break;

    case FIN:
      Serial.println(F("[FIN] Verde = jugar otra vez"));
      icono(IC_CORAZON);
      lcd.print(F("Ganaron juntos"));
      icono(IC_CORAZON);
      lcd.setCursor(0, 1);
      lcd.print(F("Otra vez?"));
      lcd.setCursor(15, 1);
      icono(IC_OK);
      break;
  }
}

// Nombre del nivel + capitán + progreso en puntos (●●○)
void dibujarJuego() {
  lcd.clear();
  lcd.print(NOMBRE_NIVEL[nivel]);
  lcd.setCursor(0, 1);
  lcd.print(F("Cap:"));
  lcd.print(CAPITAN[nivel]);
  uint8_t meta = ACIERTOS_META[nivel];
  lcd.setCursor(16 - meta, 1);
  for (uint8_t i = 0; i < meta; i++) {
    icono(i < aciertos ? IC_LLENO : IC_VACIO);
  }
}

// ===================== CÓDIGO DEL COFRE =====================
// ===================== PARTIDA =====================
// Sortea una carta-pista por nivel. La semilla usa el instante en que
// presionaron "empezar" (micros), así cambia en cada partida, incluso en Wokwi.
void prepararPartida() {
  randomSeed(micros() ^ ((unsigned long)analogRead(A0) << 16));
  for (uint8_t n = 0; n < NUM_NIVELES; n++) {
    uint8_t idx;
    do {
      idx = random(CARTAS_POR_NIVEL);
    } while (CARTAS_POR_NIVEL > 1 && idx == ultimaCarta[n]);
    ultimaCarta[n] = idx;
    cartaElegida[n] = idx;
    codigo[n] = '0' + RESPUESTA[n][idx];
  }
  codigo[LARGO_CODIGO] = '\0';

  Serial.print(F("[PARTIDA] Cartas pista: "));
  for (uint8_t n = 0; n < NUM_NIVELES; n++) {
    Serial.print(numeroCarta(n));
    Serial.print(' ');
  }
  Serial.print(F("| Codigo (solo admin): "));
  Serial.println(codigo);
}

uint8_t numeroCarta(uint8_t n) {
  return (n + 1) * 10 + cartaElegida[n] + 1;
}

// Pantalla: "🔑Cartas 14 23 37" / "> 4 7 _      ●○●"
// Muestra las cartas en orden para que recuerden qué número va en cada posición.
void dibujarCodigo() {
  lcd.clear();
  icono(IC_LLAVE);
  lcd.print(F("Cartas"));
  for (uint8_t n = 0; n < NUM_NIVELES; n++) {
    lcd.print(' ');
    lcd.print(numeroCarta(n));
  }
  lcd.setCursor(0, 1);
  lcd.print(F("> "));
  for (uint8_t i = 0; i < LARGO_CODIGO; i++) {
    lcd.print(i < nEntrada ? entrada[i] : '_');
    lcd.print(' ');
  }
  if (hayIntento && MOSTRAR_PISTA_POSICION) {
    lcd.setCursor(16 - LARGO_CODIGO, 1);
    for (uint8_t i = 0; i < LARGO_CODIGO; i++) {
      icono(posCorrecta[i] ? IC_LLENO : IC_VACIO);
    }
  }
}

void teclaCodigo(char k) {
  if (k >= '0' && k <= '9') {
    if (nEntrada < LARGO_CODIGO) {
      entrada[nEntrada++] = k;
      tone(PIN_BUZZER, 1400, 40);   // confirmación por tecla: se oye y se siente
      vibrar(40);
      dibujarCodigo();
      if (nEntrada == LARGO_CODIGO) {
        delay(300);                 // deja ver el último dígito
        verificarCodigo();
      }
    }
  } else if (k == '*') {
    if (nEntrada > 0) {
      nEntrada--;
      tone(PIN_BUZZER, 700, 40);
      dibujarCodigo();
    }
  }
  // A-D y # no se usan: el código se revisa solo al completar los dígitos
}

void verificarCodigo() {
  bool correcto = true;
  for (uint8_t i = 0; i < LARGO_CODIGO; i++) {
    posCorrecta[i] = (entrada[i] == codigo[i]);
    if (!posCorrecta[i]) correcto = false;
  }
  entrada[nEntrada] = '\0';
  Serial.print(F("  Codigo: "));
  Serial.print(entrada);
  Serial.println(correcto ? F(" -> correcto") : F(" -> incorrecto"));

  if (correcto) {
    abrirCofre();
    entrar(FIN);
  } else {
    hayIntento = true;
    feedbackOtraVez();
    nEntrada = 0;
    dibujarCodigo();
  }
}

void icono(uint8_t i) {
  lcd.write(i);
}

void limpiarLinea(uint8_t fila) {
  lcd.setCursor(0, fila);
  lcd.print(F("                "));
  lcd.setCursor(0, fila);
}

// ===================== FEEDBACK MULTISENSORIAL =====================
// Cada respuesta se VE (LCD + LED), se SIENTE (vibración) y se OYE (buzzer).
// Patrones distintos para que el niño sordo los diferencie sin leer:
//   ✓ = 1 pulso corto  ·  ✗ = 2 pulsos largos  ·  nivel = 3 pulsos rápidos
void vibrar(unsigned int ms) {
  analogWrite(PIN_VIB, VIB_POTENCIA);
  delay(ms);
  analogWrite(PIN_VIB, 0);
}

void feedbackBien() {
  limpiarLinea(1);
  icono(IC_OK);
  lcd.print(F(" Bien! "));
  icono(IC_CORAZON);
  digitalWrite(PIN_LED_NIVEL[nivel], HIGH);
  tone(PIN_BUZZER, 1800, 150);
  vibrar(150);
  delay(150);
  digitalWrite(PIN_LED_NIVEL[nivel], LOW);
  delay(500);
}

void feedbackOtraVez() {
  limpiarLinea(1);
  icono(IC_NO);
  lcd.print(F(" Otra vez"));
  for (uint8_t i = 0; i < 2; i++) {
    tone(PIN_BUZZER, 300, 400);
    vibrar(400);
    delay(200);
  }
  delay(200);
}

void celebrar() {
  const unsigned int MELODIA[] = {523, 659, 784, 1047};
  for (uint8_t i = 0; i < 4; i++) {
    tone(PIN_BUZZER, MELODIA[i], 140);
    delay(160);
  }
  for (uint8_t i = 0; i < 3; i++) {
    vibrar(120);
    delay(120);
  }
}

void abrirCofre() {
  Serial.println(F("[COFRE] Abriendo"));
  lcd.clear();
  lcd.print(F("Abriendo cofre.."));
  servoCofre.write(ANG_ABIERTO);
  // Luces en cadena
  for (uint8_t r = 0; r < 3; r++) {
    for (uint8_t i = 0; i < 3; i++) {
      for (uint8_t j = 0; j < 3; j++) digitalWrite(PIN_LED_NIVEL[j], j == i);
      delay(120);
    }
  }
  for (uint8_t j = 0; j < 3; j++) digitalWrite(PIN_LED_NIVEL[j], HIGH);
  celebrar();
}

void reiniciarJuego() {
  Serial.println(F("[RESET] Cerrando cajas y cofre"));
  analogWrite(PIN_VIB, 0);
  noTone(PIN_BUZZER);
  lcd.clear();
  lcd.print(F("Reiniciando..."));
  for (uint8_t i = 0; i < 3; i++) {
    digitalWrite(PIN_LED_NIVEL[i], LOW);
    servoCaja[i].write(ANG_CERRADO);
    delay(250);
  }
  servoCofre.write(ANG_CERRADO);
  delay(250);
  nivel = 0;
  aciertos = 0;
  nEntrada = 0;
  hayIntento = false;
  tone(PIN_BUZZER, 600, 120);
  entrar(INTRO);
}

// ===================== PRUEBA DE HARDWARE =====================
// Recorre cada componente uno por uno. Útil al armar el circuito real.
void pruebaHardware() {
  Serial.println(F("[PRUEBA] Inicio"));
  lcd.clear();
  lcd.print(F("Prueba hardware"));

  // 1. Iconos LCD
  lcd.setCursor(0, 1);
  for (uint8_t i = 0; i < 7; i++) {
    icono(i);
    lcd.print(' ');
  }
  Serial.println(F("  LCD: iconos"));
  delay(1500);

  // 2. LEDs
  limpiarLinea(1);
  lcd.print(F("LEDs"));
  Serial.println(F("  LEDs 1-2-3"));
  for (uint8_t i = 0; i < 3; i++) {
    digitalWrite(PIN_LED_NIVEL[i], HIGH);
    delay(400);
    digitalWrite(PIN_LED_NIVEL[i], LOW);
  }

  // 3. Servos
  for (uint8_t i = 0; i < 3; i++) {
    limpiarLinea(1);
    lcd.print(F("Servo caja "));
    lcd.print(i + 1);
    Serial.print(F("  Servo caja "));
    Serial.println(i + 1);
    servoCaja[i].write(ANG_ABIERTO);
    delay(600);
    servoCaja[i].write(ANG_CERRADO);
    delay(500);
  }
  limpiarLinea(1);
  lcd.print(F("Servo cofre"));
  Serial.println(F("  Servo cofre"));
  servoCofre.write(ANG_ABIERTO);
  delay(600);
  servoCofre.write(ANG_CERRADO);
  delay(500);

  // 4. Buzzer
  limpiarLinea(1);
  lcd.print(F("Buzzer"));
  Serial.println(F("  Buzzer"));
  tone(PIN_BUZZER, 1000, 300);
  delay(500);

  // 5. Vibración
  limpiarLinea(1);
  lcd.print(F("Vibracion"));
  Serial.println(F("  Vibracion"));
  vibrar(500);
  delay(300);

  // 6. Teclado (8 s o hasta presionar #)
  limpiarLinea(1);
  lcd.print(F("Teclado:"));
  Serial.println(F("  Teclado: presiona teclas (# para seguir)"));
  unsigned long t0 = millis();
  while (millis() - t0 < 8000) {
    char k = teclado.getKey();
    if (k) {
      lcd.setCursor(10, 1);
      lcd.print(k);
      tone(PIN_BUZZER, 1400, 40);
      Serial.print(F("    Tecla "));
      Serial.println(k);
      if (k == '#') break;
    }
  }

  // 7. Botones (10 s para presionar ambos)
  limpiarLinea(1);
  lcd.print(F("Pulsa ambos:"));
  Serial.println(F("  Botones: presiona verde y rojo"));
  bool vOk = false, vNo = false;
  t0 = millis();
  while (!(vOk && vNo) && millis() - t0 < 10000) {
    if (!vOk && digitalRead(PIN_BTN_OK) == LOW) {
      vOk = true;
      lcd.setCursor(13, 1);
      icono(IC_OK);
      tone(PIN_BUZZER, 1800, 100);
      Serial.println(F("    Verde OK"));
    }
    if (!vNo && digitalRead(PIN_BTN_NO) == LOW) {
      vNo = true;
      lcd.setCursor(15, 1);
      icono(IC_NO);
      tone(PIN_BUZZER, 400, 100);
      Serial.println(F("    Rojo OK"));
    }
  }
  delay(800);

  lcd.clear();
  lcd.print((vOk && vNo) ? F("Prueba completa") : F("Falto un boton"));
  Serial.println((vOk && vNo) ? F("[PRUEBA] Completa") : F("[PRUEBA] Falto un boton"));
  delay(1500);
}
