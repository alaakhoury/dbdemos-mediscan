import { useQuery, useSuspenseQuery, useMutation } from "@tanstack/react-query";
import type { UseQueryOptions, UseSuspenseQueryOptions, UseMutationOptions } from "@tanstack/react-query";
export class ApiError extends Error {
    status: number;
    statusText: string;
    body: unknown;
    constructor(status: number, statusText: string, body: unknown){
        super(`HTTP ${status}: ${statusText}`);
        this.name = "ApiError";
        this.status = status;
        this.statusText = statusText;
        this.body = body;
    }
}
export interface AllergyAlert {
    allergen: string;
    cross_reactivity: string;
    ingredient: string;
    severity: string;
}
export interface ContraindicationAlert {
    condition: string;
    severity: string;
}
export interface HTTPValidationError {
    detail?: ValidationError[];
}
export interface InteractionAlert {
    description: string;
    existing_drug: string;
    severity: string;
}
export interface MedicationOut {
    brand_name: string;
    drug_class: string;
    form: string;
    generic_name: string;
    medication_id: string;
    ndc_code: string;
    route: string;
}
export interface PatientOut {
    age_years: number;
    blood_type?: string | null;
    gfr: number;
    liver_function: string;
    name: string;
    patient_id: string;
    weight_kg: number;
}
export interface ScanEventListOut {
    calculated_dose_mg?: number | null;
    generic_name?: string | null;
    medication_id: string;
    patient_id: string;
    patient_name?: string | null;
    result: string;
    scan_id: string;
    scanned_at: string;
}
export interface ScanIn {
    ndc_code: string;
    patient_id: string;
}
export interface ScanOut {
    adjustment_reason: string;
    age_years: number;
    allergy_alerts: AllergyAlert[];
    brand_name: string;
    calculated_dose_mg?: number | null;
    contraindication_alerts: ContraindicationAlert[];
    frequency?: string | null;
    generic_name: string;
    gfr: number;
    hepatic_factor?: number | null;
    interaction_alerts: InteractionAlert[];
    liver_function: string;
    medication_id: string;
    original_dose_mg?: number | null;
    patient_id: string;
    patient_name: string;
    renal_factor?: number | null;
    result: ScanResult;
    scanned_at: string;
    weight_kg: number;
}
export const ScanResult = {
    SAFE: "SAFE",
    ALLERGY_ALERT: "ALLERGY_ALERT",
    INTERACTION_ALERT: "INTERACTION_ALERT",
    DOSE_ADJUSTED: "DOSE_ADJUSTED",
    CONTRAINDICATED: "CONTRAINDICATED"
} as const;
export type ScanResult = typeof ScanResult[keyof typeof ScanResult];
export interface ValidationError {
    ctx?: Record<string, unknown>;
    input?: unknown;
    loc: (string | number)[];
    msg: string;
    type: string;
}
export interface GetMedicationByNdcParams {
    ndc_code: string;
}
export const getMedicationByNdc = async (params: GetMedicationByNdcParams, options?: RequestInit): Promise<{
    data: MedicationOut;
}> =>{
    const res = await fetch(`/api/medication/by-ndc/${params.ndc_code}`, {
        ...options,
        method: "GET"
    });
    if (!res.ok) {
        const body = await res.text();
        let parsed: unknown;
        try {
            parsed = JSON.parse(body);
        } catch  {
            parsed = body;
        }
        throw new ApiError(res.status, res.statusText, parsed);
    }
    return {
        data: await res.json()
    };
};
export const getMedicationByNdcKey = (params?: GetMedicationByNdcParams)=>{
    return [
        "/api/medication/by-ndc/{ndc_code}",
        params
    ] as const;
};
export function useGetMedicationByNdc<TData = {
    data: MedicationOut;
}>(options: {
    params: GetMedicationByNdcParams;
    query?: Omit<UseQueryOptions<{
        data: MedicationOut;
    }, ApiError, TData>, "queryKey" | "queryFn">;
}) {
    return useQuery({
        queryKey: getMedicationByNdcKey(options.params),
        queryFn: ()=>getMedicationByNdc(options.params),
        ...options?.query
    });
}
export function useGetMedicationByNdcSuspense<TData = {
    data: MedicationOut;
}>(options: {
    params: GetMedicationByNdcParams;
    query?: Omit<UseSuspenseQueryOptions<{
        data: MedicationOut;
    }, ApiError, TData>, "queryKey" | "queryFn">;
}) {
    return useSuspenseQuery({
        queryKey: getMedicationByNdcKey(options.params),
        queryFn: ()=>getMedicationByNdc(options.params),
        ...options?.query
    });
}
export interface GetPatientParams {
    patient_id: string;
}
export const getPatient = async (params: GetPatientParams, options?: RequestInit): Promise<{
    data: PatientOut;
}> =>{
    const res = await fetch(`/api/patient/${params.patient_id}`, {
        ...options,
        method: "GET"
    });
    if (!res.ok) {
        const body = await res.text();
        let parsed: unknown;
        try {
            parsed = JSON.parse(body);
        } catch  {
            parsed = body;
        }
        throw new ApiError(res.status, res.statusText, parsed);
    }
    return {
        data: await res.json()
    };
};
export const getPatientKey = (params?: GetPatientParams)=>{
    return [
        "/api/patient/{patient_id}",
        params
    ] as const;
};
export function useGetPatient<TData = {
    data: PatientOut;
}>(options: {
    params: GetPatientParams;
    query?: Omit<UseQueryOptions<{
        data: PatientOut;
    }, ApiError, TData>, "queryKey" | "queryFn">;
}) {
    return useQuery({
        queryKey: getPatientKey(options.params),
        queryFn: ()=>getPatient(options.params),
        ...options?.query
    });
}
export function useGetPatientSuspense<TData = {
    data: PatientOut;
}>(options: {
    params: GetPatientParams;
    query?: Omit<UseSuspenseQueryOptions<{
        data: PatientOut;
    }, ApiError, TData>, "queryKey" | "queryFn">;
}) {
    return useSuspenseQuery({
        queryKey: getPatientKey(options.params),
        queryFn: ()=>getPatient(options.params),
        ...options?.query
    });
}
export const createScan = async (data: ScanIn, options?: RequestInit): Promise<{
    data: ScanOut;
}> =>{
    const res = await fetch("/api/scan", {
        ...options,
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            ...options?.headers
        },
        body: JSON.stringify(data)
    });
    if (!res.ok) {
        const body = await res.text();
        let parsed: unknown;
        try {
            parsed = JSON.parse(body);
        } catch  {
            parsed = body;
        }
        throw new ApiError(res.status, res.statusText, parsed);
    }
    return {
        data: await res.json()
    };
};
export function useCreateScan(options?: {
    mutation?: UseMutationOptions<{
        data: ScanOut;
    }, ApiError, ScanIn>;
}) {
    return useMutation({
        mutationFn: (data)=>createScan(data),
        ...options?.mutation
    });
}
export const listScanEvents = async (options?: RequestInit): Promise<{
    data: ScanEventListOut[];
}> =>{
    const res = await fetch("/api/scan-events", {
        ...options,
        method: "GET"
    });
    if (!res.ok) {
        const body = await res.text();
        let parsed: unknown;
        try {
            parsed = JSON.parse(body);
        } catch  {
            parsed = body;
        }
        throw new ApiError(res.status, res.statusText, parsed);
    }
    return {
        data: await res.json()
    };
};
export const listScanEventsKey = ()=>{
    return [
        "/api/scan-events"
    ] as const;
};
export function useListScanEvents<TData = {
    data: ScanEventListOut[];
}>(options?: {
    query?: Omit<UseQueryOptions<{
        data: ScanEventListOut[];
    }, ApiError, TData>, "queryKey" | "queryFn">;
}) {
    return useQuery({
        queryKey: listScanEventsKey(),
        queryFn: ()=>listScanEvents(),
        ...options?.query
    });
}
export function useListScanEventsSuspense<TData = {
    data: ScanEventListOut[];
}>(options?: {
    query?: Omit<UseSuspenseQueryOptions<{
        data: ScanEventListOut[];
    }, ApiError, TData>, "queryKey" | "queryFn">;
}) {
    return useSuspenseQuery({
        queryKey: listScanEventsKey(),
        queryFn: ()=>listScanEvents(),
        ...options?.query
    });
}
