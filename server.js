
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 10000;

const uv = require("@titaniumnetwork-dev/ultraviolet");

app.use(express.static(path.join(__dirname, "public")));

app.use("/uv/", express.static(
  path.join(
    path.dirname(require.resolve(
      "@titaniumnetwork-dev/ultraviolet"
    )),
    "dist"
  )
));

app.get("/", (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Web Proxy</title>
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <style>
        body {
          background: #101522;
          color: white;
          font-family: Arial;
          text-align: center;
          padding: 60px 15px;
        }
        input {
          padding: 15px;
          width: 60%;
          border: none;
          border-radius: 8px;
        }
        button {
          padding: 15px;
          background: #477cff;
          color: white;
          border: none;
          border-radius: 8px;
        }
      </style>
    </head>
    <body>
      <h1>Web Proxy</h1>
      <p>Enter a website address</p>
      <form id="search">
        <input id="url" placeholder="example.com" required>
        <button>Go</button>
      </form>

      <script>
        document.getElementById("search").onsubmit = (e) => {
          e.preventDefault();

          let url = document.getElementById("url").value.trim();

          if (!/^https?:\\/\\//i.test(url)) {
            url = "https://" + url;
          }

          try {
            const parsed = new URL(url);

            if (!["http:", "https:"].includes(parsed.protocol)) {
              throw new Error("Invalid URL");
            }

            location.href = "/uv/service/" +
              __encodeURIComponent(parsed.href);
          } catch {
            alert("Please enter a valid website address.");
          }
        };
      </script>
    </body>
    </html>
  `.replace("__encodeURIComponent", "encodeURIComponent"));
});

app.listen(PORT, "0.0.0.0", () => {
  console.log("Proxy listening on " + PORT);
});
