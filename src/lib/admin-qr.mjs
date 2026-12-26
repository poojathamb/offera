import QRCode from "qrcode";

export function adminAuthenticatorUri(email, secret) {
  return "otpauth://totp/" + encodeURIComponent("OfferA:" + email) +
    "?secret=" + secret + "&issuer=OfferA&algorithm=SHA1&digits=6&period=30";
}

// Generate the image locally so the enrollment secret never goes to a QR service.
export async function adminEnrollmentQr(uri) {
  return QRCode.toDataURL(uri, {
    errorCorrectionLevel: "M",
    margin: 4,
    width: 320,
    type: "image/png",
  });
}
