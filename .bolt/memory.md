# Project memory

## Product intent & audience

- Chat web app "献立ボット" (Meal Menu Bot): users send ingredients they have, bot proposes 3 meal/menu options.
- Audience: Japanese-speaking users, likely casual/home cooks; mobile-first usage expected.
- Backend target: Dify API (not yet integrated); UI-only / screen-only build requested first.

## Brand personality & voice

- Friendly, warm, approachable; food-themed.
- All UI text in Japanese.

## Visual design & UX direction

- Warm, food-inspired palette: orange (user bubbles, accents) + cream/off-white (bot bubbles, background).
- Layout: full-screen chat — header (title + description), center scrollable conversation area, bottom input bar.
- Chat bubbles: user right-aligned (orange), bot left-aligned (white/cream).
- Mobile-first responsive; readable sizing and spacing.
- Enter to send; must avoid premature send during Japanese IME composition (compositionenter handling).
- Preserve line breaks in bot responses.
- Lucide React icons; Tailwind for styling; `@/` path alias for imports.

## Decisions, constraints & rationale

- Dummy bot reply isolated in a single `sendMessage(message)` function to make future Dify API swap trivial.
- On first access, generate and retain a random `session_id` in a variable (matches Dify conversation pattern).
- "考え中…（最大1分ほどかかります）" loading state shown after user sends; dummy reply after 2s returns fixed text "ここにDifyの返事が入ります".
- No API calls implemented yet; build must pass without backend.
- Framework: Vite + React + Tailwind; no extra UI/icon packages beyond lucide-react.

## Open questions & assumptions

- Dify API endpoint, request/response schema, and auth method not yet specified.
- Whether bot replies will be plain text or structured (e.g., 3 numbered menu proposals) is undecided; current design just renders text with line breaks.
- Session persistence (localStorage vs in-memory only) not specified — currently in-memory variable.
- Conversation history retention/scroll behavior beyond current session not specified.