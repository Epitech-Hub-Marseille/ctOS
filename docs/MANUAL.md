# ctOS manual

ctOS is a console to monitor and control devices such as Buddy robots. It has three parts, each in its own repository next to the others:

| Repository | What it is |
| --- | --- |
| `ctOS` | React console, Dockerfile and `docker-compose.yml` |
| `ctos-server` | Express backend: management API for the console and gateway for the devices |
| `ctos-api-contract` | REST and WebSocket specification, shared types, and the device SDK |

## 1. Run it

You need Docker with Compose. The three repositories must be siblings (`../ctos-server`, `../ctos-api-contract`).

    cp .env.example .env      # set LOCAL_USERS and, if used, the directory settings
    docker compose up -d --build
    docker compose logs server | grep temporary_password

The last command shows the temporary password of each new local account, see section 2.

Open http://localhost:8080 (change it with `CTOS_PORT` and `PUBLIC_URL`). nginx serves the console and forwards everything under `/api` to the server, WebSockets included. Only nginx is published.

    docker compose logs -f server     # sign-ins, enrollments, commands (one JSON object per line)
    docker compose down               # stop, keeps the data
    docker compose down -v            # stop and delete the database and the server key

### https on a local network

A machine that only has a local address cannot get a certificate from a public authority, so ctOS makes its own. List every address and host name users will type:

    scripts/make-certificates.sh 10.0.0.5
    docker compose -f docker-compose.yml -f docker-compose.https.yml up -d --build

With a graphics card, add `-f docker-compose.gpu.yml`. To keep https on without repeating the files, set `COMPOSE_FILE` in `.env`, for example `COMPOSE_FILE=docker-compose.yml:docker-compose.https.yml`. A later `up` without the https file turns https off.

The console is then at `https://10.0.0.5:8443` (change the port with `CTOS_HTTPS_PORT`). Each computer that opens it has to trust `certs/ca.crt` once, otherwise the browser warns. On Windows, in PowerShell as administrator:

    Import-Certificate -FilePath ca.crt -CertStoreLocation Cert:\LocalMachine\Root

Compare the fingerprint the script printed before importing a copy that travelled over the network. Hand out `ca.crt` only. Whoever holds `ca.key` can impersonate any machine on a private network to the computers that trust it; public web sites are excluded by the limits written into the authority.

The server certificate lasts 397 days and the authority 825. Run the script again to renew the server certificate or to add a private address, then `docker compose restart web`. A new host name, or an expired authority, needs `certs/` deleted, a new run and a new import everywhere.

Plain http stays on `CTOS_PORT` because the Buddy app does not trust an added authority. The device link is encrypted by ctOS itself. Let only the devices reach that port.

Alternatives not taken: a single self-signed server certificate would have to be imported again at every renewal; redirecting http to https would cut off the devices.

Without Docker: start a MongoDB on `127.0.0.1:27017`, then `npm run dev` in `ctos-server` and in `ctOS` (the Vite dev server proxies `/api` to port 8080).

## 2. Users and roles

| Role | Can |
| --- | --- |
| viewer | see devices, telemetry and command history |
| operator | also send orders, use direct control, watch camera feeds and see the ctZNOS list |
| admin | also approve, deny and revoke devices, read the server key, edit the authorized groups, manage ctZNOS profiles and faces and set phone accounts |

Sessions last `SESSION_TTL_HOURS` (8 by default) and end when the browser tab closes. A role change applies at the next sign-in.

### Authorized groups

Directory users (LDAP and Entra) get the role of the groups they belong to, the highest one if there are several. A user in no authorized group cannot sign in.

The `LDAP_*_GROUPS` and `ENTRA_*_GROUPS` variables are the default list. The server writes it to the database on its first startup, and from then on only the database counts. Admins add and remove groups on the Access page, and changes apply to the next sign-in without a restart. Open sessions keep their role until they expire.

Entries added to `.env` after the first startup are ignored, and the server says so in its log (`groups.defaults_ignored`). To start again from `.env`, which discards what was changed on the Access page:

    docker compose exec server node dist/admin.js reset-groups
    docker compose restart server

