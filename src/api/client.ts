import type {
  CampusBuildingTie, CampusEmergencyKind, CampusRestartRequest, CampusScreenRequest, CampusSnapshot,
  Door, DoorRequest, RtspCameraRequest,
  Alert,
  AnnouncementRequest,
  ApiError,
  AuthProvider,
  Capabilities,
  ClearanceGrantRequest,
  ClearanceKind,
  ClearanceLevel,
  ClearanceLevelRequest,
  ClearanceScheme,
  CommandRecord,
  CommandRequest,
  Device,
  EmergencyKind,
  EmergencyState,
  SecurityKey,
  EnrollmentRequest,
  FloorPlan,
  FloorPlanRequest,
  OrgUnit,
  OrgUnitRequest,
  SiteInfrastructure,
  GroupGrant,
  GroupGrantRequest,
  LoginResponse,
  MaintenanceCode,
  MyProfile,
  ProfileRequest,
  Person,
  PersonRequest,
  PhoneSettings,
  PhoneSettingsRequest,
  ProtocolInfo,
  SessionUser,
  Sound,
  SoundUpload,
  AiSessionSummary,
  ApiKey,
  ApiKeyRequest,
  CreatedApiKey,
  Assistant,
  AssistantMessage,
  CampusMap,
  CampusScreenMedia,
  CastInfo,
  CastRefusal,
  CastRequest,
  NavigationNoteRequest,
  Mission,
  RobotPose,
} from "@ctos/contract";
import type { Speech } from "@/lib/playSpeech";

/** Error thrown for any non-2xx answer, carrying the contract error code. */
export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiError["code"] | "network",
    message: string,
  ) {
    super(message);
  }
}

export interface Session {
  token: string;
  expiresAt: string;
  user: SessionUser;
}

/** Calls made before sign-in. The console is served from the same origin as the API, so no base URL. */
export async function request<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      ...init,
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}), ...(init.headers as Record<string, string> | undefined) },
    });
  } catch {
    throw new ApiRequestError(0, "network", "Cannot reach the server. Check your connection and try again.");
  }
  if (!response.ok) {
    const error = (await response.json().catch(() => null)) as ApiError | null;
    throw new ApiRequestError(response.status, error?.code ?? "not_found", error?.message ?? response.statusText);
  }
  const body = await response.text();
  return (body ? JSON.parse(body) : undefined) as T; // 204, and 202 for work that has no result yet, are empty
}

/** What the server declared: none, the AI network isolated, or lockdown. Public, so the login page can say so. */
export const getEmergency = () => request<EmergencyState>("/emergency");
export const getProviders = () => request<AuthProvider[]>("/auth/providers");
export const passwordLogin = (provider: "local" | "ldap", username: string, password: string) =>
  request<LoginResponse>(`/auth/${provider}/login`, { method: "POST", body: JSON.stringify({ username, password }) });
export const changeLocalPassword = (username: string, currentPassword: string, newPassword: string) =>
  request<LoginResponse>("/auth/local/password", { method: "POST", body: JSON.stringify({ username, currentPassword, newPassword }) });
export const exchangeTicket = (ticket: string) =>
  request<LoginResponse>("/auth/exchange", { method: "POST", body: JSON.stringify({ ticket }) });

export type ChimeSlot = "normal" | "critical" | "notice" | "emergency";
/** The chimes that can open an announcement, and which one each kind of announcement uses. */
export interface ChimeCatalogue {
  chimes: { id: string; label: string; group: "campus" | "ctos" | "none" }[];
  chosen: Record<ChimeSlot, string>;
}

/** Percent of normal for each kind of sound. */
/** A robot that knows its place on the map, with the mission it is on. */
export interface CampusRobot { deviceId: string; name: string; pose: RobotPose; mission?: Mission }

export type Volumes = Record<"critical" | "normal" | "monika" | "soundboard", number>;

export class ApiClient {
  /** onUnauthorized runs when the server says the session is no longer valid, so the app can sign out. */
  constructor(
    private readonly token: string,
    private readonly onUnauthorized: () => void,
  ) {}

  listDevices = () => this.call<Device[]>("/devices");
  listProtocols = () => this.call<ProtocolInfo[]>("/protocols");
  getCapabilities = (deviceId: string) => this.call<Capabilities>(`/devices/${deviceId}/capabilities`);
  listCommands = (deviceId: string) => this.call<CommandRecord[]>(`/devices/${deviceId}/commands`);
  sendCommand = (deviceId: string, command: CommandRequest) =>
    this.call<CommandRecord>(`/devices/${deviceId}/commands`, { method: "POST", body: JSON.stringify(command) });

