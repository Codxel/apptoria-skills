# {{projectName}} brain

The product's persistent memory. Every stage of the factory reads `product.md`, `architecture.md`, and `conventions.md` on every task, and searches `decisions/` and `lessons/` before proposing a technology or a pattern.

Rules:

- Decisions are never deleted. They are superseded by a new one.
- Lessons are retired, not deleted.
- Changes to `decisions/`, `conventions.md`, `architecture.md`, `product.md`, and `ui.md` need the Operator's approval. Until then an entry carries `Status: proposed`: it is the best current knowledge, and it is cited as proposed.
- `security.md` changes only by the Operator's own hand.
- The factory's rules always apply. This brain adds to them and never relaxes them.
- The Operator is the person who owns this project. Entries name roles, never people.
