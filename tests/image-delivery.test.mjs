import test from "node:test";
import assert from "node:assert/strict";
import { imageProps } from "../src/lib/image-delivery.mjs";
import { cloudinaryConfigured, uploadImage } from "../src/lib/cloudinary.mjs";

const base = "https://res.cloudinary.com/example/image/upload/";
test("versioned images adapt to the card or thumbnail without rewriting other URLs", () => {
  const url = base + "v123/offera/photo.jpg";
  const card = imageProps(url, 800, "300px");
  assert.equal(card.src, base + "f_auto,q_auto,c_limit,w_800/v123/offera/photo.jpg");
  assert.match(card.srcSet, /w_240.* 240w/);
  assert.equal(card.sizes, "300px");
  assert.match(imageProps(url, 80).srcSet, /w_160.* 2x/);
  for (const src of [card.src, "/api/v1/uploads?name=old.png", "https://example.org/image.jpg"]) {
    assert.deepEqual(imageProps(src, 80), { src });
  }
  const demo = imageProps("https://images.pexels.com/photos/1/test.jpg?w=1200&h=600", 96);
  assert.match(demo.src, /w=96&h=48/);
});

test("upload signs server-side, sends no secret and handles provider failure", async t => {
  const previous = process.env.CLOUDINARY_URL;
  t.after(() => {
    if (previous === undefined) delete process.env.CLOUDINARY_URL;
    else process.env.CLOUDINARY_URL = previous;
  });
  process.env.CLOUDINARY_URL = "invalid";
  assert.equal(cloudinaryConfigured(), false);
  const secret = crypto.randomUUID();
  process.env.CLOUDINARY_URL = "cloudinary://123:" + secret + "@example";
  assert.equal(cloudinaryConfigured(), true);
  const file = new File(["test"], "test.png", { type: "image/png" });
  const request = t.mock.method(globalThis, "fetch", async (url, { body }) => {
    assert.equal(url, "https://api.cloudinary.com/v1_1/example/image/upload");
    assert.ok(!Array.from(body.values()).includes(secret));
    assert.match(body.get("signature"), /^[0-9a-f]{64}$/);
    const id = body.get("public_id");
    return Response.json({ public_id: id, secure_url: base + "v123/" + id + ".png" });
  });
  assert.match(await uploadImage(file), /v123\/offera\//);
  request.mock.mockImplementation(async () => new Response(null, { status: 401 }));
  await assert.rejects(uploadImage(file), /upload failed/);
});
