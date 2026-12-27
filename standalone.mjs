import fs from "node:fs";
let html = fs.readFileSync("dist/index.html", "utf8");
function asset(path) {
  return fs.readFileSync("dist/" + path, "utf8");
}
const script = asset(html.match(/src="(.+?\.js)"/)[1]);
html = html
  .replace(/<script[^>]+><\/script>/, "")
  .replace(
    /<link[^>]*href="(.+?\.css)">/,
    (_, path) => "<style>" + asset(path) + "</style>",
  );
html = html.replace(
  "</body>",
  () =>
    '<script type="module">' +
    script.replaceAll("</script", "<\\/script") +
    "</script></body>",
);
const licenses = [
  ["fflate", "fflate/LICENSE"],
  ["PeerJS", "peerjs/LICENSE"],
  ["peerjs-js-binarypack", "peerjs-js-binarypack/LICENSE"],
  ["@msgpack/msgpack", "@msgpack/msgpack/LICENSE"],
  ["eventemitter3", "eventemitter3/LICENSE"],
  ["webrtc-adapter", "webrtc-adapter/LICENSE.md"],
  ["sdp", "sdp/LICENSE"],
];
for (const [name, path] of licenses) {
  fs.appendFileSync(
    "dist/NOTICE.txt",
    "\n=== " +
      name +
      " ===\n" +
      fs.readFileSync("node_modules/" + path, "utf8"),
  );
}
fs.writeFileSync("martiGiochi.html", html);
const notice = asset("NOTICE.txt").replaceAll("--", "- -");
fs.appendFileSync("martiGiochi.html", "\n<!--\n" + notice + "\n-->\n");
