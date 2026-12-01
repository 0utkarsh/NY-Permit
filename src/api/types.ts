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
  ownerFirstName: string
  ownerLastName: string | null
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
  firstName: string
  lastName: string | null
  mobileNumber: string
  licenceNo: string
  licenceClass: string
  licenceClassCovers: boolean
  suspended: boolean
  recentConviction: boolean
  medicallyFit: boolean
  knowsRoute: boolean
}

export type Gender = 'MALE' | 'FEMALE' | 'OTHER'

/** A passenger or the handyman. A last name, age or gender is null only on applications from before it was required. */
export interface PicnicPerson {
  firstName: string
  lastName: string | null
  age: number | null
  gender: Gender | null
}

/** A point chosen on the map. The typed place name stays in the text field. */
export interface PicnicPlace {
  lat: number
  lon: number
}

/** A last name is null only on applications from before it was required. */
export interface PicnicDetails {
  leaderFirstName: string
  leaderLastName: string | null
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
  handyman: PicnicPerson | null
  passengers: PicnicPerson[]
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

export interface RuleFailure {
  code: string
  outcome: RuleOutcome
  clause: string | null
  /** The district rule's JSON Logic, or null for a check that is not a district rule. */
  conditions: unknown
  /** Null for a district rule: see ruleText.ts. */
  message: string | null
}

export interface Rejection {
  reason: string
  rejectedAt: string
}

export interface ApplicationListItem {
  applicationId: string
  referenceNo: string
  permitType: PermitType
  status: PermitStatus
  approvalLevel: ApprovalLevel
  permitDate: string
  submittedAt?: string | null
  picnic?: {
    leaderFirstName: string
    leaderLastName: string | null
    vehicleRegistrationNo: string
    spot: string
  } | null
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
  /** For a draft, or a rejected application that can be submitted again, everything that stops submission now. Otherwise empty. */
  ruleFailures: RuleFailure[]
  /** Null again once a rejected application is resubmitted: see `rejections`. */
  decisionReason?: string | null
  decidedAt?: string | null
  /**
   * For a submitted application, true until an official opens it. For a rejected one, true while
   * it can be submitted again. Older servers leave it out, and the two fields below.
   */
  editable?: boolean
  /** Every rejection, oldest first. */
  rejections?: Rejection[]
  resubmissionsLeft?: number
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
  driverFirstName: string
  driverLastName: string | null
  driverLicenceNo: string
  leaderFirstName: string
  leaderLastName: string | null
  passengers: PicnicPerson[]
  handyman?: PicnicPerson | null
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
