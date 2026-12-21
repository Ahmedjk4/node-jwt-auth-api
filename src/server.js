require("dotenv").config()
const express = require("express")
const bcrypt = require("bcryptjs")
const cookieParser = require("cookie-parser")
const jwt = require("jsonwebtoken")
const crypto = require("crypto")
const { getUsers, saveUsers, getNotes, saveNotes } = require("./store")
const { makeAccessToken, makeRefreshToken, authRequired, requireRole } = require("./auth")

const app = express()
app.use(express.json())
app.use(cookieParser())

app.get("/health", (req, res) => {
  res.json({ ok: true })
})

app.post("/api/auth/register", async (req, res) => {
  const email = (req.body.email || "").trim().toLowerCase()
  const password = req.body.password || ""
  const name = (req.body.name || "").trim()

  if (!email || !password || !name) {
    return res.status(400).json({ message: "name, email and password are required" })
  }
  if (password.length < 6) {
    return res.status(400).json({ message: "password must be at least 6 chars" })
  }

  const users = getUsers()
  const exists = users.find((u) => u.email === email)
  if (exists) {
    return res.status(409).json({ message: "email already used" })
  }

  const passwordHash = await bcrypt.hash(password, 10)
  const user = {
    id: crypto.randomUUID(),
    name,
    email,
    passwordHash,
    role: users.length === 0 ? "admin" : "user",
    refreshTokens: [],
    createdAt: new Date().toISOString()
  }

  users.push(user)
  saveUsers(users)

  res.status(201).json({ id: user.id, name: user.name, email: user.email, role: user.role })
})

app.post("/api/auth/login", async (req, res) => {
  const email = (req.body.email || "").trim().toLowerCase()
  const password = req.body.password || ""

  const users = getUsers()
  const user = users.find((u) => u.email === email)
  if (!user) {
    return res.status(401).json({ message: "invalid credentials" })
  }

  const ok = await bcrypt.compare(password, user.passwordHash)
  if (!ok) {
    return res.status(401).json({ message: "invalid credentials" })
  }

  const accessToken = makeAccessToken(user)
  const refreshToken = makeRefreshToken(user)
  user.refreshTokens.push(refreshToken)
  saveUsers(users)

  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000
  })

  res.json({
    accessToken,
    user: { id: user.id, name: user.name, email: user.email, role: user.role }
  })
})

app.post("/api/auth/refresh", (req, res) => {
  const token = req.cookies.refreshToken
  if (!token) {
    return res.status(401).json({ message: "missing refresh token" })
  }

  let payload
  try {
    payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET)
  } catch (err) {
    return res.status(401).json({ message: "invalid refresh token" })
  }

  const users = getUsers()
  const user = users.find((u) => u.id === payload.sub)
  if (!user || !user.refreshTokens.includes(token)) {
    return res.status(401).json({ message: "refresh token not active" })
  }

  user.refreshTokens = user.refreshTokens.filter((t) => t !== token)
  const accessToken = makeAccessToken(user)
  const refreshToken = makeRefreshToken(user)
  user.refreshTokens.push(refreshToken)
  saveUsers(users)

  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000
  })

  res.json({ accessToken })
})

app.post("/api/auth/logout", (req, res) => {
  const token = req.cookies.refreshToken
  if (token) {
    try {
      const payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET)
      const users = getUsers()
      const user = users.find((u) => u.id === payload.sub)
      if (user) {
        user.refreshTokens = user.refreshTokens.filter((t) => t !== token)
        saveUsers(users)
      }
    } catch (err) {
    }
  }

  res.clearCookie("refreshToken")
  res.json({ message: "logged out" })
})

app.get("/api/me", authRequired, (req, res) => {
  const users = getUsers()
  const user = users.find((u) => u.id === req.user.sub)
  if (!user) {
    return res.status(404).json({ message: "user not found" })
  }
  res.json({ id: user.id, name: user.name, email: user.email, role: user.role })
})

app.get("/api/notes", authRequired, (req, res) => {
  const notes = getNotes().filter((n) => n.userId === req.user.sub)
  res.json(notes)
})

app.post("/api/notes", authRequired, (req, res) => {
  const title = (req.body.title || "").trim()
  const body = (req.body.body || "").trim()
  if (!title) {
    return res.status(400).json({ message: "title is required" })
  }

  const notes = getNotes()
  const note = {
    id: crypto.randomUUID(),
    userId: req.user.sub,
    title,
    body,
    createdAt: new Date().toISOString()
  }
  notes.unshift(note)
  saveNotes(notes)
  res.status(201).json(note)
})

app.delete("/api/notes/:id", authRequired, (req, res) => {
  const notes = getNotes()
  const note = notes.find((n) => n.id === req.params.id)
  if (!note) {
    return res.status(404).json({ message: "note not found" })
  }
  if (note.userId !== req.user.sub && req.user.role !== "admin") {
    return res.status(403).json({ message: "forbidden" })
  }

  saveNotes(notes.filter((n) => n.id !== req.params.id))
  res.json({ message: "deleted" })
})

app.get("/api/admin/users", authRequired, requireRole("admin"), (req, res) => {
  const users = getUsers().map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    createdAt: u.createdAt
  }))
  res.json(users)
})

app.use((req, res) => {
  res.status(404).json({ message: "not found" })
})

const port = process.env.PORT || 4000
app.listen(port, () => {
  console.log(`API running on port ${port}`)
})
