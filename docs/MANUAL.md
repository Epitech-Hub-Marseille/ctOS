# ctOS manual

ctOS is a console to monitor and control devices such as Buddy robots. It has three parts, each in its own repository next to the others:

| Repository | What it is |
| --- | --- |
| `ctOS` | React console, Dockerfile and `docker-compose.yml` |
| `ctos-server` | Express backend: management API for the console and gateway for the devices |
| `ctos-api-contract` | REST and WebSocket specification, shared types, and the device SDK |

## 1. Run it

You need Docker with Compose. The three repositories must be siblings (`../ctos-server`, `../ctos-api-contract`).

    cp .env.example .env      # set SESSION_SECRET and LOCAL_USERS
    docker compose up -d --build

Open http://localhost:8080 (change it with `CTOS_PORT` and `PUBLIC_URL`). nginx serves the console and forwards everything under `/api` to the server, WebSockets included. Only nginx is published.

    docker compose logs -f server     # sign-ins, enrollments, commands (one JSON object per line)
    docker compose down               # stop, keeps the data volume
    docker compose down -v            # stop and delete the registry and the server key

Without Docker: `npm run dev` in `ctos-server` and in `ctOS` (the Vite dev server proxies `/api` to port 8080).

## 2. Users and roles

| Role | Can |
| --- | --- |
| viewer | see devices, telemetry and command history |
| operator | also send orders, use direct control and watch camera feeds |
| admin | also approve, deny and revoke devices, and read the server key |

Sessions last `SESSION_TTL_HOURS` (8 by default) and end when the browser tab closes. A role change applies at the next sign-in.

### Built-in accounts

`LOCAL_USERS=name:role:password,name:role:password`. Passwords need 8 characters and may contain colons but not commas. They are hashed with scrypt when the server starts. Use this for a first start or a small team.

### LDAP or Active Directory

Set `LDAP_URL` and the settings below. The server finds the user with a service account, checks the password by binding as that user, then looks up the groups.

| Variable | Active Directory | OpenLDAP |
| --- | --- | --- |
| `LDAP_URL` | `ldaps://dc.corp.local` | `ldaps://ldap.corp.local` |
| `LDAP_BIND_DN` / `LDAP_BIND_PASSWORD` | read-only service account | same |
| `LDAP_USER_BASE_DN` | `OU=Users,DC=corp,DC=local` | `ou=people,dc=corp,dc=local` |
| `LDAP_USER_FILTER` | `(sAMAccountName={username})` | `(uid={username})` |
| `LDAP_DISPLAY_NAME_ATTRIBUTE` | `displayName` | `cn` |
| `LDAP_GROUP_BASE_DN` | `OU=Groups,DC=corp,DC=local` | `ou=groups,dc=corp,dc=local` |
| `LDAP_GROUP_FILTER` | `(member={dn})` | `(member={dn})` |

`LDAP_ADMIN_GROUPS`, `LDAP_OPERATOR_GROUPS` and `LDAP_VIEWER_GROUPS` list group names (CN) or full DNs, comma separated. A user in none of them cannot sign in. Use `ldaps://` in production. `LDAP_TLS_REJECT_UNAUTHORIZED=false` is for testing only.

For nested Active Directory groups use `LDAP_GROUP_FILTER=(member:1.2.840.113556.1.4.1941:={dn})`.

### Microsoft Entra ID

1. In the Azure portal: Entra ID, App registrations, New registration. Single tenant. Platform Web, redirect URI `https://<your host>/api/v1/auth/entra/callback` (http is accepted for localhost only).
2. Certificates and secrets: create a client secret.
3. Token configuration: add a Groups claim (security groups) for the ID token, or create app roles and assign them to users and groups. Note the group object ids or role values.
4. Fill in `ENTRA_TENANT_ID`, `ENTRA_CLIENT_ID`, `ENTRA_CLIENT_SECRET`, `ENTRA_REDIRECT_URI` (identical to step 1) and `ENTRA_ADMIN_GROUPS`, `ENTRA_OPERATOR_GROUPS`, `ENTRA_VIEWER_GROUPS` with those ids or values. Restart the server.

A user in more than 200 groups gets no group list in the token, and the server refuses the sign-in with an explanation. Use app roles or a smaller set of groups in that case.

Local, LDAP and Entra can all be on at the same time. The login page shows what is configured.

## 3. Devices

### How they connect

Devices dial out to `wss://<host>/api/ws/device`. The link is authenticated in both directions and encrypted by ctOS itself (ECDSA P-256 signatures, ephemeral ECDH, AES-256-GCM, the same scheme as the SmartCampus device link), whatever TLS does in front of it. Details and reasons: `ctos-api-contract/docs/decisions/0002-device-link.md`.

### Enrolling a device

