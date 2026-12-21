
const express = require("express");
const { createProxyMiddleware } = require("http-proxy-middleware");

const app = express();
const PORT = process.env.PORT || 10000;

app.get("/", (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Web Proxy</title>
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <style>
        body {
          background: #101522;
          color: white;
          font-family: Arial;
          text-align: center;
          padding: 40px 15px;
        }
        input {
          width: 65%;
          padding: 14px;
          border-radius: 8px;
          border: none;
        }
        button {
          padding: 14px;
          border: none;
          border-radius: 8px;
          background: #477cff;
          color: white;
          cursor: pointer;
        }
      </style>
    </head>
    <body>
      <h1>Web Proxy</h1>
      <p>Enter a website to visit</p>
      <form action="/proxy" method="GET">
        <input name="url" placeholder="https://example.com" required>
        <button>Go</button>
      </form>
    </body>
    </html>
  `);
});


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
  } catch {
    return res.status(400).send("Invalid URL");
  }

  return createProxyMiddleware({
    target: target.origin,
    changeOrigin: true,

    // Preserve the destination's path and query
    pathRewrite: () => target.pathname + target.search,

    // Intercept redirects
    on: {
      proxyRes(proxyRes) {
        const location = proxyRes.headers.location;

        if (!location) return;

        try {
          // Resolve relative redirects
          const destination = new URL(location, target);

          if (
            destination.protocol !== "http:" &&
            destination.protocol !== "https:"
          ) return;

          // Keep navigation inside our proxy
          proxyRes.headers.location =
            "/proxy?url=" + encodeURIComponent(destination.href);

        } catch {
          // Leave invalid redirects unchanged
        }
      }
    }
  })(req, res, next);
});


// Automatically add HTTPS if no protocol is provided
if (!/^https?:\/\//i.test(input)) {
  input = "https://" + input;
}

target = new URL(input);
    if (!["http:", "https:"].includes(target.protocol)) {
      return res.status(400).send("Invalid URL");
    }
  } catch {
    return res.status(400).send("Please enter a valid URL");
  }

  return createProxyMiddleware({
    target: target.origin,
    changeOrigin: true,
    pathRewrite: () => target.pathname + target.search
  })(req, res, next);
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Proxy running on port ${PORT}`);
});
