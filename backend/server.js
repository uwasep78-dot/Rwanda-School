require("dotenv").config();
const { createApp } = require("./app");
const connectDB = require("./config/db");

const app = createApp();
const PORT = process.env.PORT || 8080;

connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch(() => {
    console.error("Server startup aborted because MongoDB is unavailable.");
    process.exit(1);
  });