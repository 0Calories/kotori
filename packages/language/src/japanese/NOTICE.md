# Kanji readings and their licence

`kanjiReadings.ts` is written by `pnpm kanji` (`tools/build-kanji-readings.ts`): the on and kun
readings of the jōyō and jinmeiyō kanji, taken from **KANJIDIC2**, © the Electronic Dictionary
Research and Development Group (<https://www.edrdg.org/wiki/index.php/KANJIDIC_Project>), used under
its licence, CC BY-SA 4.0 (<https://www.edrdg.org/edrdg/licence.html>), as the `kanjidic2-json`
package ships it.

Unlike the code in this repository, which is under the MIT licence in `/LICENSE`, the file is an
adaptation of KANJIDIC2 and is shared under the Creative Commons Attribution-ShareAlike 4.0
International licence: <https://creativecommons.org/licenses/by-sa/4.0/>. Changes: each line keeps
one kanji and its Japanese readings, with on readings written in hiragana and the hyphens that mark
affixes removed.
