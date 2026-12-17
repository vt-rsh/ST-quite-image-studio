# 🦎 Quite Image Studio

SillyTavern extension for manually triggered roleplay image generation. It has two independent OpenAI-compatible connections:

- **Director** — text/vision model using `POST /chat/completions` to turn recent assistant RP messages, wardrobe notes, style and visual references into one English image prompt.
- **Artist** — image model using `POST /images/generations`, or `POST /images/edits` when image references are attached.

## Button-only behavior

No generation interceptor is registered. The extension does not run when a post arrives and does not auto-insert image tags. It adds a 🦎 **Нарисовать эту сцену** button under every assistant message. Pressing it opens a small **COMIC / SNAPSHOT** mode menu; choosing a mode starts the director with mode-specific instructions and (by default) confirms/edits the director's prompt.

## Install

1. Unzip this folder into `SillyTavern/data/<user>/extensions/quite-image-studio/`.
2. Enable **🦎 Quite Image Studio** in Extensions.
3. Open the panel from Extensions settings or from the 🦎 button below an assistant reply.

## Connections

Defaults are prefilled for relay.fast:

- Base URL: `https://relay.fast/v1`
- Artist model: `gpt-image-2.5`
- Director model: `gpt-6.2-astra`

Replace endpoint, key and model with any provider that implements the corresponding OpenAI-compatible routes. The 🔃 button calls `GET /models`; model IDs can also be entered manually.

### Artist providers

The Artist connection supports three modes:

- **OpenAI-compatible / proxy** — works with relay.fast, OpenRouter, Electron Hub, and other services that implement `/images/generations` and optionally `/images/edits`.
- **Naistera** — direct token-based generation using the Naistera model catalog and job polling API.
- **NovelAI** — direct generation using a NovelAI persistent API token and its image ZIP response.

Each provider keeps its own credentials and model settings. Naistera sends character and detail references when the selected model advertises reference support. Direct NovelAI generation currently uses the prompt and native negative-prompt field; image-reference editing remains available through OpenAI-compatible providers. NovelAI tokens should be persistent API tokens from the NovelAI account page, not login credentials.

Artist generation uses `POST /images/generations` and expects `data[0].b64_json` or `data[0].url`. With references, this build uses the standard multipart `POST /images/edits` endpoint. Relay.fast documents GPT Image 2.5 at `/v1/images/generations`; its image model IDs include `gpt-image-2.5`, `gpt-image-2.5-flare`, and `gpt-image-2.5-sunburst`. The exact enabled model list is account-dependent; use 🔃 to discover it.

Director vision requests include attached face/detail/scene references as `image_url` content parts. The selected director model must support image input for visual reference understanding.

## Separate settings panels

The extension settings menu contains four independent entries, each opening its own panel:

1. **API-подключение** — two compact connection cards: Художник and Режиссёр.
2. **Библиотека стилей** — style and negative-prompt lists on the left, editor on the right.
3. **Референсы** — character/persona list on the left; face images, detail images and optional text description on the right.
4. **Гардероб** — character/persona list on the left; outfit photo and outfit description on the right.

The green navigation buttons switch between these panels; they are not tabs inside one combined settings form.

## References and style library

Face, details and scene references are stored separately. The style-reference switch is present. All attached references are visible to the director; the artist receives them as image-edit inputs. Providers may differ in how many input images they accept.

## Notes

- Settings are stored in SillyTavern extension settings.
- Generated image is shown in a result window and can be inserted into the latest assistant message.
- API keys are stored locally in extension settings. Use a trusted endpoint.
- The extension is standalone; donor extensions are not required. The lizard button below a bot reply opens the COMIC / SNAPSHOT selector; choosing one is the explicit generation trigger; the Extensions settings launcher only opens configuration.
