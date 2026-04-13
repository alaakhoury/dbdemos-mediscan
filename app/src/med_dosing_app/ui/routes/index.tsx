import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useRef, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";

export const Route = createFileRoute("/")({
  component: MediScanApp,
});

// ─── Types ────────────────────────────────────────────────────────────────────

type ScanResult =
  | "SAFE"
  | "ALLERGY_ALERT"
  | "INTERACTION_ALERT"
  | "DOSE_ADJUSTED"
  | "CONTRAINDICATED";

interface AllergyAlert {
  allergen: string;
  severity: string;
  ingredient: string;
  cross_reactivity: string;
}

interface InteractionAlert {
  existing_drug: string;
  severity: string;
  description: string;
}

interface ContraindicationAlert {
  condition: string;
  severity: string;
}

interface ScanOut {
  patient_id: string;
  medication_id: string;
  patient_name: string;
  brand_name: string;
  generic_name: string;
  weight_kg: number;
  age_years: number;
  gfr: number;
  liver_function: string;
  calculated_dose_mg: number | null;
  original_dose_mg: number | null;
  renal_factor: number | null;
  hepatic_factor: number | null;
  frequency: string | null;
  adjustment_reason: string;
  result: ScanResult;
  allergy_alerts: AllergyAlert[];
  interaction_alerts: InteractionAlert[];
  contraindication_alerts: ContraindicationAlert[];
  scanned_at: string;
}

interface PatientOut {
  patient_id: string;
  name: string;
  age_years: number;
  weight_kg: number;
  gfr: number;
  liver_function: string;
  blood_type: string | null;
}

interface MedicationOut {
  medication_id?: string;
  ndc_code?: string;
  brand_name: string;
  generic_name: string;
  drug_class?: string;
  route?: string;
}

interface ScanEventListOut {
  scan_id: string;
  patient_id: string;
  medication_id: string;
  patient_name: string | null;
  generic_name: string | null;
  calculated_dose_mg: number | null;
  result: string;
  scanned_at: string;
}

// ─── Barcode identification ───────────────────────────────────────────────────

type BarcodeType = "patient" | "medication" | "unknown";

function identifyBarcode(code: string): BarcodeType {
  const trimmed = code.trim().toUpperCase();
  // Patient wristbands: PAT-XXXXXX
  if (/^PAT-\w+$/.test(trimmed)) return "patient";
  // NDC codes: digits separated by dashes (e.g. 0093-3145-01)
  if (/^\d[\d-]+\d$/.test(code.trim()) && code.includes("-")) return "medication";
  return "unknown";
}

// ─── API helpers ──────────────────────────────────────────────────────────────

const API_BASE = "/api";

async function fetchPatient(patientId: string): Promise<PatientOut> {
  const res = await fetch(`${API_BASE}/patient/${encodeURIComponent(patientId)}`);
  if (!res.ok) throw new Error(`Patient not found: ${patientId}`);
  return res.json();
}

async function fetchMedicationByNdc(ndcCode: string): Promise<MedicationOut> {
  const res = await fetch(`${API_BASE}/medication/by-ndc/${encodeURIComponent(ndcCode)}`);
  if (!res.ok) throw new Error(`Medication not found: ${ndcCode}`);
  return res.json();
}

async function submitScan(patientId: string, ndcCode: string): Promise<ScanOut> {
  const res = await fetch(`${API_BASE}/scan`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ patient_id: patientId, ndc_code: ndcCode }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Scan failed");
  }
  return res.json();
}

async function fetchScanEvents(): Promise<ScanEventListOut[]> {
  const res = await fetch(`${API_BASE}/scan-events`);
  if (!res.ok) return [];
  return res.json();
}

// ─── Result display config ────────────────────────────────────────────────────

const RESULT_CONFIG: Record<
  ScanResult,
  { bg: string; text: string; icon: string; label: string }
