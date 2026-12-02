# BELLFOUNDRY — asset manifest & provenance

Art direction: hand-painted miniature foundry diorama (gouache, hammered
bronze, soot velvet, parchment, oxidized teal, vermilion heat; furnace light
from upper left; thick dark ink outlines). Palette: ink #17211D, parchment
#FFF3D6, brass #F2C14E, teal #0E4F4A, teal highlight #35A99C, vermilion
#E4572E, soot #241A20, bell bronze #B7792B.

All art was generated with the built-in AI image tool from one style target,
then chroma-matted (magenta key + despill + crop) and QA'd on contact sheets
(alpha clean, silhouettes readable at game scale, one material family).
No text is baked into any sprite; all HUD text is code-native.

| File | Role | Source | QA |
| --- | --- | --- | --- |
| game/assets/bg-foundry.png | foundry backdrop 1280×720 | AI image tool, style-target family | pass — dark open centre, no characters |
| game/assets/bellmother.png | boss bell sprite | AI image tool, magenta matte | pass — alpha clean, plates + furnace eye |
| game/assets/bell.png | casting bells (3 sizes) | AI image tool, magenta matte | pass — chain crown, rivets |
| game/assets/clapper.png | player pendulum weight | AI image tool, magenta matte (1 regen: chain clipped) | pass — teardrop whole in frame |
| game/assets/soot-sump.png | soot: dampens resonance | AI image tool, magenta matte | pass — horseshoe magnet mask |
| game/assets/soot-skitter.png | soot: steals chain time | AI image tool, magenta matte | pass — needle-leg silhouette |
| game/assets/soot-moth.png | soot: hides target notes | AI image tool, magenta matte | pass — torn parchment wings |
| game/assets/soot-wisp.png | soot: heats the vent | AI image tool, magenta matte | pass — vermilion flame, brass core |
| game/assets/bellows.png | cooling pickup | AI image tool, magenta matte | pass — leather + brass bellows |

Audio is synthesized at runtime (WebAudio bell partials); no audio files.
Screenshots in screenshots/ are real headless-Chrome renders of the staged
scenes in game/src/shots.js (seed 7), resized to 854×480 and palette-quantized
to meet the 256 KiB cap.
