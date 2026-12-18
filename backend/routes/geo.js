const router = require("express").Router();
const geoController = require("../controllers/geoController");

router.get("/provinces", geoController.provinces);
router.get("/districts", geoController.districts);
router.get("/schools", geoController.schools);
router.get("/trades", geoController.trades);
router.get("/levels", geoController.levels);
router.get("/filters", geoController.filters);
router.get("/admin/directory", geoController.adminDirectory);

module.exports = router;