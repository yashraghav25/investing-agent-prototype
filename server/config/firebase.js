import admin from "firebase-admin";
import serviceAccount from "./macrowise-prototype-firebase-adminsdk-fbsvc-2c42522b64.json" with { type: "json" };

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

export default admin;
