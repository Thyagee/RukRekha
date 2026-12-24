/**
 * Plays the part of a soil sensor: npm run sensor:simulate -- RR-XXXXXX [minutes between readings] [site]
 * Runs until you stop it. The site keeps one reading for each 10 minutes of the last two days.
 * A real ESP32 would send the same body and signature with "simulated": false.
 */
import { sensorSignature } from "@/lib/services/sensors";

const [code, minutes = "10", site = "http://localhost:3000"] = process.argv.slice(2);
const secret = process.env.SENSOR_SECRET;
if (!code || !secret) throw new Error("Usage: npm run sensor:simulate -- RR-XXXXXX [minutes] [site], with SENSOR_SECRET set");

let moisture = 40;
for (;;) {
  moisture = Math.min(80, Math.max(12, moisture + (Math.random() < 0.05 ? 15 : -Math.random())));
  const body = JSON.stringify({
    code,
    at: new Date().toISOString(),
    soilMoisture: Math.round(moisture * 10) / 10,
    airTemperature: Math.round((27 + Math.random() * 4) * 10) / 10,
    humidity: Math.round(70 + Math.random() * 15),
    simulated: true,
  });
  const res = await fetch(`${site}/api/sensors`, { method: "POST", headers: { "Content-Type": "application/json", "x-signature": sensorSignature(secret, body) }, body });
  console.log(res.status, body, res.ok ? "" : await res.text());
  if (!res.ok) process.exit(1);
  await new Promise((r) => setTimeout(r, Number(minutes) * 60_000));
}
