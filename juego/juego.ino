/*
  ============================================================
   DOS LENGUAS, UN JUEGO  ·  Cofre del tesoro  ·  Arduino Mega
   v2.1 — niveles + mini-retos (cartas-pista)
   Pines = "Esquemático del cofre del tesoro" (v2 · teclado 4x4)
  ============================================================
   N1 Playa  : letras   (juez: ADULTO -> valida la letra que traza el niño)
   N2 Jungla : palabras (juez: NIÑO   -> aprueba la seña del adulto)
   N3 Cueva  : acciones (juez: NIÑO   -> aprueba la seña del adulto)

   Flujo:
   1. Cada nivel: el juez pulsa ✓ por cada carta lograda (✗ = otra vez).
   2. Al completar el nivel se enciende su LED, se abre su caja y la
      pantalla dice qué carta-pista sacar (P-11 … P-38, elegida al azar).
   3. El mini-reto de esa pista da un número (1–9) = dígito del código.
   4. Tras el N3 se escribe el código de 3 dígitos en el teclado.
      Si es correcto, se abre el cofre. Si no, la pantalla y el LED
      dicen QUÉ nivel revisar.

   Pantalla inicial: sostener ✓ 3 s = PRUEBA DE HARDWARE.
   Teclado:  1–9 dígitos · * borrar · # confirmar
             A = repetir instrucciones · B = ver pistas (en el código)
             D D D (3 veces seguidas) = MODO ADULTO: abre todo y reinicia

   Vibración con patrón (para el niño sordo):
     1 pulso = bien · 2 pulsos = otra vez · pulso largo = nivel logrado
     3 pulsos = código con error

   Librerías (Gestor de librerías del IDE):
     - LiquidCrystal I2C (Frank de Brabander)
     - Keypad (Mark Stanley, Alexander Brevig)
     - Servo (ya viene con el IDE)

   FUENTE DE VERDAD de las respuestas: RESPUESTA[][] (abajo).
   Si cambias una carta-pista, actualiza también cartas-pista-contenido.csv.
*/

#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <Keypad.h>
#include <Servo.h>

// ================== PINES (según el esquemático) ==================
const uint8_t PIN_BTN_OK   = 2;                // botón verde ✓ (COM-NO, a GND)
const uint8_t PIN_BTN_NO   = 3;                // botón rojo  ✗ (COM-NO, a GND)
const uint8_t PIN_SERVO[4] = {4, 7, 8, 9};     // caja 1, caja 2, caja 3, cofre
const uint8_t PIN_VIBRA    = 6;                // 1kΩ -> base del 2N2222 (PWM)
const uint8_t PIN_BUZZER   = 10;
const uint8_t PIN_LED[3]   = {11, 12, 13};     // LED nivel 1, 2, 3 (con 220Ω)
const uint8_t PIN_SEMILLA  = A0;               // dejar SIN conectar (azar)
// LCD I2C: SDA = D20, SCL = D21 (fijos en el Mega)

byte pinFilas[4] = {22, 24, 26, 28};           // cinta 1–4 (F1–F4)
byte pinCols[4]  = {30, 32, 34, 36};           // cinta 5–8 (C1–C4)

LiquidCrystal_I2C lcd(0x27, 16, 2);            // si no muestra nada, prueba 0x3F

// ================== AJUSTES DEL JUEGO ==================
const uint8_t CARTAS_POR_NIVEL[3] = {5, 5, 5}; // aciertos para pasar cada nivel (máx 8)
const uint8_t SERVO_CERRADO = 0;               // 0° al encender (paso 8 del montaje)
const uint8_t SERVO_ABIERTO = 90;
const uint8_t COFRE = 3;                       // índice del servo del cofre
const uint8_t VIBRA_PWM = 150;                 // ~3 V promedio para el motor de 3 V
const bool    SONIDO_ACTIVO = true;            // el sonido es extra: el niño no lo oye

// ================== CARTAS-PISTA (mini-retos) ==================
// Índice 0..7  ->  P-n1 … P-n8   (ej. nivel 2, índice 3 = P-24)
const uint8_t PISTAS_POR_NIVEL = 8;

