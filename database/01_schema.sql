-- MediScan ER — Schema DDL
-- Run this first to create the catalog, schema, and all tables

CREATE CATALOG IF NOT EXISTS med_dosing_demo
  COMMENT 'ER medication safety demo';

CREATE SCHEMA IF NOT EXISTS med_dosing_demo.main
  COMMENT 'Main schema for MediScan ER demo';

-- Patient domain
CREATE TABLE IF NOT EXISTS med_dosing_demo.main.patients (
  patient_id     STRING NOT NULL,
  name           STRING,
  date_of_birth  DATE,
  weight_kg      DOUBLE,
  height_cm      DOUBLE,
  gender         STRING,
  blood_type     STRING,
  gfr            DOUBLE COMMENT 'Kidney function — glomerular filtration rate (mL/min)',
  liver_function STRING COMMENT 'normal / impaired / severe',
  PRIMARY KEY (patient_id)
) COMMENT 'Synthetic patient records';

CREATE TABLE IF NOT EXISTS med_dosing_demo.main.patient_allergies (
  allergy_id    STRING NOT NULL,
  patient_id    STRING NOT NULL,
  allergen_name STRING,
  allergy_type  STRING COMMENT 'drug / food / environmental',
  severity      STRING COMMENT 'mild / moderate / severe / anaphylaxis',
  PRIMARY KEY (allergy_id)
);

CREATE TABLE IF NOT EXISTS med_dosing_demo.main.patient_current_medications (
  patient_medication_id STRING NOT NULL,
  patient_id            STRING NOT NULL,
  medication_id         STRING NOT NULL,
  dose_mg               DOUBLE,
  frequency             STRING,
  started_at            TIMESTAMP,
  PRIMARY KEY (patient_medication_id)
);

CREATE TABLE IF NOT EXISTS med_dosing_demo.main.patient_conditions (
  condition_id   STRING NOT NULL,
  patient_id     STRING NOT NULL,
  icd_code       STRING,
  condition_name STRING,
  severity       STRING,
  PRIMARY KEY (condition_id)
);

-- Medication domain
CREATE TABLE IF NOT EXISTS med_dosing_demo.main.medications (
  medication_id STRING NOT NULL,
  ndc_code      STRING COMMENT 'National Drug Code — used as barcode',
  brand_name    STRING,
  generic_name  STRING,
  drug_class    STRING,
  route         STRING COMMENT 'oral / IV / IM / topical',
  form          STRING COMMENT 'tablet / liquid / injection',
  manufacturer  STRING,
  PRIMARY KEY (medication_id)
);

CREATE TABLE IF NOT EXISTS med_dosing_demo.main.medication_ingredients (
  ingredient_id   STRING NOT NULL,
  medication_id   STRING NOT NULL,
  ingredient_name STRING,
  ingredient_type STRING COMMENT 'active / inactive',
  amount_mg       DOUBLE,
  PRIMARY KEY (ingredient_id)
);

CREATE TABLE IF NOT EXISTS med_dosing_demo.main.dosing_guidelines (
  guideline_id       STRING NOT NULL,
  medication_id      STRING NOT NULL,
  base_dose_mg       DOUBLE,
  dose_per_kg        DOUBLE COMMENT 'mg per kg body weight',
  min_dose_mg        DOUBLE,
  max_dose_mg        DOUBLE,
  max_daily_dose_mg  DOUBLE,
  frequency          STRING,
  renal_adjustment   DOUBLE COMMENT 'dose multiplier when GFR < 30',
  hepatic_adjustment DOUBLE COMMENT 'dose multiplier when liver impaired',
  age_min            INT,
  age_max            INT,
  PRIMARY KEY (guideline_id)
);

CREATE TABLE IF NOT EXISTS med_dosing_demo.main.drug_interactions (
  interaction_id  STRING NOT NULL,
  medication_id_1 STRING NOT NULL,
  medication_id_2 STRING NOT NULL,
  severity        STRING COMMENT 'mild / moderate / severe / contraindicated',
  description     STRING,
  PRIMARY KEY (interaction_id)
);

CREATE TABLE IF NOT EXISTS med_dosing_demo.main.medication_contraindications (
  contraindication_id STRING NOT NULL,
  medication_id       STRING NOT NULL,
  condition_name      STRING,
  severity            STRING,
  PRIMARY KEY (contraindication_id)
);

-- Cross-reactivity intelligence
CREATE TABLE IF NOT EXISTS med_dosing_demo.main.allergen_ingredient_mapping (
  mapping_id            STRING NOT NULL,
  allergen_name         STRING COMMENT 'What the patient is allergic to',
  related_ingredient    STRING COMMENT 'Ingredient in the drug that triggers it',
  cross_reactivity_type STRING COMMENT 'exact / class / structural',
  PRIMARY KEY (mapping_id)
);

-- Streaming audit log
CREATE TABLE IF NOT EXISTS med_dosing_demo.main.scan_events (
  scan_id                  STRING NOT NULL,
  patient_id               STRING NOT NULL,
  medication_id            STRING NOT NULL,
  scanned_at               TIMESTAMP,
  calculated_dose_mg       DOUBLE,
  dose_adjustments_applied STRING COMMENT 'JSON',
  alerts                   STRING COMMENT 'JSON',
  result                   STRING COMMENT 'safe / allergy_alert / interaction_alert / dose_adjusted / contraindicated',
  PRIMARY KEY (scan_id)
) COMMENT 'Audit log of every scan event';
