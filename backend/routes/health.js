const router = require("express").Router();

router.get("/", (req, res) => {
  res.json({ status: "UP", application: "InternConnect Rwanda API" });
});

module.exports = router;
