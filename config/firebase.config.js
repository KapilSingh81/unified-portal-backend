import { existsSync, readFileSync } from "fs";
import { fileURLToPath } from "url";
import { cert, initializeApp } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import "dotenv/config";

const KEY_PATH = process.env.FIREBASE_SERVICE_ACCOUNT_PATH
    || fileURLToPath(new URL("./firebase-service-account.json", import.meta.url));

/** False on a server without the Firebase key: it cannot send any notification. */
export const hasFcmKey = () => existsSync(KEY_PATH);

let messaging = null;

/** Created on first use, so a missing key file stops only notifications and not the whole API. */
export const getFcm = () => {
    if (!messaging) {
        const serviceAccount = JSON.parse(readFileSync(KEY_PATH, "utf8"));
        messaging = getMessaging(initializeApp({ credential: cert(serviceAccount) }));
    }
    return messaging;
};
