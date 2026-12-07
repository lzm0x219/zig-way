/**
 * Shiki themes and transformers shared by every highlighted block on the site.
 *
 * The light palette is GitHub's high-contrast theme: the default light palette
 * paints identifiers at 3.0:1 and keywords at 4.0:1 on the paper surface, which
 * is too faint for code people read closely. The dark palette is GitHub's
 * standard dark theme, whose dimmest token still clears 4.5:1 on the section
 * surface. `src/styles/global.css` swaps to the `--shiki-dark` token colours
 * whenever `data-theme="dark"` is set.
 */
export const codeThemes = {
  light: "github-light-high-contrast",
  dark: "github-dark-default",
} as const;

// Comment colours shipped by the two themes above. Comments are the one token
// both themes paint too faintly on our surfaces (light: 4.4:1, dark: 5.0:1),
// and they carry the most prose in the course, so they get a site colour tuned
// per surface instead of a palette grey.
const lightCommentColor = "#66707B";
const darkCommentColor = "#8B949E";

export const codeTransformers = [
  {
    name: "site-code-comments",
    tokens(tokens: Array<Array<{ content: string; htmlStyle?: Record<string, string> }>>) {
      for (const line of tokens) {
        for (const token of line) {
          const style = token.htmlStyle;
          if (!style) continue;
          if (style.color === lightCommentColor || style["--shiki-dark"] === darkCommentColor) {
            // Inline `var()` keeps the comment colour in sync with the theme
            // switcher, which redefines --color-code-comment under [data-theme].
            style.color = "var(--color-code-comment)";
            style["--shiki-dark"] = "var(--color-code-comment)";
          }
        }
      }
    },
  },
];