The same commands recover access if every admin group was removed and there is no local admin account.

### Built-in accounts

`LOCAL_USERS=name:role,name:role`. No password is ever configured. For each new account the server generates a temporary one and writes it to its log (`account.temporary_password`). The first sign-in asks for a new password of at least 12 characters, and no session is given before that. Only scrypt hashes are stored.

`LOCAL_USERS` decides which accounts exist and their role, applied at each startup. An account removed from the list is deleted.

The log line disappears when the server container is recreated. For a lost or forgotten password:

    docker compose exec server node dist/admin.js reset-password <username>

Use local accounts for a first start or a small team.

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

`LDAP_ADMIN_GROUPS`, `LDAP_OPERATOR_GROUPS` and `LDAP_VIEWER_GROUPS` list the default groups by name (CN) or full DN, comma separated. Use `ldaps://` in production. `LDAP_TLS_REJECT_UNAUTHORIZED=false` is for testing only.

For nested Active Directory groups use `LDAP_GROUP_FILTER=(member:1.2.840.113556.1.4.1941:={dn})`.

### Microsoft Entra ID

The server signs users in itself, with a client secret. The redirect URI must therefore be registered under the **Web** platform. A "Single-page application" entry does not work.

Roles come from security groups, listed by object id, or from app roles, or both. The app role values `ctos-admin`, `ctos-operator` and `ctos-viewer` are built into the server: assigning them in Entra is enough, they are not listed in `.env` or on the Access page. Group ids only arrive if the registration sends the groups claim: Token configuration, Add groups claim, Security groups, or

    az ad app update --id $APP_ID --set groupMembershipClaims=SecurityGroup

A user in more than 200 groups gets no group list in the token and can then only sign in through an app role.

In the Azure portal:

1. App registrations, New registration, single tenant. Platform Web, redirect URI `https://<your host>/api/v1/auth/entra/callback` (http is accepted for localhost only).
2. Certificates and secrets: create a client secret.
3. App roles: create `ctos-admin`, `ctos-operator` and `ctos-viewer`. Then in Enterprise applications, Users and groups, assign them. Assigning a group needs Entra ID P1.
4. Fill in `.env` (below) and run `docker compose up -d`.

    ENTRA_TENANT_ID=<tenant id>
    ENTRA_CLIENT_ID=<application (client) id>
    ENTRA_CLIENT_SECRET=<secret value>
    ENTRA_REDIRECT_URI=<identical to the registered one>
    ENTRA_ADMIN_GROUPS=<group object ids>
    ENTRA_OPERATOR_GROUPS=<group object ids>
    ENTRA_VIEWER_GROUPS=<group object ids>

#### The same with the Azure CLI

For an existing registration that you own. `--web-redirect-uris` and `--app-roles` replace the current lists, so look at them first and include whatever must stay.

    az login --tenant <tenant id> --use-device-code --allow-no-subscriptions
    APP_ID=<application id>
    az ad app show --id $APP_ID --query "{web:web.redirectUris,roles:appRoles[].value}"

    role() { printf '{"id":"%s","value":"ctos-%s","displayName":"ctOS %s","description":"ctOS %s","allowedMemberTypes":["User"],"isEnabled":true}' "$(cat /proc/sys/kernel/random/uuid)" "$1" "$1" "$1"; }
    echo "[$(role admin),$(role operator),$(role viewer)]" > ctos-roles.json
    az ad app update --id $APP_ID --app-roles @ctos-roles.json \
      --web-redirect-uris http://localhost:8080/api/v1/auth/entra/callback
    rm ctos-roles.json

    # prints the secret once, put it in ENTRA_CLIENT_SECRET
    az ad app credential reset --id $APP_ID --append --display-name ctos-server --years 1 --query password -o tsv

