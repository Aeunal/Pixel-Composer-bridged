# Project assistant

Open **Chat** in the center of the bottom bar. The top of the screen shows the current output, a frame slider and playback controls. Tap **Loop** to switch to **Once**. This setting changes both playback and GIF export. Scrubbing changes the current frame. Tap **Tune** to edit on Canvas or close Chat to return to your previous workspace. The top-bar **+** opens Add node.

Each project has its own conversations, token counts and **Allow edits** setting in local storage. New projects start read-only. Enabling edits lets the assistant change the open project on future requests, across conversations and restarts, until you turn it off. Exports, duplicates and recovered copies leave those permissions and conversations behind. Removing a project removes its local conversations and permission. Opening a built-in sample starts a fresh copy.

With a configured endpoint the assistant opens on launch. Clear **Sharing → Open chat on launch** to start on Canvas.

## Connect on Android

1. Open **Project assistant → Set up connection → Connect a model**.
2. Enter a trusted HTTPS API base such as `https://your-host.example/v1`. A full URL ending in `/chat/completions` also works. Redirects are disabled.
3. Enter your server's exact model identifier for a tool-capable deployment and your key in the native Android form. Use a restricted key and a spending limit on the server. Save to store the encrypted connection on this device. Saving does not test connectivity.
4. Send **Explain my graph** to check text and tool support. Turn on **Preview** to include an image. Turn on **Allow edits** for a request such as “Insert an invert effect at 30% mix between the sun and the first blend. Keep the current output.”

The **Guide** button works offline. Search for a node or parameter to see its type identifier, ports, ranges and options. The model reads the same registry via the guide tool. Use **+** beside the session selector for a new conversation after the first message. Tap the trash icon twice to delete the selected session.

## What gets sent

- Each request goes through the Android HTTPS bridge to the configured server. The URL, model and authorization header come from native settings. JavaScript receives the model name, host, readiness and model response. The API key stays in the native client.
- Sending includes the current prompt, up to 12 recent messages truncated to 4,000 characters each with up to 4,000 additional characters of edit receipt per message, selection ID, current frame, available tools and the node index. A session stores up to 120 messages locally. Earlier conversation text may contain details of a previously shared reference.
- The model may request graph data from the open project. Choose a saved project under **Sharing** to allow one additional graph for this message. References are read-only. The tools omit raw image assets, desktop payloads, other sessions, file paths and credentials.
- **Preview** shares the current output as a PNG, at most 512 pixels on its longest side. The image itself is not retained in the local chat log. Check your server's data retention before sharing artwork. No images are sent just by opening the assistant.
- **Sharing → Share up to 3 draft frames this turn** enables the optional image tool. It renders requested output frames in an isolated worker at up to 256 pixels on the longest side. A reduced frame can differ from a full export. Only enable these image options with a vision-capable server. Preview, draft images and reference selection reset after sending. Closing Chat stops an in-progress request and discards uncommitted edits. A server may still bill a cancelled request.
- The token line counts provider-reported usage across model calls in the selected session. Input and output use `prompt_tokens` and `completion_tokens`. The total uses `total_tokens` when present, otherwise the sum of both reported counts. Responses with no usable total are marked unreported. This is not a billing ledger.

## Skills and tools

The protocol is non-streaming OpenAI-compatible Chat Completions with function tools. The provider must support tool messages, a compatible chat template and image data URLs for vision. The client requests up to 6,144 completion tokens per call and allows up to twelve model calls per turn. A live server may require additional configuration for tool parsing or thinking modes.

| Tool | Available data and actions |
| --- | --- |
| `session_status` | Check edit and image permissions, timeline, selection, pending work and the latest undoable transaction. |
| `guide` | Without a topic, list skills, node IDs and device limits. With a topic, return one descriptor or workflow. Skills cover composition, insertion, animation, inspection and editing. |
| `browse_examples` | Search the built-in examples by title, section or desktop node type with `query`. The first 24 matches include one-based example IDs. Pass `example_id` to read one mapped graph and optional `node_id` for its animation. Examples are read-only. |
| `read_project` | Supply `project` as `current` or `reference`. Read title, dimensions, output, timing and nodes. Each node includes static values, keyframes, interpolation and expressions. Optional `node_id` adds parameter schemas. Use `offset` and `limit` for pages of nodes or keys. |
| `sample_frame` | Evaluate a zero-based frame, optionally for one node. This reports parameter values after keys and expressions, without rendering pixels. |
| `render_frame` | Inspect the draft visually when the user has enabled draft sharing. |
| `validate_edit` | Run a batch on a disposable copy. Inspect predicted differences, IDs and errors even in read-only mode. |
| `undo_edit` | Request reversal by transaction ID as the sole edit. Only the most recent assistant edit at the top of the live undo stack qualifies. |
| `edit_project` | Available only with explicit edit permission. Apply an ordered batch of up to 64 operations to the current draft. |

