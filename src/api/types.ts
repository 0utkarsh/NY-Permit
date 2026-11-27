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
}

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

export interface RuleFailure {
  code: string
  clause: string
  message: string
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