If the application is new, create its service principal with `az ad sp create --id $APP_ID`. To give a user (or, with a group id, a group) a role:

    SP_ID=$(az ad sp show --id $APP_ID --query id -o tsv)
    USER_ID=$(az ad user show --id <user principal name> --query id -o tsv)
    ROLE_ID=$(az ad app show --id $APP_ID --query "appRoles[?value=='ctos-operator'].id | [0]" -o tsv)
    az rest --method POST --url "https://graph.microsoft.com/v1.0/servicePrincipals/$SP_ID/appRoleAssignedTo" \
      --body "{\"principalId\":\"$USER_ID\",\"resourceId\":\"$SP_ID\",\"appRoleId\":\"$ROLE_ID\"}"

ctOS only asks for `openid profile email`. If the tenant does not let users consent, a directory administrator has to grant consent once.

#### Checking the setup

1. `curl localhost:8080/api/v1/auth/providers` lists `entra`.
2. The secret is accepted. This prints 200, and 401 for a wrong or expired secret, without showing a token:

        docker compose exec -T server node -e 'const e=process.env; fetch(`https://login.microsoftonline.com/${e.ENTRA_TENANT_ID}/oauth2/v2.0/token`,{method:"POST",body:new URLSearchParams({client_id:e.ENTRA_CLIENT_ID,client_secret:e.ENTRA_CLIENT_SECRET,grant_type:"client_credentials",scope:"https://graph.microsoft.com/.default"})}).then(r=>console.log(r.status))'

3. Sign in from the login page with an assigned account, then look for `login.success` or `login.failure` in `docker compose logs server`. This is the only step that checks the redirect URI, consent and role assignment.

#### Moving to another host name

The name has to resolve to the host and the console has to be served over https. Then set `PUBLIC_URL=https://<your host>` and `ENTRA_REDIRECT_URI=https://<your host>/api/v1/auth/entra/callback`, and register that redirect URI.

To renew the secret, run the `credential reset` command above, update `.env`, run `docker compose up -d`, then delete the old secret in the portal.

Local, LDAP and Entra can all be on at the same time. The login page shows what is configured.

## 3. Devices

### How they connect

Devices dial out to `wss://<host>/api/ws/device`. The link is authenticated in both directions and encrypted by ctOS itself (ECDSA P-256 signatures, ephemeral ECDH, AES-256-GCM, the same scheme as the SmartCampus device link), whatever TLS does in front of it. Details and reasons: `ctos-api-contract/docs/decisions/0002-device-link.md`.

### Enrolling a device

1. Give the device the server key, which it then pins. Either way works:
   - Copy the public key from the Enrollment page (admin) onto the device (`link.json` for a Buddy). This is the safer way, the key never crosses the network unchecked.
   - Type the server address on the Buddy screen. It fetches the key from `GET /api/v1/server-key` and shows its fingerprint. Compare it with the one on the Enrollment page before pressing Connect: skipping this on a hostile network would let an impostor take control of the robot.
2. The device generates its own key pair (the private key never leaves it) and posts its public key to `POST /api/v1/enroll`. It shows the fingerprint to the person installing it.
3. The request appears on the Enrollment page. Compare the fingerprint with the one on the device and press Approve, or Deny.
4. The device connects. It reports what it can do, and the console builds its controls from that.

Pending requests expire after 24 hours, at most 50 can wait at once, and a denied key is refused for an hour. Revoke closes the connection and the device cannot come back, it needs a new key pair.

### Orders and direct control

- Orders (speak, set mood, move) are tracked: accepted, running, succeeded or failed. An order with no answer after 30 seconds is marked failed, and so is one still open when the device disconnects.
- "Take control", on a device or in the inventory, opens a page that fills the window (operator and admin): camera in the middle, who ctZNOS recognised on the left, controls on the right, orders and readings below.
- Keys, read by position: W A S D (Z Q S D on AZERTY) drive, forward with a turn makes an arc; the arrows turn the neck; R sends the neck back to 0 degrees; Space stops everything; + and - zoom by 0.1, and keep going while held; C starts or stops the camera; N switches ctZNOS recognition; H returns to base; ? lists the keys; Esc leaves. Keys are ignored while typing in a field or answering a prompt, and keyboard driving can be switched off.
- Return to base, following and "move to" ask first, in a coloured prompt. Cancel has the focus, so Enter does nothing by accident; Y confirms.
- Zoom is digital, a crop of the camera picture. The level shows large over the picture while it changes. "Stop all" halts wheels, head and speech. Leaving the page or the window stops the robot.
- Direct control is sent every 100 ms while it is held and is not recorded. Devices must stop by themselves if the link drops, the server cannot stop a robot that is not listening.

