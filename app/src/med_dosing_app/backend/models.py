from pydantic import BaseModel
from typing import Optional
from enum import Enum
from datetime import datetime


class ScanResult(str, Enum):
    SAFE = "SAFE"
    ALLERGY_ALERT = "ALLERGY_ALERT"
    INTERACTION_ALERT = "INTERACTION_ALERT"
    DOSE_ADJUSTED = "DOSE_ADJUSTED"
    CONTRAINDICATED = "CONTRAINDICATED"


class AllergyAlert(BaseModel):
    allergen: str
    severity: str
    ingredient: str
    cross_reactivity: str


class InteractionAlert(BaseModel):
    existing_drug: str
    severity: str
    description: str


class ContraindicationAlert(BaseModel):
    condition: str
    severity: str


class PatientOut(BaseModel):
    patient_id: str
    name: str
    age_years: int
    weight_kg: float
    gfr: float
    liver_function: str
    blood_type: Optional[str] = None


class MedicationOut(BaseModel):
    medication_id: str
    ndc_code: str
    brand_name: str
    generic_name: str
    drug_class: str
    route: str
    form: str


class ScanIn(BaseModel):
    patient_id: str
    ndc_code: str


class ScanOut(BaseModel):
    patient_id: str
    medication_id: str
    patient_name: str
    brand_name: str
    generic_name: str
    weight_kg: float
    age_years: int
    gfr: float
    liver_function: str
    calculated_dose_mg: Optional[float] = None
    original_dose_mg: Optional[float] = None
    renal_factor: Optional[float] = None
    hepatic_factor: Optional[float] = None
    frequency: Optional[str] = None
    adjustment_reason: str
    result: ScanResult
    allergy_alerts: list[AllergyAlert]
    interaction_alerts: list[InteractionAlert]
    contraindication_alerts: list[ContraindicationAlert]
    scanned_at: datetime


class ScanEventListOut(BaseModel):
    scan_id: str
    patient_id: str
    medication_id: str
    patient_name: Optional[str] = None
    generic_name: Optional[str] = None
    calculated_dose_mg: Optional[float] = None
    result: str
    scanned_at: datetime
