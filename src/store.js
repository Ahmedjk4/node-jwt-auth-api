const fs = require("fs")
const path = require("path")

const dataDir = path.join(__dirname, "..", "data")
const usersFile = path.join(dataDir, "users.json")
const notesFile = path.join(dataDir, "notes.json")

function ensureFile(file, value) {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true })
  }
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, JSON.stringify(value, null, 2))
  }
}

function readJson(file, fallback) {
  ensureFile(file, fallback)
  try {
    return JSON.parse(fs.readFileSync(file, "utf-8"))
  } catch (err) {
    return fallback
  }
}

function writeJson(file, value) {
  ensureFile(file, [])
  fs.writeFileSync(file, JSON.stringify(value, null, 2))
}

function getUsers() {
  return readJson(usersFile, [])
}

function saveUsers(users) {
  writeJson(usersFile, users)
}

function getNotes() {
  return readJson(notesFile, [])
}

function saveNotes(notes) {
  writeJson(notesFile, notes)
}

module.exports = {
  getUsers,
  saveUsers,
  getNotes,
  saveNotes
}