### Who is in control

Sending a command from the console, order or direct control, takes control of that device. The server tells the device who it is (`session.controller`), and a Buddy then replaces its idle screen with the remote override screen and its activity log. Control ends 30 seconds after the last command, once no order is still running. Release control, on the device page or the control page, ends it at once: it is shown to who holds control and to admins, and also ends following. Watching telemetry or video does not count.

### Volume and charging base

For a device that offers them, the Sound, screen and phone tab has a speech volume slider and the control page a charging base panel. Return to base starts the robot's docking routine and the panel follows it through telemetry; Cancel return or Stop all ends it. The robot can also go back by itself when nobody controls or watches it and the battery falls below the chosen level. That choice is stored on the robot.

While a robot returns to its base the camera is off and the controls are greyed out, and the robot refuses every command except stop. They come back once it is parked, or when the return is cancelled or fails.

### Pictures on the robot screen
A device with a screen takes a picture from the Sound, screen and phone tab. The console scales it to 800 pixels and sends it as a JPEG. A GIF for a robot that plays animations, such as a Buddy, is sent unchanged instead: up to 2 MB and 2048 pixels a side, looping as the file says. Sending takes control, so the robot names who it comes from, and control is kept while the picture is shown, for 10 minutes at most. The picture goes when control ends or passes to somebody else, or with Remove. At the robot, the tabs above the window switch between the picture and the log.

### Network and battery
The Overview tab shows the connection of a device: its type, Wi-Fi signal and link speed as the device reports them, the round trip time the server measures with its pings (every 25 seconds), and the latest connections and disconnections since the server started. The battery turns green and says "charging" while the device charges.

### Sound
A device with a microphone and speaker reports it when it connects.

- Starting the camera also plays the sound of the room. The button under the picture mutes it on your side only. The robot shows "REC + MIC" while both are open. Nothing is recorded or stored.
- Hold to talk, under the camera, plays your voice on the robot. The room is silenced in your browser while you hold it, otherwise you would hear yourself. The browser only gives the microphone to a console opened over https or on localhost.
- Fixed: the microphone could stay open to the robot after Hold to talk was released. Symptom: control never ran out and the robot kept playing the operator's room. Cause: a second press before the microphone of the first had opened, for example during the permission question, lost track of one of the two. Fix: only the microphone of the press still held stays open (`lib/microphoneHold.ts`, with tests). A console tab loaded before the fix keeps the old behaviour until it is reloaded.
- The soundboard, on the Sound, screen and phone tab, holds up to 50 sounds of 30 seconds at most, shared by all operators. Add any sound file the browser can read, it is converted before upload. Stop sound silences the robot.
- Talking and playing take control, like a command. Viewers can neither listen, talk nor play. The server logs who spoke through or played on which device, never the content.
- While the robot returns to its base the microphone is closed and speech and sounds are ignored.

### Announcements and robot sounds
A Buddy says aloud what is done to it: somebody takes control or starts watching, an enrolment is asked, following or recognition starts, it returns to base. The names are those of the signed-in user and of the person concerned. The same user taking control or watching again within 10 minutes is not announced again. Setting the robot driving is announced each time it starts after 30 seconds of standing still.