1. Copy the server public key from the Enrollment page (admin) onto the device. The device pins it and never learns it from the network.
2. The device generates its own key pair (the private key never leaves it) and posts its public key to `POST /api/v1/enroll`. It shows the fingerprint to the person installing it.
3. The request appears on the Enrollment page. Compare the fingerprint with the one on the device and press Approve, or Deny.
4. The device connects. It reports what it can do, and the console builds its controls from that.

Pending requests expire after 24 hours, at most 50 can wait at once, and a denied key is refused for an hour. Revoke closes the connection and the device cannot come back, it needs a new key pair.

### Orders and direct control

- Orders (speak, set mood, move) are tracked: accepted, running, succeeded or failed. An order with no answer after 30 seconds is marked failed, and so is one still open when the device disconnects.
- Direct control (the drive pad) is sent every 100 ms while a button is held and is not recorded. Devices must stop by themselves if the link drops, the server cannot stop a robot that is not listening.

### Video

A device with a camera reports it when it connects, and the device page gets a Camera tab (operator and admin). Frames travel over the same encrypted link as everything else.

- The camera only runs while someone watches. The first viewer makes the server ask the device to start (`video.start`, 10 fps at most), the last one leaving makes it stop.
- Frames are JPEG, at most about 36 KB each (a 320x240 image at medium quality fits). Bigger frames are refused by the SDK.
- The server forwards a frame only if it really starts like a JPEG, only to consoles that asked for that device, and drops it when it arrives faster than the agreed rate or the browser is too slow. Nothing is queued, so a slow viewer sees fewer frames, never a growing delay.
- The server log records who started watching which device (`video.watch`). Nothing is recorded or stored.
- Viewers cannot watch: a camera feed is more sensitive than telemetry. Change the check in `ctos-server/src/console/hub.ts` if your policy differs.

External streams (RTSP, HLS) are not covered. The robot has to push its own frames through the link.

### Connecting the Buddy program

Install the contract package (`@ctos/contract`) and use the device SDK. It handles the handshake, encryption and reconnection.

```ts
import { DeviceLinkClient, generateIdentity } from "@ctos/contract/link";

// once, keep the private key on the robot:  const identity = generateIdentity();
// then enroll with identity.publicKey (POST /api/v1/enroll) and keep the returned deviceId.

const client = new DeviceLinkClient({
  url: "wss://ctos.example.com/api/ws/device",
  deviceId,
  devicePrivateKey: identity.privateKey,
  serverPublicKey,                       // pinned, from the Enrollment page
  report: { protocol: "buddy.v1", model: "Buddy", actions: [/* ActionSpec[] */], video: { codec: "jpeg", width: 320, height: 240, maxFps: 10 } },
  onVideo: ({ streaming, fps }) => { /* start or stop the camera loop, call client.sendVideoFrame(jpegBuffer) fps times a second */ },
  onCommand: async (command) => {
    // map command.action and command.params to the Buddy SDK call
    return { status: "succeeded" };       // or { status: "failed", message: "..." }
  },
});
client.start();
setInterval(() => client.sendTelemetry(batteryPercent, { temperatureC }), 1000);
```

`ctos-server/src/simulator.ts` is a complete working example with two simulated devices. Run it from `ctos-server` with `SERVER_URL=http://localhost:8080 SERVER_PUBLIC_KEY=<key> npm run simulate`, then approve the two requests on the Enrollment page.

Actions are described with a name, a mode (`order` or `direct`) and typed parameters with limits. The server rejects a command outside those limits before it reaches the device.

## 4. Operating it

- Data is in the `ctos-data` volume: `registry.json` (devices and enrollments) and `server-identity.json` (the server private key). Back them up and keep them private. Losing the key means re-provisioning every device.
- The server runs as a single process. The registry is a JSON file, move it to a database before running several instances.
- Put TLS in front of nginx for anything beyond a local test, and set `PUBLIC_URL` to the https address. The device link stays encrypted without it, but passwords and tokens would travel in clear.
- Sign-in attempts are limited to 10 per minute per address and an account is locked for 15 minutes after 5 failures. The server logs sign-ins, enrollment decisions and commands (who, which device, which action, never the parameters).

## 5. Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| "No sign-in method is configured" | `LOCAL_USERS`, LDAP and Entra are all empty |
| "The directory is unavailable" | wrong `LDAP_URL`, bind account or base DN: the real error is in `docker compose logs server` (`ldap.error`) |
| "Your account is not a member of any ctOS group" | the user is valid but in none of the `*_GROUPS` lists |
| Device loops on code 4401 | not approved, revoked, wrong key, or the pinned server key does not match |
| Device closed with 4429 | more than 30 connection attempts a minute from one address |
| Console shows Offline next to the name | the WebSocket dropped, it reconnects by itself |
| Camera tab stays on "Waiting for the first frame" | the device sent nothing or frames over 36 KB, or is not answering `video.start`: check Activity and the device log |
| HTTP 429 on sign-in or enrollment | per-address limits, `LOGIN_ATTEMPTS_PER_MINUTE` and `ENROLL_REQUESTS_PER_MINUTE` (10 by default) |