  showScreenImage = (deviceId: string, data: string) =>
    this.call<void>(`/devices/${deviceId}/screen-image`, { method: "PUT", body: JSON.stringify({ data }) });
  clearScreenImage = (deviceId: string) => this.call<void>(`/devices/${deviceId}/screen-image`, { method: "DELETE" });

  listSounds = () => this.call<Sound[]>("/sounds");
  addSound = (sound: SoundUpload) => this.call<Sound>("/sounds", { method: "POST", body: JSON.stringify(sound) });
  removeSound = (soundId: string) => this.call<void>(`/sounds/${soundId}`, { method: "DELETE" });
  playSound = (deviceId: string, soundId: string) => this.call<void>(`/devices/${deviceId}/sounds/${soundId}/play`, { method: "POST" });
  stopAudio = (deviceId: string) => this.call<void>(`/devices/${deviceId}/audio`, { method: "DELETE" });

  announce = (request: AnnouncementRequest) =>
    this.call<{ devices: number }>("/announcements", { method: "POST", body: JSON.stringify(request) });

  releaseControl = (deviceId: string) => this.call<void>(`/devices/${deviceId}/control`, { method: "DELETE" });
  /** Says typed text through the speech service of ctOS, in the announcer voice unless another is named. */
  announceText = (deviceId: string, text: string, voice?: "monika") =>
    this.call<void>(`/devices/${deviceId}/announcement`, { method: "POST", body: JSON.stringify({ text, voice }) });

  /** How loud each kind of sound is on a device, in percent of normal. */
  volumes = (deviceId: string) => this.call<Volumes>(`/devices/${deviceId}/volumes`);
  setVolumes = (deviceId: string, changes: Partial<Volumes>) =>
    this.call<void>(`/devices/${deviceId}/volumes`, { method: "PUT", body: JSON.stringify(changes) });

  /** The sound of a typed text, to listen to here before a device says it. */
  previewSpeech = (text: string, voice?: "monika") =>
    this.call<Speech>("/speech/preview", { method: "POST", body: JSON.stringify({ text, voice }) });

  listAssistants = () => this.call<Assistant[]>("/assistants");
  listAssistantMessages = (assistantId: string) => this.call<AssistantMessage[]>(`/assistants/${assistantId}/messages`);
  writeToAssistant = (assistantId: string, text: string) =>
    this.call<AssistantMessage>(`/assistants/${assistantId}/messages`, { method: "POST", body: JSON.stringify({ text }) });