- Announcement, on the Sound, screen and phone tab, has one robot or all of them say that a door, a lockdown, another system or a security alert was triggered, with an optional name of what it concerns. It only speaks, ctOS operates no door. Other systems can do the same with `POST /api/v1/announcements`, signed in as an operator.
- Announcements sound like a worn radio: a narrow, distorted voice with hiss and a squelch at the end. Control being taken, errors of orders and overrides of other systems open with a buzz. A failed order is announced with its reason, the same one at most once a minute.
- Say something, on the Sound, screen and phone tab, has the robot say typed text, either in the ctOS announcer voice, with its radio sound, or in the built-in voice of the device. Both take control. The server logs who, never the text. The announcer needs the robot sounds set to all.
- A Buddy shows red lights while somebody is in control, otherwise green while charging, and goes back to its neutral mood after that. A mood or light order given during control shows until control changes.
- The Robot sounds order chooses announcements and effects, effects only, or silence. The robot keeps the choice. Stop all silences what is playing.
- The sentences are made by the `voice` service of the compose file. It has no access to the internet. `CTOS_VOICE` picks the voice (default `bf_emma`, others such as `bf_isabella`, `af_kore`, `af_nicole`, `bm_george`) and `CTOS_VOICE_SPEED` its pace (default 0.82), both in `.env`.
- On the processor a sentence takes several seconds to make. With an NVIDIA graphics card and the NVIDIA container toolkit, add the line `COMPOSE_FILE=docker-compose.yml:docker-compose.gpu.yml` to `.env` before `docker compose up -d --build`. Without that line, or the two `-f` options, the processor is used.
- Without the voice service everything else works and nothing is announced.

### ctZNOS: people and recognition
ctZNOS (operator and admin) is a directory of people and what they are tied to. It opens on a search over names, addresses, departments, projects and systems, with "Create a profile" and the node visualizer: a graph of people, departments, projects, systems and the robots that know a face. Drag to move, scroll to zoom, click a person to open them.

