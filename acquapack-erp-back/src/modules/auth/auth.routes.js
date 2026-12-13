const express = require("express");
const { login, obtenerPerfilActual } = require("./auth.controller");
const { requireAuth } = require("../../common/middlewares/auth");

const authRoutes = express.Router();

authRoutes.post("/login", login);
authRoutes.get("/me", requireAuth, obtenerPerfilActual);

module.exports = { authRoutes };

