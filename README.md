# RevEng Protocol Manager

**Aplikácia pre správu protokolov reverzného inžinierstva**

RevEng Protocol Manager je webová aplikácia určená pre firmy a inžinierov pracujúcich v oblasti reverzného inžinierstva. Umožňuje vytvárať, spravovať a exportovať podrobné protokoly o rozsahu prác (Protocol of Work Scope) pre 3D skenovanie, mesh processing a CAD postprocessing.

---

## Obsah

- [Popis projektu](#popis-projektu)
- [Funkcie](#funkcie)
- [Technológie](#technológie)
- [Inštalácia a spustenie](#inštalácia-a-spustenie)
- [Zostavenie (Build)](#zostavenie-build)
- [Bezpečnosť dát](#bezpečnosť-dát)
- [Generovanie PDF protokolu](#generovanie-pdf-protokolu)
- [Viacjazyčná podpora](#viacjazyčná-podpora)
- [Modulárna architektúra](#modulárna-architektúra)

---

## Popis projektu

Aplikácia rieši potrebu štandardizovaného dokumentovania rozsahu prác pri projektoch reverzného inžinierstva. Každý protokol prechádza 9-krokovým sprievodcom, kde sa zadávajú všetky technické parametre od špecifikácie objektu, cez hodnotenie skenovateľnosti, CAD postprocessing, kalkuláciu nákladov až po detaily odovzdávky a natívne CAD prostredie zákazníka.

Protokol je možné exportovať do zabezpečeného `.reproj` súboru (AES-256-GCM) alebo vygenerovať ako printovateľný HTML/PDF dokument priamo v prehliadači.

---

## Funkcie

### 9-krokový sprievodca projektom

1. **Hlavička projektu** – základné údaje (realizátor, žiadateľ, číslo protokolu, stav)
2. **Špecifikácia objektu** – názov dielca, číslo dielca, sériové číslo, materiál, fotografie, bounding box, účel reverzného inžinierstva (multi-select)
3. **Hodnotenie skenovania (Mesh Assessment)** – metóda skenovania (6 možností), úroveň presnosti (3 úrovne), tolerancia, obtiažnosť, povrch, geometria, referenčné body, prepínače (dutiny, tenké steny, CT scan, deštruktívna metóda...)
4. **RE & CAD postprocessing** – stratégia spracovania, metóda plošného modelovania, výstupné CAD formáty, úlohy mesh processingu (6 prepínačov: čistenie chýb, vyhladzovanie, zarovnanie, optimalizácia, watertight, decimácia)
5. **Kalkulácia času a nákladov** – tabuľka s 8 položkami (príprava, skenovanie, mesh, CAD, inšpekcia, reporting, management, cestovné), réžia, zľava, automatický/manuálny režim
6. **Špecifikácia odovzdávky** – mesh formáty (STL/OBJ/PLY/E57/FBX/3MF), CAD formáty, 2D dokumentácia (PDF/DXF/DWG/TIFF), inšpekčné protokoly (5 typov), termín, doručenie
7. **Natívne CAD prostredie** – požiadavky zákazníka na CAD systém (8 systémov), verziu, štandard kótovania, feature tree, parametrické väzby, plechové diely, šablóny
8. **Časová os** – Ganttov diagram fáz od dátumu začiatku
9. **Kontrola a schválenie** – kontrolný zoznam, schválenia, riziko skenovania, cenové varianty, dôvernosť a vodoznak

### Protokol zo skenovania

Druhý, samostatný dokument projektu (karta **Protokol zo skenovania**) o už vykonanom skenovaní:

- **Zariadenie a kalibrácia** – skener, výrobné číslo, kalibračný list s platnosťou, presnosť, norma (VDI/VDE 2634, ISO 10360-8/-13); prevezmú sa z posledného protokolu
- **Podmienky a priebeh** – operátor, dátum, miesto, teplota, vlhkosť, príprava povrchu, počet snímok, rozstup bodov, zarovnanie a jeho odchýlka
- **Výsledky** – menovité a namerané rozmery, automatická odchýlka a vyhodnotenie voči tolerancii, vloženie tabuľky z Excelu/CSV, farebné mapy odchýlok
- **Záver a odovzdanie** – výsledok s výhradami, zoznam súborov s kontrolným súčtom SHA-256, podpisy oboch strán, PDF v troch jazykoch

Aplikácia upozorní na neplatnú kalibráciu, na skener menej presný než tolerancia a na výsledok „Vyhovuje“ pri rozmeroch mimo tolerancie. Protokol má vlastné podpisy a uzamknutie, dá sa preto vypĺňať aj po podpise rozsahu prác.

### Profily spoločností
- Správa profilov realizátorov a žiadateľov
- Upload loga (base64)
- Export/import profilov (`.company` formát)

### Projekty
- Vytváranie, úprava, mazanie projektov
- Automatické číslovanie protokolov (RE-YYYY-XXXX)
- Export/import projektov (`.reproj` formát, AES-256-GCM šifrovanie)
- Verzie projektu s možnosťou obnovy a denník zmien
- Šablóny projektov
- Podpis oboch strán v aplikácii s uzamknutím obsahu (obrázok podpisu, nie kvalifikovaný elektronický podpis)
- Zašifrovaná záloha všetkých údajov (`.rebackup`)

### Odhad hodín

Tlačidlo odhadu v kroku 5 navrhne hodiny pre všetky fázy a pred prepísaním ukáže porovnanie. Bez API kľúča počíta aplikácia podľa vlastných pravidiel. S Anthropic API kľúčom (Nastavenia) odhaduje Claude; odosiela sa iba materiál, rozmery a parametre skenovania a CAD, nie názvy, firmy, poznámky ani fotografie. Volania sa účtujú na váš účet Anthropic.

### Generovanie PDF protokolu
- Profesionálny HTML/PDF dokument s hlavičkou firmy
- Všetky sekcie s vyplnenými dátami
- Podpisové bloky pre realizátora a žiadateľa

---

## Technológie

| Technológia | Verzia | Účel |
|---|---|---|
| React | 18.3 | UI framework |
| TypeScript | 5 | Typová bezpečnosť |
| Vite | 8 | Build tool |
| MUI (Material UI) | 5.16 | Komponentová knižnica |
| Zustand | 5.0 | State management |
| i18next | 27 | Lokalizácia |
| react-router-dom | 7 | Smerovanie |
| react-dropzone | 14 | Upload obrázkov |
| Vitest | 5 | Jednotkové testy |
| Playwright | 1.63 | Testy v prehliadači |
| Anthropic SDK | – | Voliteľný odhad hodín |
| Web Crypto API | – | AES-256-GCM šifrovanie |

---

## Inštalácia a spustenie

### Požiadavky
- Node.js 22.12+ (alebo 20.19+)
- npm 9+

### Inštalácia závislostí

```bash
npm install
```

### Spustenie vývojového servera

```bash
npm run dev
```

Aplikácia bude dostupná na `http://localhost:3000`.

---

### Testy a kontrola

```bash
npm test                          # jednotkové testy
npm run lint
npm run build
npx playwright install chromium   # iba prvýkrát
npm run test:e2e                  # testy v prehliadači nad zostavenou verziou
```

To isté spúšťa GitHub Actions pri každom pull requeste (`.github/workflows/ci.yml`).

---

## Zostavenie (Build)

### Webová aplikácia

```bash
npm run build
```

Výsledok bude v priečinku `dist/`.

### Desktopová a mobilná aplikácia

Zatiaľ **nie sú súčasťou repozitára**: chýbajú projekty `src-tauri/` a `android/`, preto príkazy `npm run tauri` a `npm run cap:*` samy nič nezostavia. Pripravená je iba konfigurácia `capacitor.config.ts`. Na telefóne aj na počítači funguje webová verzia v prehliadači.

---

## Bezpečnosť dát

Projekty sa ukladajú iba lokálne, v databáze **IndexedDB** prehliadača. Vymazanie údajov prehliadača ich odstráni, preto si pravidelne sťahujte zálohu (Nastavenia → Záloha údajov). Údaje zo staršej verzie v `localStorage` sa prenesú automaticky.

Súbory `.reproj` a `.rebackup` sú vždy šifrované heslom, algoritmom **AES-256-GCM** pomocou natívneho Web Crypto API:

- Kľúč je odvodený z hesla pomocou PBKDF2 (310 000 iterácií, SHA-256)
- Každý export má unikátny IV (initialization vector)
- Bez správneho hesla nie je možné súbor dešifrovať

---

## Generovanie PDF protokolu

1. Kliknúť na **„Generovať protokol (PDF)“** v editore projektu
2. V novom okne sa otvorí dokument a dialóg tlače
3. Zvoliť „Uložiť ako PDF“ alebo vytlačiť

Dokument obsahuje: hlavičku s oboma stranami a QR kódom, predmet zákazky s fotografiami, hodnotenie skenovania, RE a CAD, kalkuláciu s DPH, odovzdávku, natívne CAD prostredie (ak je požadované), harmonogram a podpisy. Prázdne sekcie sa vynechajú. Čísla strán sa tlačia v Chrome a Edge 131 a novších.

Hodiny, ceny a dátumy počíta jediný modul `src/utils/estimation.ts`, preto sa editor, Gantt a PDF nemôžu rozísť.

---

## Viacjazyčná podpora

Aplikácia podporuje 3 jazyky:

| Jazyk | Kód | Súbor |
|---|---|---|
| Slovenčina | `sk` | `src/i18n/locales/sk.json` |
| Angličtina | `en` | `src/i18n/locales/en.json` |
| Nemčina | `de` | `src/i18n/locales/de.json` |

Jazyk sa mení v Nastaveniach. PDF protokol sa generuje v jazyku, ktorý je práve aktívny v aplikácii.

---

## Modulárna architektúra

```
src/
├── components/
│   ├── common/         # SectionCard, ConfirmDialog
│   ├── company/        # CompanyProfileDialog
│   ├── layout/         # AppShell, TopBar, SideNav
│   ├── modules/        # Moduly sprievodcu
│   ├── scan/           # Merania a súbory protokolu zo skenovania
│   └── project/        # ProjectHeader, dialógy exportu, importu, histórie
├── i18n/
│   └── locales/        # sk.json, en.json, de.json
├── print/              # Tlačené dokumenty: šablóna, štýly, preklady
├── storage/            # IndexedDB, fronta ukladania, stav uloženia
├── pages/              # Dashboard, ProjectEditor, ScanReportPage, CompanyProfiles, Settings
├── store/              # app, project, company, template store, defaults, normalize
├── theme/              # MUI téma
├── types/              # TypeScript typy (index.ts)
└── utils/              # crypto.ts, fileFormat.ts, image.ts, estimation.ts
```

### Kľúčové typy (`src/types/index.ts`)

- `Project` – hlavný dátový model projektu (s `nativeCadSpec`)
- `ObjectSpec` – špecifikácia objektu (s `serialNumber`, `rePurpose`, `rePurposeNotes`)
- `MeshAssessment` – hodnotenie skenovania (s `scanningMethod`, `precisionLevel`, `toleranceMm`, `referenceTargets`, `hasDeepCavities`, `hasThinWalls`, `requiresCtScan`, `requiresDestructive`)
- `RECadPostprocessing` – CAD postprocessing (s `MeshProcessingTasks`)
- `TimeEstimation` – 8 časových položiek (s `preparationEntry`, `reportingEntry`) + réžia/zľava
- `Deliverables` – formáty odovzdávky (mesh, CAD, 2D `Format2D[]`, inšpekcia s 5 novými typmi)
- `NativeCadSpec` – špecifikácia natívneho CAD prostredia (nový modul)
- `ScanReport` – protokol zo skenovania (`Project.scanReport`)
- `CompanyProfile` – profil spoločnosti

---

## Licencia

Interný projekt – všetky práva vyhradené.
