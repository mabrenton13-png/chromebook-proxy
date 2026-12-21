
const express = require("express");
const { createProxyMiddleware } = require("http-proxy-middleware");

const app = express();
const PORT = process.env.PORT || 10000;

// Homepage
app.get("/", (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Web Proxy</title>
      <meta name="viewport" content="width=device-width, initial-scale=1">

      <style>
        * {
          box-sizing: border-box;
        }

        body {
          background: #101522;
          color: white;
          font-family: Arial, sans-serif;
          text-align: center;
          padding: 40px 15px;
        }

        h1 {
          font-size: 36px;
        }

        p {
          color: #b5bfd2;
        }

        form {
          display: flex;
          justify-content: center;
          gap: 8px;
          max-width: 650px;
          margin: 30px auto;
        }

        input {
          flex: 1;
          min-width: 0;
          padding: 14px;
          border-radius: 8px;
          border: none;
          font-size: 16px;
        }

        button {
          padding: 14px 22px;
          border: none;
          border-radius: 8px;
          background: #477cff;
          color: white;
          font-size: 16px;
          cursor: pointer;
        }

        button:hover {
          background: #3565dc;
        }
      </style>
    </head>

    <body>
      <h1>Web Proxy</h1>
      <p>Enter a website address to visit</p>

      <form action="/proxy" method="GET">
        <input
          name="url"
          placeholder="example.com"
          required
        >

        <button type="submit">Go</button>
      </form>
    </body>
    </html>
  `);
});

// Proxy
app.use("/proxy", (req, res, next) => {
  let input = String(req.query.url || "").trim();

  // Automatically add HTTPS
  if (!/^https?:\/\//i.test(input)) {
    input = "https://" + input;
  }

  let target;

  try {
    target = new URL(input);

    if (!["http:", "https:"].includes(target.protocol)) {
      return res.status(400).send("Invalid URL");
    }

    if (!target.hostname || target.username || target.password) {
      return res.status(400).send("Invalid URL");
    }
  } catch {
    return res.status(400).send("Invalid URL");
  }

  return createProxyMiddleware({
    target: target.origin,
    changeOrigin: true,

    pathRewrite: () => target.pathname + target.search,

    on: {
      proxyRes(proxyRes) {
        const location = proxyRes.headers.location;

        if (!location) return;

        try {
          const destination = new URL(location, target);

          if (
            destination.protocol !== "http:" &&
            destination.protocol !== "https:"
          ) {
            return;
          }

          proxyRes.headers.location =
            "/proxy?url=" +
            encodeURIComponent(destination.href);

        } catch {
          // Ignore invalid redirect destinations
        }
      }
    }
  })(req, res, next);
});

// Start server
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Proxy running on port ${PORT}`);
});
