# 🦎 Quite Image Studio

SillyTavern extension for manually triggered roleplay image generation. Director and Artist use profiles configured in SillyTavern's Connection Manager:

- **Director** — a selected chat-completion profile turns recent assistant RP messages, wardrobe notes, style and visual references into one English image prompt.
- **Artist** — a selected image-capable chat profile generates the image and can receive visual references.

## Button-only behavior

No generation interceptor is registered. The extension does not run when a post arrives and does not auto-insert image tags. It adds a 🦎 **Нарисовать эту сцену** button under every assistant message. Pressing it opens a small **COMIC / SNAPSHOT** mode menu; choosing a mode starts the director with mode-specific instructions and (by default) confirms/edits the director's prompt.

## Install

1. Unzip this folder into `SillyTavern/data/<user>/extensions/quite-image-studio/`.
2. Enable **🦎 Quite Image Studio** in Extensions.
3. Open the panel from Extensions settings, the 🦎 action beside the message input, or the 🦎 button below an assistant reply.

## Connections

Create the connections in SillyTavern's Connection Manager, then select one profile for the Director and one for the Artist. The ↻ button reloads the available chat profiles and sends a small connection check.

The Director accepts any supported SillyTavern chat-completion profile. Its model and credentials come from that profile, including SillyTavern's provider-specific request handling for Google, OpenRouter and other providers.

The Artist needs a profile whose model can return image data. SillyTavern's Google image-output models use its native Gemini image request handling; image-capable OpenRouter models can use the profile's additional parameters. The extension checks the returned image data and reports a clear error if the chosen model only returns text.

Native Naistera and NovelAI image-generation endpoints are separate from SillyTavern's chat Connection Manager profiles. They can be used as Artist profiles only when the selected profile's provider exposes image output through its chat-completion request. For providers that require a separate image-generation endpoint, SillyTavern must expose that provider through a profile-aware image API first.

## Separate settings panels

The extension settings menu contains four independent entries, each opening its own panel:

1. **API-подключение** — two compact connection cards: Художник and Режиссёр.
2. **Библиотека стилей** — style and negative-prompt lists on the left, editor on the right.
3. **Референсы** — character, persona and current-chat NPC folders on the left; face images, details, full references, descriptions and sorting tags on the right.
4. **Гардероб** — a full-outfit folder plus separate folders for outerwear, light clothing, lower-body clothing, hairstyles, accessories and shoes.

The green navigation buttons switch between these panels; they are not tabs inside one combined settings form.

## References and style library

Face, details and scene references are stored separately. The style-reference switch is present. References for characters selected in the scene review are sent to the director and artist; unchecked characters' personal references are left out. Providers may differ in how many input images they accept.

NPCs are stored under the active SillyTavern chat ID. Full outfits and separate clothing slots are kept in different folders; selecting any separate item clears the active full outfit. The director and artist receive the selected clothing descriptions and image references.

## Notes

- Settings are stored in SillyTavern extension settings.
- Choosing COMIC or SNAPSHOT opens a scene review before the Director prompt preview. You can edit the source messages, add scene wishes, choose visible characters and edit the NPC list before continuing.
- Generated images appear under the triggering assistant message. The image controls browse, regenerate, edit the prompt or remove only the currently selected image.
- Selected profile IDs and image aspect ratio are stored in extension settings; credentials stay with SillyTavern's profile.
- The extension is standalone; donor extensions are not required. The lizard button below a bot reply opens the COMIC / SNAPSHOT selector; choosing one is the explicit generation trigger; the Extensions settings launcher only opens configuration.
