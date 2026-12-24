import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.DATA_BACKEND = "local";
process.env.LOCAL_DATA_DIR = mkdtempSync(join(tmpdir(), "rukrekha-test-"));
process.env.SESSION_SECRET = "test-only-session-secret-0123456789abcdef";
process.env.SENSOR_SECRET = "test-only-sensor-secret-0123456789abcdef";
process.env.SITE_URL = "https://rukrekha.test";
