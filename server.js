const express = require("express");
const http = require("http");
const crypto = require("crypto");
const path = require("path");
const { scramjetPath } = require("@mercuryworkshop/scramjet/path");
const { libcurlPath } = require("@mercuryworkshop/libcurl-transport");
const { baremuxPath } = require("@mercuryworkshop/bare-mux/node");
const { server: wisp } = require("@mercuryworkshop/wisp-js/server");

const app = express();
const PORT = process.env.PORT || 10000;

wisp.options.allow_udp_streams = false;


// Set PROXY_PASSWORD in Render's environment settings (never in this file)
const PASSWORD = process.env.PROXY_PASSWORD;
if (!PASSWORD) {
  console.error("Set the PROXY_PASSWORD environment variable first.");
  process.exit(1);
}
const TOKEN = crypto.createHmac("sha256", PASSWORD).update("proxy-login").digest("hex");
const loggedIn = (req) => (req.headers.cookie || "").split("; ").includes("auth=" + TOKEN);

const loginPage = (message = "") => `<!DOCTYPE html>
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Log in</title>
<body style="background:#101522;color:white;font-family:Arial;text-align:center;padding:60px 15px">
<form method="post" action="/login">
  <input type="password" name="password" placeholder="Password" required style="padding:12px">
  <button style="padding:12px">Enter</button>
</form>
<p>${message}</p>`;

// Slows down password guessing: 10 wrong tries locks logins for 10 minutes
let fails = 0;
app.post("/login", express.urlencoded({ extended: false }), (req, res) => {
  if (fails >= 10) return res.status(429).send(loginPage("Too many tries. Wait 10 minutes."));
  if (req.body?.password !== PASSWORD) {
    if (++fails === 10) setTimeout(() => (fails = 0), 10 * 60 * 1000);
    return res.status(401).send(loginPage("Wrong password."));
  }
  fails = 0;
  res.setHeader("Set-Cookie", `auth=${TOKEN}; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000` +
    (process.env.RENDER ? "; Secure" : ""));
  res.redirect("/");
});

app.use((req, res, next) => {
  if (loggedIn(req)) return next();
  res.status(401).send(loginPage());
});

app.use(express.static(path.join(__dirname, "public")));
app.use("/scram/", express.static(scramjetPath));
app.use("/libcurl/", express.static(libcurlPath));
app.use("/baremux/", express.static(baremuxPath));

const server = http.createServer(app);

server.on("upgrade", (req, socket, head) => {
  if (loggedIn(req) && req.url.endsWith("/wisp/")) wisp.routeRequest(req, socket, head);
  else socket.end();
});

server.listen(PORT, "0.0.0.0", () => console.log("Proxy listening on " + PORT));
