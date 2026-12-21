
const express = require("express");
const dns = require("dns").promises;
const net = require("net");
const { Readable } = require("stream");

const app = express();
const PORT = process.env.PORT || 10000;

// Check whether an IP address is publicly routable
function isPublicIP(ip) {
  if (net.isIPv4(ip)) {
    const p = ip.split(".").map(Number);

    return !(
      p[0] === 0 ||
      p[0] === 10 ||
      p[0] === 127 ||
      p[0] >= 224 ||
      (p[0] === 169 && p[1] === 254) ||
      (p[0] === 172 && p[1] >= 16 && p[1] <= 31) ||
      (p[0] === 192 && p[1] === 168) ||
      (p[0] === 100 && p[1] >= 64 && p[1] <= 127) ||
      (p[0] === 192 && p[1] === 0) ||
      (p[0] === 198 && (p[1] === 18 || p[1] === 19))
    );
  }

  if (net.isIPv6(ip)) {
    const first = parseInt(ip.split(":")[0] || "0", 16);
    return first >= 0x2000 && first <= 0x3fff;
  }

  return false;
}

// Validate destination
async function validateURL(url) {
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("Unsupported protocol");
  }

  if (
    !url.hostname ||
    url.username ||
    url.password ||
    url.port && !["80", "443"].includes(url.port)
  ) {
    throw new Error("Invalid destination");
  }

  const hostname = url.hostname.toLowerCase();

  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local")
  ) {
    throw new Error("Private destinations are blocked");
  }

  const addresses = net.isIP(hostname)
    ? [{ address: hostname }]
    : await dns.lookup(hostname, { all: true });

  if (!addresses.length || addresses.some(
    item => !isPublicIP(item.address)
  )) {
    throw new Error("Private or restricted destination");
  }
}

// Homepage
app.get("/", (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Web Proxy</title>
      <meta name="viewport" content="width=device-width, initial-scale=1">

      <style>
        * { box-sizing: border-box; }

        body {
          margin: 0;
          background: #101522;
          color: white;
          font-family: Arial, sans-serif;
          text-align: center;
          padding: 60px 15px;
        }

        h1 { font-size: 40px; }

        p { color: #aab5c8; }

        form {
          display: flex;
          gap: 8px;
          max-width: 650px;
          margin: 30px auto;
        }

        input {
          flex: 1;
          min-width: 0;
          padding: 15px;
          border: none;
          border-radius: 8px;
          font-size: 16px;
        }

        button {
          background: #477cff;
          color: white;
          border: none;
          border-radius: 8px;
          padding: 15px 24px;
          cursor: pointer;
          font-size: 16px;
        }

        button:hover { background: #3565dc; }
      </style>
    </head>

    <body>
      <h1>Web Proxy</h1>
      <p>Enter a website address to browse</p>

      <form action="/proxy" method="GET">
        <input
          name="url"
          placeholder="example.com"
          required
          autocomplete="url"
        >
        <button type="submit">Go</button>
      </form>
    </body>
    </html>
  `);
});

// Main proxy handler
app.all("/proxy", async (req, res) => {
  let input = String(req.query.url || "").trim();

  if (!input) {
    return res.status(400).send("Missing URL");
  }

  if (!/^https?:\/\//i.test(input)) {
    input = "https://" + input;
  }

  let target;

  try {
    target = new URL(input);
    await validateURL(target);
  } catch (error) {
    return res.status(400).send(
      "Invalid or restricted URL: " + error.message
    );
  }

  // Prepare outgoing headers
  const headers = { ...req.headers };

  delete headers.host;
  delete headers.connection;
  delete headers["content-length"];
  delete headers["transfer-encoding"];
  delete headers["accept-encoding"];

  headers.host = target.host;
  headers["accept-encoding"] = "identity";

  const controller = new AbortController();

  req.on("aborted", () => controller.abort());

  try {
    const options = {
      method: req.method,
      headers,
      redirect: "manual",
      signal: controller.signal
    };

    if (!["GET", "HEAD"].includes(req.method)) {
      options.body = req;
      options.duplex = "half";
    }

    // Fetch destination without automatically following redirects
    const upstream = await fetch(target.href, options);

    // Rewrite HTTP redirects
    const location = upstream.headers.get("location");

    if (location) {
      try {
        const destination = new URL(location, target);

        await validateURL(destination);

        const proxyURL =
          "/proxy?url=" +
          encodeURIComponent(destination.href);

        res.status(upstream.status);
        res.setHeader("Location", proxyURL);

        return res.end();
      } catch {
        return res.status(502).send(
          "Redirect destination is invalid or restricted."
        );
      }
    }

    // Copy response headers
    upstream.headers.forEach((value, name) => {
      if (
        ![
          "connection",
          "transfer-encoding",
          "content-length",
          "content-encoding",
          "location"
        ].includes(name.toLowerCase())
      ) {
        res.setHeader(name, value);
      }
    });

    // Forward cookies individually
    if (typeof upstream.headers.getSetCookie === "function") {
      const cookies = upstream.headers.getSetCookie();
      if (cookies.length) {
        res.setHeader("Set-Cookie", cookies);
      }
    }

    res.status(upstream.status);

    if (req.method === "HEAD" || !upstream.body) {
      return res.end();
    }

    // Stream the response
    Readable.fromWeb(upstream.body).pipe(res);

  } catch (error) {
    if (!res.headersSent) {
      res.status(502).send(
        "Proxy error: " + error.message
      );
    }
  }
});

// Start server
app.listen(PORT, "0.0.0.0", () => {
  console.log("Proxy running on port " + PORT);
});