Visible layer numbers are one-based and change when wires change. Use the stable numeric node ID returned by the reader for edits. Input ports and animation frames start at zero. Colors are six-digit hex strings. Numeric parameters use the integer ranges in the registry.

For example, this one-shot edit of Dusk ridge keys the sun and the sky. The app allocates an ID for the glow. The local name `halo` is valid inside this batch. The model can use the returned ID afterward.

```json
{
  "operations": [
    {"op":"timing","frames":24,"fps":12,"loop":false},
    {"op":"key","id":3,"key":"y","frame":0,"value":55,"interpolation":"smooth"},
    {"op":"key","id":3,"key":"y","frame":23,"value":20},
    {"op":"key","id":1,"key":"top","frame":0,"value":"#0d0a26"},
    {"op":"key","id":1,"key":"top","frame":23,"value":"#403384"},
    {"op":"key","id":1,"key":"bottom","frame":0,"value":"#2b1a3d"},
    {"op":"key","id":1,"key":"bottom","frame":23,"value":"#ff9562"},
    {"op":"add","type":"glow","ref":"halo","inputs":[3],"params":{"radius":7,"strength":55}},
    {"op":"connect","id":4,"port":1,"source":"halo"}
  ]
}
```

The Timeline counter begins at 1. Tool frames and receipt entries begin at 0. Integer and RGB color keys support linear, hold, ease-in, ease-out and smooth interpolation from each key to the next. Colors interpolate per channel. Choices stay static. Keys take precedence over static values and numeric expressions run last. Use `remove_key` before switching back to a static setting. Older apps may reject projects with color keys or ignore easing and the loop setting.

Use `map` with a target `id`, a `key` from the node descriptor’s maps and a `source` ID to connect an optional surface. Use `unmap` with the same target and key to disconnect it. For instance, a Combine RGB node accepts red, green, blue, alpha and base maps. The editor validates graph dependencies and rejects cycles.

The example tool returns the supported mobile representation with coverage information. Some example outputs are partial. Reading an example does not load it into the session or train the model. Only the requested example data is passed to the endpoint during the turn.

Other operations include `set`, `rename`, `bypass`, `output`, `remove` and `timing`. Rewire any consumers and choose another output before removal. Single-operation tools include `add_node`, `set_param`, `add_key`, `connect`, `remove_node`, `remove_key` and `set_timing`. The tools address the mobile registry. Imported desktop-only settings can still require the Original inputs inspector.

### How to verify an edit

The assistant works on a draft. An invalid first batch can be corrected with the app's feedback. An interrupted turn, an unresolved write error or a failed later write discards the draft. A successful turn commits as one undo step. The app generates the change summary locally and reports whether saving succeeded. Expand the receipt for the transaction ID and before/after values. **Undo edit** disappears after an intervening edit or a project reload. A receipt records the original transaction and may describe an earlier state.

For a response without changes, check the local status below the answer. Text from the model can be mistaken. The app never interprets prose or pasted JSON as an executed tool call. The tools cannot run scripts, open arbitrary URLs, delete files, import image bytes, export files or edit other projects.

## Credentials and builds

Standard GitHub Actions builds use a disposable fixture for the provisioning test and publish no assistant credentials. No repository secrets are required. **Forget connection** removes the saved configuration and device key. It does not revoke a credential at your provider.

For a private build on a trusted machine, copy the app's public key from **Model connection → Copy device public key**. Supply it as `AI_DEVICE_PUBLIC_KEY` along with `AI_BASE_URL`, `AI_MODEL` and `AI_API_KEY` in the local environment. Run the following at the repository root with Python's cryptography package, the Android build tools and your signing configuration available.

```sh
set -eu
umask 077
private_dir=$(mktemp -d)
trap 'rm -rf "$private_dir"' EXIT
python3 android/seal.py "$private_dir/assistant.pca"
test -s "$private_dir/assistant.pca"
unset AI_BASE_URL AI_MODEL AI_API_KEY AI_DEVICE_PUBLIC_KEY
SEALED_ASSISTANT="$private_dir/assistant.pca" bash android/build.sh
```

Use a higher BUILD_CODE and the same Android signing identity. The envelope uses Android Keystore RSA-OAEP to wrap a random AES-GCM key for this installation. Keep private builds and their outputs private. A connection set in the native form takes precedence over a bundled configuration. Reinstalling the app or clearing its data loses the device key and local drafts.
