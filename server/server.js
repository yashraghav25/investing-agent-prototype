// Starts the Node.js server
import config, { assertRequiredConfig } from "./config/env.js";
import connectDB from "./config/db.js";
import app from "./app.js";

assertRequiredConfig();
await connectDB();

// Render injects PORT; bind to all interfaces.
app.listen(config.port, "0.0.0.0", () =>
  console.log(`Server running on port ${config.port}`)
);
