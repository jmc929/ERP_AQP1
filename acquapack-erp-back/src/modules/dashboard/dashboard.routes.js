const express = require("express");
const { obtenerKpis } = require("./dashboard.controller");

const dashboardRoutes = express.Router();

dashboardRoutes.get("/kpis", obtenerKpis);

module.exports = { dashboardRoutes };
