const fs = require("fs"),
  { Resvg } = require("@resvg/resvg-js");
const sizes = [16, 24, 32, 48, 64, 128, 256],
  header = Buffer.alloc(6 + 16 * sizes.length);
header[2] = 1;
header[4] = sizes.length;
let offset = header.length;
const pngs = sizes.map((width, i) => {
  const png = new Resvg(fs.readFileSync("assets/logo.svg"), {
    fitTo: { mode: "width", value: width },
  })
    .render()
    .asPng();
  let p = 6 + 16 * i;
  header[p] = header[p + 1] = width;
  header[p + 4] = 1;
  header[p + 6] = 32;
  header.writeUInt32LE(png.length, p + 8);
  header.writeUInt32LE(offset, p + 12);
  offset += png.length;
  return png;
});
fs.writeFileSync("assets/icon.ico", Buffer.concat([header, ...pngs]));
for (const name of ["plus-jakarta-sans", "jetbrains-mono", "lucide"]) {
  const dir =
    "node_modules/" +
    (name === "lucide" ? "" : "@fontsource-variable/") +
    name +
    "/";
  const file =
    name === "lucide"
      ? "dist/umd/lucide.min.js"
      : "files/" + name + "-latin-wght-normal.woff2";
  fs.copyFileSync(dir + file, "assets/" + file.split("/").pop());
  fs.copyFileSync(
    dir + fs.readdirSync(dir).find((f) => /^license/i.test(f)),
    "assets/" + name + "-license.txt",
  );
}
