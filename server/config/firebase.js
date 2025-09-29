const admin = require("firebase-admin");

const serviceAccount = require("./macrowise-prototype-firebase-adminsdk-fbsvc-2c42522b64.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

module.exports = admin;
