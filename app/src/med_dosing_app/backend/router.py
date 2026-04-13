import json
import uuid
import threading
from datetime import datetime
from typing import Optional
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from databricks.sdk import WorkspaceClient
from databricks.sdk.service.sql import StatementState

from .core import create_router
from .models import (
    ScanIn, ScanOut, ScanResult,
    PatientOut, MedicationOut, ScanEventListOut,
    AllergyAlert, InteractionAlert, ContraindicationAlert,
)

router = create_router()

WAREHOUSE_ID = "868a3216b940c8d1"
CATALOG = "med_dosing_demo"
SCHEMA = "main"

# ── Singleton client — created once, reused across all requests ────────────────
_ws_client: Optional[WorkspaceClient] = None
_ws_lock = threading.Lock()


def _ws() -> WorkspaceClient:
    global _ws_client
    if _ws_client is None:
        with _ws_lock:
            if _ws_client is None:
                _ws_client = WorkspaceClient()
    return _ws_client


# ── Warm up the warehouse on app startup ──────────────────────────────────────

def _warm_up():
    """Run a trivial query so the warehouse is hot for the first real request."""
    try:
        _run_sql("SELECT 1")
    except Exception:
        pass  # Non-fatal — just a best-effort warm-up


# ── Core SQL helper ───────────────────────────────────────────────────────────

def _run_sql(sql: str) -> list[dict]:
    resp = _ws().statement_execution.execute_statement(
        warehouse_id=WAREHOUSE_ID,
        statement=sql,
        wait_timeout="50s",
        catalog=CATALOG,
        schema=SCHEMA,
    )
    if resp.status.state != StatementState.SUCCEEDED:
        msg = resp.status.error.message if resp.status.error else "unknown error"
        raise HTTPException(status_code=500, detail=f"SQL failed: {msg}")
    if not resp.result or not resp.result.data_array:
        return []
    cols = [c.name for c in resp.manifest.schema.columns]
    return [dict(zip(cols, row)) for row in resp.result.data_array]


def _run_sql_async(sql: str):
    """Fire-and-forget SQL — runs in background thread, never blocks response."""
    threading.Thread(target=_run_sql, args=(sql,), daemon=True).start()


def _safe_float(val) -> Optional[float]:
    try:
        return float(val) if val is not None else None
    except (TypeError, ValueError):
        return None


def _parse_alerts(val) -> list:
    if not val:
        return []
    if isinstance(val, list):
        return val
    if isinstance(val, str):
        try:
            return json.loads(val)
        except json.JSONDecodeError:
            return []
    return []


# ── Routes ────────────────────────────────────────────────────────────────────

@router.on_event("startup")
def on_startup():
    # Warm the warehouse in a background thread — don't block app startup
    threading.Thread(target=_warm_up, daemon=True).start()


@router.get("/patient/{patient_id}", response_model=PatientOut, operation_id="getPatient")
def get_patient(patient_id: str):
    patient_id = patient_id.upper().strip()
    rows = _run_sql(f"""
        SELECT patient_id, name, weight_kg, gfr, liver_function, blood_type,
               CAST(FLOOR(DATEDIFF(current_date(), date_of_birth) / 365.25) AS INT) AS age_years
        FROM patients
        WHERE patient_id = '{patient_id}'
        LIMIT 1
    """)
    if not rows:
        raise HTTPException(status_code=404, detail=f"Patient '{patient_id}' not found")
    r = rows[0]
    return PatientOut(
        patient_id=r["patient_id"],
        name=r["name"],
        age_years=int(r["age_years"]),
        weight_kg=float(r["weight_kg"]),
        gfr=float(r["gfr"]),
        liver_function=r["liver_function"],
        blood_type=r.get("blood_type"),
    )


@router.get("/medication/by-ndc/{ndc_code}", response_model=MedicationOut, operation_id="getMedicationByNdc")
def get_medication_by_ndc(ndc_code: str):
    ndc_code = ndc_code.strip()
    rows = _run_sql(f"""
        SELECT medication_id, ndc_code, brand_name, generic_name, drug_class, route, form
        FROM medications
        WHERE ndc_code = '{ndc_code}'
        LIMIT 1
    """)
    if not rows:
        raise HTTPException(status_code=404, detail=f"Medication with NDC '{ndc_code}' not found")
    r = rows[0]
    return MedicationOut(
        medication_id=r["medication_id"],
        ndc_code=r["ndc_code"],
        brand_name=r["brand_name"],
        generic_name=r["generic_name"],
        drug_class=r["drug_class"],
        route=r["route"],
        form=r["form"],
    )


