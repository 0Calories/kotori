import type { Language } from "@kotori/contracts"
import { brand, OG_IMAGE_HEIGHT, OG_IMAGE_WIDTH, SITE_URL } from "../i18n/brand.ts"
import { mascotSvg } from "../mascot/svg.ts"
import { BOOT_MASCOT_SIZE, BOOT_TEXT_GAP, BOOT_TEXT_HEIGHT } from "./bootScreen.ts"

const escapeAttribute = (value: string) =>
  value.replace(/[&"<>]/g, (ch) => ({ "&": "&amp;", '"': "&quot;", "<": "&lt;", ">": "&gt;" })[ch]!)

const escapeText = (value: string) => value.replace(/[&<>]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[ch]!)

export const renderMetaHead = (language: Language): string => {
  const meta = brand[language]
  const imageUrl = `${SITE_URL}${meta.ogImage}`
  return [
    `    <title>${escapeText(meta.title)}</title>`,
    `    <meta name="description" content="${escapeAttribute(meta.description)}" />`,
    `    <meta name="application-name" content="${escapeAttribute(meta.appName)}" />`,
    `    <meta name="apple-mobile-web-app-title" content="${escapeAttribute(meta.appName)}" />`,
    ...(meta.servedOnlyAtUrl ? [`    <link rel="canonical" href="${escapeAttribute(meta.url)}" />`] : []),
    `    <link rel="alternate" hreflang="en" href="${escapeAttribute(brand.en.url)}" />`,
    `    <link rel="alternate" hreflang="ja" href="${escapeAttribute(brand.ja.url)}" />`,
    `    <link rel="alternate" hreflang="x-default" href="${escapeAttribute(brand.en.url)}" />`,
    `    <meta property="og:type" content="website" />`,
    `    <meta property="og:site_name" content="${escapeAttribute(meta.appName)}" />`,
    ...(meta.servedOnlyAtUrl ? [`    <meta property="og:url" content="${escapeAttribute(meta.url)}" />`] : []),
    `    <meta property="og:title" content="${escapeAttribute(meta.title)}" />`,
    `    <meta property="og:description" content="${escapeAttribute(meta.description)}" />`,
    `    <meta property="og:locale" content="${escapeAttribute(meta.ogLocale)}" />`,
    `    <meta property="og:locale:alternate" content="${escapeAttribute(meta.ogAlternateLocale)}" />`,
    `    <meta property="og:image" content="${escapeAttribute(imageUrl)}" />`,
    `    <meta property="og:image:type" content="image/png" />`,
    `    <meta property="og:image:width" content="${OG_IMAGE_WIDTH}" />`,
    `    <meta property="og:image:height" content="${OG_IMAGE_HEIGHT}" />`,
    `    <meta property="og:image:alt" content="${escapeAttribute(meta.ogImageAlt)}" />`,
    `    <meta name="twitter:card" content="summary_large_image" />`,
    `    <meta name="twitter:title" content="${escapeAttribute(meta.title)}" />`,
    `    <meta name="twitter:description" content="${escapeAttribute(meta.description)}" />`,
    `    <meta name="twitter:image" content="${escapeAttribute(imageUrl)}" />`,
    `    <meta name="twitter:image:alt" content="${escapeAttribute(meta.ogImageAlt)}" />`
  ].join("\n")
}

/**
 * Kotori in the middle of the page, drawn into `#root` by the HTML itself: what a visitor sees
 * while the bundle downloads, instead of an empty page. React replaces `#root`'s contents on its
 * first render, with `StartingUp` drawing Kotori in the same place at the same size.
 */
export const renderBootScreen = (): string => {
  // Reading, as `StartingUp` first shows it.
  const svg = mascotSvg({ mood: "reading" })
    .replace(
      /\swidth="\d+" height="\d+"/,
      ` width="${BOOT_MASCOT_SIZE}" height="${BOOT_MASCOT_SIZE}" aria-hidden="true"`
    )
    .replace(/\n\s*/g, "")
  // The same box as `StartingUp`: 24px of padding, then Kotori with room for its line underneath.
  const style = [
    "display:flex",
    "flex:1",
    "flex-direction:column",
    "align-items:center",
    "justify-content:center",
    "box-sizing:border-box",
    "padding:24px",
    `padding-bottom:${24 + BOOT_TEXT_GAP + BOOT_TEXT_HEIGHT}px`
  ].join(";")
  return `<div id="kotori-boot" style="${style}">${svg}</div>`
}

export const applyWebMeta = (html: string, language: Language): string => {
  const meta = brand[language]
  const withoutExistingMeta = html
    .replace(/<html\s+lang="[^"]*"/i, `<html lang="${language}"`)
    .replace(/<title>[\s\S]*?<\/title>\s*/i, "")
    .replace(/<meta\s+name="(?:description|application-name|apple-mobile-web-app-title)"[^>]*>\s*/gi, "")
    .replace(/<meta\s+property="og:[^"]*"[^>]*>\s*/gi, "")
    .replace(/<meta\s+name="twitter:[^"]*"[^>]*>\s*/gi, "")
    .replace(/<link\s+rel="(?:canonical|alternate)"[^>]*>\s*/gi, "")
    .replace(
      /<noscript>[\s\S]*?<\/noscript>/i,
      `<noscript>\n      <div class="kotori-noscript">\n        <div>\n          <h1>${escapeText(meta.noscriptHeading)}</h1>\n          <p>${escapeText(meta.noscriptBody)}</p>\n        </div>\n      </div>\n    </noscript>`
    )

  return withoutExistingMeta
    .replace(/<div id="root">\s*<\/div>/i, `<div id="root">${renderBootScreen()}</div>`)
    .replace(/<\/head>/i, `${renderMetaHead(language)}\n  </head>`)
}
