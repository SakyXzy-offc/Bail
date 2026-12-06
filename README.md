<div align="center">

# SakyKyzenn Baileys

A WebSocket library for WhatsApp Web, maintained under the **SakyKyzenn** brand (SakyXzy).
Built on top of [Baileys](https://github.com/WhiskeySockets/Baileys) by WhiskeySockets.

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D20-brightgreen.svg)](package.json)

</div>

Version **2.2.0**. This README only documents what exists in `lib/`.

## Installation

Requires **Node.js 20+**. The package is **ESM-only**.

```bash
npm install @sakykyzenn/baileys
```

Already have a bot that imports `@whiskeysockets/baileys`? Point that name at this fork instead of
editing every import:

```json
"dependencies": {
  "@whiskeysockets/baileys": "npm:@sakykyzenn/baileys@latest"
}
```

Your code keeps importing `@whiskeysockets/baileys`; npm installs this fork under that name.
Do not list both packages: they would be two separate copies of the library.

Optional peer dependencies, install only if you use the feature: `sharp` or `jimp` (image
thumbnails), `link-preview-js` (link previews), `audio-decode` (audio waveform).

## Import

```javascript
import makeWASocket, { Browsers, DisconnectReason, useMultiFileAuthState } from '@sakykyzenn/baileys';
```

