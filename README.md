<div id="top"></div>

<br />
<div align="center">
  <img src="./other/logos/databricks_favicon.ico"/>
  <h3 align="center">DBDemos MediScan ER</h3>
  <div>
    <a href="https://github.com/alaakhoury/dbdemos-mediscan/blob/main/LICENSE.md">
      <img alt="Apache License" src="https://img.shields.io/badge/LICENSE-Apache%202.0-blue"/>
    </a>
    <img alt="Python" src="https://img.shields.io/badge/Python-3.11+-blue?logo=python"/>
    <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?logo=react"/>
    <img alt="Databricks" src="https://img.shields.io/badge/Databricks-Apps-FF3621?logo=databricks"/>
  </div>
  <p align="center">
    A WOW factor demo to use in Databricks conferences and customer events
    <br />
    <a href="https://github.com/alaakhoury/dbdemos-mediscan/issues">Report Bug</a>
    ·
    <a href="https://github.com/alaakhoury/dbdemos-mediscan/issues">Request Feature</a>
  </p>
</div>

---

<!-- TABLE OF CONTENTS -->
<details>
  <summary>Table of Contents</summary>
  <ol>
    <li><a href="#about-the-project">About The Project</a></li>
    <li>
      <a href="#getting-started">Getting Started</a>
      <ul>
        <li><a href="#prerequisites">Prerequisites</a></li>
        <li><a href="#installation">Installation</a></li>
      </ul>
    </li>
    <li><a href="#demo-scenarios">Demo Scenarios</a></li>
    <li><a href="#architecture">Architecture</a></li>
    <li><a href="#hardware-setup">Hardware Setup</a></li>
    <li><a href="#contributing">Contributing</a></li>
    <li><a href="#contact">Contact</a></li>
  </ol>
</details>

---

## About The Project

**MediScan ER** is an event demo that simulates a real-time medication safety check system for emergency rooms. A nurse or doctor scans a patient wristband barcode and a medication barcode — the system instantly calculates the correct dose and checks for:

- 🚨 **Allergy alerts** — cross-reactive ingredient detection (e.g. penicillin allergy → Amoxicillin blocked)
- ⚠️ **Drug interactions** — checks against the patient's current medications
- ℹ️ **Dose adjustments** — weight-based dosing corrected for renal/hepatic impairment
- 🚫 **Contraindications** — medication blocked based on patient conditions

The entire stack runs on Databricks: Unity Catalog stores all patient and medication data, a SQL Warehouse runs the safety logic, and a Databricks App serves the scanning UI.

### Key Technologies

| Layer | Technology |
|-------|-----------|
| Frontend | React 19 + TypeScript + shadcn/ui |
| Backend | FastAPI (Python 3.11) |
| Hosting | Databricks Apps |
| Data | Unity Catalog + Delta Lake |
| Compute | Databricks SQL Warehouse (Serverless) |
| Framework | [APX](https://github.com/databricks-solutions/apx) |

---

## Getting Started

### Prerequisites

- Read access to this repo
- A terminal (Mac Terminal or iTerm)
- [Homebrew](https://brew.sh/) (Mac package manager)
- Python 3.11+: `brew install python`
- [Databricks CLI](https://docs.databricks.com/dev-tools/cli/index.html): `brew install databricks`
- [uv](https://github.com/astral-sh/uv): `brew install uv`
- [bun](https://bun.sh/): `brew tap oven-sh/bun && brew install bun`
- [APX](https://databricks-solutions.github.io/apx/): `curl -fsSL https://databricks-solutions.github.io/apx/install.sh | sh`
- Access to a Databricks workspace

### Installation

#### Step 1 — Clone the repo

```bash
git clone https://github.com/alaakhoury/dbdemos-mediscan.git
cd dbdemos-mediscan
```

#### Step 2 — Authenticate with Databricks

```bash
databricks auth login https://YOUR-WORKSPACE.cloud.databricks.com --profile mediscan
```

#### Step 3 — Set up the database

Run the DDL to create the catalog, schema, and all tables:

```bash
databricks statement-execution execute \
  --warehouse-id YOUR_WAREHOUSE_ID \
  --statement "$(cat database/01_schema.sql)"
```

Then run the views:

```bash
databricks statement-execution execute \
  --warehouse-id YOUR_WAREHOUSE_ID \
  --statement "$(cat database/02_views.sql)"
```

#### Step 4 — Load demo data

```bash
cd setup
pip install requests
python load_medications.py --profile mediscan --warehouse-id YOUR_WAREHOUSE_ID
python load_patients.py    --profile mediscan --warehouse-id YOUR_WAREHOUSE_ID
```

#### Step 5 — Configure and deploy the app

Update `app/databricks.yml` with your workspace host, then:

```bash
cd app
UV_OFFLINE=1 apx build
databricks bundle deploy --profile mediscan
databricks bundle run med-dosing-app-app --profile mediscan
```

#### Step 6 — Print the demo barcodes

Open `app/barcodes.html` in a browser and print. Cut out the cards and you're ready.

---

## Demo Scenarios

Five pre-built scenarios that each produce a different result:

| # | Patient | Medication | Result | Why |
|---|---------|-----------|--------|-----|
| 1 | Jan de Vries (PAT-000001) | Amoxicillin (0093-3145-01) | 🚨 ALLERGY ALERT | Severe penicillin allergy |
| 2 | Maria Janssen (PAT-000002) | Amoxicillin (0093-3145-01) | ✅ SAFE — 500mg/8h | No allergies, normal function |
| 3 | Pieter Bakker (PAT-000003) | Morphine (0641-6017-25) | ℹ️ DOSE ADJUSTED | GFR 22 — severe renal impairment |
| 4 | Sophie van den Berg (PAT-000004) | Ibuprofen (0024-0111-04) | ⚠️ INTERACTION | Patient on Warfarin — bleeding risk |
| 5 | Ahmed El Amrani (PAT-000005) | Metformin (0087-6060-41) | 🚫 CONTRAINDICATED | GFR 18 — renal failure |

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                   EVENT STAND                       │
│                                                     │
│  [Barcode Scanner] ──► [MediScan ER App]            │
│      USB/BT              Databricks App             │
│                         (FastAPI + React)           │
└──────────────────────────┬──────────────────────────┘
                           │ HTTPS
                           ▼
┌─────────────────────────────────────────────────────┐
│              DATABRICKS WORKSPACE                   │
│                                                     │
│  SQL Warehouse ◄──── Safety Check Views             │
│       │                                             │
│  Unity Catalog                                      │
│  └── med_dosing_demo.main                           │
│      ├── patients (20 synthetic)                    │
│      ├── medications (10 real drugs)                │
│      ├── medication_ingredients                     │
│      ├── dosing_guidelines                          │
│      ├── allergen_ingredient_mapping                │
│      ├── drug_interactions                          │
│      └── scan_events (audit log)                   │
└─────────────────────────────────────────────────────┘
```

---

## Hardware Setup

See [`hardware/setup_guide.md`](hardware/setup_guide.md) for the full bill of materials and setup instructions.

**Minimum setup:**
- Any USB or Bluetooth barcode scanner (Code 128 compatible)
- Laptop or tablet to display the app
- Printed barcode cards (from `app/barcodes.html`)

---

## Contributing

See [`.github/CONTRIBUTING.md`](.github/CONTRIBUTING.md) for guidelines.

---

## Contact

Built by the Databricks Field Engineering team.

- Report issues: [GitHub Issues](https://github.com/alaakhoury/dbdemos-mediscan/issues)

<p align="right">(<a href="#top">back to top</a>)</p>