> = {
  SAFE: {
    bg: "bg-emerald-600",
    text: "text-white",
    icon: "✓",
    label: "SAFE TO ADMINISTER",
  },
  ALLERGY_ALERT: {
    bg: "bg-red-600",
    text: "text-white",
    icon: "⚠",
    label: "ALLERGY ALERT",
  },
  INTERACTION_ALERT: {
    bg: "bg-amber-500",
    text: "text-white",
    icon: "⚠",
    label: "DRUG INTERACTION",
  },
  DOSE_ADJUSTED: {
    bg: "bg-yellow-400",
    text: "text-gray-900",
    icon: "ℹ",
    label: "DOSE ADJUSTED",
  },
  CONTRAINDICATED: {
    bg: "bg-red-900",
    text: "text-white",
    icon: "✕",
    label: "CONTRAINDICATED",
  },
};

function resultBadgeColor(result: string): string {
  const map: Record<string, string> = {
    SAFE: "bg-emerald-100 text-emerald-800 border-emerald-300",
    ALLERGY_ALERT: "bg-red-100 text-red-800 border-red-300",
    INTERACTION_ALERT: "bg-amber-100 text-amber-800 border-amber-300",
    DOSE_ADJUSTED: "bg-yellow-100 text-yellow-800 border-yellow-300",
    CONTRAINDICATED: "bg-red-200 text-red-900 border-red-400 font-bold",
  };
  return map[result] ?? "bg-gray-100 text-gray-800 border-gray-300";
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function PatientCard({ patient, loading }: { patient: PatientOut | null; loading: boolean }) {
  if (loading) {
    return (
      <Card className="border-slate-200 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-slate-500 uppercase tracking-wide">
            Patient
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-32" />
        </CardContent>
      </Card>
    );
  }
  if (!patient) return null;
  return (
    <Card className="border-slate-200 shadow-sm border-l-4 border-l-blue-400">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold text-slate-500 uppercase tracking-wide flex items-center gap-2">
          <span>👤</span> Patient
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-1 text-sm">
        <p className="font-bold text-base text-slate-800">{patient.name}</p>
        <p className="text-slate-500 font-mono text-xs">{patient.patient_id}</p>
        <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 pt-1 text-slate-600">
          <span><span className="font-medium">Age:</span> {patient.age_years} yr</span>
          <span><span className="font-medium">Weight:</span> {patient.weight_kg} kg</span>
          <span>
            <span className="font-medium">GFR:</span>{" "}
            <span className={patient.gfr < 30 ? "text-red-600 font-semibold" : patient.gfr < 60 ? "text-amber-600 font-semibold" : "text-emerald-600"}>
              {patient.gfr} mL/min
            </span>
          </span>
          <span>
            <span className="font-medium">Liver:</span>{" "}
            <span className={patient.liver_function?.toLowerCase() !== "normal" ? "text-amber-600 font-semibold" : "text-slate-600"}>
              {patient.liver_function}
            </span>
          </span>
          {patient.blood_type && (
            <span><span className="font-medium">Blood:</span> {patient.blood_type}</span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function MedicationCard({ medication, loading }: { medication: MedicationOut | null; loading: boolean }) {
  if (loading) {
    return (
      <Card className="border-slate-200 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-slate-500 uppercase tracking-wide">
            Medication
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-24" />
        </CardContent>
      </Card>
    );
  }
  if (!medication) return null;
  return (
    <Card className="border-slate-200 shadow-sm border-l-4 border-l-green-400">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold text-slate-500 uppercase tracking-wide flex items-center gap-2">
          <span>💊</span> Medication
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-1 text-sm">
        <p className="font-bold text-base text-slate-800">{medication.brand_name}</p>
        <p className="text-slate-500 italic">{medication.generic_name}</p>
        <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 pt-1 text-slate-600">
          {medication.drug_class && (
            <span><span className="font-medium">Class:</span> {medication.drug_class}</span>
          )}
          {medication.route && (
            <span><span className="font-medium">Route:</span> {medication.route}</span>
          )}
          {medication.ndc_code && (
            <span className="col-span-2 font-mono text-xs text-slate-400">NDC {medication.ndc_code}</span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function StatusPanel({
  hasPatient,
  hasMedication,
  patientError,
  medError,
  unknownBarcode,
}: {
  hasPatient: boolean;
  hasMedication: boolean;
  patientError: string | null;
  medError: string | null;
  unknownBarcode: string | null;
}) {
  const missing: string[] = [];
  if (!hasPatient) missing.push("patient wristband");
  if (!hasMedication) missing.push("medication");

  if (unknownBarcode) {
    return (
      <div className="flex items-center gap-3 rounded-xl bg-orange-50 border border-orange-200 px-5 py-3">
        <span className="text-2xl">❓</span>
        <div>
          <p className="text-sm font-semibold text-orange-800">Unrecognized barcode</p>
          <p className="text-xs text-orange-600 font-mono mt-0.5">"{unknownBarcode}"</p>
          <p className="text-xs text-orange-500 mt-0.5">
            Expected patient format: PAT-000001 · or medication NDC: 0093-3145-01
          </p>
        </div>
      </div>
    );
  }

  if (patientError) {
    return (
      <div className="flex items-center gap-3 rounded-xl bg-red-50 border border-red-200 px-5 py-3">
        <span className="text-2xl">🚫</span>
        <div>
          <p className="text-sm font-semibold text-red-800">Patient not found</p>
          <p className="text-xs text-red-600 mt-0.5">{patientError}</p>
        </div>
      </div>
    );
  }

  if (medError) {
    return (
      <div className="flex items-center gap-3 rounded-xl bg-red-50 border border-red-200 px-5 py-3">
        <span className="text-2xl">🚫</span>
        <div>
          <p className="text-sm font-semibold text-red-800">Medication not found</p>
          <p className="text-xs text-red-600 mt-0.5">{medError}</p>
        </div>
      </div>
    );
  }

  if (missing.length > 0) {
    return (
      <div className="flex items-center gap-3 rounded-xl bg-slate-700 border border-slate-600 px-5 py-3">
        <span className="text-2xl animate-pulse">📷</span>
        <div>
          <p className="text-sm font-semibold text-slate-200">
            Scan {missing.join(" and ")}
          </p>
          <div className="flex gap-4 mt-1">
            <span className={`text-xs flex items-center gap-1 ${hasPatient ? "text-emerald-400" : "text-slate-400"}`}>
              {hasPatient ? "✓" : "○"} Patient
            </span>
            <span className={`text-xs flex items-center gap-1 ${hasMedication ? "text-emerald-400" : "text-slate-400"}`}>
              {hasMedication ? "✓" : "○"} Medication
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 rounded-xl bg-blue-600 border border-blue-500 px-5 py-3">
      <span className="text-2xl">⚕️</span>
      <p className="text-sm font-semibold text-white">Both scanned — checking safety...</p>
    </div>
  );
}

function DoseAdjustmentInfo({ scan }: { scan: ScanOut }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative inline-block">
      <button
        onClick={() => setOpen((o) => !o)}
        className="ml-2 w-6 h-6 rounded-full bg-white/25 hover:bg-white/40 text-white text-xs font-black flex items-center justify-center transition-colors border border-white/30 align-middle"
        title="Why was the dose adjusted?"
      >
        ℹ
      </button>
      {open && (
        <div className="absolute left-1/2 -translate-x-1/2 mt-2 z-20 w-72 bg-gray-900 text-white rounded-xl shadow-2xl border border-white/20 p-4 space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <p className="font-bold uppercase tracking-wide text-xs opacity-70">Why was the dose adjusted?</p>
            <button onClick={() => setOpen(false)} className="opacity-50 hover:opacity-100 text-xs">✕</button>
          </div>
          {(scan.adjustment_reason === "renal" || scan.adjustment_reason === "renal+hepatic") && (
            <div className="flex items-start gap-3">
              <span className="text-lg">🫘</span>
              <div>
                <p className="font-semibold">Renal impairment</p>
                <p className="opacity-70 text-xs mt-0.5">
                  GFR: <span className="font-bold text-red-300">{scan.gfr} mL/min</span> (severe, threshold &lt;30)
                </p>
                {scan.renal_factor != null && scan.original_dose_mg != null && (
                  <p className="opacity-50 mt-1 font-mono text-xs">
                    {scan.original_dose_mg} mg × {scan.renal_factor} = {scan.calculated_dose_mg} mg
                  </p>
                )}
              </div>
            </div>
          )}
          {(scan.adjustment_reason === "hepatic" || scan.adjustment_reason === "renal+hepatic") && (
            <div className="flex items-start gap-3">
              <span className="text-lg">🫀</span>
              <div>
                <p className="font-semibold">Hepatic impairment</p>
                <p className="opacity-70 text-xs mt-0.5">
                  Liver: <span className="font-bold text-yellow-300">{scan.liver_function}</span>
                </p>
                {scan.hepatic_factor != null && (
                  <p className="opacity-50 mt-1 font-mono text-xs">Factor: ×{scan.hepatic_factor}</p>
                )}
              </div>
            </div>
          )}
          {scan.original_dose_mg != null && scan.original_dose_mg !== scan.calculated_dose_mg && (
            <div className="border-t border-white/10 pt-2 flex justify-between text-xs opacity-50">
              <span>Standard dose</span>
              <span className="font-mono line-through">{scan.original_dose_mg} mg</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ResultDisplay({ scan, onNewScan }: { scan: ScanOut; onNewScan: () => void }) {
  const cfg = RESULT_CONFIG[scan.result];
  return (
    <div className={`rounded-2xl ${cfg.bg} ${cfg.text} p-8 flex flex-col items-center justify-center gap-6 shadow-2xl min-h-[340px] relative`}>
      <button
        onClick={onNewScan}
        className="absolute top-4 right-4 bg-white/20 hover:bg-white/30 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors border border-white/30"
      >
        New Scan
      </button>

      <div className="text-center">
        <div className="text-7xl md:text-8xl font-black leading-none mb-2">{cfg.icon}</div>
        <div className="text-3xl md:text-4xl font-black tracking-widest uppercase">{cfg.label}</div>
        <div className="mt-1 text-lg opacity-80">
          {scan.patient_name} · {scan.brand_name} ({scan.generic_name})
        </div>
      </div>

      <Separator className="bg-white/30 w-3/4" />

      <div className="w-full max-w-2xl">
        {scan.result === "SAFE" && (
          <div className="text-center space-y-2">
            {scan.calculated_dose_mg != null && (
              <p className="text-4xl md:text-5xl font-black">{scan.calculated_dose_mg} mg</p>
            )}
            {scan.frequency && <p className="text-xl opacity-90">{scan.frequency}</p>}
          </div>
        )}

        {scan.result === "DOSE_ADJUSTED" && (
          <div className="text-center space-y-2">
            <div className="flex items-center justify-center gap-1">
              {scan.calculated_dose_mg != null && (
                <p className="text-4xl md:text-5xl font-black">{scan.calculated_dose_mg} mg</p>
              )}
              <DoseAdjustmentInfo scan={scan} />
            </div>
            {scan.frequency && <p className="text-xl opacity-90">{scan.frequency}</p>}
          </div>
        )}

        {scan.result === "ALLERGY_ALERT" && scan.allergy_alerts.length > 0 && (
          <div className="space-y-2">
            {scan.allergy_alerts.map((a, i) => (
              <div key={i} className="bg-white/20 rounded-xl px-4 py-3 flex items-start justify-between gap-3">
                <div>
                  <span className="font-bold text-lg">{a.allergen}</span>
                  {a.ingredient && <span className="opacity-80 text-sm"> · via {a.ingredient}</span>}
                  {a.cross_reactivity && <p className="text-xs opacity-70 mt-0.5">{a.cross_reactivity} cross-reactivity</p>}
                </div>
                <span className="shrink-0 bg-white/30 text-white text-xs font-bold px-2 py-0.5 rounded-full uppercase">
                  {a.severity}
                </span>
              </div>
            ))}
          </div>
        )}

        {scan.result === "INTERACTION_ALERT" && scan.interaction_alerts.length > 0 && (
          <div className="space-y-2">
            {scan.interaction_alerts.map((ia, i) => (
              <div key={i} className="bg-white/20 rounded-xl px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-bold">{ia.existing_drug}</span>
                  <span className="shrink-0 bg-white/30 text-white text-xs font-bold px-2 py-0.5 rounded-full uppercase">
                    {ia.severity}
                  </span>
                </div>
                {ia.description && <p className="text-sm opacity-80 mt-1">{ia.description}</p>}
              </div>
            ))}
          </div>
        )}

        {scan.result === "CONTRAINDICATED" && scan.contraindication_alerts.length > 0 && (
          <div className="space-y-2">
            {scan.contraindication_alerts.map((c, i) => (
              <div key={i} className="bg-white/20 rounded-xl px-4 py-3 flex items-center justify-between gap-3">
                <span className="font-semibold">{c.condition}</span>
                <span className="shrink-0 bg-white/30 text-white text-xs font-bold px-2 py-0.5 rounded-full uppercase">
                  {c.severity}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="text-xs opacity-50 mt-auto">
        {new Date(scan.scanned_at).toLocaleTimeString()} · {new Date(scan.scanned_at).toLocaleDateString()}
      </p>
    </div>
  );
}

function RecentScansTable({ events }: { events: ScanEventListOut[] }) {
  const [open, setOpen] = useState(false);
  if (events.length === 0) return null;
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-800 overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-4 py-3 text-sm font-semibold text-slate-400 hover:text-slate-200 hover:bg-slate-700 transition-colors"
      >
        <span>Recent scans ({events.length})</span>
        <span>{open ? "▲" : "▼"}</span>
      </button>
      {open && <div className="bg-white rounded-b-xl">
      <Card className="border-0 shadow-none rounded-none">
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50 text-xs">
              <TableHead className="text-slate-500">Time</TableHead>
              <TableHead className="text-slate-500">Patient</TableHead>
              <TableHead className="text-slate-500">Medication</TableHead>
              <TableHead className="text-slate-500">Dose</TableHead>
              <TableHead className="text-slate-500">Result</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {events.slice(0, 10).map((ev) => (
              <TableRow key={ev.scan_id} className="text-sm">
                <TableCell className="text-slate-500 whitespace-nowrap">
                  {new Date(ev.scanned_at).toLocaleTimeString()}
                </TableCell>
                <TableCell className="font-medium">{ev.patient_name ?? ev.patient_id}</TableCell>
                <TableCell className="text-slate-600">{ev.generic_name ?? ev.medication_id}</TableCell>
                <TableCell className="text-slate-600">
                  {ev.calculated_dose_mg != null ? `${ev.calculated_dose_mg} mg` : "—"}
                </TableCell>
                <TableCell>
                  <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full border ${resultBadgeColor(ev.result)}`}>
                    {ev.result.replace(/_/g, " ")}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
      </Card>
      </div>}
    </div>
  );
}

function DemoHints({ onQuickFill }: { onQuickFill: (patientId: string, ndc: string) => void }) {
  const [open, setOpen] = useState(false);
  const combos = [
    { pat: "PAT-000001", ndc: "0093-3145-01", label: "Jan + Amoxicillin", expected: "🚨 ALLERGY" },
    { pat: "PAT-000002", ndc: "0093-3145-01", label: "Maria + Amoxicillin", expected: "✅ SAFE" },
    { pat: "PAT-000003", ndc: "0641-6017-25", label: "Pieter + Morphine", expected: "⚠ DOSE ADJUSTED" },
    { pat: "PAT-000004", ndc: "0024-0111-04", label: "Sophie + Ibuprofen", expected: "⚠ INTERACTION" },
    { pat: "PAT-000005", ndc: "0087-6060-41", label: "Ahmed + Metformin", expected: "🚫 CONTRAINDICATED" },
  ];
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-800 overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-4 py-3 text-sm font-semibold text-slate-400 hover:text-slate-200 hover:bg-slate-700 transition-colors"
      >
        <span>Demo quick-fill</span>
        <span>{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="px-4 pb-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {combos.map((c) => (
            <button
              key={c.pat + c.ndc}
              onClick={() => onQuickFill(c.pat, c.ndc)}
              className="text-left text-xs bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-lg px-3 py-2 transition-colors border border-slate-600"
            >
              <p className="font-semibold">{c.label}</p>
              <p className="text-slate-400 mt-0.5">{c.expected}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main app ─────────────────────────────────────────────────────────────────

function MediScanApp() {
  const inputRef = useRef<HTMLInputElement>(null);

  // What's been scanned
  const [patientId, setPatientId] = useState<string | null>(null);
  const [ndcCode, setNdcCode] = useState<string | null>(null);

  // Resolved data
  const [patient, setPatient] = useState<PatientOut | null>(null);
  const [patientLoading, setPatientLoading] = useState(false);
  const [patientError, setPatientError] = useState<string | null>(null);

  const [medication, setMedication] = useState<MedicationOut | null>(null);
  const [medLoading, setMedLoading] = useState(false);
  const [medError, setMedError] = useState<string | null>(null);

  // Scanner input (cleared after each successful scan)
  const [inputValue, setInputValue] = useState("");
  const [unknownBarcode, setUnknownBarcode] = useState<string | null>(null);

  // Result
  const [scanResult, setScanResult] = useState<ScanOut | null>(null);
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const [scanEvents, setScanEvents] = useState<ScanEventListOut[]>([]);

  const loadScanEvents = useCallback(async () => {
    const events = await fetchScanEvents();
    setScanEvents(events);
  }, []);

  useEffect(() => { loadScanEvents(); }, [loadScanEvents]);

  // Keep input focused unless result is showing
  useEffect(() => {
    if (!scanResult && !scanLoading) {
      inputRef.current?.focus();
    }
  }, [scanResult, scanLoading, patientId, ndcCode]);

  // Auto-trigger scan when both patient and medication are known
  useEffect(() => {
    if (patientId && ndcCode && patient && medication && !scanResult && !scanLoading) {
      setScanLoading(true);
      setScanError(null);
      submitScan(patientId, ndcCode)
        .then((result) => {
          setScanResult(result);
          return loadScanEvents();
        })
        .catch((e: unknown) => {
          setScanError(e instanceof Error ? e.message : "Scan failed");
        })
        .finally(() => setScanLoading(false));
    }
  }, [patientId, ndcCode, patient, medication, scanResult, scanLoading, loadScanEvents]);

  // Process a scanned barcode
  const processBarcode = useCallback(async (raw: string) => {
    const code = raw.trim();
    if (!code) return;

    const type = identifyBarcode(code);
    setUnknownBarcode(null);

    if (type === "unknown") {
      setUnknownBarcode(code);
      setInputValue("");
      return;
    }

    if (type === "patient") {
      // Replace patient if already scanned
      setPatientId(code.toUpperCase());
      setPatient(null);
      setPatientError(null);
      setScanResult(null);
      setScanError(null);
      setInputValue("");
      setPatientLoading(true);
      try {
        const p = await fetchPatient(code.toUpperCase());
        setPatient(p);
        setPatientError(null);
      } catch (e: unknown) {
        setPatientError(e instanceof Error ? e.message : "Patient not found");
        setPatient(null);
      } finally {
        setPatientLoading(false);
      }
    }

    if (type === "medication") {
      setNdcCode(code);
      setMedication(null);
      setMedError(null);
      setScanResult(null);
      setScanError(null);
      setInputValue("");
      setMedLoading(true);
      try {
        const m = await fetchMedicationByNdc(code);
        setMedication(m);
        setMedError(null);
      } catch (e: unknown) {
        setMedError(e instanceof Error ? e.message : "Medication not found");
        setMedication(null);
      } finally {
        setMedLoading(false);
      }
    }
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && inputValue.trim()) {
      processBarcode(inputValue);
    }
  };

  const handleNewScan = useCallback(() => {
    setPatientId(null);
    setNdcCode(null);
    setPatient(null);
    setPatientError(null);
    setMedication(null);
    setMedError(null);
    setScanResult(null);
    setScanError(null);
    setInputValue("");
    setUnknownBarcode(null);
    setTimeout(() => inputRef.current?.focus(), 50);
  }, []);

  const handleQuickFill = useCallback(async (pid: string, ndc: string) => {
    handleNewScan();
    // Small delay so state resets before we set new values
    setTimeout(async () => {
      setPatientId(pid);
      setNdcCode(ndc);
      setPatientLoading(true);
      setMedLoading(true);
      try {
        const [p, m] = await Promise.all([fetchPatient(pid), fetchMedicationByNdc(ndc)]);
        setPatient(p);
        setMedication(m);
      } catch (e: unknown) {
        setScanError(e instanceof Error ? e.message : "Quick fill failed");
      } finally {
        setPatientLoading(false);
        setMedLoading(false);
      }
    }, 100);
  }, [handleNewScan]);

  const showStatus = !scanResult && !scanLoading;
  const hasPatient = !!patient;
  const hasMedication = !!medication;

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col">
      {/* ── Header ── */}
      <header className="bg-slate-800 border-b border-slate-700 px-6 py-4 flex items-center justify-between shadow-lg">
        <div className="flex items-center gap-3">
          <div className="bg-red-600 text-white rounded-lg w-10 h-10 flex items-center justify-center text-xl font-black shadow">
            ✚
          </div>
          <div>
            <h1 className="text-xl font-black text-white tracking-tight">MediScan ER</h1>
            <p className="text-xs text-slate-400 leading-none mt-0.5">Medication Safety Check System</p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-slate-400 text-xs">
          <span>Powered by</span>
          <span className="text-white font-semibold">Databricks</span>
          <div className="w-5 h-5 bg-red-500 rounded-sm flex items-center justify-center text-white text-xs font-black">D</div>
        </div>
      </header>

      {/* ── Main ── */}
      <main className="flex-1 p-6 max-w-4xl mx-auto w-full space-y-5">

        {/* ── Single scanner input ── */}
        {!scanResult && (
          <Card className="bg-slate-800 border-slate-700 shadow-xl">
            <CardContent className="pt-5 pb-5 space-y-3">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wide block">
                Scanner — point and scan any barcode
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-2xl">📷</span>
                <Input
                  ref={inputRef}
                  className="pl-11 pr-4 bg-slate-700 border-slate-600 text-white placeholder-slate-500 focus:border-blue-400 focus:ring-blue-400 text-lg h-14 font-mono"
                  placeholder="Scan patient wristband or medication barcode..."
                  value={inputValue}
                  onChange={(e) => {
                    setInputValue(e.target.value);
                    setUnknownBarcode(null);
                  }}
                  onKeyDown={handleKeyDown}
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                />
              </div>
              <p className="text-xs text-slate-500">
                Press <kbd className="bg-slate-700 text-slate-300 px-1.5 py-0.5 rounded text-xs">Enter</kbd> after typing, or the scanner sends Enter automatically
              </p>
            </CardContent>
          </Card>
        )}

        {/* ── Status panel ── */}
        {showStatus && (
          <StatusPanel
            hasPatient={hasPatient}
            hasMedication={hasMedication}
            patientError={patientError}
            medError={medError}
            unknownBarcode={unknownBarcode}
          />
        )}

        {/* ── Patient + Medication info ── */}
        {(patient || patientLoading || medication || medLoading) && !scanResult && (
          <div className="grid md:grid-cols-2 gap-4">
            {(patient || patientLoading) && (
              <PatientCard patient={patient} loading={patientLoading} />
            )}
            {(medication || medLoading) && (
              <MedicationCard medication={medication} loading={medLoading} />
            )}
          </div>
        )}

        {/* ── Checking animation ── */}
        {scanLoading && (
          <div className="rounded-2xl bg-slate-700 min-h-[340px] flex items-center justify-center">
            <div className="text-center space-y-3">
              <div className="text-4xl animate-pulse">⚕️</div>
              <p className="text-slate-300 text-lg font-semibold animate-pulse">
                Checking medication safety...
              </p>
              {patient && medication && (
                <p className="text-slate-500 text-sm">
                  {patient.name} · {medication.brand_name}
                </p>
              )}
            </div>
          </div>
        )}

        {/* ── Scan error ── */}
        {scanError && !scanLoading && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-5 py-4 text-red-700 text-sm font-medium flex items-center justify-between gap-3">
            <span>{scanError}</span>
            <Button onClick={handleNewScan} variant="outline" className="text-red-700 border-red-300 text-xs h-8">
              Try again
            </Button>
          </div>
        )}

        {/* ── Big result display ── */}
        {scanResult && !scanLoading && (
          <ResultDisplay scan={scanResult} onNewScan={handleNewScan} />
        )}

        {/* ── Demo quick-fill ── */}
        <DemoHints onQuickFill={handleQuickFill} />

        {/* ── Recent scans ── */}
        {scanEvents.length > 0 && <RecentScansTable events={scanEvents} />}
      </main>
    </div>
  );
}
