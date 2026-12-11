# Formel-Lingo – Course JSON Specification (for AI assistants)

**Task:** Produce a course file for the learning app "Formel-Lingo". The file is imported in the admin area ("JSON importieren"). If the format is wrong, the import fails, so follow this spec exactly.

## Output rules

1. Output **one JSON document only**. No explanation, no Markdown code fence, no comments, no trailing commas.
2. Encoding: UTF-8. German characters (ä ö ü ß « ») are allowed as-is.
3. **Every LaTeX backslash must be doubled** in JSON: LaTeX `\dfrac{a}{b}` → JSON string `"\\dfrac{a}{b}"`.
4. Write all learner-facing text (`title`, `description`, `name`, `tip`) in the language the user asks for (default: German).

## Structure

```
Course
├─ format        string   "formel-lingo/1"            (optional)
├─ title         string   1–100 chars                 (required)
├─ description   string   0–500 chars                 (optional)
└─ units[]       array    0–60 items                  (required)   ← "Pfade" (chapters)
   ├─ title      string   1–100 chars                 (required)
   ├─ symbol     string   LaTeX, 0–100 chars          (optional)   ← shown in the round button
   └─ exercises[] array   0–300 items                 (required)
      ├─ name         string  1–100 chars             (required)   ← name of the law/formula
      ├─ lhs          string  LaTeX, 1–400 chars      (required)   ← left side
      ├─ op           string  one of the 5 values     (required)
      ├─ rhs          string  LaTeX, 1–400 chars      (required)   ← the CORRECT right side
      ├─ distractors  array   2 or 3 strings          (required)   ← WRONG right sides, LaTeX, 1–400 chars each
      └─ tip          string  plain text, 0–300 chars (optional)   ← mnemonic shown after each answer
```

Allowed values for `op` (exactly these strings, as they appear in JSON):

| JSON value            | Renders as |
|-----------------------|------------|
| `"="`                 | =          |
| `"\\Leftrightarrow"`  | ⇔          |
| `"\\Rightarrow"`      | ⇒          |
| `"\\neq"`             | ≠          |
| `"\\approx"`          | ≈          |

## How an exercise is used (so you can write good ones)

The app shows `lhs op rhs` as a law and builds three question types from each exercise:

- **Gap:** shows `lhs op ?` – choices are `rhs` + all `distractors`.
- **True/false:** shows `lhs op rhs` or `lhs op distractors[0]` – the learner decides if it is correct.
- **Name:** "Which formula is «name»?" – choices are the full formulas of this exercise and of other exercises in the course.

Consequences:
- `distractors` must be **mathematically wrong** but **plausible** (typical student mistakes: wrong sign, swapped numerator/denominator, missing factor, `+` instead of `·`). Never include an equivalent form of `rhs`.
- `distractors[0]` must be a convincing wrong statement, because it is used in true/false questions.
- `lhs` should be **unique within a unit**. Use at least 3 exercises per course.
- Do not put the answer or hints into `name`. Put mnemonics into `tip`.

## LaTeX rules (rendered with KaTeX)

Use only standard KaTeX commands. Fragments, not full documents: **no** `$...$`, `\(...\)`, `\begin{document}`, or `\[...\]`.

| Need            | Write (in LaTeX)                       | In JSON string                          |
|-----------------|----------------------------------------|-----------------------------------------|
| Fraction        | `\dfrac{a}{b}`                         | `"\\dfrac{a}{b}"`                       |
| Power           | `a^{n+1}`                              | `"a^{n+1}"`                             |
| Subscript       | `x_{1,2}`                              | `"x_{1,2}"`                             |
| Square root     | `\sqrt{x}`                             | `"\\sqrt{x}"`                           |
| n-th root       | `\sqrt[n]{x}`                          | `"\\sqrt[n]{x}"`                        |
| Multiplication  | `a \cdot b`                            | `"a \\cdot b"`                          |
| Plus/minus      | `\pm`                                  | `"\\pm"`                                |
| Functions       | `\sin \cos \tan \log \ln`              | `"\\sin \\alpha"`                       |
| Greek           | `\alpha \beta \gamma \pi \varphi`      | `"\\alpha"`                             |
| Vector          | `\vec{a}`, `\overrightarrow{AB}`       | `"\\vec{a}"`, `"\\overrightarrow{AB}"`  |
| Absolute value  | `\lvert a \rvert` or `\|a\|`           | `"\\lvert a \\rvert"`                   |
| Degree          | `^\circ`                               | `"90^\\circ"`                           |
| Comparisons     | `\leq \geq \neq`                       | `"a \\leq b"`                           |
| Infinity, sum   | `\infty`, `\sum_{k=1}^{n}`             | `"\\infty"`                             |
| Perpendicular   | `\perp`, `\parallel`                   | `"g \\perp h"`                          |
| **Words / text**| `\text{keine Lösung}`                  | `"\\text{keine Lösung}"`                |