- "Organisation" holds regional areas, sites or branches, departments and projects, each with its own window: description, links and places where files are kept (only web addresses are clickable), and documentation pages in plain text. A site also has its address, coordinates, contacts and opening hours, and its window lists its departments, people, projects and infrastructure. A department name has to be unique on its site only; where two share a name, profiles show the site too.
- Profiles and units open in a window in the middle of the screen; in the visualizer, click a person, a department, a project or a zone title. The search suggests profiles once you type. In the node visualizer regions are drawn with dashed outlines and sites with dotted ones; a person sits in the site of their department.
- In the visualizer, admins press "Link", then click a person and a department, project or system to add or remove the tie, or type a new one.
- "Infrastructure" describes one site: building plans (a PNG or JPEG of up to 2 MB, or an empty grid) on which equipment is dragged into place and dashed or dotted zones are drawn; server racks with what is installed in which unit; and a network map, where choosing a link type and clicking two pieces of equipment asks which port at each end and wires them (copper, fiber, DAC, wireless, console or proprietary). Equipment entered once shows in all three. Tying it to a ctOS device shows that device's live state. Changes save as they are made; if two admins edit one site, the later save is refused and reloaded. Nothing is scanned from the network.
- Equipment has ports with a designation, a type (console, Ethernet, Fast Ethernet, GbE, 2.5, 5 and 10GbE, SFP, SFP+, SFP28, QSFP+, QSFP28, USB or proprietary) and a role. Add numbered runs ("GigabitEthernet0/1" to "0/24") or start from one of the UniFi models. The models come from Ubiquiti's public device list: port counts are given for network gear only and some multi-gigabit sockets appear as GbE, so check them against the data sheet. Refresh the list with `scripts/update-unifi-prefabs.py`.
- Operators can read the organisation and infrastructure unless clearance locks it, viewers cannot.
- A profile has a name, an email address (required, one profile per address), a role of Admin, Operator or Normal, a title, phone, manager, start and end dates, departments, projects, systems, links, notes and any other labelled lines. The person can read all of it. Admins create, change and delete profiles. The role grants nothing in the console.
- When someone signs in with Entra ID or LDAP using the same address, the profile shows the account, its role and its authorized groups, and the profile's role follows the account. This starts at their next sign-in. Local accounts have no address and are not linked.
- Creating a profile needs no consent: it holds no biometric data.
- Activating face recognition does, as biometric data under the GDPR (RGPD). Consent is only given by the person on the screen of a robot or qualified station, never in the console. A qualified station is a device an admin approved that reports it can enrol people. An admin opens the profile, chooses the robot or station and presses "Ask for consent". The person stands in front of it, reads on its screen what will be kept, and presses Accept or Decline there. After Accept the robot asks for six pictures and shows the result. The photo cannot be uploaded from the console. A refused or unanswered request leaves no face data.
- Each robot learns faces for itself: ask again on another robot.
- The `vision` service of the compose file recognises faces for the robots, much faster and more reliably than a Buddy does by itself. While a robot recognises, follows or looks for "Who is there?", it sends its camera pictures to the server, which does not store them. If the service or the network does not answer, the robot recognises by itself.
- People enrolled before the server could recognise are marked on their profile. Asking for consent again shows them the new text on the robot. Until they accept it, a robot that gets answers from the server shows them as unknown.
- The service has no access to the internet. It runs on the processor, where it is slow, unless the graphics card setup above is used. With both `voice` and `vision` it takes a little over 4 GB of graphics memory.
- On the control page, N or "Recognise faces" shows on the robot screen and in your video who is there: a box on each face, with name and role for enrolled people. The server tells operator consoles who it matched, and the left column of the control page shows their photo and profile; this needs the `vision` service. The robot screen shows name and role only. It also has a button on the robot. It ends when you switch it off or stop watching, with Stop all, and after 10 minutes.
- "Follow a person", on the control page, has the robot follow somebody enrolled on it. Pressing Follow starts the camera if needed and asks the robot once the picture shows. A refusal, such as the robot being on charge, appears under the button. The robot announces whom it follows, turns towards them and keeps about a metre of distance, at walking pace or slower. It recognises them by the face and follows their body for up to 60 seconds when the face is hidden. It stops when you press Stop following or Stop all, drive it yourself, leave or hide the page or stop the camera, when it loses the person, when the floor sensors see a change, below 25 percent battery, while charging, on a touch on the top of its head, and after 3 minutes. The panel shows why the last run ended. **It does not stop for obstacles**: the distance sensors of the robot gave false readings, so it will drive into people, furniture or glass in its way unless you stop it. It has hardly been tried on a robot: use it only in open space, not near stairs or ledges, and stay close.
- "Remove face" deletes the photo and the face from the server and the robots and keeps the profile. "Delete profile" removes everything. A robot that is offline forgets the face when it comes back. Consent runs out after 12 months, which removes the face in the same way; the robot does that even offline. The profile stays until an admin deletes it.
- "Who is there?" on the control page makes the robot look once and answer with the names of enrolled people. It can be wrong, do not use it to grant access to anything.
- The server keeps profiles, photos and, with the `vision` service, face signatures in its database. Each robot also keeps signatures in the database of BuddyOS, which other apps on that robot can read.
- Profiles are still personal data: your organisation needs its lawful basis for them, has to tell the people listed, and should delete the profiles of those who leave.
- Install the Buddy app that matches this server before asking anyone for consent: older versions tell people that everything about them is deleted after 12 months, which is no longer true.

### Clearance
Under ctZNOS, "Clearance": there are several kinds, each with its own scale, for example General or Hub. Admins create a kind and its levels (a code of letters or numbers, a name, a colour and a rank; a higher rank covers the lower ones of that kind only) or add a preset kind: Epitech Pédagogie (EDU, APE, PGO, DIR), Epitech Hub (NA, ETA, MEM, RESP, ADM, DIR), Epitech Administratif (NA, EDU, MEM, RESP, DIR), numbered 0 to 5, lettered E to A, corporate, NATO, France or United States. The names that follow government schemes carry no accreditation. A person can hold a level in each kind.

A level is given to a ctOS group (viewer or operator), to everyone of a site, to a department or to one person, either intersite or for one site. Department and person grants reach whoever signs in with the address of the profile.

A region, site, department or project can require clearance, chosen in its window. What a region asks for applies to its sites and their departments, and what a site asks for to its departments, unless one of them chooses its own levels or is switched to "Open to every operator". A requirement is made of at most one level of each kind. With several, choose whether any one of them is enough (Hub MEM or Administratif DIR, the default) or all are needed (Hub MEM and Administratif DIR). Without it, people see a lock and "Restricted" in place of its name, and nothing inside; for a site that includes its plans, racks and network. The same word replaces the name on other people's profiles and in the node graph. People whose departments are all closed to the reader appear only as "Restricted": no name, photo or details, and they cannot be searched. Belonging to one department the reader may open is enough to be shown. A project counts intersite grants only. Admins always see everything and this cannot be changed. Nothing is locked until a requirement is set. Clearance never widens what a role allows, and does not restrict robots or alerts, which can still name such a person.

