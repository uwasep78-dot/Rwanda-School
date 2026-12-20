require("dotenv").config();
const { createApp } = require("./app");
const connectDB = require("./config/db");
const { ensureConfiguredAdmin } = require("./services/adminBootstrap");

const app = createApp();
const PORT = process.env.PORT || 8080;

connectDB()
  .then(() => {
    // Listen as soon as the database connection is ready. Seeding the geo directory
    // during every web-service boot can race when Render starts multiple instances.
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on port ${PORT}`);

      // Admin bootstrap is optional and must not prevent the API from serving requests.
      ensureConfiguredAdmin()
        .then((admin) => {
          console.log("Admin bootstrap status:", admin.status);
        })
        .catch((err) => {
          console.error("Admin bootstrap failed:", err.stack || err.message);
        });
    });
  })
  .catch((err) => {
    console.error(
      "MongoDB connection failed; API not started:",
      err.stack || err.message
    );
    process.exit(1);
  });
