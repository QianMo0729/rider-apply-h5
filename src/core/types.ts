// Shared contract v1 types. Names and enum values must stay as the contract defines them.

export type JobType = 'fulltime' | 'parttime' | 'undecided';
export type Action = 'show_stations' | 'booking_confirmed' | 'handoff' | 'end_minor';
export type BookingStatus = 'booked' | 'cancelled' | 'done' | 'no_show';

export interface ProgressField {
  key: string;
  label: string;
  value: string;
}

export interface Progress {
  done: number;
  total: number;
  fields: ProgressField[];
}

export interface Source {
  doc: string;
  version: string;
}

export interface AgentReply {
  reply: string;
  quick_replies: string[];
  progress: Progress;
  actions: Action[];
  /** Not in contract v1. Used when present, otherwise sources are read from the reply text. */
  sources?: Source[];
}

export interface Candidate {
  id: string;
  name_token: string | null;
  phone_token: string | null;
  birth_ym: string | null;
  area_text: string | null;
  job_type: JobType | null;
  has_ebike: boolean | null;
  start_text: string | null;
  experience_text: string | null;
  source_channel: string;
  consent_version: string;
  consent_at: string;
  retention_until: string;
  status: string;
}

export interface Station {
  id: string;
  name: string;
  lat: number;
  lng: number;
  open_quota: number;
}

export interface Slot {
  slot_start: string;
  remaining: number;
}

export interface StationOption extends Station {
  address: string;
  distance_m: number;
  slots: Slot[];
}

export interface StationList {
  origin_text: string;
  stations: StationOption[];
}

export interface Booking {
  id: string;
  candidate_id: string;
  station_id: string;
  slot_start: string;
  status: BookingStatus;
  station: Station;
  address: string;
  distance_m: number;
  manager_virtual_phone: string;
  arrival_notes: string[];
}

export interface MyRecord {
  candidate: Candidate;
  masked: { name: string | null; phone: string | null };
  progress: Progress;
  booking: Booking | null;
}

export type CandidatePatch = Partial<
  Pick<
    Candidate,
    'name_token' | 'phone_token' | 'birth_ym' | 'area_text' | 'job_type' | 'has_ebike' | 'start_text' | 'experience_text'
  >
>;

export interface ExportData {
  generated_at: string;
  name: string | null;
  phone: string | null;
  candidate: Candidate;
  booking: Booking | null;
  messages: { role: 'user' | 'agent'; text: string; at: string }[];
}

export interface Transcript {
  text: string;
  simulated?: boolean;
}

/** Values a deployer can change without rebuilding. See deploy/runtime-config.sh. */
export interface Config {
  company: string;
  hotline: string;
  hotlineHours: string;
  mapUrl: string;
  voice: 'server' | 'off';
  demo: boolean;
}