@router.post("/scan", response_model=ScanOut, operation_id="createScan")
def create_scan(scan_in: ScanIn):
    patient_id = scan_in.patient_id.upper().strip()
    ndc_code = scan_in.ndc_code.strip()

    # Single query: resolve NDC + run all checks in one shot
    rows = _run_sql(f"""
        SELECT
          sr.patient_id, sr.medication_id,
          p.name AS patient_name,
          sr.brand_name, sr.generic_name,
          sr.weight_kg, sr.age_years, sr.gfr, sr.liver_function,
          sr.calculated_dose_mg, sr.raw_dose_mg,
          sr.renal_factor, sr.hepatic_factor,
          sr.frequency, sr.adjustment_reason,
          sr.allergy_alerts, sr.interaction_alerts, sr.contraindication_alerts,
          sr.result
        FROM v_scan_result sr
        JOIN patients p ON p.patient_id = sr.patient_id
        JOIN medications m ON m.medication_id = sr.medication_id
        WHERE sr.patient_id = '{patient_id}'
          AND m.ndc_code = '{ndc_code}'
        LIMIT 1
    """)
    if not rows:
        raise HTTPException(status_code=404, detail="Patient or medication not found")
    r = rows[0]

    allergy_alerts = [AllergyAlert(**a) for a in _parse_alerts(r.get("allergy_alerts"))]
    interaction_alerts = [InteractionAlert(**a) for a in _parse_alerts(r.get("interaction_alerts"))]
    contraindication_alerts = [ContraindicationAlert(**a) for a in _parse_alerts(r.get("contraindication_alerts"))]

    now = datetime.now()
    scan_id = str(uuid.uuid4())
    dose_mg = _safe_float(r.get("calculated_dose_mg"))
    result_str = r["result"]
    adj_reason = r.get("adjustment_reason", "none") or "none"
    medication_id = r["medication_id"]

    # Log to scan_events asynchronously — don't make the user wait for the INSERT
    alerts_json = json.dumps({
        "allergy_alerts": [a.model_dump() for a in allergy_alerts],
        "interaction_alerts": [a.model_dump() for a in interaction_alerts],
        "contraindication_alerts": [a.model_dump() for a in contraindication_alerts],
    }).replace("'", "''")
    adj_json = json.dumps({"reason": adj_reason}).replace("'", "''")
    dose_sql = str(dose_mg) if dose_mg is not None else "NULL"
    ts = now.strftime("%Y-%m-%d %H:%M:%S")

    _run_sql_async(f"""
        INSERT INTO scan_events VALUES (
            '{scan_id}', '{patient_id}', '{medication_id}',
            '{ts}', {dose_sql}, '{adj_json}', '{alerts_json}', '{result_str}'
        )
    """)

    return ScanOut(
        patient_id=patient_id,
        medication_id=medication_id,
        patient_name=r["patient_name"],
        brand_name=r["brand_name"],
        generic_name=r["generic_name"],
        weight_kg=float(r["weight_kg"]),
        age_years=int(r["age_years"]),
        gfr=float(r["gfr"]),
        liver_function=r["liver_function"],
        calculated_dose_mg=dose_mg,
        original_dose_mg=_safe_float(r.get("raw_dose_mg")),
        renal_factor=_safe_float(r.get("renal_factor")),
        hepatic_factor=_safe_float(r.get("hepatic_factor")),
        frequency=r.get("frequency"),
        adjustment_reason=adj_reason,
        result=ScanResult(result_str),
        allergy_alerts=allergy_alerts,
        interaction_alerts=interaction_alerts,
        contraindication_alerts=contraindication_alerts,
        scanned_at=now,
    )


@router.get("/scan-events", response_model=list[ScanEventListOut], operation_id="listScanEvents")
def list_scan_events():
    rows = _run_sql("""
        SELECT se.scan_id, se.patient_id, se.medication_id,
               p.name AS patient_name,
               m.generic_name,
               se.calculated_dose_mg,
               se.result,
               se.scanned_at
        FROM scan_events se
        LEFT JOIN patients p ON p.patient_id = se.patient_id
        LEFT JOIN medications m ON m.medication_id = se.medication_id
        ORDER BY se.scanned_at DESC
        LIMIT 50
    """)
    return [
        ScanEventListOut(
            scan_id=r["scan_id"],
            patient_id=r["patient_id"],
            medication_id=r["medication_id"],
            patient_name=r.get("patient_name"),
            generic_name=r.get("generic_name"),
            calculated_dose_mg=_safe_float(r.get("calculated_dose_mg")),
            result=r["result"],
            scanned_at=datetime.fromisoformat(str(r["scanned_at"])),
        )
        for r in rows
    ]
