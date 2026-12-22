# Changelog

## [1.9.0] – 2026-12-22 – Protokol zo skenovania

### Added
- **Protokol zo skenovania**: samostatný dokument projektu so zariadením a kalibráciou, podmienkami, nameranými rozmermi, záverom, zoznamom súborov, vlastnými podpismi a PDF (SK/EN/DE).
- Automatické vyhodnotenie rozmerov voči tolerancii a vloženie tabuľky z Excelu alebo CSV.
- Kontrola pred odovzdaním: neplatná kalibrácia, nedostatočná presnosť skenera, rozpor medzi výsledkom a meraniami.
- Kontrolný súčet SHA-256 odovzdaných súborov.

### Fixed
- Zmena urobená v tej istej milisekunde ako uloženie verzie sa nemusela dostať do histórie.

---

## [1.8.1] – 2026-12-22 – Testy, CI a aktualizácia balíkov

### Added
- GitHub Actions: lint, jednotkové testy, zostavenie, testy v prehliadači a kontrola zraniteľností pri každom pull requeste.
- Testy v prehliadači (`e2e/`, Playwright) pre ukladanie, verzie, export/import, PDF, podpisy, AI odhad a mobil.

### Changed
- Vite 8, Vitest 5, React Router 7, i18next 27, uuid 11, Capacitor Android 6.2.4. `npm audit` hlási 0 zraniteľností.
- README už netvrdí, že repozitár obsahuje desktopovú a Android aplikáciu.

### Removed
- Nepoužívaný balík `@mui/x-date-pickers`.

---

## [1.8.0] – 2026-12-22 – AI odhad, mobil a posledný krok

### Added
- **Odhad hodín s náhľadom**: tabuľka „teraz / návrh“ a zdôvodnenie. Hodiny sa prepíšu až po potvrdení.
- **Prehľad projektov**: hľadanie (aj bez diakritiky), filter stavu, zoradenie, duplikovanie a vymazanie.
- **Kontrola a schválenie** (krok 9): zaškrtávací zoznam s vlastnými položkami, záznamy schválení, cenové varianty z reálnych hodín, rady k rizikám, vodoznak do PDF.
- Voľba zapamätať API kľúč v zariadení (predvolene vypnutá).

### Changed
- AI odhad používa oficiálne `@anthropic-ai/sdk` a model Claude Haiku 5.5. Odosielajú sa iba technické parametre, nie názvy ani firmy.
- Písmo Roboto je súčasťou aplikácie; nič sa nenačítava z Google Fonts.
- Menej používané akcie projektu sú v ponuke „⋮“; kroky sa dajú ovládať klávesnicou.
- Systémové okná `alert`/`confirm` nahradili dialógy aplikácie.

### Removed
- Prepínače a karty, ktoré nič nerobili: AI zhrnutie a preklad, KPI, kapacity, manifest, desktop úložisko, mobilný foto režim.

### Fixed
- AI odhad v prehliadači nikdy nefungoval (chýbala hlavička) a chybu zamlčal.
- Na telefóne obsah pretekal cez okraj a menu zakrývalo stránku.
- Chýbajúca ikona stránky; slovenské a anglické texty mimo prekladov.

---

## [1.7.0] – 2026-12-22 – Podpisy

### Added
- **Uzamknutie po podpise** naozaj funguje: obsah sa nedá zmeniť, kým sa podpisy nezrušia. Stav projektu a interné poznámky ostávajú upraviteľné.
- Pri vypnutom zámku zmena obsahu podpisy zruší (nové nastavenie), alebo sa v PDF vytlačí upozornenie, že dokument bol po podpise zmenený.
- Meno podpisujúceho a samostatný dátum podpisu pre každú stranu.
- Podpísaná verzia ostáva v histórii a dá sa obnoviť.

### Fixed
- Podpis jednej strany zmazal podpis druhej; uloženie prázdneho poľa zmazalo oba.
- Čiara podpisu bola posunutá oproti peru a orezaná.

---

## [1.6.0] – 2026-12-22 – PDF a výpočty

