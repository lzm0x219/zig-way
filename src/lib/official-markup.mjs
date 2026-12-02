export function visitMarkup(node, visit) {
  visit(node);
  for (const child of node.childNodes ?? []) visitMarkup(child, visit);
}

export function markupIds(doc) {
  const ids = new Set();
  visitMarkup(doc, (node) => {
    const id = node.attrs?.find(({ name }) => name === "id")?.value;
    if (id) ids.add(id);
  });
  return ids;
}

export function mapEmbeddedMedia(doc, mapUrl) {
  visitMarkup(doc, (node) => {
    if (!["img", "video", "audio", "source", "track"].includes(node.tagName)) return;
    for (const attr of node.attrs ?? []) {
      if (attr.name === "src" || attr.name === "poster") attr.value = mapUrl(attr.value);
      if (attr.name === "srcset") {
        attr.value = attr.value
          .split(",")
          .map((entry) => entry.trim().replace(/^\S+/, (url) => mapUrl(url)))
          .join(", ");
      }
    }
  });
}
