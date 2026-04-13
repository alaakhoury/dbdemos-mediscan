-- MediScan ER — Safety Check Views
-- Run after 01_schema.sql and after loading data

USE CATALOG med_dosing_demo;
USE SCHEMA main;

-- 1. Dose calculation view
CREATE OR REPLACE VIEW v_dose_check AS
WITH patient_info AS (
  SELECT p.patient_id, p.name, p.weight_kg,
         FLOOR(DATEDIFF(current_date(), p.date_of_birth) / 365.25) AS age_years,
         p.gfr, p.liver_function
  FROM patients p
),
dose_calc AS (
  SELECT
    pi.patient_id, m.medication_id, m.brand_name, m.generic_name,
    pi.weight_kg, pi.age_years, pi.gfr, pi.liver_function,
    dg.base_dose_mg, dg.dose_per_kg, dg.min_dose_mg, dg.max_dose_mg,
    dg.max_daily_dose_mg, dg.frequency, dg.renal_adjustment, dg.hepatic_adjustment,
    CASE WHEN dg.dose_per_kg IS NOT NULL AND dg.dose_per_kg > 0
         THEN dg.dose_per_kg * pi.weight_kg
         ELSE dg.base_dose_mg END AS raw_dose_mg,
    CASE WHEN pi.gfr < 30 THEN dg.renal_adjustment ELSE 1.0 END AS renal_factor,
    CASE WHEN pi.liver_function IN ('impaired','severe') THEN dg.hepatic_adjustment ELSE 1.0 END AS hepatic_factor
  FROM patient_info pi
  CROSS JOIN medications m
  JOIN dosing_guidelines dg ON dg.medication_id = m.medication_id
),
final_dose AS (
  SELECT *,
    GREATEST(min_dose_mg, LEAST(max_dose_mg,
      ROUND(raw_dose_mg * renal_factor * hepatic_factor, 1))) AS calculated_dose_mg,
    CASE WHEN renal_factor < 1.0 AND hepatic_factor < 1.0 THEN 'renal+hepatic'
         WHEN renal_factor < 1.0 THEN 'renal'
         WHEN hepatic_factor < 1.0 THEN 'hepatic'
         ELSE 'none' END AS adjustment_reason,
    CASE WHEN renal_factor = 0.0 THEN true ELSE false END AS dose_contraindicated
  FROM dose_calc
)
SELECT * FROM final_dose;

-- 2. Allergy check view
CREATE OR REPLACE VIEW v_allergy_check AS
SELECT
  pa.patient_id, m.medication_id,
  pa.allergen_name, pa.severity AS allergy_severity,
  aim.related_ingredient, aim.cross_reactivity_type,
  mi.ingredient_name AS matched_ingredient_in_drug
FROM patient_allergies pa
JOIN allergen_ingredient_mapping aim ON lower(aim.allergen_name) = lower(pa.allergen_name)
JOIN medication_ingredients mi ON lower(mi.ingredient_name) = lower(aim.related_ingredient)
JOIN medications m ON m.medication_id = mi.medication_id;

-- 3. Drug interaction check view
CREATE OR REPLACE VIEW v_interaction_check AS
SELECT
  pcm.patient_id,
  di.medication_id_2 AS new_medication_id,
  m_existing.generic_name AS existing_drug,
  m_new.generic_name AS new_drug,
  di.severity AS interaction_severity,
  di.description AS interaction_description
FROM patient_current_medications pcm
JOIN drug_interactions di ON di.medication_id_1 = pcm.medication_id
JOIN medications m_existing ON m_existing.medication_id = pcm.medication_id
JOIN medications m_new ON m_new.medication_id = di.medication_id_2;

-- 4. Contraindication check view
CREATE OR REPLACE VIEW v_contraindication_check AS
SELECT
  pc.patient_id, mc.medication_id,
  pc.condition_name AS patient_condition,
  mc.condition_name AS contraindicated_for,
  mc.severity AS contraindication_severity
FROM patient_conditions pc
JOIN medication_contraindications mc
  ON lower(pc.condition_name) LIKE lower(CONCAT('%', mc.condition_name, '%'))
  OR lower(mc.condition_name) LIKE lower(CONCAT('%', pc.condition_name, '%'));

-- 5. Master scan result view (combines all checks)
CREATE OR REPLACE VIEW v_scan_result AS
WITH dose AS (SELECT * FROM v_dose_check),
allergies AS (
  SELECT patient_id, medication_id,
    collect_list(named_struct('allergen', allergen_name, 'severity', allergy_severity,
      'ingredient', matched_ingredient_in_drug, 'cross_reactivity', cross_reactivity_type)) AS allergy_alerts
  FROM v_allergy_check GROUP BY patient_id, medication_id
),
interactions AS (
  SELECT patient_id, new_medication_id AS medication_id,
    collect_list(named_struct('existing_drug', existing_drug, 'severity', interaction_severity,
      'description', interaction_description)) AS interaction_alerts
  FROM v_interaction_check GROUP BY patient_id, new_medication_id
),
contraindications AS (
  SELECT patient_id, medication_id,
    collect_list(named_struct('condition', patient_condition,
      'severity', contraindication_severity)) AS contraindication_alerts
  FROM v_contraindication_check GROUP BY patient_id, medication_id
),
combined AS (
  SELECT
    d.patient_id, d.medication_id, d.brand_name, d.generic_name,
    d.calculated_dose_mg, d.raw_dose_mg, d.renal_factor, d.hepatic_factor,
    d.frequency, d.adjustment_reason, d.dose_contraindicated,
    d.weight_kg, d.age_years, d.gfr, d.liver_function,
    COALESCE(a.allergy_alerts, array()) AS allergy_alerts,
    COALESCE(i.interaction_alerts, array()) AS interaction_alerts,
    COALESCE(c.contraindication_alerts, array()) AS contraindication_alerts,
    CASE
      WHEN d.dose_contraindicated = true OR size(COALESCE(c.contraindication_alerts, array())) > 0 THEN 'CONTRAINDICATED'
      WHEN size(COALESCE(a.allergy_alerts, array())) > 0 THEN 'ALLERGY_ALERT'
      WHEN size(COALESCE(i.interaction_alerts, array())) > 0 THEN 'INTERACTION_ALERT'
      WHEN d.adjustment_reason != 'none' THEN 'DOSE_ADJUSTED'
      ELSE 'SAFE'
    END AS result
  FROM dose d
  LEFT JOIN allergies a ON a.patient_id = d.patient_id AND a.medication_id = d.medication_id
  LEFT JOIN interactions i ON i.patient_id = d.patient_id AND i.medication_id = d.medication_id
  LEFT JOIN contraindications c ON c.patient_id = d.patient_id AND c.medication_id = d.medication_id
)
SELECT * FROM combined;