const uint8_t RESPUESTA[3][PISTAS_POR_NIVEL] = {
  // N1 · el adulto DELETREA el nombre -> el niño lo escribe y cuenta letras
  {3, 4, 5, 6, 7, 9, 4, 8},
  // N2 · el adulto hace la SEÑA de la palabra -> el niño la escribe y cuenta letras
  {3, 4, 5, 6, 7, 8, 4, 7},
  // N3 · el adulto lee y SEÑA la oración -> el niño muestra el número con los dedos
  {1, 2, 3, 4, 5, 6, 7, 9}
};

// Solo para el Monitor Serie (pruebas del equipo). No se muestra en la LCD.
const char* const PISTA_TEXTO[3][PISTAS_POR_NIVEL] = {
  {"ANA", "LUIS", "PEDRO", "CAMILO", "MANUELA", "VALENTINA", "JUAN", "GABRIELA"},
  {"PEZ", "GATO", "PERRO", "MALETA", "CABALLO", "ELEFANTE", "LEON", "FAMILIA"},
  {"Un elefante llora", "Dos perros corren", "Ana busca tres lapices",
   "Cuatro patos caminan", "Luis necesita cinco cuadernos", "Seis ratones comen",
   "Papa busca siete sillas", "Nueve ovejas descansan"}
};

// ================== TEXTOS LCD (16x2) ==================
// Códigos especiales:  ~ = ñ   @ = ✓   & = ✗   $ = corazón
const char* const NIVEL_NOMBRE[3] = {"Playa", "Jungla", "Cueva"};
const char* const NIVEL_TEMA[3]   = {"Letras", "Palabras", "Acciones"};

const char* const INSTR[3][3][2] = {
  { {"Adulto: escanea", "QR y haz letra"},
    {"Ni~o: traza la",  "letra con dedo"},
    {"Juez: Adulto",    "@ bien  & otra"} },
  { {"Adulto: escanea", "QR, mira se~a"},
    {"Repite la se~a",  "a tu hijo/a"},
    {"Juez: Ni~o",      "@ bien  & otra"} },
  { {"Adulto: escanea", "QR, mira accion"},
    {"Repite la accion","a tu hijo/a"},
    {"Juez: Ni~o",      "@ bien  & otra"} }
};

const char* const RETO[3][3][2] = {
  { {"Adulto: deletrea","el nombre"},
    {"Ni~o: escribe y", "cuenta letras"},
    {"Ese numero es",   "su clave! @"} },
  { {"Adulto: se~a la", "palabra"},
    {"Ni~o: escribela", "y cuenta letras"},
    {"Ese numero es",   "su clave! @"} },
  { {"Adulto: lee y",   "se~a la oracion"},
    {"Ni~o: muestra",   "cuantos (dedos)"},
    {"Ese numero es",   "su clave! @"} }
};

// ================== HARDWARE ==================
char teclas[4][4] = {
  {'1', '2', '3', 'A'},
  {'4', '5', '6', 'B'},
  {'7', '8', '9', 'C'},
  {'*', '0', '#', 'D'}
};
Keypad teclado = Keypad(makeKeymap(teclas), pinFilas, pinCols, 4, 4);
Servo servos[4];

// Caracteres personalizados
enum { CH_OK = 0, CH_NO, CH_LLENO, CH_VACIO, CH_ENYE, CH_CORAZON };
byte bmpOk[8]      = {0b00000, 0b00001, 0b00011, 0b10110, 0b11100, 0b01000, 0b00000, 0b00000};
byte bmpNo[8]      = {0b00000, 0b10001, 0b01010, 0b00100, 0b01010, 0b10001, 0b00000, 0b00000};
byte bmpLleno[8]   = {0b00000, 0b11111, 0b11111, 0b11111, 0b11111, 0b11111, 0b00000, 0b00000};
byte bmpVacio[8]   = {0b00000, 0b11111, 0b10001, 0b10001, 0b10001, 0b11111, 0b00000, 0b00000};
byte bmpEnye[8]    = {0b01101, 0b10010, 0b00000, 0b10110, 0b11001, 0b10001, 0b10001, 0b00000};
byte bmpCorazon[8] = {0b00000, 0b01010, 0b11111, 0b11111, 0b01110, 0b00100, 0b00000, 0b00000};