A profile shows the person's clearance, intersite and per site, also to operators who recognise them on a robot.

### My profile
Everyone has a "My profile" page. If a ctZNOS profile has the address of the account (Entra: the user principal name; LDAP: the `mail` attribute; local accounts only if the name is an address), it shows everything held about them, read only. Admins alone edit profiles. People who signed in before this change have to sign in once more.

- "Request face recognition" asks an admin to start the consent on a robot or station. It closes itself when the person accepts there.
- "Remove my face now" withdraws the face at once, without an admin.
- "Request profile deletion" asks an admin to delete the profile; it can be taken back while it waits. The GDPR gives one month to answer.

Admins answer under ctZNOS, "Requests", and get a ZN alert for each. The same place holds the record of requests, withdrawals and every profile deletion, who asked and who acted. It keeps the person's name only, for 12 months. The server log has the same events (`profile.request`).

### Dashboard and alerts
The dashboard shows how many robots are online, controlled or low on battery, buttons to the device inventory, ctZNOS, activity, enrollment and access, the state of each robot, and the ZN alerts. Alerts are written by the server: control taken, camera watched, connections lost and found, low battery, failed orders, return to base, following, enrolment requests (not shown to viewers) and overrides of other systems sent to `POST /api/v1/announcements`, such as a door or a lockdown. The latest 200 are kept.

### Campus map and missions

The **Campus map** page shows the digital twin of the building, one tab a level, on the architect's plan: places, doors, and the robots that know where they are. It was read off plans 5-1 to 5-3 and says so until somebody walks the building and corrects it, positions are good to about a metre (room outlines are checked against the areas the plans write).

- **Where a robot is.** A Buddy keeps its position by counting what it did, and loses certainty as it goes (the pink halo grows). It is told where it is when it charges on its station, or when you press *Robot stands here* and click its place on the plan. Below 30 % certainty it will not drive routes.
- **Sending it.** Click a place, then *Send the robot here*. The server plans the route, the robot drives it in short pieces, and the page shows how it goes. *Cancel mission* stops it where it is.
- **Doors.** Blue is an opening the robot drives through, orange a keycard door that stays closed to it, green a keycard door an admin marked *Let the robot have it opened*, grey a door a person has to open. A marked door opens through the pseudo door of the same name (Access, Doors) under the clearance of whoever sent the robot, and is locked again behind it. Every override is logged and alerted as usual. All doors start unmarked.
- **Lifts.** The robot cannot press buttons. At a lift it says so and waits. Take it up or down, then press *It is out on …*.
- **AIs.** A key with `map:read` and `map:navigate` (and *Send commands*) can use `where`, `places`, `goto "Poste de sécurité"`, `route`, `locate` and `lift L1` in the shell, or the `map_*` tools of the MCP server. Monika uses the same shell, under the rights of whoever gave her the order.

The robot only avoids drops under it, not people or objects: someone has to watch it. See decision 0025 of `ctos-api-contract`.

### Phone
A robot can be an extension on your SIP telephone server and be called. It cannot place calls.

- An admin enters server, port, extension and password on the Sound, screen and phone tab. Do this over https, over http the password crosses the network readable. The password cannot be read back, the server stores it as it is and sends it to the robot over the device link.
- On a call the robot rings with a banner on its screen, answers by itself after the chosen delay, beeps twice and then the caller hears the room. Anyone who can dial the extension can listen, so restrict who may call it on the telephone server.
- Hang up works on the robot screen and in the console, and Stop all ends a call too.
- The robot only takes calls while the Buddy app is on screen, the link to ctOS is up and it is not returning to base.
- Calls use UDP and G.711 without encryption between the robot and the telephone server. Operator speech and sounds are not played during a call.

