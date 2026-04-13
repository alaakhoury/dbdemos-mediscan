# Database

Contains all SQL DDL for the MediScan ER demo.

## Files

| File | Purpose |
|------|---------|
| `01_schema.sql` | Creates catalog, schema, and all 11 tables |
| `02_views.sql` | Creates the 5 safety-check views (dosing, allergy, interaction, contraindication, master) |

## Table Overview

### Patient Domain
- `patients` — synthetic patient records (20 demo patients)
- `patient_allergies` — known allergens per patient
- `patient_current_medications` — drugs the patient is already taking
- `patient_conditions` — diagnoses and conditions

### Medication Domain
- `medications` — 10 real ER medications from OpenFDA
- `medication_ingredients` — active and inactive ingredients per drug
- `dosing_guidelines` — weight-based dosing with renal/hepatic adjustment factors
- `drug_interactions` — drug-drug interaction pairs (bidirectional)
- `medication_contraindications` — conditions that block a medication

### Intelligence Layer
- `allergen_ingredient_mapping` — maps patient allergens to drug ingredients (cross-reactivity)

### Events
- `scan_events` — real-time audit log of every scan

## Safety Check Logic (Views)

The 5 views in `02_views.sql` implement the full safety pipeline:

```
v_dose_check          — weight-based dose calculation with renal/hepatic adjustment
v_allergy_check       — ingredient cross-reference against patient allergies
v_interaction_check   — new drug vs patient's current medications
v_contraindication_check — patient conditions vs medication contraindications
v_scan_result         — master view combining all checks + final result
```