// ================== ESTADO ==================
uint8_t pistaElegida[3];   // índice 0..7 de la pista de cada nivel
uint8_t codigo[3];         // respuesta = dígito de cada nivel
bool abortar = false;      // lo activa el modo adulto para reiniciar
bool enModoAdulto = false;
uint8_t contadorD = 0;

enum Entrada : uint8_t { NADA, BTN_OK, BTN_NO, TECLA };

// ============================================================
//                       UTILIDADES
// ============================================================
void escribir(const char* s) {
  for (; *s; s++) {
    switch (*s) {
      case '~': lcd.write((uint8_t)CH_ENYE);    break;
      case '@': lcd.write((uint8_t)CH_OK);      break;
      case '&': lcd.write((uint8_t)CH_NO);      break;
      case '$': lcd.write((uint8_t)CH_CORAZON); break;
      default:  lcd.print(*s);
    }
  }
}

void pantalla(const char* l1, const char* l2) {
  lcd.clear();
  lcd.setCursor(0, 0); escribir(l1);
  lcd.setCursor(0, 1); escribir(l2);
}

// Mueve y suelta el servo (ahorra corriente de la fuente y evita temblor)
void moverServo(uint8_t i, uint8_t angulo) {
  servos[i].write(angulo);
  servos[i].attach(PIN_SERVO[i]);
  delay(600);
  servos[i].detach();
}

void vibrar(uint8_t pulsos, uint16_t ms) {
  for (uint8_t p = 0; p < pulsos; p++) {
    analogWrite(PIN_VIBRA, VIBRA_PWM); delay(ms);
    analogWrite(PIN_VIBRA, 0);         delay(150);
  }
}

void sonar(uint16_t frecuencia, uint16_t ms) {
  if (!SONIDO_ACTIVO) return;
  tone(PIN_BUZZER, frecuencia, ms);
  delay(ms);
}

void ledsApagados() {
  for (uint8_t i = 0; i < 3; i++) digitalWrite(PIN_LED[i], LOW);
}

void parpadearLed(uint8_t i, uint8_t veces, bool quedaEncendido) {
  for (uint8_t v = 0; v < veces; v++) {
    digitalWrite(PIN_LED[i], HIGH); delay(150);
    digitalWrite(PIN_LED[i], LOW);  delay(150);
  }
  digitalWrite(PIN_LED[i], quedaEncendido ? HIGH : LOW);
}

// Botón con antirrebote por flanco de bajada
bool flanco(uint8_t i) {
  static const uint8_t pin[2] = {PIN_BTN_OK, PIN_BTN_NO};
  static bool previo[2] = {HIGH, HIGH};
  static unsigned long ultimo[2] = {0, 0};
  bool ahora = digitalRead(pin[i]);
  bool presionado = false;
  if (ahora != previo[i]) {
    if (millis() - ultimo[i] > 50 && ahora == LOW) presionado = true;
    ultimo[i] = millis();
    previo[i] = ahora;
  }
  return presionado;
}

void modoAdulto();  // declarada abajo

Entrada leer(char &k) {
  k = 0;
  if (flanco(0)) { contadorD = 0; return BTN_OK; }
  if (flanco(1)) { contadorD = 0; return BTN_NO; }
  k = teclado.getKey();
  if (!k) return NADA;
  if (k == 'D') {
    if (!enModoAdulto && ++contadorD >= 3) { contadorD = 0; modoAdulto(); }
    return NADA;
  }
  contadorD = 0;
  return TECLA;
}

bool esOK(Entrada e, char k) { return e == BTN_OK || (e == TECLA && k == '#'); }

void esperarOK() {
  char k;
  while (true) {
    Entrada e = leer(k);
    if (abortar && !enModoAdulto) return;
    if (esOK(e, k)) return;
  }
}

// Muestra páginas: ✓ avanza, ✗ retrocede
void mostrarPaginas(const char* const pags[][2], uint8_t n) {
  uint8_t p = 0;
  char k;
  pantalla(pags[0][0], pags[0][1]);
  while (true) {
    Entrada e = leer(k);
    if (abortar) return;
    if (esOK(e, k)) {
      if (++p >= n) return;
      pantalla(pags[p][0], pags[p][1]);
    } else if (e == BTN_NO && p > 0) {
      p--;
      pantalla(pags[p][0], pags[p][1]);
    }
  }
}