### Video

A device with a camera reports it when it connects, and the control page shows it (operator and admin). The camera is started with its button or C, opening the page does not turn it on. Frames travel over the same encrypted link as everything else.

- The camera only runs while someone watches. The first viewer makes the server ask the device to start (`video.start`, at most 10 fps for JPEG and 30 for H.264), the last one leaving makes it stop.
- A device announces its codec. JPEG pictures are at most about 36 KB each (a 320x240 image at medium quality fits). H.264 pictures are split over several messages, up to 512 KB. The Buddy sends H.264.
- H.264 is decoded with WebCodecs, which needs a recent browser and a console opened over https or on localhost. See decision 0007 in `ctos-api-contract`.
- The server forwards a picture only if it really starts like its codec, only to consoles that asked for that device, and drops it when it arrives faster than the agreed rate or the browser is too slow. Nothing is queued, so a slow viewer sees fewer pictures, never a growing delay. With H.264 it then resumes at the next key picture.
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

- Devices, authorized groups, local accounts and the session key are in MongoDB (`mongo-data` volume). The server private key is `server-identity.json` in the `ctos-data` volume. The database password is generated in the `ctos-secrets` volume. Back up all three and keep them private. Losing the server key means re-provisioning every device.
- MongoDB is not published and is only reachable by the server. To open a shell on it:

      docker compose exec mongo sh -c 'mongosh -u ctos -p "$(cat /secrets/mongo-password)" --authenticationDatabase admin ctos'

- Run a single server instance: device records and groups are cached in memory.
- A `registry.json` left by an earlier version is imported into the database at startup and renamed.
- The Entra client secret and the LDAP bind password are issued by those systems, the server cannot generate them. They are still read from `.env`: keep that file readable by its owner only.
- Use https for anything beyond a local test (see https on a local network, or put your own TLS in front of nginx), and set `PUBLIC_URL` to the https address. The device link stays encrypted without it, but passwords and tokens would travel in clear.
- Sign-in attempts are limited to 10 per minute per address and an account is locked for 15 minutes after 5 failures. The server logs sign-ins, enrollment decisions and commands (who, which device, which action, never the parameters).

The logos are in `public/brand/`: `ctos-wordmark.svg` for dark backgrounds, `ctos-wordmark-dark.svg` for light ones, `ctos-emblem.svg`, `ctznos-wordmark.svg` and the backdrop `ctznos-network.svg` for the ctZNOS page, the square `ctos-icon.svg` (also the favicon) and PNG exports of the icon. The letters are drawn as shapes, so no font is needed. They are original artwork inspired by the ctOS of Watch Dogs, whose name and logo belong to Ubisoft.

## 5. Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| "Wrong username or password" with a temporary password | the account already has a newer one: use `reset-password` |
| "No sign-in method is configured" | `LOCAL_USERS`, LDAP and Entra are all empty |
| "The directory is unavailable" | wrong `LDAP_URL`, bind account or base DN: the real error is in `docker compose logs server` (`ldap.error`) |
| "Your account is not a member of any ctOS group" | the user is valid but in none of the `*_GROUPS` lists, or has no app role assigned |
| Microsoft shows AADSTS50011 | the redirect URI is not registered, or differs from `ENTRA_REDIRECT_URI` |
| "Microsoft refused the sign-in" | wrong or expired client secret, or the redirect URI is registered as single-page application instead of Web |
| Microsoft shows "Need admin approval" | the tenant does not let users consent, ask a directory administrator |
| Device loops on code 4401 | not approved, revoked, wrong key, or the pinned server key does not match |
| Device closed with 4429 | more than 30 connection attempts a minute from one address |
| Console shows Offline next to the name | the WebSocket dropped, it reconnects by itself |
| The camera stays on "Waiting for the first frame" | the device sent nothing, or JPEG frames over 36 KB, or is not answering `video.start`: check Activity and the device log |
| HTTP 429 on sign-in or enrollment | per-address limits, `LOGIN_ATTEMPTS_PER_MINUTE` and `ENROLL_REQUESTS_PER_MINUTE` (10 by default) |
