# Design: MESCE

The locked visual system for the MESCE parish site. Keep the five pages consistent and preserve their existing content and behavior.

## System
- Genre: editorial
- Shape of the first page: kept
- Formation guide: Long Document (cover, sticky index, reading column, part bands, references, chapter numbers, local chapter index and persistent navigation bar)
- Theme: brand (MESCE green, gold and ivory)
- Axes: warm paper/roman serif/warm gold · posture: kept

## Tokens
`tokens.css` is the source of truth for palette, type, spacing, surfaces and motion.

```css
:root {
  --color-paper: #faf8f2; --color-paper-2: #f4efe3; --color-paper-3: #fffdf8;
  --color-ink: #133d2a; --color-ink-2: #22302a; --color-muted: #55655c; --color-rule: #e4e1d5;
  --color-accent: #cda43b; --color-accent-ink: #133d2a; --color-focus: #7c611c;
  --font-display: Georgia, "Times New Roman", serif;
  --font-body: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
  --radius-card: 10px; --radius-pill: 999px; --rule-hair: 1px;
}
```

## Controls
- Primary: parish green fill, pill radius, 46px minimum height
- Secondary: transparent with green border, same radius and height

## Motion
- Character: calm; brief color and transform changes only
- Reduced motion: transitions and carousel movement are minimized

## Exports
- `tokens.css` in this project
