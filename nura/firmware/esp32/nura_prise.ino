/*
  Nœud ESP32 sur le même contrat MQTT que le banc.
  Topics :
    nura/v1/demo/devices/esp-prise/telemetry
    nura/v1/demo/devices/esp-prise/command
  Bibliothèque : PubSubClient + ArduinoJson + DHT sensor library.
  Remplace WIFI_SSID et WIFI_PASSWORD avant de flasher.
*/

#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <DHT.h>

const char* WIFI_SSID = "maison";
const char* WIFI_PASSWORD = "changeme";
const char* MQTT_HOST = "192.168.1.20";
const int MQTT_PORT = 1883;
const int PIN_RELAIS = 26;
const int PIN_DHT = 27;

DHT dht(PIN_DHT, DHT22);
WiFiClient wifi;
PubSubClient mqtt(wifi);

void annoncer() {
  JsonDocument doc;
  doc["origine"] = "esp32";
  doc["id"] = "esp-prise";
  doc["nom"] = "Prise ESP32";
  doc["zone_id"] = "salon";
  doc["essential"] = false;
  doc["deferrable"] = false;
  doc["nominal_w"] = 40;
  doc["mesures"] = "temperature,power_w";
  doc["limites"] = "power_w_max:40";
  JsonArray caps = doc["capacites"].to<JsonArray>();
  caps.add("power");
  char buffer[320];
  serializeJson(doc, buffer, sizeof(buffer));
  mqtt.publish("nura/v1/demo/devices/register", buffer);
}

void publier() {
  float temperature = dht.readTemperature();
  if (isnan(temperature)) temperature = 21.0;
  bool allume = digitalRead(PIN_RELAIS) == HIGH;
  JsonDocument doc;
  doc["joignable"] = true;
  JsonObject etat = doc["etat"].to<JsonObject>();
  etat["power"] = allume ? 1 : 0;
  etat["power_w"] = allume ? 40 : 0;
  etat["temperature"] = temperature;
  char buffer[256];
  serializeJson(doc, buffer, sizeof(buffer));
  mqtt.publish("nura/v1/demo/devices/esp-prise/telemetry", buffer);
}

void recevoir(char* topic, byte* payload, unsigned int length) {
  JsonDocument doc;
  if (deserializeJson(doc, payload, length)) return;
  const char* capacite = doc["capacite"];
  float valeur = doc["valeur"] | 0;
  if (capacite && String(capacite) == "power") {
    digitalWrite(PIN_RELAIS, valeur >= 1 ? HIGH : LOW);
    publier();
  }
}

void reconnecter() {
  while (!mqtt.connected()) {
    if (mqtt.connect("nura-esp-prise")) {
  mqtt.subscribe("nura/v1/demo/devices/esp-prise/command");
  annoncer();
  publier();
    } else {
      delay(2000);
    }
  }
}

void setup() {
  pinMode(PIN_RELAIS, OUTPUT);
  digitalWrite(PIN_RELAIS, LOW);
  dht.begin();
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  while (WiFi.status() != WL_CONNECTED) delay(400);
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(recevoir);
}

void loop() {
  if (!mqtt.connected()) reconnecter();
  mqtt.loop();
  static unsigned long dernier = 0;
  if (millis() - dernier > 2000) {
    dernier = millis();
    publier();
  }
}