// ============================================================
//                    PRUEBA DE HARDWARE
// ============================================================
void pruebaHardware() {
  char l2[17];
  Serial.println(F("PRUEBA DE HARDWARE"));

  pantalla("Prueba:", "LEDs");
  for (uint8_t i = 0; i < 3; i++) { digitalWrite(PIN_LED[i], HIGH); delay(500); digitalWrite(PIN_LED[i], LOW); }

  const char* const nombres[4] = {"Servo caja 1", "Servo caja 2", "Servo caja 3", "Servo cofre"};
  for (uint8_t i = 0; i < 4; i++) {
    pantalla("Prueba:", nombres[i]);
    moverServo(i, SERVO_ABIERTO);
    delay(300);
    moverServo(i, SERVO_CERRADO);
  }

  pantalla("Prueba:", "Buzzer");
  tone(PIN_BUZZER, 1000, 400); delay(500);   // suena aunque SONIDO_ACTIVO sea false

  pantalla("Prueba:", "Vibracion");
  vibrar(2, 400);

  pantalla("Teclas y botones", "Sale con @");
  while (true) {
    if (flanco(0)) break;
    if (flanco(1)) { snprintf(l2, sizeof l2, "Boton rojo"); pantalla("Teclas y botones", l2); }
    char k = teclado.getKey();
    if (k) { snprintf(l2, sizeof l2, "Tecla: %c", k); pantalla("Teclas y botones", l2); }
  }
  pantalla("Prueba lista", "");
  delay(800);
}

// ============================================================
//                         PANTALLAS
// ============================================================
void dibujarNivel(uint8_t n, uint8_t hechas) {
  char buf[17];
  uint8_t total = CARTAS_POR_NIVEL[n];
  lcd.clear();
  lcd.setCursor(0, 0);
  snprintf(buf, sizeof buf, "N%u %-8s %u/%u", n + 1, NIVEL_NOMBRE[n], hechas, total);
  lcd.print(buf);
  // Barra de progreso visual (para el niño): ■ ■ □ □ □
  uint8_t ancho = total * 2 - 1;
  lcd.setCursor((16 - ancho) / 2, 1);
  for (uint8_t i = 0; i < total; i++) {
    lcd.write((uint8_t)(i < hechas ? CH_LLENO : CH_VACIO));
    if (i < total - 1) lcd.print(' ');
  }
}

// Espera ✓: toque corto = jugar, sostenido 3 s = prueba de hardware
void bienvenida() {
  while (true) {
    ledsApagados();
    pantalla("  Dos lenguas,", "  un juego! $");
    for (uint8_t i = 0; i < 3; i++) parpadearLed(i, 1, false);
    delay(600);
    pantalla("Pulsa @ para", "empezar");

    while (digitalRead(PIN_BTN_OK) == HIGH) {
      char k;
      leer(k);                       // atiende D D D (modo adulto)
      if (abortar) return;
    }
    unsigned long t0 = millis();
    bool largo = false;
    while (digitalRead(PIN_BTN_OK) == LOW) {
      if (!largo && millis() - t0 >= 3000) { largo = true; pantalla("Suelta para", "la prueba"); }
    }
    delay(50);
    flanco(0);                       // sincroniza el antirrebote con el botón suelto

    if (!largo) break;
    pruebaHardware();
  }
  randomSeed(analogRead(PIN_SEMILLA) ^ micros());  // azar con el tiempo humano
}

// ============================================================
//                          NIVELES
// ============================================================
void introNivel(uint8_t n) {
  char l1[17];
  snprintf(l1, sizeof l1, "Nivel %u: %s", n + 1, NIVEL_NOMBRE[n]);
  pantalla(l1, NIVEL_TEMA[n]);
  sonar(660, 150); sonar(880, 200);  // paso 6 del montaje: suena al empezar nivel
  parpadearLed(n, 3, false);
  delay(500);
  mostrarPaginas(INSTR[n], 3);
}

