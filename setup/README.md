# Setup Scripts

Scripts to load demo data into the Databricks catalog.

## Order of execution

1. `load_medications.py` — loads 10 ER medications from OpenFDA into Unity Catalog
2. `load_patients.py` — generates 20 synthetic Dutch/Belgian patients

## Usage

```bash
pip install requests databricks-sdk

python load_medications.py --profile mediscan --warehouse-id YOUR_WAREHOUSE_ID
python load_patients.py    --profile mediscan --warehouse-id YOUR_WAREHOUSE_ID
```

## Data Sources

| Data | Source |
|------|--------|
| Medications | [OpenFDA Drug Labels API](https://open.fda.gov/apis/drug/label/) |
| NDC Codes | [FDA National Drug Code Directory](https://www.fda.gov/drugs/drug-approvals-and-databases/national-drug-code-directory) |
| Patients | Synthetic — generated with realistic Dutch/Belgian names |
| Allergen cross-reactivity | Based on published clinical guidelines |
