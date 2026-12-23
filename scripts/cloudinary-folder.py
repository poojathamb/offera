"""One-time Cloudinary setup. Run from the project root in a local terminal."""
import base64
import getpass
import json
import subprocess
import ssl
import sys
from urllib import request, error, parse

def cloudinary_tls():
    context = ssl.create_default_context()
    if not context.get_ca_certs():
        try:
            import certifi
        except ImportError:
            sys.exit("No trusted certificates found. Run python3 -m pip install certifi")
        context.load_verify_locations(cafile=certifi.where())
    return context

tls = cloudinary_tls()

if not sys.stdin.isatty():
    sys.exit("Run this from an interactive terminal.")
cloud, target = subprocess.check_output([
    "node", "--env-file=.env.local", "-e",
    "const u=new URL(process.env.CLOUDINARY_URL); console.log(u.hostname,u.username)"
], text=True).split()
if not cloud.replace("-", "").replace("_", "").isalnum() or not target.isdigit():
    sys.exit("Check CLOUDINARY_URL.")
print(f"Grant Contributor on {cloud}/offera to the key ending in {target[-4:]}.")
admin = input("Cloudinary admin API key number: ").strip()
if not admin.isdigit() or admin == target:
    sys.exit("Use a separate admin key for this one-time operation.")
secret = getpass.getpass("Matching admin API secret (hidden): ").strip()
if not secret or "*" in secret or secret in (admin, target) or "://" in secret:
    sys.exit("Copy the actual secret from the same admin row, not the masked text, number or URL.")
auth = base64.b64encode(f"{admin}:{secret}".encode()).decode()

def api(path, method="GET", data=None):
    req = request.Request("https://api.cloudinary.com/v1_1/" + cloud + "/" + path,
                          method=method, data=json.dumps(data).encode() if data is not None else None,
                          headers={"Authorization": "Basic " + auth, **({"Content-Type": "application/json"} if data is not None else {})})
    try:
        with request.build_opener(NoRedirect(), request.HTTPSHandler(context=tls)).open(req, timeout=20) as response:
            return json.loads(response.read() or b"{}")
    except error.HTTPError as exc:
        if exc.code == 401:
            try:
                message = json.loads(exc.read(4096))["error"]["message"].lower()
            except (ValueError, KeyError, TypeError, AttributeError):
                message = ""
            if "unknown api key" in message or "invalid api key" in message:
                reason = "Check the API key number and product environment."
            elif "secret" in message or "password" in message:
                reason = "Copy the matching API secret from the same row."
            else:
                reason = "Check that both values come from one active admin key."
            sys.exit(f"HTTP 401 on {method} {path.split('/')[0]} for {cloud}. {reason}")
        try:
            detail = str(json.loads(exc.read(4096))["error"]["message"])
            for value in (secret, auth, admin, target):
                detail = detail.replace(value, "[hidden]")
            detail = " ".join(detail.split())[:180]
        except (ValueError, KeyError, TypeError):
            detail = "No details available."
        sys.exit(f"Cloudinary returned HTTP {exc.code} for {method} {path.split('/')[0]}. {detail}")
    except error.URLError as exc:
        if isinstance(exc.reason, ssl.SSLCertVerificationError):
            sys.exit("Cloudinary certificate verification failed. Check Python's trusted certificates.")
        sys.exit("Could not connect securely to Cloudinary.")

class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None

api("ping")
print("Cloudinary accepted the admin credentials.")
def find_folder():
    path = "folders"
    while True:
        page = api(path)
        for folder in page["folders"]:
            if folder["path"] == "offera":
                return folder["external_id"]
        if not page.get("next_cursor"):
            return None
        path = "folders?" + parse.urlencode({"next_cursor": page["next_cursor"]})

folder_id = find_folder()
if not folder_id:
    folder = api("folders/offera", "POST", {})
    folder_id = folder.get("external_id") or find_folder()
if not folder_id:
    sys.exit("Could not identify the offera folder.")
api("folder_operations/invite/" + parse.quote(folder_id, safe=""), "POST", {
    "principal": {"type": "apiKey", "id": target},
    "operation": "add", "roles": ["cld::role::folder::contributor"]
})
print("Cloudinary accepted the folder grant. Retry an OfferA image upload.")
