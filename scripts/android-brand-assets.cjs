const sharp = require("sharp");
const fs = require("node:fs");
const path = require("node:path");
const root = "android/app/src/main/res";
async function main() {
  for (const density of ["mdpi","hdpi","xhdpi","xxhdpi","xxxhdpi"]) {
    const dir = path.join(root, "mipmap-" + density);
    for (const name of ["ic_launcher","ic_launcher_round","ic_launcher_foreground"]) {
      const file = path.join(dir, name + ".png");
      const { width, height } = await sharp(file).metadata();
      const size = Math.round(Math.min(width,height) * (name.includes("foreground") ? .48 : .68));
      const mark = await sharp("public/icon.svg").resize(size,size).png().toBuffer();
      await sharp({create:{width,height,channels:4,background:name.includes("foreground") ? "#00000000" : "#ffffff"}})
        .composite([{input:mark,gravity:"centre"}]).png().toFile(file + ".tmp");
      fs.renameSync(file + ".tmp", file);
    }
  }
  for (const dir of fs.readdirSync(root).filter(x => x.startsWith("drawable"))) {
    const file = path.join(root,dir,"splash.png");
    if (!fs.existsSync(file)) continue;
    const {width,height} = await sharp(file).metadata();
    const size = Math.round(Math.min(width,height)*.18);
    const mark = await sharp("public/icon.svg").resize(size,size).png().toBuffer();
    await sharp({create:{width,height,channels:4,background:"#ffffff"}})
      .composite([{input:mark,gravity:"centre"}]).png().toFile(file+".tmp");
    fs.renameSync(file+".tmp",file);
  }
}
main().catch(e=>{console.error(e);process.exitCode=1});
