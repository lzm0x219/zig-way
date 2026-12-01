export const editorialSections = ["news", "devlog", "zsf/meeting-minutes"] as const;
export type EditorialSection = (typeof editorialSections)[number];

export function editorialFeedPath(section: EditorialSection) {
  return `/${section}/index.xml`;
}

export const editorialFeedPaths = new Set<string>(editorialSections.map(editorialFeedPath));
