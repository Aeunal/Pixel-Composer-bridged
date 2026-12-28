# Project assistant

The speech bubble in the top bar opens one conversation at a time. Each project's sessions and token counts live in IndexedDB on this installation. Project export, duplication and recovery leave chats behind. Removing a project deletes its chats. Opening a sample in Assets starts a fresh copy.

With a configured endpoint the assistant opens on launch. Clear **Shared context → Open chat on launch** to start on Canvas. Tap **Tune** to inspect the result in the editor. The thumbnail updates locally when rendering finishes. **Preview** controls whether pixels are sent to the model.

## Connect on Android

1. Open **Project assistant → Set up connection → Connect a model**.
2. Enter a trusted HTTPS API base such as `https://your-host.example/v1`. A full URL ending in `/chat/completions` also works. Redirects are disabled.
3. Enter your server's exact model identifier for the vision-enabled Qwen 3.6 35B deployment and your key in the native Android form. Use a restricted key and a spending limit on the server. Save to store the encrypted connection on this device. Saving does not test connectivity.
4. Send **Explain my graph** to check text and tool support. Turn on **Preview** to include an image. Turn on **Allow edits** for a request such as “Insert an invert effect at 30% mix between the sun and the first blend. Keep the current output.”

The **Guide** button works offline. Search for a node or parameter to see its type identifier, ports, ranges and options. The model reads the same registry via the guide tool. Use **+** beside the session selector for a new conversation after the first message. Tap the trash icon twice to delete the selected session.

## What gets sent

- Each request goes through the Android HTTPS bridge to the configured server. The URL, model and authorization header come from native settings. JavaScript receives the model name, host, readiness and model response. The API key stays in the native client.
- Sending includes the current prompt, up to 12 recent messages truncated to 4,000 characters each, selection ID, current frame, available tools and the node index. A session stores up to 120 messages locally. Earlier conversation text may contain details of a previously shared reference.
- The model may request graph data from the open project. Choose a saved project under **Shared context** to allow one additional graph for this message. References are read-only. The tools omit raw image assets, desktop payloads, other sessions, file paths and credentials.
- **Preview** shares the current output as a PNG, at most 512 pixels on its longest side. The image itself is not retained in the local chat log. Check your server's data retention before sharing artwork. No images are sent just by opening the assistant.
- **Allow edits**, **Preview** and the reference selection reset after a send. Closing the panel stops an in-progress turn and discards pending edits. A server may still bill a cancelled request.
- The token line counts provider-reported usage across model calls in the selected session. Input and output use `prompt_tokens` and `completion_tokens`. The total uses `total_tokens` when present, otherwise the sum of both reported counts. Responses with no usable total are marked unreported. This is not a billing ledger.

## Skills and tools

The protocol is non-streaming OpenAI-compatible Chat Completions with function tools. The provider must support tool messages, a compatible chat template and image data URLs for vision. The client requests up to 3,072 completion tokens per call and allows six model calls per turn. A live server may require additional configuration for tool parsing or thinking modes.

| Tool | Available data and actions |
| --- | --- |
| `guide` | Without a topic, list skills, node IDs and device limits. With a topic, return one descriptor or workflow. Skills cover composition, insertion, animation, inspection and editing. |
| `browse_examples` | Search the built-in examples by title, section or desktop node type with `query`. The first 24 matches include one-based example IDs. Pass `example_id` to read one mapped graph and optional `node_id` for its animation. Examples are read-only. |
| `read_project` | Supply `project` as `current` or `reference`. Read title, dimensions, output, timing and nodes. Optional `node_id` retrieves one node's keyframes and expressions. |
| `edit_project` | Available only with explicit edit permission. Apply an ordered batch of up to 64 operations to the current draft. |

Visible layer numbers are one-based and change when wires change. Use the stable numeric node ID returned by the reader for edits. Input ports and animation frames start at zero. Colors are six-digit hex strings. Numeric parameters use the integer ranges in the registry.

For example, given a free ID 12 and a wire from ID 3 to input 1 of ID 4, insert an effect and animate its strength with one tool call.

```json
{
  "operations": [
    {"op":"add","id":12,"type":"invert","inputs":[3],"params":{"mix":30}},
    {"op":"connect","id":4,"port":1,"source":12},
    {"op":"rename","id":12,"label":"Sun shift"},
    {"op":"key","id":12,"key":"mix","frame":0,"value":30},
    {"op":"key","id":12,"key":"mix","frame":11,"value":75}
  ]
}
```

Use `map` with a target `id`, a `key` from the node descriptor’s maps and a `source` ID to connect an optional surface. Use `unmap` with the same target and key to disconnect it. For instance, a Combine RGB node accepts red, green, blue, alpha and base maps. The editor validates graph dependencies and rejects cycles.

The example tool returns the supported mobile representation with coverage information. Some example outputs are partial. Reading an example does not load it into the session or train the model. Only the requested example data is passed to the endpoint during the turn.

Other operations are `set` for named parameters, `bypass` for an effect, `output` for the final node and `timing` for duration and frame rate. A bad port, unknown ID, cycle, invalid value, interrupted response or unsupported operation stops the turn. The model can inspect its staged changes before replying. Successful changes commit together as one undo step. The tools cannot execute code, open arbitrary URLs, delete files, import image bytes, export files or edit other projects.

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