### Added
- **DPH** v kalkulácii aj v PDF (0 % = nezobrazí sa).
- **Harmonogram na pracovné dni**: víkendy sa vynechávajú, sviatky a dovolenky sa dajú pridať. Upozornenie, keď plán presiahne termín odovzdania.
- PDF: číslovanie strán, verzia dokumentu, popisy fotografií, RE softvér, 3D model, poznámky k účelu a k príprave Scan-to-CAD, označenie dôvernosti (dôverné / NDA).
- Prepnutie na manuálny režim začne od automaticky vypočítaných hodín.

### Changed
- Editor, Gantt a PDF používajú jediný výpočet (`src/utils/estimation.ts`).
- Projekt bez hodín skenovania a CAD má nulovú cenu (predtým 2 h reportovania).
- QR kód obsahuje číslo, verziu, dátum a obe strany.

### Fixed
- Gantt v PDF ignoroval manuálne zadané hodiny.
- QR kód prekrýval údaje žiadateľa.
- Zadaných 0 hodín CAD sa nahradilo odhadom.
- Réžia v PDF ukazovala priebežný súčet namiesto sumy réžie; sadzba bola vždy v €.
- Anglické a nemecké PDF malo časť hlavičky po slovensky.
- Odhad ignoroval jednotky rozmerov (palce, cm, m).
- Číslovanie sekcií preskakovalo, keď nebolo potrebné natívne CAD prostredie.
- Okno s protokolom blokovali prehliadače; text z importovaného súboru sa vkladal do dokumentu bez ošetrenia.

---

## [1.5.0] – 2026-12-22 – Bezpečnosť údajov

### Added
- **Obnova verzií**: „Uložiť verziu“ vytvorí snímku projektu, ku ktorej sa dá v dialógu „História“ vrátiť. Aktuálny stav sa pred obnovením uloží.
- **Zašifrovaná záloha** všetkých projektov, firiem a šablón (Nastavenia). Obnova nikdy neprepíše novšie údaje.
- **Stav ukladania**: aplikácia hlási „Uložené“ až po skutočnom zápise. Pri plnom úložisku upozorní a ponúkne opakovanie.
- Predvolený realizátor sa doplní do nového projektu.
- Jednotkové testy (`npm test`).

### Changed
- **Úložisko IndexedDB** namiesto `localStorage` (limit cca 5 MB). Existujúce údaje sa prenesú automaticky pri prvom spustení.
- Fotografie sa pred uložením zmenšia na najviac 1600 px; 3D modely môžu mať do 50 MB.
- Export `.reproj` obsahuje iba realizátora a žiadateľa daného projektu, nie celý adresár firiem.

### Fixed
- Fotografie sa pri prekročení limitu potichu strácali.
- Staršie projekty a šablóny bez novších polí zhodili aplikáciu na bielu obrazovku.
- Každé stlačenie klávesu vytváralo novú verziu a záznam v denníku.
- Import `.reproj` zahadzoval profily firiem a každú chybu hlásil ako nesprávne heslo.
- „Nový projekt“ v bočnom menu otváral posledný projekt.
- Opakovaný import firiem vytváral duplicity; nahradenie zoznamu ponechalo neexistujúceho predvoleného realizátora.
- 3D prehliadač neuvoľňoval pamäť grafickej karty a OBJ modely mimo počiatku súradníc boli mimo záberu.

---

## [1.4.0] – 2026-06-29

### Added
- Step 9 (advanced features), RE software selection, scan risk score, project versions and change log
- Validation of imported files, localised values in the PDF protocol, lazily loaded pages

---

## [1.3.0] – 2026-06-17

### Added
- **Object photos in PDF protocol (Section 1)**: Each `ObjectSpec.images[]` renders as a 4-column photo grid below the object info table; hidden when no photos are present.
- **Gantt timeline in PDF protocol (Section 7)**: New section with colour-coded bar chart for all 8 project phases (preparation → travel). Bar widths are proportional to hours. If `project.startDate` is set, sequential start/end date columns are shown per phase (8 h = 1 workday).
- **OBJ format in 3D viewer**: `ModelViewer3D` now loads `.obj` files with `OBJLoader` (previously showed a placeholder wireframe cube).
- **i18n**: All new Gantt/photo labels added to SK / EN / DE inline translations in `ProtocolPrint` and to i18next locale files.