  listPeople = () => this.call<Person[]>("/people");
  createPerson = (profile: PersonRequest) => this.call<Person>("/people", { method: "POST", body: JSON.stringify(profile) });
  updatePerson = (personId: string, profile: PersonRequest) =>
    this.call<Person>(`/people/${personId}`, { method: "PUT", body: JSON.stringify(profile) });
  removeFace = (personId: string) => this.call<void>(`/people/${personId}/face`, { method: "DELETE" });
  getMyProfile = () => this.call<MyProfile>("/me/profile");
  getChimes = () => this.call<ChimeCatalogue>("/announcements/chimes");
  setChimes = (changes: Partial<Record<ChimeSlot, string>>) =>
    this.call<void>("/announcements/chimes", { method: "PUT", body: JSON.stringify(changes) });
  previewChime = (id: string) => this.call<Speech>("/announcements/chimes/preview", { method: "POST", body: JSON.stringify({ id }) });
  getSecurityKey = () => this.call<SecurityKey>("/me/security-key");
  renewSecurityKey = () => this.call<SecurityKey>("/me/security-key/renew", { method: "POST" });
  /** The window of an emergency is open: every robot is warned, once in a while. */
  armEmergency = (kind: EmergencyKind) => this.call<void>("/emergency/arm", { method: "POST", body: JSON.stringify({ kind }) });
  disarmEmergency = (kind: EmergencyKind) => this.call<void>("/emergency/disarm", { method: "POST", body: JSON.stringify({ kind }) });
  startEmergency = (kind: EmergencyKind, key: string) =>
    this.call<EmergencyState>("/emergency/start", { method: "POST", body: JSON.stringify({ kind, key }) });
  liftEmergency = (key: string) => this.call<EmergencyState>("/emergency/lift", { method: "POST", body: JSON.stringify({ key }) });
  // The campus (SmartCampus), decision 0030.
  getCampus = () => this.call<CampusSnapshot>("/campus");
  linkCampus = (url: string, token: string) => this.call<CampusSnapshot>("/campus/link", { method: "PUT", body: JSON.stringify({ url, token }) });
  unlinkCampus = () => this.call<CampusSnapshot>("/campus/link", { method: "DELETE" });
  setCampusAlarmVolume = (type: string, percent: number) =>
    this.call<CampusSnapshot>("/campus/alarm-volume", { method: "PUT", body: JSON.stringify({ type, percent }) });
  refreshCampus = () => this.call<CampusSnapshot>("/campus/refresh", { method: "POST" });
  tieBuilding = (buildingId: string, tie: CampusBuildingTie) =>
    this.call<CampusSnapshot>(`/campus/buildings/${encodeURIComponent(buildingId)}/tie`, { method: "PUT", body: JSON.stringify(tie) });
  restartCampusDevice = (id: string, request: CampusRestartRequest) =>
    this.call<void>(`/campus/devices/${encodeURIComponent(id)}/restart`, { method: "POST", body: JSON.stringify(request) });
  setCampusRoomStatus = (id: string, status: string) =>
    this.call<CampusSnapshot>(`/campus/devices/${encodeURIComponent(id)}/room-status`, { method: "PUT", body: JSON.stringify({ status }) });
  setCampusDoorMode = (id: string, mode: "display" | "access") =>
    this.call<CampusSnapshot>(`/campus/devices/${encodeURIComponent(id)}/door-mode`, { method: "PUT", body: JSON.stringify({ mode }) });
  openCampusScreen = (id: string, request: CampusScreenRequest) =>
    this.call<{ screenId: string }>(`/campus/devices/${encodeURIComponent(id)}/screen`, { method: "PUT", body: JSON.stringify(request) });
  listCasts = () => this.call<CastInfo[]>("/campus/casts");
  startCast = (request: CastRequest) => this.call<{ cast: CastInfo; refused: CastRefusal[] }>("/campus/casts", { method: "POST", body: JSON.stringify(request) });
  stopCast = (id: string) => this.call<void>(`/campus/casts/${encodeURIComponent(id)}`, { method: "DELETE" });
  /** One JPEG of a screen share. The body is the picture, not JSON. */
  /** One piece of the recording of a screen share, in order. The body is the piece itself, not JSON. */
  sendCastVideo = (id: string, piece: Blob) =>
    this.call<void>(`/campus/casts/${encodeURIComponent(id)}/video`, { method: "POST", body: piece, headers: { "content-type": "application/octet-stream" } });
  sendCastFrame = (id: string, jpeg: Blob) =>
    this.call<void>(`/campus/casts/${encodeURIComponent(id)}/frame`, { method: "POST", body: jpeg, headers: { "content-type": "image/jpeg" } });
  uploadCampusMedia = (file: File) =>
    this.call<CampusScreenMedia>(`/campus/media?name=${encodeURIComponent(file.name)}`, { method: "POST", body: file, headers: { "content-type": file.type } });
  navigateCampus = (request: NavigationNoteRequest) =>
    this.call<{ opened: number; refused: CastRefusal[] }>("/campus/navigation", { method: "POST", body: JSON.stringify(request) });
  placeCampusDevice = (id: string, placeId: string | null) =>
    this.call<CampusSnapshot>(`/campus/devices/${encodeURIComponent(id)}/place`, { method: "PUT", body: JSON.stringify({ placeId }) });
  closeCampusScreen = (id: string) => this.call<void>(`/campus/devices/${encodeURIComponent(id)}/screen`, { method: "DELETE" });
  startCampusEmergency = (kind: CampusEmergencyKind, key: string, testMode: boolean) =>
    this.call<CampusSnapshot>("/campus/emergencies", { method: "POST", body: JSON.stringify({ kind, key, testMode }) });
  liftCampusEmergency = (id: string, key: string) =>
    this.call<CampusSnapshot>(`/campus/emergencies/${encodeURIComponent(id)}/lift`, { method: "POST", body: JSON.stringify({ key }) });
  getMaintenanceCode = () => this.call<MaintenanceCode>("/me/maintenance-code");
  renewMaintenanceCode = () => this.call<MaintenanceCode>("/me/maintenance-code/renew", { method: "POST" });
  askAboutMyProfile = (kind: "recognition" | "deletion") =>
    this.call<ProfileRequest>("/me/profile/requests", { method: "POST", body: JSON.stringify({ kind }) });
  cancelMyRequest = (requestId: string) => this.call<void>(`/me/profile/requests/${requestId}`, { method: "DELETE" });
  showMyCardOnRobots = (show: boolean) =>
    this.call<void>("/me/profile/robot-visibility", { method: "PUT", body: JSON.stringify({ show }) });
  allowMyCameraRecognition = (allow: boolean) =>
    this.call<void>("/me/profile/camera-recognition", { method: "PUT", body: JSON.stringify({ allow }) });
  setMyDisplayPhoto = (photo: string) =>
    this.call<void>("/me/profile/display-photo", { method: "PUT", body: JSON.stringify({ photo }) });
  removeMyDisplayPhoto = () => this.call<void>("/me/profile/display-photo", { method: "DELETE" });
  removeMyFace = () => this.call<void>("/me/profile/face", { method: "DELETE" });
  listProfileRequests = () => this.call<ProfileRequest[]>("/profile-requests");
  acceptProfileRequest = (requestId: string) => this.call<void>(`/profile-requests/${requestId}/accept`, { method: "POST" });
  declineProfileRequest = (requestId: string) => this.call<void>(`/profile-requests/${requestId}/decline`, { method: "POST" });
  listOrgUnits = () => this.call<OrgUnit[]>("/org/units");
  createOrgUnit = (unit: OrgUnitRequest) => this.call<OrgUnit>("/org/units", { method: "POST", body: JSON.stringify(unit) });
  updateOrgUnit = (id: string, unit: OrgUnitRequest) => this.call<OrgUnit>(`/org/units/${id}`, { method: "PUT", body: JSON.stringify(unit) });
  removeOrgUnit = (id: string) => this.call<void>(`/org/units/${id}`, { method: "DELETE" });
  getInfrastructure = (siteId: string) => this.call<SiteInfrastructure>(`/sites/${siteId}/infrastructure`);
  saveInfrastructure = (siteId: string, { siteId: _id, ...content }: SiteInfrastructure) =>
    this.call<SiteInfrastructure>(`/sites/${siteId}/infrastructure`, { method: "PUT", body: JSON.stringify(content) });
  listPlans = (siteId: string) => this.call<FloorPlan[]>(`/sites/${siteId}/plans`);
  addPlan = (siteId: string, plan: FloorPlanRequest) => this.call<FloorPlan>(`/sites/${siteId}/plans`, { method: "POST", body: JSON.stringify(plan) });
  getPlanImage = (planId: string) => this.call<{ image: string }>(`/plans/${planId}/image`);
  removePlan = (planId: string) => this.call<void>(`/plans/${planId}`, { method: "DELETE" });
  getClearance = () => this.call<ClearanceScheme>("/clearance");
  addClearanceLevel = (level: ClearanceLevelRequest) => this.call<ClearanceLevel>("/clearance/levels", { method: "POST", body: JSON.stringify(level) });
  updateClearanceLevel = (id: string, level: ClearanceLevelRequest) => this.call<ClearanceLevel>(`/clearance/levels/${id}`, { method: "PUT", body: JSON.stringify(level) });
  removeClearanceLevel = (id: string) => this.call<void>(`/clearance/levels/${id}`, { method: "DELETE" });
  addClearanceKind = (name: string) => this.call<ClearanceKind>("/clearance/kinds", { method: "POST", body: JSON.stringify({ name }) });
  renameClearanceKind = (id: string, name: string) => this.call<ClearanceKind>(`/clearance/kinds/${id}`, { method: "PUT", body: JSON.stringify({ name }) });
  removeClearanceKind = (id: string) => this.call<void>(`/clearance/kinds/${id}`, { method: "DELETE" });
  applyClearancePreset = (id: string) => this.call<ClearanceKind>(`/clearance/presets/${id}`, { method: "POST" });
  grantClearance = (grant: ClearanceGrantRequest) => this.call<void>("/clearance/grants", { method: "POST", body: JSON.stringify(grant) });
  revokeClearance = (id: string) => this.call<void>(`/clearance/grants/${id}`, { method: "DELETE" });
  listAlerts = () => this.call<Alert[]>("/alerts");
  enrolPerson = (personId: string, deviceId: string) =>
    this.call<void>(`/people/${personId}/enrol`, { method: "POST", body: JSON.stringify({ deviceId }) });
  removePerson = (personId: string) => this.call<void>(`/people/${personId}`, { method: "DELETE" });

