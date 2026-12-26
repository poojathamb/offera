import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { normalizeImage, readImageForm, MAX_MULTIPART_BYTES } from "../src/lib/image-upload.mjs";
import { allowedImageUrl } from "../src/lib/image-policy.mjs";

test("re-encodes valid images and strips metadata", async () => {
  const png = await sharp({create:{width:32,height:32,channels:3,background:"red"}}).png().toBuffer();
  const out = await normalizeImage(new File([png],"a.png",{type:"image/png"}));
  assert.equal(out.type,"image/webp");
  assert.equal((await sharp(Buffer.from(await out.arrayBuffer())).metadata()).format,"webp");
  await assert.rejects(normalizeImage(new File([png],"a.jpg",{type:"image/jpeg"})));
  await assert.rejects(normalizeImage(new File(["fake"],"a.png",{type:"image/png"})));
});

test("rejects oversized multipart requests before parsing", async () => {
  await assert.rejects(readImageForm(new Request("https://example.test",{
    method:"POST",headers:{"content-type":"multipart/form-data; boundary=x","content-length":String(MAX_MULTIPART_BYTES+1)},body:"x"
  })), e=>e.status===413);
});

test("image URLs require approved HTTPS hosts or local upload paths", () => {
  assert.equal(allowedImageUrl("https://res.cloudinary.com/demo/image/upload/v123/offera/a.webp","demo"),true);
  assert.equal(allowedImageUrl("https://res.cloudinary.com/other/image/upload/v123/a","demo"),false);
  assert.equal(allowedImageUrl("https://images.pexels.com/photos/123/a.jpeg"),true);
  for(const u of ["http://images.pexels.com/photos/1/a","https://images.pexels.com.evil.test/photos/1/a","https://evil.test/a","javascript:alert(1)","/api/v1/uploads?name=../x"]) assert.equal(allowedImageUrl(u,"demo"),false);
});
