// Local dev server with live reload (npm start). Not loaded by index.html.
const path = require("path");

const root = path.join(__dirname, "..");

module.exports = {
  server: { baseDir: root },
  files: ["index.html", "css/**/*", "js/**/*", "algorithms/**/*", "images/**/*"],
  notify: false
};
