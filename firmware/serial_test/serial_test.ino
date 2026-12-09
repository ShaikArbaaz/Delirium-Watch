/*
  DeliriumWatch - serial TEST sketch (no sensors needed)
  Upload this alone. It sends one fake reading per second at 115200 baud:
      {"hr":72,"spo2":98,"temp":36.8,"motion":0.12,"finger":1,"ir":60000}
  If the web page's Live prediction shows these numbers, the website is fine
  and the problem is in the sketch/wiring that was on your board before.
  Close the Serial Monitor before using the website.
*/
void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println("# serial test started");
}
void loop() {
  Serial.println("{\"hr\":72,\"spo2\":98,\"temp\":36.8,\"motion\":0.12,\"finger\":1,\"ir\":60000}");
  delay(1000);
}
