import type {
  Gender,
  PermitDocumentType,
  PermitStatus,
  VehicleCategory,
  VehicleUsage,
} from '../api/types.ts'

export const CATEGORY_LABELS: Record<VehicleCategory, string> = {
  CAR: 'Car',
  SUV_VAN: 'SUV or van',
  TRAVELLER: 'Traveller',
  BUS: 'Bus',
  GOODS: 'Goods vehicle',
  TRUCK: 'Truck',
  TRACTOR: 'Tractor',
  TRAILER: 'Trailer',
}

/** A type of vehicle in a sentence, as the server words it. */
export const CATEGORY_IN_WORDS: Record<VehicleCategory, string> = {
  CAR: 'a car',
  SUV_VAN: 'an SUV or van',
  TRAVELLER: 'a traveller',
  BUS: 'a bus',
  GOODS: 'a goods vehicle',
  TRUCK: 'a truck',
  TRACTOR: 'a tractor',
  TRAILER: 'a trailer',
}

export const USAGE_LABELS: Record<VehicleUsage, string> = {
  PRIVATE_USE: 'Private use',
  HIRED: 'Hired',
}

export const GENDER_LABELS: Record<Gender, string> = {
  MALE: 'Male',
  FEMALE: 'Female',
  OTHER: 'Other',
}

export const STATUS_LABELS: Record<PermitStatus, string> = {
  DRAFT: 'Draft (not submitted)',
  SUBMITTED: 'Submitted, awaiting decision',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
}

export const DOCUMENT_LABELS: Record<PermitDocumentType, string> = {
  RC: 'Registration certificate (RC)',
  INSURANCE: 'Insurance certificate',
  PUC: 'Pollution under control (PUC) certificate',
  ROAD_TAX: 'Road tax receipt',
  FITNESS: 'Fitness certificate',
  VEHICLE_PERMIT: 'Vehicle permit',
  SPEED_LIMITER: 'Speed limiter certificate',
  DRIVING_LICENCE: "Driver's driving licence",
  CHALLAN_STATUS: 'Challan status (photo or screenshot)',
  APPLICANT_AADHAAR: "Applicant's Aadhaar (masked)",
  DRIVER_AADHAAR: "Driver's Aadhaar (masked)",
}

export const REVIEWING_OFFICER = 'District Transport Officer'

export const DC_NOTE =
  'Because of the driving time, only the District Commissioner can decide this application.'
