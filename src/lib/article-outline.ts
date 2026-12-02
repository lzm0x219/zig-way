import { defaultTreeAdapter, parseFragment, serialize } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";

export interface ArticleHeading {
  id: string;
  label: string;
}

const ignoredHeadings = new Set(["contents", "table of contents"]);

function visit(
  node: DefaultTreeAdapterTypes.ChildNode | DefaultTreeAdapterTypes.DocumentFragment,
  callback: (node: DefaultTreeAdapterTypes.Element) => void,
) {
  if ("tagName" in node) callback(node);
  if ("childNodes" in node) {
    for (const child of node.childNodes) visit(child, callback);
  }
}

function textContent(
  node: DefaultTreeAdapterTypes.ChildNode | DefaultTreeAdapterTypes.DocumentFragment,
): string {
  if ("value" in node) return node.value;
  if (!("childNodes" in node)) return "";
  return node.childNodes.map((child) => textContent(child)).join("");
}

function headingLabel(node: DefaultTreeAdapterTypes.Element) {
  return textContent(node)
    .replace(/\s*§\s*$/u, "")
    .replace(/\s+/gu, " ")
    .trim();
}

function collectHeadings(
  fragment: DefaultTreeAdapterTypes.ChildNode | DefaultTreeAdapterTypes.DocumentFragment,
) {
  const usedIds = new Set<string>();
  const headings: ArticleHeading[] = [];

  visit(fragment, (node) => {
    const id = node.attrs.find((attribute) => attribute.name === "id")?.value.trim();
    if (id) usedIds.add(id);
  });

  let section = 0;
  visit(fragment, (node) => {
    if (node.tagName !== "h2") return;

    const label = headingLabel(node);
    if (!label || ignoredHeadings.has(label.toLocaleLowerCase())) return;

    let id = node.attrs.find((attribute) => attribute.name === "id")?.value.trim();
    if (!id) {
      do {
        section += 1;
        id = `article-section-${section}`;
      } while (usedIds.has(id));
      node.attrs.push({ name: "id", value: id });
    }

    usedIds.add(id);
    headings.push({ id, label });
  });

  return headings;
}

function collectReferenceHeadings(
  fragment: DefaultTreeAdapterTypes.DocumentFragment,
  contents: DefaultTreeAdapterTypes.Element,
) {
  const ids = new Set<string>();
  visit(contents, (node) => {
    const id = node.attrs.find((attribute) => attribute.name === "id")?.value.trim();
    if (id) ids.add(id);
  });

  const referenceNavIds = new Set(["nav", "index", "toc", "navigation"]);
  let navigation: DefaultTreeAdapterTypes.Element | undefined;
  visit(fragment, (node) => {
    if (navigation) return;
    if (node.attrs.some(({ name, value }) => name === "id" && referenceNavIds.has(value))) {
      navigation = node;
    }
  });
  if (!navigation) return collectHeadings(contents);

  let list: DefaultTreeAdapterTypes.Element | undefined;
  const findFirstList = (
    node: DefaultTreeAdapterTypes.ChildNode | DefaultTreeAdapterTypes.Element,
  ) => {
    if (list || !("childNodes" in node)) return;
    for (const child of node.childNodes) {
      if ("tagName" in child && child.tagName === "ul") {
        list = child;
        return;
      }
      findFirstList(child);
      if (list) return;
    }
  };
  findFirstList(navigation);
  if (!list) return collectHeadings(contents);

  const headings: ArticleHeading[] = [];
  const added = new Set<string>();
  for (const item of list.childNodes) {
    if (!("tagName" in item) || item.tagName !== "li") continue;
    const anchor = item.childNodes.find(
      (child): child is DefaultTreeAdapterTypes.Element =>
        "tagName" in child && child.tagName === "a",
    );
    if (!anchor) continue;

    const href = anchor.attrs.find(({ name }) => name === "href")?.value;
    if (!href?.startsWith("#")) continue;
    const id = decodeURIComponent(href.slice(1)).trim();
    const label = headingLabel(anchor);
    if (!id || !label || !ids.has(id) || added.has(id)) continue;
    added.add(id);
    headings.push({ id, label });
  }

  return headings.length > 0 ? headings : collectHeadings(contents);
}

function unwrapTocLinks(
  node: DefaultTreeAdapterTypes.ChildNode | DefaultTreeAdapterTypes.DocumentFragment,
) {
  if (!("childNodes" in node)) return;

  node.childNodes = node.childNodes.flatMap((child) => {
    if ("tagName" in child && child.tagName === "a") {
      const href = child.attrs.find(({ name }) => name === "href")?.value;
      if (href?.startsWith("#toc-")) return child.childNodes;
    }
    unwrapTocLinks(child);
    return [child];
  });
}

export function buildArticleOutline(html: string) {
  const fragment = parseFragment(html);
  const headings = collectHeadings(fragment);

  if (headings.length < 3) return { html, headings: [] };
  return { html: serialize(fragment), headings };
}

export function buildReferenceArticle(html: string) {
  const fragment = parseFragment(html);
  let contents: DefaultTreeAdapterTypes.Element | undefined;

  visit(fragment, (node) => {
    if (contents) return;
    if (node.attrs.some(({ name, value }) => name === "id" && value === "contents")) {
      contents = node;
    }
  });

  if (!contents) return buildArticleOutline(html);

  contents.childNodes = contents.childNodes.flatMap((node) => {
    if (!("tagName" in node) || node.tagName !== "h1") return [node];
    const anchor = node.attrs.find(({ name }) => name === "id");
    return anchor ? [defaultTreeAdapter.createElement("span", node.namespaceURI, [anchor])] : [];
  });
  unwrapTocLinks(contents);

  const content = {
    nodeName: "#document-fragment",
    childNodes: contents.childNodes,
  } satisfies DefaultTreeAdapterTypes.DocumentFragment;
  const headings = collectReferenceHeadings(fragment, contents);

  return { html: serialize(content).trim(), headings };
}