Important:
- **Words must be wrapped in `\text{...}`**, otherwise they render as spaced-out italic letters. Numbers + words: `"1\\;\\text{Lösung}"`.
- Always use `\sin`, `\cos`, `\log`, … (never plain `sin`).
- Use braces for multi-character exponents and indices: `a^{m+n}`, not `a^m+n`.
- `tip` and `description` are **plain text, not LaTeX**. Do not put `\` or `$` into them.
- `symbol` is optional LaTeX for the unit button; keep it short (`\\sqrt{x}`, `\\log`, `x_{1,2}`, `\\vec{v}`, `\\sum`). If omitted, the first letter of the unit title is shown.

## Complete valid example

```json
{
  "format": "formel-lingo/1",
  "title": "Physik – Kinematik",
  "description": "Die wichtigsten Formeln zu Geschwindigkeit und Beschleunigung.",
  "units": [
    {
      "title": "Gleichförmige Bewegung",
      "symbol": "v",
      "exercises": [
        {
          "name": "Geschwindigkeit",
          "lhs": "v",
          "op": "=",
          "rhs": "\\dfrac{s}{t}",
          "distractors": ["s \\cdot t", "\\dfrac{t}{s}", "s + t"],
          "tip": "Weg pro Zeit."
        },
        {
          "name": "Weg",
          "lhs": "s",
          "op": "=",
          "rhs": "v \\cdot t",
          "distractors": ["\\dfrac{v}{t}", "v + t", "\\dfrac{t}{v}"],
          "tip": "Weg = Geschwindigkeit mal Zeit."
        },
        {
          "name": "Zeit",
          "lhs": "t",
          "op": "=",
          "rhs": "\\dfrac{s}{v}",
          "distractors": ["s \\cdot v", "\\dfrac{v}{s}", "s - v"],
          "tip": "Weg durch Geschwindigkeit."
        }
      ]
    },
    {
      "title": "Beschleunigte Bewegung",
      "symbol": "a",
      "exercises": [
        {
          "name": "Beschleunigung",
          "lhs": "a",
          "op": "=",
          "rhs": "\\dfrac{\\Delta v}{\\Delta t}",
          "distractors": ["\\dfrac{\\Delta t}{\\Delta v}", "\\Delta v \\cdot \\Delta t", "\\dfrac{s}{t}"],
          "tip": "Geschwindigkeitsänderung pro Zeit."
        },
        {
          "name": "Weg bei konstanter Beschleunigung",
          "lhs": "s",
          "op": "=",
          "rhs": "\\dfrac{1}{2} \\, a \\, t^{2}",
          "distractors": ["a \\, t^{2}", "\\dfrac{1}{2} \\, a \\, t", "\\dfrac{1}{2} \\, a^{2} t"],
          "tip": "Start aus der Ruhe: Weg wächst mit dem Quadrat der Zeit."
        },
        {
          "name": "Fallgeschwindigkeit",
          "lhs": "v",
          "op": "=",
          "rhs": "\\sqrt{2 g h}",
          "distractors": ["2 g h", "\\sqrt{g h}", "\\dfrac{g h}{2}"],
          "tip": "Aus Höhe h gefallen, ohne Luftwiderstand."
        }
      ]
    }
  ]
}
```

## JSON Schema (machine-readable)

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "required": ["title", "units"],
  "properties": {
    "format": { "const": "formel-lingo/1" },
    "title": { "type": "string", "minLength": 1, "maxLength": 100 },
    "description": { "type": "string", "maxLength": 500 },
    "units": {
      "type": "array", "maxItems": 60,
      "items": {
        "type": "object",
        "required": ["title", "exercises"],
        "properties": {
          "title": { "type": "string", "minLength": 1, "maxLength": 100 },
          "symbol": { "type": "string", "maxLength": 100 },
          "exercises": {
            "type": "array", "maxItems": 300,
            "items": {
              "type": "object",
              "required": ["name", "lhs", "op", "rhs", "distractors"],
              "properties": {
                "name": { "type": "string", "minLength": 1, "maxLength": 100 },
                "lhs": { "type": "string", "minLength": 1, "maxLength": 400 },
                "op": { "enum": ["=", "\\Leftrightarrow", "\\Rightarrow", "\\neq", "\\approx"] },
                "rhs": { "type": "string", "minLength": 1, "maxLength": 400 },
                "distractors": {
                  "type": "array", "minItems": 2, "maxItems": 3,
                  "items": { "type": "string", "minLength": 1, "maxLength": 400 }
                },
                "tip": { "type": "string", "maxLength": 300 }
              }
            }
          }
        }
      }
    }
  }
}
```

## Self-check before answering

- [ ] Output is a single valid JSON object (no code fence, no text around it).
- [ ] Every `\` in LaTeX is written as `\\` in the JSON string.
- [ ] Every exercise has `name`, `lhs`, `op`, `rhs`, and **2 or 3** `distractors`.
- [ ] `op` is one of the five allowed strings.
- [ ] No distractor equals `rhs` (or is an equivalent rewriting of it).
- [ ] Words inside formulas are wrapped in `\text{...}`.
- [ ] `tip`, `description`, `name`, `title` contain no LaTeX.
- [ ] Length limits are respected (title 100, description 500, formulas 400, tip 300).
- [ ] The course has at least 3 exercises in total.

## Optional validation (human side)

Save the output as `kurs.json` and run `npm run check:content -- kurs.json` in the project. It reports every formula KaTeX cannot render. Structure and length errors are reported by the import dialog.
