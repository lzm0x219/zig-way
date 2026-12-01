import { parseFragment, serialize } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";

const protectedElements = new Set(["code", "kbd", "pre", "samp", "script", "style", "svg", "var"]);
const textAttributes = new Set(["alt", "aria-label", "title"]);
const statusMarker = /^(?:✅|❌|⚠️|❔)\s+/u;
const properNames = new Set([
  "Zig",
  "GitHub",
  "Codeberg",
  "Discord",
  "Telegram",
  "IRC",
  "Zulip",
  "Stoat",
  "Slack",
  "WhatsApp",
  "SHOWTIME",
  "MAX",
  "Matrix / Element",
  "Darwin",
  "DragonFly BSD",
  "FreeBSD",
  "Linux",
  "NetBSD",
  "OpenBSD",
  "Windows",
  "CI",
  "libc",
  "zig-bootstrap README",
]);
const target =
  "[a-z0-9_.]+-(?:dragonfly|emscripten|freebsd|freestanding|haiku|illumos|ios|linux|maccatalyst|macos|netbsd|openbsd|serenity|tvos|uefi|visionos|wasi|watchos|windows)";
const targetList = new RegExp(`^${target}(?:, ${target})*$`);
const calendarDate =
  /^(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?) (\d{1,2}), (\d{4})$/;
const meetingTitle = /^(ZSF Board Meeting) (\d{4}-\d{2}-\d{2})$/;

export function translationKey(value: string) {
  const key = value.trim().replace(statusMarker, "").replace(/\s+/g, " ");
  return meetingTitle.exec(key)?.[1] ?? key;
}

function hasProse(key: string) {
  return (
    /[A-Za-z]{2}/.test(key) &&
    !properNames.has(key) &&
    !targetList.test(key) &&
    !calendarDate.test(key) &&
    !/^(?:https?:\/\/|mailto:|[^\s]+@[^\s]+$)/.test(key)
  );
}

function visitText(
  node: DefaultTreeAdapterTypes.ChildNode | DefaultTreeAdapterTypes.DocumentFragment,
  transform: (value: string) => string,
) {
  if ("value" in node) {
    node.value = transform(node.value);
  }
  if ("tagName" in node) {
    if (
      protectedElements.has(node.tagName) ||
      node.attrs.some(({ name, value }) => name === "translate" && value === "no")
    )
      return;
    for (const attr of node.attrs) {
      if (textAttributes.has(attr.name)) attr.value = transform(attr.value);
    }
  }
  if ("childNodes" in node) {
    for (const child of node.childNodes) visitText(child, transform);
  }
}

export function articleTranslationKeys(html: string, metadata: readonly string[]) {
  const keys = new Set(metadata.map(translationKey).filter(hasProse));
  visitText(parseFragment(html), (value) => {
    const key = translationKey(value);
    if (hasProse(key)) keys.add(key);
    return value;
  });
  return keys;
}

export function translateOfficialString(
  value: string,
  units: ReadonlyMap<string, string>,
  locale: string,
) {
  const text = value.trim();
  if (!text) return value;
  const key = translationKey(text);
  const meeting = meetingTitle.exec(text);
  const date = calendarDate.test(key) ? new Date(`${key} UTC`) : undefined;
  const translated = date
    ? new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(date)
    : units.get(key);
  if (!translated) return value;
  const prefix = statusMarker.exec(text)?.[0] ?? "";
  const suffix = meeting ? ` ${meeting[2]}` : "";
  return value.replace(text, () => prefix + translated + suffix);
}

export function translateOfficialMarkup(
  html: string,
  units: ReadonlyMap<string, string>,
  locale: string,
) {
  const fragment = parseFragment(html);
  visitText(fragment, (value) => translateOfficialString(value, units, locale));
  return serialize(fragment);
}