void jugarNivel(uint8_t n) {
  uint8_t hechas = 0;
  char k;
  dibujarNivel(n, hechas);
  while (hechas < CARTAS_POR_NIVEL[n]) {
    Entrada e = leer(k);
    if (abortar) return;

    if (e == BTN_OK) {
      hechas++;
      pantalla("   Muy bien! @", "");
      vibrar(1, 200);
      sonar(1047, 120);
      parpadearLed(n, 2, false);
      dibujarNivel(n, hechas);
    } else if (e == BTN_NO) {
      pantalla("  Otra vez,", "ustedes pueden!");
      vibrar(2, 120);
      delay(800);
      dibujarNivel(n, hechas);
    } else if (e == TECLA && k == 'A') {
      mostrarPaginas(INSTR[n], 3);
      if (abortar) return;
      dibujarNivel(n, hechas);
    }
  }
  digitalWrite(PIN_LED[n], HIGH);  // nivel superado: LED fijo
}

void abrirCajaYPista(uint8_t n) {
  char l1[17], l2[17];

  pistaElegida[n] = random(PISTAS_POR_NIVEL);
  codigo[n] = RESPUESTA[n][pistaElegida[n]];

  Serial.print(F("Nivel ")); Serial.print(n + 1);
  Serial.print(F(" -> P-")); Serial.print(n + 1); Serial.print(pistaElegida[n] + 1);
  Serial.print(F(" \"")); Serial.print(PISTA_TEXTO[n][pistaElegida[n]]);
  Serial.print(F("\" = ")); Serial.println(codigo[n]);

  snprintf(l1, sizeof l1, "Nivel %u logrado!", n + 1);
  pantalla(l1, "  Abriendo caja");
  vibrar(1, 700);
  sonar(784, 150); sonar(988, 150); sonar(1319, 250);
  moverServo(n, SERVO_ABIERTO);

  snprintf(l2, sizeof l2, "la pista P-%u%u", n + 1, pistaElegida[n] + 1);
  pantalla("Saquen de caja", l2);
  esperarOK();
  if (abortar) return;

  mostrarPaginas(RETO[n], 3);
  if (abortar) return;

  pantalla("Guarden la", "carta pista @");
  esperarOK();
  if (abortar) return;
  moverServo(n, SERVO_CERRADO);
}

// ============================================================
//                     CÓDIGO DEL COFRE
// ============================================================
void dibujarCodigo(const uint8_t* d, uint8_t len) {
  lcd.clear();
  lcd.setCursor(0, 0); lcd.print(F("Codigo secreto:"));
  lcd.setCursor(2, 1);
  for (uint8_t i = 0; i < 3; i++) {
    lcd.print('[');
    if (i < len) lcd.print(d[i]); else lcd.print('_');
    lcd.print(F("] "));
  }
}

void mostrarPistas() {
  char l2[17];
  snprintf(l2, sizeof l2, "P-1%u P-2%u P-3%u",
           pistaElegida[0] + 1, pistaElegida[1] + 1, pistaElegida[2] + 1);
  pantalla("Sus pistas:", l2);
  delay(2500);
}

// Devuelve true si el código es correcto
bool verificar(const uint8_t* d) {
  bool ok[3];
  bool todo = true;
  char l1[17];
  for (uint8_t i = 0; i < 3; i++) { ok[i] = (d[i] == codigo[i]); todo &= ok[i]; }
  if (todo) return true;

  // Retroalimentación por nivel: N1@ N2& N3@
  lcd.clear();
  lcd.setCursor(0, 0);
  for (uint8_t i = 0; i < 3; i++) {
    lcd.print('N'); lcd.print(i + 1);
    lcd.write((uint8_t)(ok[i] ? CH_OK : CH_NO));
    lcd.print(' ');
  }
  lcd.setCursor(0, 1);
  lcd.print(F("Casi! Revisen:"));
  vibrar(3, 150);
  sonar(330, 300);
  for (uint8_t r = 0; r < 3; r++)
    for (uint8_t i = 0; i < 3; i++) if (!ok[i]) parpadearLed(i, 1, true);
  delay(1200);

  for (uint8_t i = 0; i < 3; i++) {
    if (ok[i]) continue;
    snprintf(l1, sizeof l1, "Pista P-%u%u", i + 1, pistaElegida[i] + 1);
    pantalla(l1, "Repitan el reto");
    parpadearLed(i, 4, true);
    delay(1500);
  }
  return false;
}

