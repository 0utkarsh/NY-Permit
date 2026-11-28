// Shapes of the permit public API (/ui/permit).

export type VehicleCategory =
  | 'CAR'
  | 'SUV_VAN'
  | 'TRAVELLER'
  | 'BUS'
  | 'GOODS'
  | 'TRUCK'
  | 'TRACTOR'
  | 'TRAILER'

export type VehicleUsage = 'PRIVATE_USE' | 'HIRED'

export interface PicnicVehicle {
  registrationNo: string
  category: VehicleCategory
  usage: VehicleUsage
  seatingCapacity: number
  ownerName: string
  ownerMobileNumber: string
  fitnessRequired: boolean
  permitRequired: boolean
  speedLimiterRequired: boolean
}

export interface PicnicChallans {
  onRecord: number
  unpaid: number
  unpaidAmount: number
}

export interface PicnicDriver {
  name: string
  mobileNumber: string
  licenceNo: string
  licenceClass: string
  licenceClassCovers: boolean
  suspended: boolean
  recentConviction: boolean
  medicallyFit: boolean
  knowsRoute: boolean
}

/** A point chosen on the map. The typed place name stays in the text field. */
export interface PicnicPlace {
  lat: number
  lon: number
}

export interface PicnicDetails {
  leaderName: string
  travelDate: string
  departureTime: string
  returnTime: string
  startPoint: string
  destinationDistrict: string
  spot: string
  routeOut: string
  routeBack: string
  driveMinutes: number
  vehicle: PicnicVehicle
  challans: PicnicChallans
  driver: PicnicDriver
  handymanName: string | null
  passengerNames: string[]
  /** Absent when the place was only typed, or from a server that predates the map. */
  startLocation?: PicnicPlace | null
  spotLocation?: PicnicPlace | null
}

export interface EmergencyContact {
  label: string
  number: string
}

export type LicenceClassesByCategory = Partial<Record<VehicleCategory, string[]>>

/** The thresholds in force now, as the server applies them. */
export interface PicnicLimits {
  earliestTravelDate: string
  /** An ISO instant: departing before it gives too little notice. */
  earliestDepartureAt: string
  earliestDepartureTime: string
  /** Present only when a travel date was asked about. */
  latestReturnTime?: string | null
  standardDriveMinutes: number
  maxDriveMinutes: number
  blockingChallanCount: number
  excludedVehicleCategories: VehicleCategory[]
  crewTakesSeats: boolean
  /** The fields below come from the district's permit settings; older servers omit them. */
  leadTimeDays?: number
  /** "HH:MM" IST: the latest time to be home, on any date. */
  returnByTime?: string
  /** True when the deadline is sunset or returnByTime, whichever is earlier. */
  returnBySunset?: boolean
  /** True when drives over standardDriveMinutes go to the District Commissioner. */
  dcApprovalRequired?: boolean
  maxPassengers?: number
  /** True when any unpaid challan stops the application. */
  requireZeroUnpaidChallans?: boolean
  licenceClasses?: string[]
  /** The classes that cover each type of vehicle. A type left out has no mapping. */
  licenceClassesByCategory?: LicenceClassesByCategory
  emergencyContacts?: EmergencyContact[]
  /** How many calendar months ahead a trip can be. */
  maxAdvanceMonths?: number
  /** "YYYY-MM-DD": the last travel date that can be applied for now. */
  latestTravelDate?: string
}

export interface PermitDetails {
  picnic: PicnicDetails | null
}

export type PermitType = 'PICNIC'
export type PermitStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN'
export type ApprovalLevel = 'STANDARD' | 'DC'

export type PermitDocumentType =
  | 'RC'
  | 'INSURANCE'
  | 'PUC'
  | 'ROAD_TAX'
  | 'FITNESS'
  | 'VEHICLE_PERMIT'
  | 'SPEED_LIMITER'
  | 'DRIVING_LICENCE'
  | 'CHALLAN_STATUS'
  | 'APPLICANT_AADHAAR'
  | 'DRIVER_AADHAAR'

export type RuleOutcome = 'BLOCK' | 'ESCALATE' | 'WARN' | 'REQUIRE_DOCUMENT' | 'FLAG'

/** A district rule's finding has no message: it is worded here from its code and conditions. */
export interface RuleFailure {
  code: string
  outcome?: RuleOutcome
  clause?: string | null
  /** The district rule's conditions, in JSON Logic. */
  conditions?: unknown
  message?: string | null
}

export interface ApplicationListItem {
  applicationId: string
  referenceNo: string
  permitType: PermitType
  status: PermitStatus
  approvalLevel: ApprovalLevel
  permitDate: string
  submittedAt?: string | null
  picnic?: { leaderName: string; vehicleRegistrationNo: string; spot: string } | null
}

export interface DocumentInfo {
  documentType: PermitDocumentType
  validUntil?: string | null
  lifetime: boolean
  contentType: string
  uploadedAt: string
}

export interface Application {
  applicationId: string
  referenceNo: string
  permitType: PermitType
  status: PermitStatus
  approvalLevel: ApprovalLevel
  details: PermitDetails
  documents: DocumentInfo[]
  requiredDocuments: PermitDocumentType[]
  /** For a draft, everything that currently stops submission. Otherwise empty. */
  ruleFailures: RuleFailure[]
  decisionReason?: string | null
  decidedAt?: string | null
  /** For a submitted application, true until an official opens it. Older servers leave it out. */
  editable?: boolean
}

export interface DocumentUpload {
  documentType: PermitDocumentType
  imageBase64: string
  contentType: 'image/jpeg' | 'image/png'
  validUntil: string | null
  lifetime: boolean
}

export interface UndertakingOtpResult {
  otpSent: boolean
  ruleFailures: RuleFailure[]
}

export interface SubmitRequest {
  applicantOtp: string
  ownerOtp: string
  acceptUndertaking: boolean
  ownerCertified: boolean
  dataConsent: boolean
}

export interface PicnicPass {
  vehicleRegistrationNo: string
  driverName: string
  driverLicenceNo: string
  leaderName: string
  passengerNames: string[]
  handymanName?: string | null
  travelDate: string
  departureTime: string
  returnTime: string
  returnDeadline: string
  startPoint: string
  spot: string
  destinationDistrict: string
  routeOut: string
  routeBack: string
}

export interface Pass {
  qrText: string
  pass: {
    referenceNo: string
    permitType: PermitType
    status: PermitStatus
    picnic?: PicnicPass | null
  }
}