  getPhone = (deviceId: string) => this.call<PhoneSettings>(`/devices/${deviceId}/phone`);
  setPhone = (deviceId: string, settings: PhoneSettingsRequest) =>
    this.call<PhoneSettings>(`/devices/${deviceId}/phone`, { method: "PUT", body: JSON.stringify(settings) });
  removePhone = (deviceId: string) => this.call<void>(`/devices/${deviceId}/phone`, { method: "DELETE" });

  listEnrollments = () => this.call<EnrollmentRequest[]>("/admin/enrollments");
  approveEnrollment = (deviceId: string, name?: string) =>
    this.call<EnrollmentRequest>(`/admin/enrollments/${deviceId}/approve`, { method: "POST", body: JSON.stringify({ name }) });
  denyEnrollment = (deviceId: string) => this.call<EnrollmentRequest>(`/admin/enrollments/${deviceId}/deny`, { method: "POST", body: "{}" });
  revokeDevice = (deviceId: string) => this.call<EnrollmentRequest>(`/admin/devices/${deviceId}/revoke`, { method: "POST", body: "{}" });
  listGroups = () => this.call<GroupGrant[]>("/admin/groups");
  addGroup = (grant: GroupGrantRequest) => this.call<GroupGrant>("/admin/groups", { method: "POST", body: JSON.stringify(grant) });
  removeGroup = (id: string) => this.call<GroupGrant>(`/admin/groups/${id}`, { method: "DELETE" });
  listApiKeys = () => this.call<ApiKey[]>("/admin/api-keys");
  createApiKey = (request: ApiKeyRequest) => this.call<CreatedApiKey>("/admin/api-keys", { method: "POST", body: JSON.stringify(request) });
  revokeApiKey = (id: string) => this.call<ApiKey>(`/admin/api-keys/${id}/revoke`, { method: "POST" });
  deleteApiKey = (id: string) => this.call<void>(`/admin/api-keys/${id}`, { method: "DELETE" });
  /** A page address to open in a new tab, good once for a minute. humanified is for admins and the AI is not told. */
  openAiView = (aiId: string, mode: "human" | "humanified") =>
    this.call<{ url: string }>(`/ai/${aiId}/view-ticket`, { method: "POST", body: JSON.stringify({ mode }) });
  addCamera = (camera: RtspCameraRequest) => this.call<Device>("/admin/cameras", { method: "POST", body: JSON.stringify(camera) });
  listDoors = () => this.call<Door[]>("/admin/doors");
  addDoor = (door: DoorRequest) => this.call<Door>("/admin/doors", { method: "POST", body: JSON.stringify(door) });
  removeDoor = (id: string) => this.call<void>(`/admin/doors/${id}`, { method: "DELETE" });
  getCampusMap = () => this.call<CampusMap>("/campus/map");
  saveCampusMap = (map: CampusMap) => this.call<CampusMap>("/campus/map", { method: "PUT", body: JSON.stringify(map) });
  setDoorAutonomous = (doorId: string, autonomous: boolean) =>
    this.call<CampusMap>(`/campus/doors/${encodeURIComponent(doorId)}`, { method: "PATCH", body: JSON.stringify({ autonomous }) });
  listCampusRobots = () => this.call<CampusRobot[]>("/campus/robots");
  sendRobotTo = (deviceId: string, place: string) =>
    this.call<Mission>(`/campus/robots/${deviceId}/goto`, { method: "POST", body: JSON.stringify({ place }) });
  locateRobot = (deviceId: string, where: { place: string } | { levelId: string; x: number; y: number; headingDeg?: number }) =>
    this.call<RobotPose>(`/campus/robots/${deviceId}/locate`, { method: "POST", body: JSON.stringify(where) });
  confirmLift = (deviceId: string, levelId: string) =>
    this.call<Mission>(`/campus/robots/${deviceId}/lift`, { method: "POST", body: JSON.stringify({ levelId }) });
  cancelMission = (deviceId: string) => this.call<Mission | { status: "idle" }>(`/campus/robots/${deviceId}/cancel`, { method: "POST" });
  listAiSessions = () => this.call<AiSessionSummary[]>("/ai/sessions");
  getServerKey = () => this.call<{ publicKey: string; fingerprint: string }>("/admin/server-key");

  private async call<T>(path: string, init: RequestInit = {}): Promise<T> {
    try {
      return await request<T>(path, init, this.token);
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) this.onUnauthorized();
      throw error;
    }
  }
}
