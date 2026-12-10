import { fileURLToPath } from "node:url";
import { config } from "dotenv";

const local = fileURLToPath(new URL("../.env.local", import.meta.url));
const defaults = fileURLToPath(new URL("../.env", import.meta.url));
config({ path: [local, defaults], quiet: true });