void ingresarCodigo() {
  uint8_t d[3];
  uint8_t len = 0;
  char k;

  pantalla("Tienen 3 numeros", "Abran el cofre!");
  delay(2000);
  dibujarCodigo(d, len);

  while (true) {
    Entrada e = leer(k);
    if (abortar) return;

    bool confirmar = false;
    if (e == TECLA) {
      if (k >= '1' && k <= '9' && len < 3) { d[len++] = k - '0'; dibujarCodigo(d, len); }
      else if (k == '0')                   { pantalla("Solo numeros", "del 1 al 9"); delay(1200); dibujarCodigo(d, len); }
      else if (k == '*' && len > 0)        { len--; dibujarCodigo(d, len); }
      else if (k == 'B')                   { mostrarPistas(); dibujarCodigo(d, len); }
      else if (k == '#')                   confirmar = true;
    } else if (e == BTN_OK) {
      confirmar = true;
    } else if (e == BTN_NO && len > 0) {   // ✗ también borra
      len--; dibujarCodigo(d, len);
    }

    if (confirmar) {
      if (len < 3) { pantalla("Faltan numeros", ""); delay(1000); dibujarCodigo(d, len); continue; }
      if (verificar(d)) return;
      len = 0;
      dibujarCodigo(d, len);
    }
  }
}

// ============================================================
//                    FINAL Y MODO ADULTO
// ============================================================
void celebrar() {
  pantalla("   TESORO", "  ABIERTO! $ $");
  Serial.println(F("Cofre abierto"));
  moverServo(COFRE, SERVO_ABIERTO);
  sonar(523, 150); sonar(659, 150); sonar(784, 150); sonar(1047, 400);
  for (uint8_t r = 0; r < 6; r++) {
    for (uint8_t i = 0; i < 3; i++) { digitalWrite(PIN_LED[i], HIGH); delay(120); }
    for (uint8_t i = 0; i < 3; i++) { digitalWrite(PIN_LED[i], LOW);  delay(120); }
    if (r % 2 == 0) vibrar(1, 250);
  }
  for (uint8_t i = 0; i < 3; i++) digitalWrite(PIN_LED[i], HIGH);
  delay(1500);
  pantalla("Nuevo juego:", "cierren y @");
  esperarOK();
  if (abortar) return;
  moverServo(COFRE, SERVO_CERRADO);
  ledsApagados();
}

void modoAdulto() {
  enModoAdulto = true;
  abortar = true;
  Serial.println(F("MODO ADULTO"));
  for (uint8_t i = 0; i < 4; i++) moverServo(i, SERVO_ABIERTO);
  pantalla("Modo adulto:", "todo abierto");
  delay(1500);
  pantalla("Cierren todo", "y pulsen @");
  esperarOK();
  for (uint8_t i = 0; i < 4; i++) moverServo(i, SERVO_CERRADO);
  ledsApagados();
  enModoAdulto = false;
}

// ============================================================
//                       SETUP / LOOP
// ============================================================
void setup() {
  Serial.begin(9600);

  pinMode(PIN_BTN_OK, INPUT_PULLUP);
  pinMode(PIN_BTN_NO, INPUT_PULLUP);
  pinMode(PIN_VIBRA, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);
  analogWrite(PIN_VIBRA, 0);
  for (uint8_t i = 0; i < 3; i++) pinMode(PIN_LED[i], OUTPUT);

  for (uint8_t i = 0; i < 4; i++) moverServo(i, SERVO_CERRADO);  // todo a 0°

  lcd.init();
  lcd.backlight();
  lcd.createChar(CH_OK, bmpOk);
  lcd.createChar(CH_NO, bmpNo);
  lcd.createChar(CH_LLENO, bmpLleno);
  lcd.createChar(CH_VACIO, bmpVacio);
  lcd.createChar(CH_ENYE, bmpEnye);
  lcd.createChar(CH_CORAZON, bmpCorazon);
}

void loop() {
  abortar = false;
  bienvenida();
  if (abortar) return;

  for (uint8_t n = 0; n < 3; n++) {
    introNivel(n);        if (abortar) return;
    jugarNivel(n);        if (abortar) return;
    abrirCajaYPista(n);   if (abortar) return;
  }

  ingresarCodigo();       if (abortar) return;
  celebrar();
}