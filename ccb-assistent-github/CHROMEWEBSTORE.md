# Chrome Web Store — CCB Assistent

> Last Updated: 2026-12-20

## Store Listing

**Extension Name:** CCB Assistent

**Short Description:** Preenche fichas de lições no Sistema de Administração Musical a partir de CSV ou texto.

**Detailed Description:**

O CCB Assistent importa informações de lições e preenche a ficha do aluno correspondente no Sistema de Administração Musical.

Importe um CSV ou cole vários cadastros em texto. A extensão reconhece MTS, MSA, Prova, Método, Hinário e Escalas, seleciona o aluno e preenche os campos da aba correspondente. No Hinário, preenche Hino e Voz e aciona o botão +. A pessoa pode revisar a ficha e avançar sem salvar.

Para usar, entre no Sistema de Administração Musical, abra a ficha de um aluno e carregue o CSV ou cole os cadastros no painel CCB Assistent. Confira todos os campos antes de clicar em Salvar.

Os dados do CSV e das lições são processados no navegador e guardados localmente para manter a fila. A extensão só atua no Sistema de Administração Musical. O clique em Salvar é feito pela pessoa usuária no próprio sistema.

**Category:** Productivity

**Single Purpose:** Preencher fichas de lições no Sistema de Administração Musical com dados fornecidos pela pessoa usuária.

**Primary Language:** Portuguese (Brazil)

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon | 128×128 PNG | ✅ Ready | icon128.png |
| Screenshot 1 | 1280×800 or 640×400 | 🟡 Needs update | Capture current v2.20 panel and form without personal/student information |
| Screenshot 2 | 1280×800 or 640×400 | ⬜ Not created | Optional: CSV/text import workflow |
| Small Promo Tile | 440×280 | ⬜ Not created | Optional |

### Screenshot Notes

Use a real current view of CCB Assistent with sample data only. Remove student names, account email, and other personal information. Show the panel and a form after filling, before saving.

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| storage | permissions | Keeps the imported queue and progress in the browser so the user can resume reviewing one student at a time. |
| https://musical.congregacao.org.br/* | content_scripts.matches | Adds the CCB Assistent panel and fills the lesson form on the specific musical administration site. |

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** Yes. It processes the names and lesson details the user chooses to import and saves the queue locally in Chrome storage. The extension does not send this queue to the publisher or other servers. When the user clicks the site's Save button, the target website receives the form data as part of its normal operation.

| Data Type | Collected? | Transmitted Off-Device? | Purpose | Shared with Third Parties? |
|-----------|-----------|------------------------|---------|---------------------------|
| Personally identifiable info (student names) | Yes, locally | No by the extension | Match records to students and keep the review queue | No |
| User activity (lesson details) | Yes, locally | No by the extension | Fill and resume lesson forms | No |
| Website content | Only the visible student/lesson form fields needed for matching and filling | No by the extension | Locate the requested student and controls | No |
| Other categories | No | No | Not used | No |

### Data Use Certification

- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

## Privacy Policy

**Privacy Policy URL:** Pending. Publish `POLITICA-DE-PRIVACIDADE.md` at a public URL and enter it in the Chrome Web Store dashboard before submission.

## Distribution

**Visibility:** Unlisted (recommended for initial sharing)

**Regions:** All regions, subject to publisher choice

## Developer Info

**Publisher Name:** Pending publisher confirmation

**Contact Email:** Pending public support email

**Support URL / Email:** Pending; GitHub Issues URL can be added after repository creation

**Homepage URL:** Pending; use the public project/repository URL after creation

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 2.28.0 | 2026-12-20 | Removed scale abbreviations and scoped the authorizer search to its own control. | Draft |
| 2.27.0 | 2026-12-20 | Fixed Select2 opening/closing while matching Escalas prefixes. | Draft |
| 2.26.0 | 2026-12-20 | Added Select2 click and confirmation for Escalas prefix matching. | Draft |
| 2.25.0 | 2026-12-20 | Added clicked prefix matching for Escalas entries such as mi, mib, and fa#. | Draft |
| 2.24.0 | 2026-12-20 | Added mouse click confirmation for Prova phase selections. | Draft |
| 2.23.0 | 2026-12-20 | Added mouse click confirmation when selecting a Método option from CSV/text. | Draft |
| 2.22.0 | 2026-12-20 | Added space-separated voice values to Hinário CSV/text input. | Draft |
| 2.21.0 | 2026-12-20 | Added mouse-style selection events and repeat Hinário hino/voice/add for each voice in a CSV/text cell. | Draft |
| 2.20.0 | 2026-12-20 | Added Escalas and type inference for CSV/text; automated Hinário + button; updated import aliases. | Draft |

## Review Notes

The extension has not been submitted to the Chrome Web Store. A real current screenshot, public privacy policy URL, and publisher contact details remain necessary.

### Known Issues / Limitations

- Site form interactions need final verification in the live logged-in session for each tab after reloading the unpacked extension.
- The extension never clicks the site's Save button.
- If the site changes labels or field controls, the mappings may need updating.

### Rejection History

No submissions yet.