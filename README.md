# NumConvert – Number System Converter with Step-by-Step Solutions

A modern, responsive educational web application that converts numbers between **Binary (Base 2)**, **Octal (Base 8)**, **Decimal (Base 10)**, and **Hexadecimal (Base 16)** — showing the **complete, dynamically generated mathematical process** for every single conversion.

Built to work cleanly both offline (double-click `index.html`) and deployed online on Vercel, Netlify, or GitHub Pages. No backend or build step required.

## ✨ Features

### Core Conversion Engine
- **All 12 conversion combinations** between Binary, Octal, Decimal, and Hexadecimal.
- **Exact `BigInt` arithmetic** — handles 64-bit, 128-bit, and huge integers up to 256 digits with **zero floating-point precision loss**.
- **Smart input validation** with clear, base-specific error messages (empty inputs, invalid digits like Binary `1021`, Octal `89`, Hex `1G5`, fractional input notice).
- **Edge-case support**: `0`, negative numbers (`-42` → `-101010`), leading zeros, lowercase hex (`ff`), whitespace/underscore separators, and optional `0b`/`0o`/`0x` prefixes.

### Dynamic Step-by-Step Explanations
- **Decimal → Binary / Octal / Hex**: Repeated division table (`Division`, `Quotient`, `Remainder`, hex digit mapping) with bottom-to-top remainder reading tiles.
- **Binary / Octal / Hex → Decimal**: Formatted positional multiplication equations using powers of the base, expanded terms, term values, and running sum table.
- **Non-Decimal → Non-Decimal**: Dual method switcher!
  - **Direct Grouping / Expansion** (3-bit for Octal, 4-bit for Hex, Binary bridge for Octal ↔ Hex)
  - **Via Intermediate Decimal** (2-step exam method combining multiplication + repeated division)

### Interactive & Educational Extras
- **Visual Step Animation**: Play, Pause, Step Forward, Step Backward, Reset, Show All, and speed control (Slow / Normal / Fast).
- **Interactive Learning Mode**: Toggle plain-English *"Why this works"* explanations inline for every step.
- **All-System Comparison**: Instantly displays the active number in all four bases simultaneously with one-click copy.
- **Download Solution as PDF**: Pure JavaScript PDF 1.4 generator produces clean formatted PDF worksheets directly in the browser (works offline with zero CDN dependencies).
- **Print-Friendly View**: Dedicated `@media print` worksheet layout.
- **Voice Explanation**: Built-in Web Speech API narration reads the steps aloud.
- **Practice Quiz**: Random questions across all 12 pairs and 4 difficulty levels, with score/accuracy/streak tracking (`localStorage`) and full step-by-step solution reveal after every attempt.
- **Conversion History**: Saved in `localStorage` with search, base filters, reload-to-converter, delete, clear-all confirmation, and CSV export.
- **Light & Dark Mode**: Smooth theme switching persisted in `localStorage`.
- **Responsive Design**: Clean desktop navigation bar and thumb-friendly mobile bottom tab bar.

## 🗂️ Project Structure

```text
numconvert/
├── index.html          # App shell with all 6 pages (Home, Step-by-Step, Learn, Practice, History, About)
├── css/
│   └── styles.css      # Responsive Light/Dark design system, animations & print styles
├── js/
│   ├── icons.js        # Inline Lucide-style SVG icon registry (zero CDN dependency)
│   ├── converter.js    # BigInt conversion engine, validation & dynamic step generator
│   ├── storage.js      # Safe LocalStorage layer (theme, history, quiz stats, learning mode)
│   ├── data.js         # Educational guides, 0–15 reference table & quiz generator
│   ├── speech.js       # Web Speech API voice explanation module
│   ├── pdf.js          # Pure JS PDF 1.4 solution report generator
│   └── app.js          # UI controller, routing, animator & interactive features
├── tests.html          # Self-contained automated verification suite
├── vercel.json         # Static hosting configuration for Vercel
├── .env.example        # Environment variable placeholder template
└── .gitignore          # Standard ignores (node_modules, builds, .env, logs, OS files)
```

## 🚀 How to Run Locally

Because **NumConvert** uses zero build dependencies and classic ordered scripts, you can run it immediately:

1. **Direct open:** Double-click `index.html` in any modern browser (Chrome, Edge, Firefox, Safari).
2. **Optional local server:**
   ```bash
   npx serve .
   # or with Python:
   python -m http.server 8000
   ```
   Then visit `http://localhost:8000`.

## 🌐 Deployment (Vercel / Netlify / GitHub Pages)

- **Vercel:** Import this GitHub repository — no build command needed (Output directory: `.`). `vercel.json` is already included.
- **Netlify:** Drag and drop the folder or connect the repo with no build command and publish directory `.`.
- **GitHub Pages:** Go to **Settings → Pages → Deploy from branch `main` (root `/`)**.

## 🔧 Environment Variables

No API keys or backend secrets are required — all conversions and storage happen 100% in the browser. A placeholder `.env.example` is provided for completeness if you extend the app in the future.

## ✅ Verification Tests

Open `tests.html` in a browser to execute the automated test suite covering:
- **Binary → Decimal:** `1010` → `10`
- **Decimal → Binary:** `25` → `11001`
- **Decimal → Octal:** `25` → `31`
- **Decimal → Hexadecimal:** `255` → `FF`
- **Hexadecimal → Decimal:** `A5` → `165`
- **Octal → Binary:** `17` → `1111`
- All **12 conversion pairs** across 13 sample values (including `0`, large integers, and 128-bit `BigInt`)
- Mathematical consistency checks between generated division/multiplication/grouping steps and final answers
- Validation error cases (`1021` binary, `89` octal, `1G5` hex, empty input, fractional numbers)
- PDF binary header/footer integrity (`%PDF-1.4` … `%%EOF`)

## 🔒 Privacy

All calculations, conversion history, theme preferences, and quiz statistics stay completely private inside your browser's `localStorage`.