### Fixed
- **Company profiles import**: `importCompanyProfiles` now accepts three formats — plain array, `{ profiles: [] }`, and the full `{ version, exportedAt, profiles: [] }` wrapper. Previously only the exact wrapped format was accepted, causing "Chyba: invalid file" on valid exports.
- **Import error message**: `CompanyProfiles` page now shows the actual error message on import failure instead of a generic "invalid file" string.

---

## [1.2.0] – 2026-06-17

### Added
- **3D model viewer** (`ModelViewer3D`): interactive Three.js viewer with OrbitControls, STL support, ambient + directional lighting; embedded in `ObjectSpecModule`.
- **QR code on PDF protocol**: `qrcode` package generates a QR from the protocol number; rendered top-right of the print header.
- **Project templates** (`TemplateDialog`, `templateStore`): save any project as a reusable template; load from the dashboard to pre-fill a new project.
- **Digital e-signature** (`SignatureDialog`): `signature_pad` canvas for realizator and žiadateľ; signatures stored as base64 PNG and rendered in the PDF signatures section.
- **AI time estimation**: Anthropic Claude API integration in `TimeEstimationModule`; estimates all 8 phase entries from object spec + scanning context; requires API key in Settings.
- **Gantt timeline step** (step 8): `GanttModule` renders a horizontal waterfall chart with phase colours, hours, workday counts, and date offsets from `project.startDate`.
- **Multi-object spec**: `objectSpecs: ObjectSpec[]` array replaces single `objectSpec`; `ObjectSpecModule` renders an accordion per object with Add / Remove controls; PDF Section 1 iterates all specs.
- **Compact dashboard**: card layout, status chips, last-updated date, direct Edit / Print actions per project row.
- **Object photo upload**: drag-and-drop image upload per `ObjectSpec` with thumbnail preview and description field.
- **CAD formats & 2D documentation moved to Native CAD step**: sections now appear conditionally inside the Native CAD module when `nativeCadSpec.required` is true.

### Fixed
- **Deadline field**: changed from year-only `type="number"` input to a full calendar date picker (`type="date"`) with `InputLabelProps={{ shrink: true }}`.
- **Slider label clipping**: added `pt: 3` to the wrapping Box in `MeshAssessmentModule` so `valueLabelDisplay="on"` bubbles are not clipped at the top of the container.

---

## [1.1.1] – 2026-06-17

### Fixed
- **Text selection**: Disabled text/UI selection globally via CSS (`user-select: none`) to prevent accidental text highlighting on app controls; inputs and textareas retain normal text selection
- **Dokončiť button**: Removed incorrect `disabled` state on the Finish button — clicking it on the last step now marks the project as `completed` and navigates back to dashboard
- **Project import**: Replaced the broken no-op file input with a proper `ImportDialog` component that handles `.reproj` file selection, password decryption (AES-256-GCM) and project import into the store
- **Scanning hours slider**: Improved slider marks (added 60h mark, changed `valueLabelDisplay` to `"on"` so the current value is always visible)

---

## [1.1.0] – 2025-06-09

### Added
- NativeCadModule (step 7): native CAD environment spec, sheet metal K-factor, feature tree/parametric/assembly flags
- PDF protocol print via `window.print()` (A4, SK/EN/DE inline translations)
- Extended MeshAssessmentModule: scanning method, precision level, tolerance, reference targets, 4 new boolean flags
- RECadModule: second card for Mesh Processing Tasks (6 toggles)
- TimeEstimationModule: 8-row cost table (auto/manual modes), overhead & discount, currency selector
- DeliverablesModule: Format2D section (PDF, DXF, DWG, TIFF), updated inspection formats
- ObjectSpecModule: RE purpose chip picker, serial number field
- Full DE translations
- README.md (SK) covering all 7 modules, tech stack, build, security, i18n

## [1.0.0] – 2025-06-07

### Added
- Initial project scaffold: React 18 + TypeScript + Vite + MUI v5
- 7-step stepper project editor
- Zustand persistent store (`reveng_projects`, `reveng_company`, `reveng_app`)
- AES-256-GCM encryption for `.reproj` export/import
- Company profiles management with logo upload
- i18n SK/EN with `react-i18next`
- Dark/light theme with MUI
- Tauri + Capacitor targets configured
