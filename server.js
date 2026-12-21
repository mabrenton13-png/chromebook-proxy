const express = require("express");
const http = require("http");
const path = require("path");
const { uvPath } = require("@titaniumnetwork-dev/ultraviolet");
const { baremuxPath } = require("@mercuryworkshop/bare-mux/node");
const { epoxyPath } = require("@mercuryworkshop/epoxy-transport");
const { server: wisp } = require("@mercuryworkshop/wisp-js/server");

const app = express();
const PORT = process.env.PORT || 10000;

// public/ goes first so our uv.config.js replaces the default one
app.use(express.static(path.join(__dirname, "public")));
app.use("/uv/", express.static(uvPath));
app.use("/baremux/", express.static(baremuxPath));
app.use("/epoxy/", express.static(epoxyPath));

const server = http.createServer(app);

// Websocket tunnel that carries the proxied traffic
server.on("upgrade", (req, socket, head) => {
  if (req.url.endsWith("/wisp/")) wisp.routeRequest(req, socket, head);
  else socket.end();
});

server.listen(PORT, "0.0.0.0", () => console.log("Proxy listening on " + PORT));
