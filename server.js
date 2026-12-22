const express = require("express");
const http = require("http");
const path = require("path");
const { scramjetPath } = require("@mercuryworkshop/scramjet/path");
const { libcurlPath } = require("@mercuryworkshop/libcurl-transport");
const { baremuxPath } = require("@mercuryworkshop/bare-mux/node");
const { server: wisp } = require("@mercuryworkshop/wisp-js/server");

const app = express();
const PORT = process.env.PORT || 10000;

wisp.options.allow_udp_streams = false;

// Scramjet needs these two headers on every page
app.use((req, res, next) => {
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
  next();
});

app.use(express.static(path.join(__dirname, "public")));
app.use("/scram/", express.static(scramjetPath));
app.use("/libcurl/", express.static(libcurlPath));
app.use("/baremux/", express.static(baremuxPath));

const server = http.createServer(app);

server.on("upgrade", (req, socket, head) => {
  if (req.url.endsWith("/wisp/")) wisp.routeRequest(req, socket, head);
  else socket.end();
});

server.listen(PORT, "0.0.0.0", () => console.log("Proxy listening on " + PORT));