`require()` only works on Node 22.12+ or 20.19+ (Node's `require(esm)` support). On older versions use `import`.

## Connecting

### QR code

`printQRInTerminal` is not handled for you: the QR string arrives through `connection.update`.
Render it with your own QR library if you want it in the terminal.

```javascript
const { state, saveCreds } = await useMultiFileAuthState('./session');

const sock = makeWASocket({
  auth: state,
  browser: Browsers.sakykyzenn('Chrome')
});

sock.ev.on('creds.update', saveCreds);
sock.ev.on('connection.update', ({ connection, lastDisconnect, qr }) => {
  if (qr) console.log('QR string:', qr);
  if (connection === 'open') console.log('Connected');
  if (connection === 'close') {
    const code = lastDisconnect?.error?.output?.statusCode;
    if (code !== DisconnectReason.loggedOut) {
      // reconnect: create a new socket here
    }
  }
});
```

### Pairing code

```javascript
import makeWASocket, { fetchLatestWaWebVersion, useMultiFileAuthState, Browsers } from '@sakykyzenn/baileys';

const { state, saveCreds } = await useMultiFileAuthState('./session');
const { version } = await fetchLatestWaWebVersion(); // { version, isLatest, error? }

const sock = makeWASocket({
  auth: state,
  version,
  browser: Browsers.sakykyzenn('Chrome'),
  aiLabel: false // true shows an AI label on messages sent by the bot
});
sock.ev.on('creds.update', saveCreds);

if (!sock.authState.creds.registered) {
  const code = await sock.requestPairingCode('628XXXXXXXXXX'); // or (number, 'YYYYYYYY') for a custom code
  console.log('Pairing code:', code);
}
```

`Browsers` presets: `ubuntu`, `macOS`, `baileys`, `sakykyzenn`, `windows`, `iOS`, `android`.

## Auth state

| Helper | Storage | Notes |
|---|---|---|
| `useMultiFileAuthState(folder)` | One JSON file per key in a folder | Works on every supported Node version |
| `useSqliteAuthState(pathOrFolder, options)` | One SQLite file (`auth.db` by default) | Needs Node 22.5+ (`node:sqlite`, loaded lazily). Options: `fileName`, `migrateFromFolder`, `logger` |

## Storing data

```javascript
import { makeInMemoryStore } from '@sakykyzenn/baileys';

const store = makeInMemoryStore({ logger });
store.bind(sock.ev);
```

The store also has `writeToFile`, `readFromFile` and `writeToFileInterval`.
`makeCacheManagerStore` is available as an alternative backend.

## Sending messages

### `sendMessage` and `relayMessage`

```javascript
await sock.sendMessage(jid, { text: 'Hello' }, { quoted: m });
```

Extra send options handled in `lib/Socket/messages-send.js`:

- `noSelfSync: true` (private chats only): deliver to the recipient but do not sync the message to your
  other linked devices. Default is `false`. Works on `relayMessage` and `sendMessage`.
- `cstoken: false`: turn off the 1:1 `cstoken` fallback for this message. The fallback attaches a
  `cstoken` on private sends that have no `tctoken`.

If no device of a recipient can be resolved, `relayMessage` throws a `Boom` with status `421`
instead of reporting a send that never happened.

### Helper methods

All helpers live on the socket. `quoted` is optional.

| Method | Signature |
|---|---|
| `sendText` | `(jid, text, options, quoted)` |
| `sendImage` | `(jid, image, caption, options, quoted)` |
| `sendVideo` | `(jid, video, caption, options, quoted)` |
| `sendDocument` | `(jid, document, fileName, caption, options, quoted)` |
| `sendAudio` | `(jid, audio, options, quoted)` |
| `sendLocation` | `(jid, name, degreesLongitude, degreesLatitude, url, address, options, quoted)` |
| `sendPoll` | `(jid, name, values, multiSelect, options, quoted)` |
| `sendQuiz` | see `lib/Socket/messages-recv.js` |
| `sendPtv` | `(jid, ptv, options, quoted)` |
| `statusMention` | `(jid, content)` |
| `sendMessageMembers` | `(jid, message, options)`: sends to individual group members |

```javascript
await sock.sendImage(jid, { url: './image.jpg' }, 'Caption', { contextInfo: { mentionedJid: [jid] } });
await sock.sendPoll(jid, 'Pick one', ['A', 'B', 'C'], false);
```

### Message builder layer

From `lib/Socket/message-builder.js`:

`sendJsonMessage`, `sendActionPoll` + `resolvePollAction`, `sendAlbumMessage`, `sendStatusMention`,
`sendRichResponse`, `sendButtonsMessage`, `sendListMessage`, `sendCarouselMessage`, `forwardMessage`,
`sendVCard`, `broadcastMessage`.

```javascript
await sock.sendButtonsMessage(jid, {
  text: 'Choose',
  footer: 'footer',
  buttons: [/* see lib/Socket/message-builder.js for the button shape */]
});

// Poll whose options carry an action you can look up when a vote arrives
const poll = await sock.sendActionPoll(jid, 'Menu', [
  { vote: 'Ping', action: 'ping' },
  { vote: 'Help', action: 'help' }
]);
const action = sock.resolvePollAction(poll.key.id, 'Ping'); // 'ping'
```

`sendActionPoll` keeps its state in memory per socket, so it is lost on restart.

### Rich content on the socket

`sendTable(jid, title, headers, rows, quoted, options)`, `sendList(jid, title, items, quoted, options)`,
`sendCodeBlock(jid, code, quoted, options)`, `sendLatex`, `sendLatexImage`, `sendLatexInlineImage`, `sendRichMessage`.

### Special message types

These are detected in `sendMessage` by the nested key shown. A flat object will not be detected.

```javascript
// order
await sock.sendMessage(jid, {
  orderMessage: {
    thumbnail: fs.readFileSync('./thumb.jpg'),
    message: 'Order summary',
    orderTitle: 'My Store',
    itemCount: 1,
    totalAmount1000: 72502,
    totalCurrencyCode: 'IDR'
  }
}, { quoted: m });

// poll result snapshot
await sock.sendMessage(jid, {
  pollResultMessage: {
    name: 'My Poll',
    options: [{ optionName: 'Option 1' }, { optionName: 'Option 2' }],
    newsletter: { newsletterName: 'Your channel name', newsletterJid: 'YOUR_CHANNEL_JID@newsletter' }
  }
});

// member label (groups)
await sock.sendMessage(jid, { groupLabel: { labelText: 'Tagged members appear here' } });

// interactive buttons
await sock.sendMessage(jid, {
  image: { url: './image.jpg' },
  text: 'body',
  title: 'title', // required when sending media
  footer: 'footer',
  interactiveButtons: [
    { name: 'cta_url', buttonParamsJson: JSON.stringify({ display_text: 'Visit', url: 'https://example.com' }) }
  ]
});
```

Other keys handled by `lib/Socket/luxu.js`: `requestPaymentMessage`, `productMessage`, `albumMessage`,
`eventMessage`, `groupStatus`. Sticker packs use `{ stickerPacks: {...} }` (see `lib/Utils/sticker.js`;
sticker conversion needs `ffmpeg` in `PATH`).

## Other socket layers

Method names, each defined in `lib/Socket/`:

- **Groups** (`groups.js`): `groupCreate`, `groupMetadata`, `groupParticipantsUpdate`, `groupUpdateSubject`,
  `groupUpdateDescription`, `groupSettingUpdate`, `groupInviteCode`, `groupAcceptInvite`, `groupLeave`,
  `groupToggleEphemeral`, `groupMemberAddMode`, `groupJoinApprovalMode`, `groupFetchAllParticipating` and more.
- **Communities** (`communities.js`): the same set with a `community` prefix, plus `communityLinkGroup`,
  `communityUnlinkGroup`, `communityCreateGroup`.
- **Newsletters / channels** (`newsletter.js`): `newsletterCreate`, `newsletterMetadata`, `newsletterFollow`,
  `newsletterUnfollow`, `newsletterMute`, `newsletterUnmute`, `newsletterFetchMessages`,
  `newsletterReactMessage`, `newsletterUpdateName`, `newsletterUpdateDescription`, `newsletterUpdatePicture`,
  `subscribeNewsletterUpdates` and more.
- **Chats and profile** (`chats.js`): `chatModify`, `updateProfileName`, `updateProfilePicture`, `blockContact`,
  `presenceSubscribe`, `sendPresenceUpdate`, privacy setters, labels, quick replies.
- **Business** (`business.js`): `getCatalog`, `getCollections`, `productCreate`, `productUpdate`, `productDelete`,
  `getOrderDetails`, `updateBussinesProfile`.
- **Privacy** (`privacy.js`), **Interop** (`interop.js`), **Passkey** (`passkey.js`), **GraphQL / Wamo** (`graphql.js`):
  large sets of lower-level calls. Read the file for the exact names and arguments before using them.
- **USync** (`lib/WAUSync/`): query protocols for contact, status, picture, business, device, LID, text status,
  username and more.

## Behavior you should know about

**Channel auto-follow.** `lib/Socket/newsletter.js` contains a hard-coded list of 17 third-party newsletter
(channel) JIDs. About 2.5 minutes after a socket is created, the logged-in account follows them one by one,
5 seconds apart. Failures are logged, not thrown. This is inherited from the previous fork and is unchanged in
2.2.0. If you do not want your account to follow those channels, empty the `newsletterIds` array in that file.

**Startup banner.** Importing the package prints one line to the console.

## Tests

```bash
npm test
```

Runs the `node --test` suites in `test/`. They do not open a WhatsApp connection.

## Credits and license

Based on [Baileys](https://github.com/WhiskeySockets/Baileys), created by
[Adhiraj Singh](https://github.com/adiwajshing) and maintained by the WhiskeySockets community, and on the
PouCode fork of it. Released under the MIT License, see [LICENSE](LICENSE).

See [CONTRIBUTING.md](CONTRIBUTING.md) for how to report issues and send changes.

## Disclaimer

This is not an official WhatsApp product. Using this library for bulk or unsolicited messages can violate
WhatsApp's Terms of Service and get your number banned. Use it responsibly.
