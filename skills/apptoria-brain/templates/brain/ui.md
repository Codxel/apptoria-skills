# UI

To be filled by the first task that builds screens, and kept current when the look changes. Short rules that a reviewer can check.

## Look
- Palette: a primary color, a neutral scale, and colors for success, warning, and error. Name the actual values or tokens here once they exist.
- Type: the font, and the sizes in use.
- Spacing: the scale in use. Name it here; do not leave it implied.

## Reusable pieces
- The components every screen uses (button, field, table, card, banner, navigation) and where they live. A new screen uses these before it adds its own.

## Behavior
- Navigation: where it sits on a phone and on a desktop, and how the current place is marked.
- After an action: how success is confirmed and where an error appears.
- Tables on a phone: how a wide table is shown at 360 pixels (it scrolls inside its own box, or it becomes cards). The page itself never scrolls sideways.
- Empty, loading, and error states: what each looks like.

## Accessibility
- Every input has a label, every image has alt text, everything works with the keyboard, focus is visible, and text has a contrast ratio of at least 4.5 to 1.
- Layouts work from 360 pixels wide up.
